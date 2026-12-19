import { prepareSearch, searchWiki, type SearchIndex } from './wikiSearch';
import { searchEntries } from '../data/wiki';

let loading: Promise<SearchIndex> | undefined;
function getIndex() {
  return loading ??= fetch('/search-index.json').then(response => {
    if (!response.ok) throw new Error('Search index unavailable');
    return response.json() as Promise<SearchIndex>;
  }).catch(() => {
    loading = undefined;
    return {};
  });
}

// Bookmarked links to the old village page should still open the right section.
export async function followVillageLink() {
  if (location.pathname.replace(/\/$/, '') !== '/guide/basic/village' || !location.hash) return;
  const hash = location.hash;
  let id: string;
  try { id = decodeURIComponent(hash.slice(1)); } catch { return; }
  if (document.getElementById(id)) return;
  const index = await getIndex();
  const target = searchEntries.find(({ href }) => href.startsWith('/guide/basic/village-')
    && index[href]?.some(part => part.id === id));
  if (target && location.hash === hash) location.replace(target.href + hash);
}

export function initSearch(closeMenu: () => void) {
  const wrap = document.querySelector<HTMLElement>('[data-search-wrap]')!;
  const input = wrap.querySelector<HTMLInputElement>('[data-wiki-search]')!;
  const panel = wrap.querySelector<HTMLElement>('[data-search-results]')!;
  const list = wrap.querySelector<HTMLElement>('.search-results-list')!;
  const empty = wrap.querySelector<HTMLElement>('[data-search-empty]')!;
  const count = wrap.querySelector<HTMLElement>('[data-result-count]')!;
  const links = new Map(Array.from(list.querySelectorAll('a'), a => [a.pathname, a]));
  const prepare = (index: SearchIndex) => searchEntries.map(entry => prepareSearch(entry, index[entry.href]));
  let documents = prepare({});
  let ready = false;
  let pending = false;
  let visible: HTMLAnchorElement[] = [];
  let selected = -1;

  function select(position: number) {
    visible[selected]?.removeAttribute('aria-selected');
    selected = position;
    const link = visible[selected];
    if (!link) {
      input.removeAttribute('aria-activedescendant');
      return;
    }
    link.setAttribute('aria-selected', 'true');
    input.setAttribute('aria-activedescendant', link.id);
    link.scrollIntoView({ block: 'nearest' });
  }

  function close() {
    select(-1);
    panel.hidden = true;
    input.setAttribute('aria-expanded', 'false');
  }

  function render() {
    const matches = searchWiki(documents, input.value);
    select(-1);
    visible = matches.map(({ entry, id, label }) => {
      const link = links.get(entry.href)!;
      link.href = entry.href + (id ? '#' + id : '');
      link.querySelector('p')!.textContent = label || entry.description;
      return link;
    });
    list.replaceChildren(...visible);
    list.scrollTop = 0;
    empty.hidden = pending || visible.length !== 0;
    count.textContent = pending && input.value ? '본문 검색 중…' : visible.length + '개 문서';
    panel.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }

  function show() {
    if (!ready && !pending) {
      pending = true;
      getIndex().then(index => {
        pending = false;
        if (!Object.keys(index).length) {
          if (!panel.hidden) {
            empty.hidden = visible.length !== 0;
            count.textContent = visible.length + '개 문서 · 제목과 키워드만 검색';
          }
          return;
        }
        documents = prepare(index);
        ready = true;
        if (!panel.hidden && selected < 0 && document.activeElement === input) render();
      });
    }
    render();
  }

  function open() {
    closeMenu();
    if (document.activeElement === input) show();
    else input.focus();
  }

  input.addEventListener('focus', show);
  input.addEventListener('input', show);
  input.addEventListener('click', () => { if (panel.hidden) show(); });
  input.addEventListener('keydown', async event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (panel.hidden) show();
      if (!visible.length) return;
      const next = event.key === 'ArrowDown' ? selected + 1 : selected < 0 ? visible.length - 1 : selected - 1;
      select((next + visible.length) % visible.length);
    } else if (event.key === 'Enter' && !panel.hidden && (selected >= 0 || input.value.trim())) {
      event.preventDefault();
      if (pending && selected < 0) {
        const query = input.value;
        await getIndex();
        if (panel.hidden || input.value !== query || selected >= 0 || document.activeElement !== input) return;
      }
      visible[Math.max(0, selected)]?.click();
    }
  });
  document.querySelectorAll('[data-search-open]').forEach(button => button.addEventListener('click', open));
  list.addEventListener('click', () => { close(); input.blur(); });
  document.addEventListener('click', event => {
    if (event.target instanceof Element && !wrap.contains(event.target) && !event.target.closest('[data-search-open]')) close();
  });
  document.addEventListener('focusin', event => {
    if (event.target instanceof Node && !wrap.contains(event.target)) close();
  });
  document.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229) return;
    const target = event.target;
    if (event.key === '/' && !event.altKey && !event.metaKey && !event.ctrlKey
      && !(target instanceof HTMLElement && (target.isContentEditable || target.matches('input, textarea, select')))) {
      event.preventDefault();
      open();
    }
    if (event.key === 'Escape') {
      if (!panel.hidden) {
        event.preventDefault();
        close();
        input.blur();
      }
      closeMenu();
    }
  });
}
