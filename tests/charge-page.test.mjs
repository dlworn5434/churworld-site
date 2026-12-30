// Check the static Astro output after npm run build.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'parse5';
import { PRESETS, TEST_ACCOUNT, METHODS, MAX_AMOUNT, MIN_AMOUNT, format } from '../src/lib/charge.ts';
import { searchEntries } from '../src/data/wiki.ts';
import { prepareSearch, searchWiki } from '../src/lib/wikiSearch.ts';

const read = name => readFileSync(new URL('../dist/' + name, import.meta.url), 'utf8');
const html = read('support/charge/index.html');
const all = [];
function collect(node) {
  if (node.tagName) all.push({tag:node.tagName, ...Object.fromEntries(node.attrs.map(a => [a.name,a.value]))});
  for (const child of node.childNodes ?? []) collect(child);
}
collect(parse(html));
const items = tag => all.filter(a => a.tag === tag);
const byId = id => all.find(a => a.id === id);
const ids = all.map(a => a.id).filter(Boolean);

test('충전 페이지는 위키 검색과 후원 안내 화면에서 찾을 수 있다', () => {
  const index = JSON.parse(read('search-index.json'));
  const docs = searchEntries.map(e=>prepareSearch(e,index[e.href]));
  for (const term of ['캐시 충전','가상계좌','충전 내역']) {
    assert.equal(searchWiki(docs, term)[0]?.entry.href, '/support/charge',term);
  }
  assert.match(read('support/index.html'),/href="\/support\/charge\/"/);
});

test('기본 화면은 자바스크립트가 없어도 체험 전용이며 개인 정보를 입력받지 않는다', () => {
  assert.match(html,/체험 모드/);
  assert.ok(html.includes(TEST_ACCOUNT));
  assert.ok(html.includes(format(MAX_AMOUNT)) && html.includes(format(MIN_AMOUNT)));
  assert.match(html,/실제 출금이나 게임 내 캐시 지급 없이/);
  assert.match(html,/무작위/);
  assert.match(html,/10%/);
  assert.deepEqual(items('input').map(i=>i.type),['text','radio','radio','checkbox']);
  assert.equal(byId('custom').inputmode,'numeric');
  assert.equal(byId('submit-charge').disabled,'');
  assert.equal(byId('agree').checked,undefined);
  assert.deepEqual(all.filter(a=>'data-amount' in a).map(a=>Number(a['data-amount'])),PRESETS);
  assert.deepEqual(items('input').filter(i=>i.name==='method').map(i=>i.value),Object.keys(METHODS));
  assert.ok(!items('form').some(f=>f.action));
});

test('충전 모듈과 모바일 스타일이 빌드에 포함되며 외부 결제 코드를 미리 로드하지 않는다', () => {
  assert.equal(ids.length,new Set(ids).size);
  for (const item of all) {
    for (const key of ['aria-controls','aria-describedby','aria-labelledby']) {
      if (item[key]) for (const id of item[key].split(' ')) assert.ok(byId(id),id);
    }
  }
  assert.equal(items('script').length,1);
  const script = items('script')[0];
  assert.match(script.src,/^\/_astro\/[\w.-]+\.js$/);
  assert.equal(script.type,'module');
  const bundle = read(script.src.slice(1));
  assert.ok(bundle.includes('sessionStorage'));
  assert.ok(!/TOSS_TEST_SECRET_KEY|TOSS_TEST_SECURITY_KEY|api\.tosspayments\.com/.test(bundle+html));
  assert.equal(items('style').length,1);
  assert.match(html,/\.checkout\{/);
  assert.match(html,/@media[^{]*max-width:\s*800px/);
  assert.ok(byId('sheet') && byId('refund') && byId('privacy'));
  assert.equal(items('meta').find(m=>m.name==='referrer')?.content,'no-referrer');
});

test('일반 위키는 정적으로 서비스하고 충전 API 경로만 함수로 보낸다', () => {
  const routes = JSON.parse(read('_routes.json'));
  assert.deepEqual(routes,{version:1,include:['/api/charge/*'],exclude:[]});
  const headers = read('_headers');
  assert.ok(headers.includes('/support/charge/*') && headers.includes('Referrer-Policy: no-referrer'));
  assert.ok(headers.includes("frame-ancestors 'none'") && headers.includes("script-src 'self'"));
});
