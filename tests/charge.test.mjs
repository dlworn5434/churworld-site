// node --experimental-strip-types --test tests/charge.test.mjs  (Node 22.13+)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import {
  DAY, HISTORY_LIMIT, canChange, credited, isAmount, newId, parseAmount,
  restoreDemo, simulate, tossRequest, validReceipt,
} from '../src/lib/charge.ts';
import { callbackData } from '../src/lib/chargeToss.ts';
import { onRequest } from '../functions/api/charge/[action].ts';

const origin = 'https://wiki.churworld.kr';
const ddl = readFileSync(new URL('../migrations/0001_charge_test.sql', import.meta.url), 'utf8');
const draft = (method = 'TRANSFER') => ({id:newId(), amount:10000, method, created:Date.now(), status:'CREATED'});
const intent = (method = 'TRANSFER') => ({method, amount:10000, nonce:newId(), agreed:true});
const confirm = order => ({orderId:order.id, amount:order.amount, paymentKey:'sandbox-' + order.id});
const transfer = order => ({
  ...confirm(order), totalAmount:order.amount, balanceAmount:order.amount, currency:'KRW',
  status:'DONE', method:'계좌이체', approvedAt:new Date().toISOString(),
});
const issued = order => ({
  ...transfer(order), method:'가상계좌', status:'WAITING_FOR_DEPOSIT',
  virtualAccount:{accountNumber:'synthetic'}, secret:newId(),
});

function harness(t) {
  // All data stays in memory. No real HTTP connections, account credentials or orders.
  const sql = new DatabaseSync(':memory:');
  t.after(() => sql.close());
  sql.exec(ddl);
  const db = {
    prepare(query) {
      const statement = sql.prepare(query);
      return {bind: (...values) => ({
        first: async () => statement.get(...values) ?? null,
        all: async () => ({results:statement.all(...values)}),
        run: async () => statement.run(...values),
      })};
    },
  };
  const env = {
    CHARGE_DB:db, CHURU_PAYMENT_MODE:'toss-test', TOSS_TEST_CLIENT_KEY:'test_ck_' + newId(),
    TOSS_TEST_SECRET_KEY:'test_sk_' + newId(), TOSS_TEST_SECURITY_KEY:randomBytes(32).toString('hex'),
  };
  const calls = [];
  const pending = [];
  const row = id => sql.prepare('SELECT * FROM charge_test_orders WHERE id=?').get(id);
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({url, init});
    const next = pending.shift();
    if (next instanceof Error) throw next;
    if (!next) return new Response(null,{status:503});
    return Response.json(next);
  });
  function signed(body, time = new Date().toISOString()) {
    const value = createHmac('sha256', env.TOSS_TEST_SECURITY_KEY).update(JSON.stringify(body) + ':' + time).digest('base64');
    return {'tosspayments-webhook-transmission-time':time,
      'tosspayments-webhook-signature':'v1:' + Buffer.alloc(32).toString('base64') + ', v1:' + value};
  }
  async function send(action, data = {}, cookie = '', options = {}) {
    const headers = {'Content-Type':'application/json; charset=utf-8', Cookie:cookie,
      ...(action === 'webhook' ? {} : {Origin:origin}), ...options.headers};
    const method = options.method ?? 'POST';
    const request = new Request((options.origin ?? origin) + '/api/charge/' + action, {
      method, headers, body:method === 'GET' ? undefined : options.raw ?? JSON.stringify(data),
    });
    const response = await onRequest({request, params:{action}, env:options.env ?? env});
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    const header = response.headers.get('set-cookie');
    const text = await response.text();
    assert.ok(!text.includes(env.TOSS_TEST_SECRET_KEY) && !text.includes(env.TOSS_TEST_SECURITY_KEY));
    assert.doesNotMatch(text, /"owner"|"webhook_hash"|"payment_key"|"paymentKey"|"secret"|"nonce"|"accountNumber"/);
    const result = JSON.parse(text);
    return {...result, http:response.status, header, cookie:header?.split(';')[0]};
  }
  const open = async (method = 'TRANSFER') => {
    const {cookie} = await send('session');
    const {order} = await send('start', intent(method), cookie);
    assert.ok(validReceipt(order));
    return {order, cookie, id:{orderId:order.id}, payload:confirm(order)};
  };
  const webhook = body => send('webhook', body, '', {headers:signed(body)});
  return {sql, env, calls, pending, row, signed, send, open, webhook};
}

test('금액은 천 원 이상 정수이고 체험 범위만 허용한다', () => {
  for (const n of [1000,1001,12345,49999]) {
    assert.equal(parseAmount(String(n)), n);
    assert.equal(parseAmount(n.toLocaleString('ko-KR')), n);
    assert.equal(isAmount(n), true);
  }
  for (const n of [0,999,50000,-12,1000.5,Infinity,NaN,null,true,'1000',{}]) assert.equal(isAmount(n), false);
  for (const s of ['','0001','01000','1,00','10,00','1e4','1.000','1000원','-2000','1,000,000','50000']) {
    assert.equal(parseAmount(s), null);
  }
});

test('모의 이체 승인, 취소, 중복 클릭에는 주문당 결과가 한 건만 남는다', () => {
  const order = draft();
  const done = simulate([], order, 'pay');
  assert.equal(credited(done[0]), order.amount);
  assert.equal(simulate(done, order, 'pay'), done);
  assert.equal(simulate(done, order, 'cancel'), done);
  const canceled = simulate([], order, 'cancel');
  assert.equal(credited(canceled[0]), 0);
  assert.equal(simulate(canceled, order, 'pay'), canceled);
  assert.throws(() => simulate([],order,'issue'));
  assert.throws(() => simulate(done,{...order,amount:5000},'pay'));
});

test('모의 가상계좌는 발급만으로 완료되지 않고 대기 중 취소할 수 있다', () => {
  const v = draft('VIRTUAL_ACCOUNT');
  assert.throws(() => simulate([],v,'pay'));
  assert.throws(() => simulate([],v,'deposit'));
  const waiting = simulate([],v,'issue');
  assert.equal(waiting[0].status,'WAITING_FOR_DEPOSIT');
  assert.equal(credited(waiting[0]),0);
  assert.equal(simulate(waiting,v,'cancel')[0].status,'CANCELED');
  const done = simulate(waiting,v,'deposit');
  assert.equal(credited(done[0]),10000);
  assert.equal(simulate(done,v,'deposit').length,1);
  assert.equal(canChange(v.method,'DONE','WAITING_FOR_DEPOSIT'), true);
  assert.equal(canChange('TRANSFER','DONE','WAITING_FOR_DEPOSIT'), false);
  assert.equal(canChange(v.method,'CANCELED','DONE'), false);
});

test('내역은 24시간 및 20건 한도와 중복, 변조, 잘못된 이전 형식을 검사한다', () => {
  const now = Date.now();
  const r = {...draft(),status:'DONE',created:now};
  const bad = [null,0,{},r,r,{...r,id:newId(),created:now-DAY},{...r,id:newId(),created:now+1},
    {...r,id:newId(),status:'toString'}, {...r,id:newId(),method:'CARD'}, {...r,id:newId(),amount:'10000'},
    {...r,id:newId(),status:'WAITING_FOR_DEPOSIT'}, {...r,id:newId(),status:'CREATED'}];
  assert.deepEqual(restoreDemo(JSON.stringify(bad), now), [r]);
  assert.deepEqual(restoreDemo('bad',now), []);
  assert.deepEqual(restoreDemo('{}',now), []);
  const many = Array.from({length:33}, () => ({...r,id:newId()}));
  assert.equal(restoreDemo(JSON.stringify(many),now).length,HISTORY_LIMIT);
});

test('토스 요청에는 테스트 주문 금액과 같은 사이트의 복귀 주소만 담는다', () => {
  for (const method of ['TRANSFER','VIRTUAL_ACCOUNT']) {
    const order = draft(method);
    const request = tossRequest(order,origin);
    assert.equal(request.orderId,order.id);
    assert.equal(request.method,method);
    assert.deepEqual(request.amount,{currency:'KRW',value:order.amount});
    assert.equal(request.successUrl,origin + '/support/charge/?mode=toss&result=success');
    assert.equal(request.failUrl,origin + '/support/charge/?mode=toss&result=fail');
    assert.equal(request.virtualAccount?.validHours,method === 'TRANSFER' ? undefined : 2);
    assert.match(request.orderName,/테스트/);
    assert.doesNotMatch(JSON.stringify(request),/customer|receipt|accountNumber|secret/i);
    const params = new URL(request.successUrl).searchParams;
    const data = confirm(order);
    for (const [key,value] of Object.entries(data)) params.set(key,value);
    assert.deepEqual(callbackData(params),data);
    for (const [key,value] of [['orderId','invalid'],['amount','1e4'],['amount','1,000'],['paymentKey','..'],
        ['result','fail'],['mode','other']]) {
      const invalid = new URLSearchParams(params);
      invalid.set(key,value);
      assert.equal(callbackData(invalid),null);
    }
    params.append('amount','10000');
    assert.equal(callbackData(params),null);
  }
});

test('운영 키, 미설정, 다른 도메인과 올바르지 않은 요청 형식을 거절한다', async t => {
  const {send,env,calls} = harness(t);
  for (const patch of [{CHARGE_DB:undefined},{CHURU_PAYMENT_MODE:'live'},{TOSS_TEST_CLIENT_KEY:'live_ck_' + newId()},
      {TOSS_TEST_SECRET_KEY:'live_sk_' + newId()}, {TOSS_TEST_CLIENT_KEY:'test_gck_' + newId()}]) {
    assert.equal((await send('session',{},'',{env:{...env,...patch}})).http,503);
  }
  assert.equal((await send('session',{},'',{env:{}})).error,'TEST_NOT_CONFIGURED');
  assert.equal((await send('session',{},'',{method:'GET'})).http,405);
  assert.equal((await send('session',{},'',{origin:'https://other.example'})).http,403);
  assert.equal((await send('start',{},'',{headers:{Origin:'https://other.example'}})).http,403);
  assert.equal((await send('session',{},'',{headers:{'Content-Type':'text/plain'}})).http,415);
  assert.equal((await send('session',{},'',{raw:'['})).http,400);
  assert.equal((await send('session',[], '')).http,400);
  assert.equal((await send('session',{pad:'x'.repeat(4200)})).http,413);
  assert.equal((await send('start',intent())).http,401);
  assert.equal(calls.length,0);
});

test('세션을 분리하며 승인 전에는 주문의 금액과 처리 상태를 서버에서 지정한다', async t => {
  const {send,env,row,calls} = harness(t);
  const a = await send('session');
  assert.equal(a.mode,'toss-test');
  assert.equal(a.clientKey,env.TOSS_TEST_CLIENT_KEY);
  assert.match(a.header,/^__Host-cwReview=[0-9a-f]{64}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=86400; Secure$/);
  const b = await send('session');
  assert.notEqual(a.cookie,b.cookie);
  for (const patch of [{amount:999},{amount:50000},{amount:1000.1},{amount:'1000'},{method:'CARD'},{nonce:'x'},{agreed:false}]) {
    assert.equal((await send('start',{...intent(),...patch},a.cookie)).http,400);
  }
  const payload = {...intent(), status:'DONE', id:newId()};
  const {order} = await send('start',payload,a.cookie);
  assert.equal(order.status,'CREATED');
  assert.notEqual(order.id,payload.id);
  assert.notEqual(row(order.id).owner, a.cookie.split('=')[1]);
  assert.deepEqual((await send('session',{},a.cookie)).orders,[order]);
  assert.deepEqual((await send('session',{},b.cookie)).orders,[]);
  for (const action of ['cancel','refresh','confirm']) assert.equal((await send(action,confirm(order),b.cookie)).http,404);
  assert.equal(calls.length,0);
});

test('주문 생성 재시도는 같은 번호를 쓰며 대량 요청은 제한한다', async t => {
  const {send,sql} = harness(t);
  const {cookie} = await send('session');
  const payload = intent();
  const [a,b] = await Promise.all([send('start',payload,cookie),send('start',payload,cookie)]);
  assert.deepEqual(a.order,b.order);
  assert.equal((await send('start',{...payload,amount:20000},cookie)).http,409);
  for (let i=0;i<9;i++) assert.equal((await send('start',intent(),cookie)).http,200);
  assert.equal((await send('start',intent(),cookie)).http,429);
  assert.deepEqual((await send('start',payload,cookie)).order,a.order);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM charge_test_orders').get().n,10);
});

test('승인 전 취소와 만료는 지급 없이 끝나며 취소된 주문은 다시 열리지 않는다', async t => {
  const {send,open,sql,row,calls} = harness(t);
  const {order,cookie,id,payload} = await open();
  assert.equal((await send('cancel',id,cookie)).order.status,'CANCELED');
  assert.equal((await send('confirm',payload,cookie)).http,409);
  assert.equal(row(order.id).payment_key,null);
  const old = await open();
  sql.prepare('UPDATE charge_test_orders SET created=? WHERE id=?').run(Date.now()-31*60000,old.order.id);
  assert.equal((await send('confirm',old.payload,old.cookie)).error,'ORDER_EXPIRED');
  assert.equal((await send('session',{},old.cookie)).orders[0].status,'EXPIRED');
  sql.prepare('UPDATE charge_test_orders SET created=? WHERE id=?').run(Date.now()-7*DAY,old.order.id);
  assert.equal((await send('refresh',old.id,old.cookie)).http,404);
  assert.ok(row(old.order.id));
  await send('session',{},cookie);
  assert.equal(row(old.order.id),undefined);
  assert.ok(row(order.id));
  assert.equal(calls.length,0);
});

test('계좌이체의 승인 금액, 멱등키, 결제 식별값 고정과 재진입을 검사한다', async t => {
  const {send,open,pending,calls} = harness(t);
  const {order,cookie,id,payload} = await open();
  for (const amount of [5000,'10000',null]) {
    assert.equal((await send('confirm',{...payload,amount},cookie)).http,409);
  }
  for (const paymentKey of ['',null,'.','..','\n','a'.repeat(201)]) {
    assert.equal((await send('confirm',{...payload,paymentKey},cookie)).http,400);
  }
  assert.equal(calls.length,0);
  pending.push(transfer(order));
  const paid = (await send('confirm',payload,cookie)).order;
  assert.equal(credited(paid),order.amount);
  assert.equal(calls[0].url,'https://api.tosspayments.com/v1/payments/confirm');
  assert.equal(calls[0].init.method,'POST');
  assert.equal(calls[0].init.redirect,'manual');
  assert.equal(calls[0].init.headers['Idempotency-Key'],order.id);
  assert.deepEqual(JSON.parse(calls[0].init.body),payload);
  assert.deepEqual((await send('confirm',payload,cookie)).order,paid);
  assert.equal((await send('confirm',{...payload,paymentKey:'other'},cookie)).http,409);
  assert.deepEqual((await send('cancel',id,cookie)).order,paid);
  const other = await open();
  assert.equal((await send('confirm',{...other.payload,paymentKey:payload.paymentKey},other.cookie)).http,409);
  assert.equal(calls.length,1);
  pending.push({...transfer(order),status:'PARTIAL_CANCELED',balanceAmount:9000});
  const partial = (await send('refresh',id,cookie)).order;
  assert.equal(partial.status,'PARTIAL_CANCELED');
  assert.equal(credited(partial),0);
  pending.push({...transfer(order),status:'CANCELED',balanceAmount:0},transfer(order));
  assert.equal((await send('refresh',id,cookie)).order.status,'CANCELED');
  assert.equal((await send('refresh',id,cookie)).order.status,'CANCELED');
});

test('병행 승인 요청과 이미 처리한 주문은 하나의 최종 내역으로 수렴한다', async t => {
  const {send,open,pending,calls} = harness(t);
  const {order,cookie,payload} = await open();
  pending.push(transfer(order),transfer(order));
  const replies = await Promise.all([send('confirm',payload,cookie),send('confirm',payload,cookie)]);
  for (const reply of replies) assert.equal(reply.order.status,'DONE');
  const records = (await send('session',{},cookie)).orders;
  assert.equal(records.length,1);
  assert.equal(credited(records[0]),order.amount);
  assert.deepEqual([...new Set(calls.map(c=>c.init.headers['Idempotency-Key']))],[order.id]);
});

test('금액, 잔액, 확인 시간, 통화, 결제수단, 주문번호 또는 결제 키가 다르면 실패한다', async t => {
  const {send,open,pending,row} = harness(t);
  for (const patch of [{totalAmount:1001},{balanceAmount:0},{approvedAt:null},{approvedAt:'unknown'},{currency:'USD'},{method:'카드'},
    {orderId:newId()},{paymentKey:'other'},{status:'SOMETHING'},{status:'WAITING_FOR_DEPOSIT'}]) {
    const {order,cookie,payload} = await open();
    pending.push({...transfer(order), ...patch});
    assert.equal((await send('confirm',payload,cookie)).http,502,JSON.stringify(patch));
    assert.equal(row(order.id).status,'CREATED');
  }
});

test('응답이 끊기면 토스에 다시 조회하고 미확인 상태를 완료로 간주하지 않는다', async t => {
  const {send,open,pending,calls,row} = harness(t);
  const {order,cookie,id,payload} = await open();
  pending.push(new Error('timeout'),new Error('timeout'));
  assert.equal((await send('confirm',payload,cookie)).http,502);
  assert.equal(row(order.id).status,'CREATED');
  assert.equal(calls[1].init.method,'GET');
  assert.equal(calls[1].url,'https://api.tosspayments.com/v1/payments/' + payload.paymentKey);
  assert.equal((await send('cancel',id,cookie)).order.status,'CREATED');
  pending.push(transfer(order));
  assert.equal((await send('refresh',id,cookie)).order.status,'DONE');
  const b = await open();
  pending.push(new Error('timeout'),transfer(b.order));
  assert.equal((await send('confirm',b.payload,b.cookie)).order.status,'DONE');
});

test('가상계좌 발급 시 최초 검증값을 보관하고 입금 대기 상태는 지급으로 처리하지 않는다', async t => {
  const {send,open,pending,row} = harness(t);
  const {order,cookie,payload,id} = await open('VIRTUAL_ACCOUNT');
  const grant = issued(order);
  pending.push(grant,{...grant,secret:null});
  const waiting = (await send('confirm',payload,cookie)).order;
  assert.equal(waiting.status,'WAITING_FOR_DEPOSIT');
  assert.equal(credited(waiting),0);
  assert.match(row(order.id).webhook_hash,/^[a-f0-9]{64}$/);
  assert.notEqual(row(order.id).webhook_hash,grant.secret);
  assert.deepEqual((await send('refresh',id,cookie)).order,waiting);
  assert.deepEqual((await send('cancel',id,cookie)).order,waiting);
  pending.push({...grant,secret:'different'});
  assert.equal((await send('refresh',id,cookie)).http,502);
  pending.push({...grant,status:'EXPIRED',secret:null});
  assert.equal((await send('refresh',id,cookie)).order.status,'EXPIRED');
});

test('입금 알림 원문 서명, 시간, 개별 검증값이 맞지 않으면 주문을 변경하지 않는다', async t => {
  const {env,send,open,pending,row,signed,webhook,calls} = harness(t);
  const {order,cookie,payload,id} = await open('VIRTUAL_ACCOUNT');
  const grant = issued(order);
  const event = {...id,secret:grant.secret,status:'DONE'};
  assert.equal((await webhook(event)).error,'RETRY_EVENT');
  pending.push(grant);
  await send('confirm',payload,cookie);
  assert.equal((await send('webhook',event)).http,403);
  assert.equal((await send('webhook',event,'',{headers:signed(event),env:{...env,TOSS_TEST_SECURITY_KEY:''}})).http,503);
  assert.equal((await send('webhook',event,'',{headers:signed(event),raw:JSON.stringify(event,null,2)})).http,403);
  assert.equal((await send('webhook',event,'',{headers:signed(event,new Date(Date.now()-301000).toISOString())})).http,403);
  assert.equal((await send('webhook',event,'',{headers:signed(event,'not-a-date')})).http,403);
  assert.equal((await webhook({...event,secret:'different'})).http,403);
  assert.equal(calls.length,1);
  assert.equal(row(order.id).status,'WAITING_FOR_DEPOSIT');
});

test('정상 서명도 토스 재조회가 필요하며 중복 알림과 입금 오류, 재입금을 처리한다', async t => {
  const {send,open,pending,row,webhook,calls} = harness(t);
  const {order,cookie,payload,id} = await open('VIRTUAL_ACCOUNT');
  const grant = issued(order);
  const waiting = {...grant,secret:null};
  const paid = {...waiting,status:'DONE'};
  const event = {...id,secret:grant.secret,status:'DONE'};
  pending.push(grant,waiting,{...paid,totalAmount:0},paid,paid,waiting,paid);
  await send('confirm',payload,cookie);
  assert.equal((await webhook(event)).ok,true);
  assert.equal(row(order.id).status,'WAITING_FOR_DEPOSIT');
  assert.equal((await webhook(event)).http,502);
  assert.equal(row(order.id).status,'WAITING_FOR_DEPOSIT');
  for (const state of ['DONE','DONE','WAITING_FOR_DEPOSIT','DONE']) {
    assert.equal((await webhook(event)).ok,true);
    assert.equal(row(order.id).status,state);
    assert.equal(credited(row(order.id)),state === 'DONE' ? 10000 : 0);
  }
  assert.equal((await send('session',{},cookie)).orders.length,1);
  assert.ok(calls.slice(1).every(c => c.init.method === 'GET'));
});

test('가상계좌 발급 응답 유실 시 같은 요청을 재사용해 검증값을 복구한다', async t => {
  const {send,open,pending,row,calls} = harness(t);
  const {order,cookie,payload} = await open('VIRTUAL_ACCOUNT');
  pending.push(new Error('timeout'),issued(order));
  assert.equal((await send('confirm',payload,cookie)).order.status,'WAITING_FOR_DEPOSIT');
  assert.equal(calls.length,2);
  assert.equal(calls[0].init.headers['Idempotency-Key'],calls[1].init.headers['Idempotency-Key']);
  assert.equal(calls[0].init.body,calls[1].init.body);
  assert.ok(row(order.id).webhook_hash);
});
