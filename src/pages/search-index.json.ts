import type { APIRoute, MarkdownInstance } from 'astro';
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5';
import { searchEntries } from '../data/wiki';
import type { Section, SearchIndex } from '../lib/wikiSearch';

type Node = DefaultTreeAdapterMap['childNode'];

// Read the same headings and IDs that Astro renders, including duplicate headings.
function sections(html: string): Section[] {
  const result: Section[] = [];
  let current: Section = { id: '', heading: '', text: '' };
  result.push(current);

  function visit(node: Node) {
    if ('value' in node) {
      current.text += node.value;
      return;
    }
    if (!('tagName' in node) || ['script', 'style', 'svg'].includes(node.tagName)) return;
    if (/^h[2-4]$/.test(node.tagName)) {
      const id = node.attrs.find(a => a.name === 'id')?.value ?? '';
      current = { id, heading: '', text: '' };
      result.push(current);
      node.childNodes.forEach(visit);
      current.heading = current.text.trim();
      current.text = '';
      return;
    }
    if (node.tagName === 'code') {
      const command = node.childNodes.map(n => 'value' in n ? n.value : '').join('');
      if (command.startsWith('/')) (current.commands ??= []).push(command.split(/[<\[]/)[0].trim());
    }
    node.childNodes.forEach(visit);
    if (['br', 'li', 'p', 'th', 'td'].includes(node.tagName)) current.text += ' ';
  }

  parseFragment(html).childNodes.forEach(visit);
  for (const part of result) part.text = part.text.replace(/\s+/g, ' ').trim();
  return result.filter(part => part.heading || part.text);
}

export const GET: APIRoute = async () => {
  const files = import.meta.glob<MarkdownInstance<Record<string, string>>>([
    './**/*.md', '!./design-preview/**', '!./admin/**',
  ]);
  const index: SearchIndex = {};
  // Only pages listed in the public navigation can enter the index.
  for (const { href } of searchEntries) {
    const load = files['.' + href + '.md'];
    if (!load) continue;
    const doc = await load();
    index[href] = sections(await doc.compiledContent());
  }
  return Response.json(index);
};
