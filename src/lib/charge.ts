// Only test orders are supported. These values never represent a game wallet.
export const MIN_AMOUNT = 1_000;
export const MAX_AMOUNT = 49_999; // Test guard only, not an approved merchant limit.
export const PRESETS = [1_000, 5_000, 10_000, 20_000, 30_000];
export const TEST_ACCOUNT = 'ChuruDemo';
export const DAY = 24 * 60 * 60 * 1000;
export const HISTORY_LIMIT = 20;
export const METHODS = { TRANSFER: '계좌이체', VIRTUAL_ACCOUNT: '가상계좌' } as const;
export type Method = keyof typeof METHODS;
export const STATES = {
  CREATED: '결제 준비', WAITING_FOR_DEPOSIT: '입금 대기', DONE: '완료',
  CANCELED: '취소', PARTIAL_CANCELED: '부분 취소', EXPIRED: '만료', ABORTED: '실패',
} as const;
export type State = keyof typeof STATES;
export type Receipt = {
  id: string; method: Method; amount: number; status: State; created: number;
};
export const format = (value: number) => value.toLocaleString('ko-KR');
export const isAmount = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= MIN_AMOUNT && value <= MAX_AMOUNT;
export const isMethod = (value: unknown): value is Method =>
  value === 'TRANSFER' || value === 'VIRTUAL_ACCOUNT';
export const isId = (value: unknown): value is string =>
  typeof value === 'string' && /^cw_[a-f0-9]{32}$/.test(value);
// Provider identifiers are opaque. A dot segment must never change the API path.
export const isPaymentKey = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 200
    && value !== '.' && value !== '..' && !/[\u0000-\u001f\u007f]/.test(value);
export const isState = (value: unknown): value is State =>
  typeof value === 'string' && Object.hasOwn(STATES, value);
export const newId = () => 'cw_' + crypto.randomUUID().replaceAll('-', '');
export const parseAmount = (text: string): number | null => {
  if (!/^(?:[1-9][0-9]{0,4}|[1-9][0-9]?,[0-9]{3})$/.test(text)) return null;
  const value = Number(text.replace(',', ''));
  return isAmount(value) ? value : null;
};

export function validReceipt(item: unknown): item is Receipt {
  if (!item || typeof item !== 'object') return false;
  const { id, method, amount, status, created } = item as Receipt;
  return isId(id) && isMethod(method) && isAmount(amount) && isState(status)
    && Number.isSafeInteger(created) && created > 0
    && (status !== 'WAITING_FOR_DEPOSIT' || method === 'VIRTUAL_ACCOUNT');
}

// No incrementing a balance when returning from a checkout. One order = one result.
export const credited = (item: Receipt) => item.status === 'DONE' ? item.amount : 0;

export function canChange(method: Method, from: State, to: State) {
  if (from === to) return true;
  if (from === 'DONE') return to === 'CANCELED' || to === 'PARTIAL_CANCELED'
    || (method === 'VIRTUAL_ACCOUNT' && to === 'WAITING_FOR_DEPOSIT');
  if (from === 'PARTIAL_CANCELED') return to === 'CANCELED';
  if (from !== 'CREATED' && from !== 'WAITING_FOR_DEPOSIT') return false;
  if (to === 'WAITING_FOR_DEPOSIT') return method === 'VIRTUAL_ACCOUNT';
  return ['DONE', 'CANCELED', 'ABORTED', 'EXPIRED', 'PARTIAL_CANCELED'].includes(to);
}

// The simulator stores only synthetic receipts, in this tab. It cannot call a payment endpoint.
export function restoreDemo(raw: string | null, now: number): Receipt[] {
  try {
    const items: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(items)) return [];
    const seen = new Set<string>();
    return items.filter((r): r is Receipt => {
      if (!validReceipt(r) || r.created > now || now - r.created >= DAY || seen.has(r.id)) return false;
      if (!['DONE', 'CANCELED', 'WAITING_FOR_DEPOSIT'].includes(r.status)) return false;
      seen.add(r.id);
      return true;
    }).slice(0, HISTORY_LIMIT);
  } catch { return []; }
}

export function simulate(orders: Receipt[], draft: Receipt, event: 'pay' | 'issue' | 'deposit' | 'cancel') {
  if (!validReceipt(draft)) throw new Error('잘못된 체험 주문입니다.');
  const old = orders.find(r => r.id === draft.id);
  const order = old ?? draft;
  if (old && (draft.amount !== old.amount || draft.method !== old.method)) throw new Error('주문이 달라졌습니다.');
  if (!old && (event === 'deposit' || draft.status !== 'CREATED')) throw new Error('체험 내역이 만료됐습니다.');
  if (order.status !== 'CREATED' && order.status !== 'WAITING_FOR_DEPOSIT') return orders;
  if (event === 'pay' && order.method !== 'TRANSFER') throw new Error('입금 확인이 필요합니다.');
  if (event === 'deposit' && order.status !== 'WAITING_FOR_DEPOSIT') throw new Error('입금 대기 상태가 아닙니다.');
  const status: State = event === 'cancel' ? 'CANCELED' : event === 'issue' ? 'WAITING_FOR_DEPOSIT' : 'DONE';
  if (!canChange(order.method, order.status, status)) throw new Error('선택한 결제 방법을 확인해 주세요.');
  return [{ ...order, status }, ...orders.filter(r => r.id !== order.id)].slice(0, HISTORY_LIMIT);
}

export function tossRequest(order: Receipt, origin: string) {
  const path = origin + '/support/charge/?mode=toss&result=';
  const common = {
    amount: { currency: 'KRW' as const, value: order.amount }, windowTarget: 'self' as const,
    orderId: order.id, orderName: '츄르월드 ' + format(order.amount) + '캐시 (테스트)',
    successUrl: path + 'success', failUrl: path + 'fail',
  };
  return order.method === 'VIRTUAL_ACCOUNT'
    ? { ...common, method: order.method, virtualAccount: { validHours: 2 } }
    : { ...common, method: order.method };
}
