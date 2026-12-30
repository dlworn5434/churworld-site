import {
  DAY, HISTORY_LIMIT, MAX_AMOUNT, METHODS, MIN_AMOUNT, STATES, TEST_ACCOUNT, credited, format, isMethod,
  newId, parseAmount, restoreDemo, simulate, type Method, type Receipt,
} from './charge';
import { TestError, callbackData, openTestWindow, testOrder, testSession } from './chargeToss';

const params = new URLSearchParams(location.search);
const toss = params.get('mode') === 'toss';
const result = params.get('result');
const callback = callbackData(params);
if (result !== null || params.has('paymentKey') || params.has('orderId')) {
  history.replaceState(null, '', location.pathname + (toss ? '?mode=toss' : ''));
}
const storageKey = 'cw:charge:review:1';
const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const create = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', className = '') => {
  const item = document.createElement(tag);
  item.className = className;
  item.textContent = text;
  return item;
};
const form = el<HTMLFormElement>('checkout');
const custom = el<HTMLInputElement>('custom');
const agree = el<HTMLInputElement>('agree');
const submit = el<HTMLButtonElement>('submit-charge');
const openHistory = el<HTMLButtonElement>('open-history');
const sheet = el<HTMLDialogElement>('sheet');
const content = el('dialog-content');
const actions = el('dialog-actions');
const close = el<HTMLButtonElement>('close');
const presets = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-amount]'));
const direct = el<HTMLButtonElement>('choose-custom');
const alertBox = el('alert');
const dialogMessage = el('dialog-message');
const date = new Intl.DateTimeFormat('ko-KR', {month:'long', day:'numeric', hour:'2-digit', minute:'2-digit'});
let selected = 10000;
let useCustom = false;
let busy = false;
let ready = !toss;
let storage = true;
let orders: Receipt[] = [];
let client = '';
let intent: Receipt | null = null;

function amount() { return useCustom ? parseAmount(custom.value.trim()) : selected; }
function method(): Method {
  const value = form.querySelector<HTMLInputElement>('input[name=method]:checked')?.value;
  return isMethod(value) ? value : 'TRANSFER';
}
function render() {
  const value = amount();
  const price = value ? format(value) : '—';
  const invalid = useCustom && !value && custom.value.length > 0;
  custom.setAttribute('aria-invalid', String(invalid));
  el('input-error').textContent = invalid
    ? format(MIN_AMOUNT) + '원부터 ' + format(MAX_AMOUNT) + '원까지 1원 단위로 입력해 주세요.' : '';
  el('cash').textContent = price;
  el('amount').textContent = price;
  el('selected-method').textContent = METHODS[method()];
  el('submit-text').textContent = busy ? '확인 중…' : !ready ? '토스 테스트 준비 중'
    : (value ? price + '원 ' : '') + (toss ? '테스트 결제하기' : '충전 체험하기');
  submit.disabled = !ready || busy || !value || !agree.checked;
  openHistory.disabled = !ready || busy;
  agree.disabled = busy || !ready;
  for (const id of ['amount-field', 'methods']) el<HTMLFieldSetElement>(id).disabled = busy || !ready;
  for (const button of actions.querySelectorAll('button')) button.disabled = busy;
  close.disabled = busy;
  form.setAttribute('aria-busy', String(busy));
}
function select(value: number | null) {
  useCustom = value === null;
  if (value !== null) selected = value;
  for (const button of presets) button.setAttribute('aria-pressed', String(Number(button.dataset.amount) === value));
  direct.setAttribute('aria-pressed', String(useCustom));
  direct.setAttribute('aria-expanded', String(useCustom));
  el('custom-area').hidden = !useCustom;
  if (useCustom) custom.focus();
  render();
}

function showError(message: string, offerDemo = false) {
  const target = sheet.open ? dialogMessage : alertBox;
  target.hidden = false;
  target.textContent = message + ' ';
  if (offerDemo) {
    const back = create('a', '체험 모드로 돌아가기');
    back.href = '/support/charge/';
    target.append(back);
  }
  target.scrollIntoView({block:'nearest'});
}
async function run(fn: () => Promise<void>) {
  if (busy) return;
  busy = true;
  dialogMessage.hidden = alertBox.hidden = true;
  render();
  try { await fn(); }
  catch (err) {
    showError(err instanceof TestError ? err.message : '처리할 수 없는 주문이에요. 충전 내역을 확인해 주세요.', toss && !ready);
  } finally {
    busy = false;
    render();
  }
}

function loadDemo() {
  try { orders = restoreDemo(sessionStorage.getItem(storageKey), Date.now()); }
  catch { storage = false; }
}
function saveDemo() {
  if (!storage) return;
  try {
    if (orders.length) sessionStorage.setItem(storageKey, JSON.stringify(orders));
    else sessionStorage.removeItem(storageKey);
  } catch { storage = false; }
}
function remember(order: Receipt) {
  orders = [order, ...orders.filter(o => o.id !== order.id)].slice(0, HISTORY_LIMIT);
}
function showSheet(title: string) {
  content.replaceChildren();
  actions.replaceChildren();
  dialogMessage.hidden = true;
  el('dialog-title').textContent = title;
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  el('dialog-title').focus({preventScroll:true});
}
function button(title: string, fn: () => void, secondary = false) {
  const control = create('button', title, secondary ? 'secondary' : 'primary');
  control.type = 'button';
  control.addEventListener('click', fn);
  actions.append(control);
}
function details(order: Receipt, initial = false) {
  const lines = create('dl');
  function row(label: string, value: string, className = '') {
    const line = create('div', '', className);
    line.append(create('dt', label), create('dd', value));
    lines.append(line);
  }
  row('체험 계정', TEST_ACCOUNT);
  row('결제 방법', METHODS[order.method]);
  row('결제 금액', format(order.amount) + '원');
  if (!initial) {
    row('처리 상태', STATES[order.status]);
    row('체험 캐시', format(credited(order)) + '캐시');
    row('주문 시각', date.format(order.created));
    row('주문번호', order.id, 'order-line');
  }
  content.append(lines);
}

function demoAction(order: Receipt, event: 'pay'|'issue'|'deposit'|'cancel') {
  void run(async () => {
    const now = Date.now();
    orders = restoreDemo(JSON.stringify(orders), now);
    if (now - order.created >= DAY) throw new TestError('이 주문은 체험 시간이 끝났어요.');
    orders = simulate(orders, order, event);
    saveDemo();
    agree.checked = false;
    const saved = orders.find(r => r.id === order.id);
    if (saved) showOrder(saved);
  });
}
function reconcile(order: Receipt, action: 'refresh'|'cancel') {
  void run(async () => {
    const updated = await testOrder(action, {orderId: order.id});
    remember(updated);
    showOrder(updated);
    if (updated.status === order.status) showError(action === 'cancel'
      ? '이미 승인 요청이 진행된 주문이에요. 상태를 다시 확인해 주세요.' : '확인한 처리 상태가 이전과 같아요.');
  });
}

function showOrder(order: Receipt) {
  const waiting = order.status === 'WAITING_FOR_DEPOSIT';
  const done = order.status === 'DONE';
  const status = done ? (toss ? '테스트 결제 완료' : '충전 체험 완료') : STATES[order.status];
  showSheet(status);
  if (done) content.append(create('p', format(order.amount) + '캐시', 'dialog-amount'));
  const info = waiting ? (toss
    ? '가상계좌가 발급됐어요. 실제 송금은 하지 마세요. 운영자가 토스 개발자센터에서 테스트 입금을 처리한 뒤 상태를 확인해 주세요.'
    : '가상계좌 발급을 체험했어요. 아직 입금 대기 중이에요. 아래에서 입금 확인까지 체험할 수 있어요.')
    : order.status === 'CREATED'
    ? '결제 승인이 확인되지 않았어요. 결제창을 닫았다면 승인 요청 전의 주문을 취소할 수 있어요.'
    : '테스트 결과예요. 실제 출금이나 게임 내 캐시 지급은 없어요.';
  content.append(create('p', info));
  details(order);
  if (waiting && !toss) {
    button('주문 취소', () => demoAction(order, 'cancel'), true);
    button('입금 완료 체험', () => demoAction(order, 'deposit'));
  } else if (toss && (waiting || order.status === 'CREATED' || done || order.status === 'PARTIAL_CANCELED')) {
    if (order.status === 'CREATED') button('주문 취소', () => reconcile(order, 'cancel'), true);
    else button('목록', showHistory, true);
    button('상태 다시 확인', () => reconcile(order, 'refresh'));
  } else {
    button('충전 내역', showHistory, true);
    button('확인', () => sheet.close());
  }
}
function showHistory() {
  if (!toss) {
    orders = restoreDemo(JSON.stringify(orders), Date.now());
    saveDemo();
  }
  showSheet(toss ? '토스 테스트 내역' : '충전 체험 내역');
  content.append(create('p', toss ? '이 브라우저의 최근 테스트 주문입니다. 입금 대기 건은 주문을 눌러 다시 확인할 수 있어요.'
    : storage ? '이 탭에서 최근 24시간 동안 체험한 주문을 최대 20건까지 볼 수 있어요.'
    : '브라우저 저장이 제한되어 새로고침하면 내역이 사라져요.'));
  if (!orders.length) content.append(create('p', '아직 주문한 내역이 없어요.', 'empty'));
  else {
    const list = create('div', '', 'record-list');
    for (const order of orders) {
      const line = create('button', '', 'record');
      line.type = 'button';
      const label = create('span');
      label.append(create('strong', format(order.amount) + '원'), create('small', METHODS[order.method] + ' · ' + date.format(order.created)));
      const tag = create('span', STATES[order.status], 'status');
      tag.dataset.state = order.status;
      line.append(label, tag);
      line.addEventListener('click', () => showOrder(order));
      list.append(line);
    }
    content.append(list);
    if (!toss) button('내역 지우기', () => {
      showSheet('체험 내역을 모두 지울까요?');
      content.append(create('p', '이 탭에 저장된 체험 주문을 삭제해요. 지운 내역은 복구할 수 없어요.'));
      button('돌아가기', showHistory, true);
      button('모두 지우기', () => { orders = []; saveDemo(); showHistory(); });
    }, true);
  }
  button('닫기', () => sheet.close());
}


async function connect() {
  const session = await testSession();
  client = session.clientKey;
  orders = session.orders;
  ready = true;
  el('mode-info').textContent = '토스 테스트 상점에 연결됐어요. 실제 송금이나 게임 캐시 지급은 없어요.';
}
async function pay(order: Receipt) {
  if (!toss) {
    const transfer = order.method === 'TRANSFER';
    showSheet('충전 내용 확인');
    content.append(create('p', format(order.amount) + '캐시', 'dialog-amount'));
    content.append(create('p', transfer ? '이체 승인 과정을 체험해요. 실제로 돈이 빠져나가지 않아요.'
      : '가상계좌 발급 후 입금 확인까지 두 단계로 체험해요. 실제로 송금하지 마세요.'));
    details(order, true);
    button('취소', () => demoAction(order, 'cancel'), true);
    button(transfer ? '이체 승인 체험' : '계좌 발급 체험', () => demoAction(order, transfer ? 'pay' : 'issue'));
    return;
  }
  if (!client) throw new TestError('토스 테스트 상점을 확인해 주세요.');
  const {amount, method} = order;
  // Keep the nonce when an order creation request times out.
  if (!intent || intent.amount !== amount || intent.method !== method || Date.now() - intent.created >= 600000) intent = order;
  const started = await testOrder('start', {nonce:intent.id, amount, method, agreed:agree.checked});
  if (started.status !== 'CREATED' || started.method !== method || started.amount !== amount) {
    throw new TestError('주문 금액 또는 결제 방법을 확인할 수 없어요.');
  }
  intent = null;
  agree.checked = false;
  remember(started);
  await openTestWindow(client, started);
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const value = amount();
  if (busy || !value || !ready || !agree.checked) return;
  void run(() => pay({id:newId(), method:method(), amount:value, created:Date.now(), status:'CREATED'}));
});
for (const preset of presets) preset.addEventListener('click', () => select(Number(preset.dataset.amount)));
direct.addEventListener('click', () => select(null));
custom.addEventListener('input', render);
form.addEventListener('change', render);
close.addEventListener('click', () => sheet.close());
sheet.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
openHistory.addEventListener('click', () => {
  void run(async () => {
    if (toss) await connect();
    showHistory();
  });
});

function expand(hash: string) {
  if (!['#refund', '#privacy', '#items', '#benefits'].includes(hash)) return;
  const section = el<HTMLDetailsElement>(hash.slice(1));
  section.open = true;
  section.scrollIntoView({block:'start'});
}
for (const link of document.querySelectorAll<HTMLAnchorElement>('.policies a')) {
  link.addEventListener('click', () => expand(link.hash));
}
window.addEventListener('hashchange', () => expand(location.hash));
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  agree.checked = false;
  busy = false;
  if (toss) void run(connect);
  else { loadDemo(); render(); }
});
agree.checked = false;
select(selected);
expand(location.hash);

if (toss) {
  document.title = '캐시 충전 테스트 | 츄르월드';
  el('mode').textContent = '토스 테스트';
  el('mode-info').textContent = '테스트 상점 연결을 확인하고 있어요. 실제 송금은 하지 마세요.';
  void run(async () => {
    try { await connect(); }
    catch (err) {
      el('mode-info').textContent = '테스트 상점에 연결할 수 없어 결제를 시작할 수 없어요.';
      throw err;
    }
    if (result === null) return;
    if (result === 'fail') {
      showError('테스트 결제창이 닫혔거나 결제가 완료되지 않았어요. 충전 내역에서 주문을 확인해 주세요.');
      return;
    }
    if (!callback) throw new TestError('테스트 승인 정보를 확인할 수 없어요.');
    const order = await testOrder('confirm', callback);
    remember(order);
    showOrder(order);
  });
} else {
  loadDemo();
  saveDemo();
  if (result !== null) showError('이 페이지는 체험 전용이에요. 결제 결과는 처리되지 않았어요.');
}
