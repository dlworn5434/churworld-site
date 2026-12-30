import {
  DAY, HISTORY_LIMIT, canChange, isAmount, isId, isMethod, isPaymentKey, isState, newId, validReceipt,
  type Receipt,
} from '../../../src/lib/charge.ts';

interface Statement {
  bind(...args: unknown[]): Statement;
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{results: T[]}>;
  run(): Promise<unknown>;
}
interface Env {
  CHURU_PAYMENT_MODE?: string;
  TOSS_TEST_CLIENT_KEY?: string;
  TOSS_TEST_SECRET_KEY?: string;
  TOSS_TEST_SECURITY_KEY?: string;
  CHARGE_DB?: {prepare(sql: string): Statement};
}
type Context = { request: Request; params: {action: string}; env: Env };
type Stored = Receipt & { payment_key: string | null; webhook_hash: string | null };
type Json = Record<string, unknown>;
const API = 'https://api.tosspayments.com/v1/payments';
const TEST_HOST = 'https://wiki.churworld.kr';
const TTL = 7 * DAY;
const INTENT_TTL = 30 * 60000;
const MAX_BODY = 4096;
const PUBLIC_COLUMNS = 'id, method, amount, status, created';

class Rejected extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}
function requireThat(value: unknown, status: number, code: string): asserts value {
  if (!value) throw new Rejected(status, code);
}
function respond(data: Json, status = 200, cookie?: string) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  });
  if (cookie) headers.set('Set-Cookie', cookie);
  return new Response(JSON.stringify(data), {status, headers});
}
async function fingerprint(value: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
}
function receipt(row: Stored): Receipt {
  const {id, method, amount, status, created} = row;
  return {id, method, amount, status, created};
}

async function readBody(req: Request): Promise<{body: Json; raw: string}> {
  requireThat(req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() === 'application/json', 415, 'JSON_ONLY');
  requireThat(Number(req.headers.get('Content-Length') ?? 0) <= MAX_BODY, 413, 'TOO_LARGE');
  const stream = req.body?.getReader();
  requireThat(stream, 400, 'INVALID_REQUEST');
  let size = 0, raw = '';
  const decoder = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true});
  while (true) {
    const {done, value} = await stream.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BODY) { void stream.cancel(); throw new Rejected(413, 'TOO_LARGE'); }
    raw += decoder.decode(value, {stream: true});
  }
  try {
    raw += decoder.decode();
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object' && !Array.isArray(obj)) return {body:obj, raw};
  } catch { /* no raw input in logs or responses */ }
  throw new Rejected(400, 'INVALID_REQUEST');
}

async function verifyEvent(headers: Headers, raw: string, securityKey: string, now: number) {
  requireThat(/^[a-fA-F0-9]{64}$/.test(securityKey), 503, 'WEBHOOK_NOT_CONFIGURED');
  const timestamp = headers.get('tosspayments-webhook-transmission-time') ?? '';
  const sent = /^\d{13}$/.test(timestamp) ? Number(timestamp)
    : /^\d{10}$/.test(timestamp) ? Number(timestamp) * 1000 : Date.parse(timestamp);
  const signatures = (headers.get('tosspayments-webhook-signature') ?? '').split(',');
  requireThat(Math.abs(now - sent) <= 300000, 403, 'INVALID_EVENT');
  const encoder = new TextEncoder();
  // Toss signs the original JSON, a colon, and the time header with the literal key text.
  const key = await crypto.subtle.importKey('raw', encoder.encode(securityKey),
    {name:'HMAC', hash:'SHA-256'}, false, ['verify']);
  const data = encoder.encode(raw + ':' + timestamp);
  for (const part of signatures) {
    const signature = part.trim();
    if (!/^v1:[A-Za-z0-9+/]{43}=$/.test(signature)) continue;
    const bytes = Uint8Array.from(atob(signature.slice(3)), c => c.charCodeAt(0));
    if (await crypto.subtle.verify('HMAC', key, bytes, data)) return;
  }
  throw new Rejected(403, 'INVALID_EVENT');
}

// A test payment is NEVER a game currency grant. Only provider-reconciled status is persisted.
async function route({request, params, env}: Context) {
  const action = params.action;
  const url = new URL(request.url);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  const client = env.TOSS_TEST_CLIENT_KEY ?? '';
  const secret = env.TOSS_TEST_SECRET_KEY ?? '';
  const db = env.CHARGE_DB;
  requireThat(request.method === 'POST', 405, 'POST_ONLY');
  requireThat(local || url.origin === TEST_HOST, 403, 'ORIGIN_DENIED');
  if (action !== 'webhook') {
    requireThat(request.headers.get('Origin') === url.origin, 403, 'ORIGIN_DENIED');
  }
  requireThat(env.CHURU_PAYMENT_MODE === 'toss-test' && db &&
    /^test_ck_[a-zA-Z0-9_-]{12,}$/.test(client) && /^test_sk_[a-zA-Z0-9_-]{12,}$/.test(secret),
    503, 'TEST_NOT_CONFIGURED');
  const {body, raw} = await readBody(request);
  const now = Date.now();
  if (action === 'webhook') await verifyEvent(request.headers, raw, env.TOSS_TEST_SECURITY_KEY ?? '', now);
  const cookieName = local ? 'cwReview' : '__Host-cwReview';
  const existing = request.headers.get('Cookie')?.split(';').map(s => s.trim())
    .find(s => s.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  const token = existing && /^[0-9a-f]{64}$/.test(existing) ? existing : null;
  requireThat(token || action === 'session' || action === 'webhook', 401, 'SESSION_EXPIRED');
  const session = token ?? (newId() + newId()).replaceAll('cw_', '');
  const owner = await fingerprint(session);
  const query = (sql: string, ...values: unknown[]) => db.prepare(sql).bind(...values);

  if (action === 'session') {
    // Expired test data is inaccessible, and purged on the next visit.
    await query('DELETE FROM charge_test_orders WHERE created <= ?', now - TTL).run();
    await query("UPDATE charge_test_orders SET status='EXPIRED' WHERE owner=? AND status='CREATED' AND payment_key IS NULL AND created<=?",
      owner, now - INTENT_TTL).run();
    const {results} = await query('SELECT ' + PUBLIC_COLUMNS + ' FROM charge_test_orders WHERE owner = ? AND created > ? ORDER BY created DESC LIMIT ?',
      owner, now - TTL, HISTORY_LIMIT).all<Receipt>();
    const cookie = cookieName + '=' + session + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=86400' + (local ? '' : '; Secure');
    return respond({mode: 'toss-test', clientKey: client, orders: results}, 200, token ? undefined : cookie);
  }

  if (action === 'start') {
    const {nonce, method, amount, agreed} = body;
    requireThat(isId(nonce) && isMethod(method) && isAmount(amount) && agreed === true, 400, 'INVALID_ORDER');
    // Retry of the same intent reuses the original server-assigned order.
    await query(`INSERT INTO charge_test_orders (id,owner,nonce,amount,method,created)
      SELECT ?,?,?,?,?,? WHERE (SELECT count(*) FROM charge_test_orders WHERE owner=? AND created>?) < 10
      ON CONFLICT(owner,nonce) DO NOTHING`, newId(), owner, nonce, amount, method, now, owner, now - 600000).run();
    const order = await query('SELECT ' + PUBLIC_COLUMNS + ' FROM charge_test_orders WHERE owner=? AND nonce=?', owner, nonce).first<Receipt>();
    requireThat(order, 429, 'TOO_MANY_ORDERS');
    requireThat(order.amount === amount && order.method === method && order.status === 'CREATED' && now - order.created < 600000, 409, 'INVALID_ORDER');
    return respond({order});
  }

  requireThat(['confirm','refresh','webhook','cancel'].includes(action), 404, 'NOT_FOUND');
  const id = body.orderId;
  requireThat(isId(id), 400, 'INVALID_ORDER');
  const byId = () => action === 'webhook'
    ? query('SELECT * FROM charge_test_orders WHERE id=? AND created>?', id, now - TTL).first<Stored>()
    : query('SELECT * FROM charge_test_orders WHERE id=? AND owner=? AND created>?', id, owner, now - TTL).first<Stored>();
  const order = await byId();
  requireThat(order && validReceipt(order), 404, 'NOT_FOUND');

  if (action === 'cancel') {
    // Cancels only an unsubmitted test intent. Never call a provider refund on a browser hint.
    await query("UPDATE charge_test_orders SET status='CANCELED' WHERE id=? AND owner=? AND status='CREATED' AND payment_key IS NULL", id, owner).run();
    const current = await byId();
    requireThat(current, 404, 'NOT_FOUND');
    return respond({order: receipt(current)});
  }

  const key = action === 'confirm' ? body.paymentKey : order.payment_key;
  if (action === 'webhook') {
    requireThat(order.method === 'VIRTUAL_ACCOUNT' && typeof body.secret === 'string' && body.secret, 403, 'INVALID_EVENT');
    if (order.status === 'CREATED' && !order.webhook_hash) throw new Rejected(503, 'RETRY_EVENT');
    requireThat(order.webhook_hash && await fingerprint(body.secret) === order.webhook_hash, 403, 'INVALID_EVENT');
  }
  requireThat(isPaymentKey(key), 400, 'INVALID_KEY');
  if (action === 'confirm') {
    requireThat(isAmount(body.amount) && body.amount === order.amount, 409, 'AMOUNT_MISMATCH');
    requireThat(!order.payment_key || order.payment_key === key, 409, 'INVALID_KEY');
    if (order.status !== 'CREATED') {
      requireThat(order.payment_key === key, 409, 'ORDER_CLOSED');
      return respond({order: receipt(order)});
    }
    requireThat(now - order.created < INTENT_TTL, 409, 'ORDER_EXPIRED');
    // Bind this key before the network request so concurrent callbacks cannot swap payments.
    await query("UPDATE OR IGNORE charge_test_orders SET payment_key=? WHERE id=? AND owner=? AND status='CREATED' AND payment_key IS NULL",
      key, id, owner).run();
    const bound = await byId();
    requireThat(bound?.payment_key === key, 409, 'INVALID_KEY');
    if (bound.status !== 'CREATED') return respond({order:receipt(bound)});
  }

  const callToss = async (confirm: boolean): Promise<Json> => {
    const headers: Record<string,string> = {Authorization:'Basic ' + btoa(secret + ':'), 'Accept-Language':'ko-KR'};
    if (confirm) {
      headers['Content-Type'] = 'application/json';
      headers['Idempotency-Key'] = order.id;
    }
    const res = await fetch(API + (confirm ? '/confirm' : '/' + encodeURIComponent(key)), {
      // Never forward the Authorization header on redirects. All 3xx responses fail res.ok below.
      method: confirm ? 'POST' : 'GET', headers, redirect:'manual',
      signal: AbortSignal.timeout(order.method === 'VIRTUAL_ACCOUNT' ? 7000 : 12000),
      body: confirm ? JSON.stringify({orderId:order.id, amount:order.amount, paymentKey:key}) : undefined,
    });
    requireThat(res.ok, 502, 'PROVIDER_UNCONFIRMED');
    return await res.json() as Json;
  };
  // Never infer paid status from a redirect, webhook body, or account issuance.
  let payment: Json;
  try {
    try { payment = await callToss(action === 'confirm'); }
    catch (err) {
      // Recover a lost issuance response with the SAME idempotency key. GET cannot return its secret.
      if (action !== 'confirm' || order.method !== 'VIRTUAL_ACCOUNT' || err instanceof Rejected) throw err;
      payment = await callToss(true);
    }
  }
  catch {
    if (action !== 'confirm') throw new Rejected(502, 'PROVIDER_UNCONFIRMED');
    try { payment = await callToss(false); }
    catch { throw new Rejected(502, 'PROVIDER_UNCONFIRMED'); }
  }
  const status = payment.status;
  requireThat(payment.paymentKey === key && payment.orderId === id && payment.totalAmount === order.amount
    && payment.currency === 'KRW' && payment.method === (order.method === 'TRANSFER' ? '계좌이체' : '가상계좌')
    && isState(status) && status !== 'CREATED'
    && (status !== 'WAITING_FOR_DEPOSIT' || order.method === 'VIRTUAL_ACCOUNT')
    && (status !== 'DONE' || (payment.balanceAmount === order.amount
      && typeof payment.approvedAt === 'string' && Number.isFinite(Date.parse(payment.approvedAt)))), 502, 'PROVIDER_UNCONFIRMED');
  const hookHash = typeof payment.secret === 'string' && payment.secret ? await fingerprint(payment.secret) : null;
  if (order.method === 'VIRTUAL_ACCOUNT' && status === 'WAITING_FOR_DEPOSIT') {
    // The first confirmation contains secret. A subsequent lookup deliberately omits it.
    requireThat((hookHash || order.webhook_hash) && payment.virtualAccount, 502, 'PROVIDER_UNCONFIRMED');
  }
  if (order.webhook_hash && hookHash) requireThat(hookHash === order.webhook_hash, 502, 'PROVIDER_UNCONFIRMED');

  // Do not replay stale provider data against a concurrently updated row. A webhook can retry.
  if (order.status !== status && canChange(order.method, order.status, status)) {
    await query(`UPDATE charge_test_orders SET status=?, webhook_hash=COALESCE(webhook_hash, ?)
      WHERE id=? AND payment_key=? AND status=?`, status, hookHash, id, key, order.status).run();
  }
  const current = await byId();
  requireThat(current && current.payment_key === key, 409, 'ORDER_CLOSED');
  if (action === 'webhook' && current.status !== status && canChange(current.method,current.status,status)) {
    throw new Rejected(503, 'RETRY_EVENT');
  }
  return action === 'webhook' ? respond({ok:true}) : respond({order:receipt(current)});
}

export async function onRequest(context: Context) {
  try { return await route(context); }
  catch (err) {
    return err instanceof Rejected ? respond({error:err.code}, err.status) : respond({error:'TEMPORARY_FAILURE'}, 503);
  }
}
