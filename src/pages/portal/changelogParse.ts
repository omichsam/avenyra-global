// Parses CHANGELOG.md (Keep a Changelog format) for the "What's new" page.

export interface ReleaseItem {
  text: string;
  children: string[];
}
export interface Release {
  version: string;
  date: string | null;
  summary: string;
  groups: { name: string; items: ReleaseItem[] }[];
}

export function parseChangelog(markdown: string): Release[] {
  const releases: Release[] = [];
  let current: Release | null = null;
  let group: Release['groups'][number] | null = null;
  for (const raw of markdown.split('\n')) {
    const line = raw.replace(/\s+$/, '');
    const heading = line.match(/^## \[([^\]]+)\](?: - (\S+))?/);
    if (heading) {
      current = { version: heading[1], date: heading[2] ?? null, summary: '', groups: [] };
      releases.push(current);
      group = null;
      continue;
    }
    if (!current || line.startsWith('[')) continue;
    const sub = line.match(/^### (.+)/);
    if (sub) {
      group = { name: sub[1], items: [] };
      current.groups.push(group);
      continue;
    }
    const nested = line.match(/^ {2,}- (.+)/);
    if (nested && group?.items.length) {
      group.items[group.items.length - 1].children.push(nested[1]);
      continue;
    }
    const item = line.match(/^- (.+)/);
    if (item && group) {
      group.items.push({ text: item[1], children: [] });
      continue;
    }
    if (line && !group && !line.startsWith('#')) current.summary += (current.summary ? ' ' : '') + line;
  }
  return releases.filter((r) => r.groups.some((g) => g.items.length) || r.version !== 'Unreleased');
}
