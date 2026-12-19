import type { WikiEntry } from '../data/wiki';

export type Section = { id: string; heading: string; text: string; commands?: string[] };
export type SearchIndex = Record<string, Section[]>;

const aliases = [
  [/쉬프트|시프트/g, 'shift'], [/프라이팬|후라이펜|프라이펜/g, '후라이팬'],
  [/네더/g, '지옥'], [/쉐이더/g, '셰이더'], [/스텟/g, '스탯'],
  [/펫숍/g, '펫샵'], [/쿨타임/g, '재사용시간'],
] as const;

function compact(text: string) {
  let value = text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  for (const [pattern, replacement] of aliases) value = value.replace(pattern, replacement);
  return value;
}

export function prepareSearch(entry: WikiEntry & { section: string }, sections: Section[] = []) {
  return {
    entry,
    title: compact(entry.title),
    description: compact(entry.description),
    category: compact(entry.section),
    keywords: (entry.keywords ?? '').split(/\s+/).map(compact),
    sections: sections.map(({ id, heading, text, commands }) => ({
      id, label: heading, heading: compact(heading), text: compact(text),
      commands: (commands ?? []).map(compact),
    })),
  };
}

type Document = ReturnType<typeof prepareSearch>;

export function searchWiki(documents: Document[], value: string) {
  const query = compact(value);
  const words = value.trim().split(/\s+/).map(compact).filter(Boolean);
  const slash = value.trimStart().startsWith('/');
  const matches = documents.map(({ entry, title, keywords, description, sections, category }) => {
    const result = { entry, score: 0, id: '', label: '', command: 0 };
    if (!query) return result;
    let meta = title === query ? 120 : title.includes(query) ? 88 : 0;
    if (keywords.includes(query)) meta = Math.max(meta, 83);
    else if (keywords.some(k => k.includes(query))) meta = Math.max(meta, 43);
    if (description.includes(query)) meta = Math.max(meta, 52);
    if (category.includes(query)) meta = Math.max(meta, 21);
    const metadata = [title, description, ...keywords];
    const remaining = words.filter(w => !metadata.some(field => field.includes(w)));
    if (words.length > 1 && !remaining.length) meta = Math.max(meta, 50);

    let best = 0;
    for (const part of sections) {
      const exactCommand = part.commands.includes(query);
      const command = slash ? (exactCommand ? 2 : part.commands.some(cmd => cmd.startsWith(query)) ? 1 : 0) : 0;
      let score = part.heading === query ? 103 : part.heading.includes(query) ? 78 : 0;
      if (exactCommand) score = Math.max(score, slash ? 109 : 84);
      else if (command) score = Math.max(score, 91);
      if (part.text.includes(query)) score = Math.max(score, 55);
      if (words.length > 1 && remaining.every(w => part.heading.includes(w) || part.text.includes(w))) {
        const local = words.filter(w => part.heading.includes(w) || part.text.includes(w));
        if (local.length) score = Math.max(score, local.length === words.length ? 45 : 28);
      }
      if (!score) continue;
      if (part.heading.includes(query)) score += 6;
      if (command > result.command || (command === result.command && score > best)) {
        result.command = command;
        best = score;
        result.id = part.id;
        result.label = part.label;
      }
    }
    // Prefer dedicated guides to command lists and general FAQ entries.
    result.score = Math.max(meta, best) + Math.min(meta, best) * 0.36;
    if (entry.href === '/commands' && meta < 78) result.score *= 0.68;
    if (title === query || best < 35) {
      result.id = '';
      result.label = '';
    }
    return result;
  });
  // A partial command like /탑 should match /탑 시작, not incidental words like 탑승.
  const commandsOnly = slash && matches.some(r => r.command);
  return matches.filter(r => commandsOnly ? r.command > 0 : !query || r.score > 0)
    .sort((a, b) => b.command - a.command || b.score - a.score);
}
