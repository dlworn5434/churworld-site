import { isId, isPaymentKey, parseAmount, tossRequest, validReceipt, type Receipt } from './charge.ts';

const SDK = 'https://js.tosspayments.com/v2/standard';
const TEST_CLIENT = /^test_ck_[a-zA-Z0-9_-]{12,}$/;
type Toss = {
  ANONYMOUS: string;
  (key: string): {
    payment(config: {customerKey: string}): {requestPayment(input: ReturnType<typeof tossRequest>): Promise<unknown>};
  };
};

export class TestError extends Error {}

export function callbackData(params: URLSearchParams) {
  const required = ['mode', 'result', 'orderId', 'paymentKey', 'amount'];
  if (required.some(k => params.getAll(k).length !== 1) ||
      params.get('mode') !== 'toss' || params.get('result') !== 'success') return null;
  const orderId = params.get('orderId');
  const paymentKey = params.get('paymentKey');
  const rawAmount = params.get('amount') ?? '';
  const amount = parseAmount(rawAmount);
  if (!isId(orderId) || !isPaymentKey(paymentKey) ||
      !amount || String(amount) !== rawAmount) return null;
  return {orderId, paymentKey, amount};
}

const errors: Record<string, string> = {
  TEST_NOT_CONFIGURED: '토스 테스트 상점이 연결되기 전이에요.',
  SESSION_EXPIRED: '테스트 세션이 만료됐어요. 쿠키를 허용하고 새로고침해 주세요.',
  NOT_FOUND: '이 브라우저에서 조회할 수 있는 주문이 없어요.',
  ORDER_EXPIRED: '승인 가능 시간이 지났어요. 충전 내역에서 주문을 확인해 주세요.',
  TOO_MANY_ORDERS: '테스트 주문은 10분에 10건까지 가능해요. 잠시 후 다시 시도해 주세요.',
  PROVIDER_UNCONFIRMED: '토스에서 결과를 확인하지 못했어요. 잠시 후 충전 내역에서 다시 확인해 주세요.',
  INVALID_KEY: '아직 승인 정보를 확인할 수 없어요. 결제창에서 돌아온 브라우저를 확인해 주세요.',
};
const unavailable = '테스트 결과를 확인하지 못했어요. 잠시 후 충전 내역을 확인해 주세요.';

async function api(action: string, payload: object) {
  try {
    const res = await fetch('/api/charge/' + action, {
      method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
      mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(30000),
    });
    const data = await res.json();
    if (!res.ok) throw new TestError(Object.hasOwn(errors, data.error) ? errors[data.error] : unavailable);
    return data;
  } catch (err) {
    if (err instanceof TestError) throw err;
    throw new TestError(unavailable);
  }
}

export async function testSession(): Promise<{clientKey: string; orders: Receipt[]}> {
  const data = await api('session', {});
  if (data.mode !== 'toss-test' || typeof data.clientKey !== 'string' || !TEST_CLIENT.test(data.clientKey)
    || !Array.isArray(data.orders) || !data.orders.every(validReceipt)) throw new TestError(unavailable);
  return {clientKey: data.clientKey, orders: data.orders};
}

export async function testOrder(action: 'start'|'confirm'|'refresh'|'cancel', payload: object): Promise<Receipt> {
  const {order} = await api(action, payload);
  if (!validReceipt(order) || ('orderId' in payload && order.id !== payload.orderId)) throw new TestError(unavailable);
  return order;
}

function sdk() {
  return (window as Window & {TossPayments?: Toss}).TossPayments;
}

// Load third-party code only after the user requests a configured test checkout.
export async function openTestWindow(client: string, order: Receipt) {
  if (!TEST_CLIENT.test(client) || !validReceipt(order) || order.status !== 'CREATED') {
    throw new TestError('테스트 주문 정보를 확인해 주세요.');
  }
  try {
    if (!sdk()) await new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => { script.remove(); reject(); }, 15000);
      script.src = SDK;
      script.referrerPolicy = 'no-referrer';
      script.onload = () => { clearTimeout(timer); resolve(); };
      script.onerror = () => { clearTimeout(timer); script.remove(); reject(); };
      document.head.append(script);
    });
    const factory = sdk();
    if (!factory?.ANONYMOUS) throw new Error();
    const payment = factory(client).payment({customerKey: factory.ANONYMOUS});
    await payment.requestPayment(tossRequest(order, location.origin));
  } catch {
    throw new TestError('토스 테스트 결제창이 닫혔거나 열리지 않았어요. 충전 내역에서 상태를 확인해 주세요.');
  }
}
