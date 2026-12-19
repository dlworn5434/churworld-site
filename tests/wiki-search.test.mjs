// Run after the Astro build with node --experimental-strip-types --test tests/wiki-search.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { searchEntries } from '../src/data/wiki.ts';
import { prepareSearch, searchWiki } from '../src/lib/wikiSearch.ts';

const index = JSON.parse(readFileSync(new URL('../dist/search-index.json', import.meta.url), 'utf8'));
const docs = searchEntries.map(entry => prepareSearch(entry, index[entry.href]));
const search = value => searchWiki(docs, value);
const top = value => search(value)[0];

test('only public guides appear in the full-text index', () => {
  for (const href of Object.keys(index)) {
    assert.ok(searchEntries.some(e => e.href === href), href);
    assert.doesNotMatch(href, /admin|design-preview/);
  }
});

test('spacing, spelling variants and keyboard notation lead to the same section', () => {
  for (const [a, b] of [['마을 스킬', '마을스킬'], ['스탯 초기화', '스텟초기화'], ['프라이팬', '후라이팬'], ['Shift + F', '쉬프트 F']]) {
    assert.ok(top(a)?.id, a);
    assert.equal(top(a).entry.href, top(b).entry.href, b);
    assert.equal(top(a).id, top(b).id, b);
  }
});

test('specific sections take precedence over general lists', () => {
  for (const [query, slug, heading] of [
    ['마을 스킬', 'village-growth', '마을 스킬'],
    ['/마을 수락', 'village-members', '마을원 초대'],
    ['경작지', 'village-farming', '경작지'],
    ['/화리등록', 'troubleshooting', '화이트리스트'],
    ['낚시 가방', 'pets', '어부'],
    ['/거래소', 'marketplace', '거래소'],
    ['/탑', 'tower', '입장'],
  ]) {
    assert.ok(top(query)?.entry.href.endsWith('/' + slug), query);
    assert.ok(top(query).label.includes(heading), query);
  }
  assert.ok(search('/탑').every(r => !r.entry.href.endsWith('/riding')));
});

test('unavailable index falls back to titles and keywords', () => {
  const metadata = searchEntries.map(entry => prepareSearch(entry));
  assert.equal(searchWiki(metadata, '접속 문제 해결')[0].entry.href, '/guide/basic/troubleshooting');
  assert.equal(search('').length, searchEntries.length);
  assert.equal(search('없는검색결과123abcdef').length, 0);
});
