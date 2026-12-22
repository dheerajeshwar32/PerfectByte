/** Allocate in input order, independent of parallel encoder completion. */
export function archiveNames(names: string[]): string[] {
  const flat = names.map(name => name.replace(/[/\\]/g, '_').normalize('NFC'));
  const reserved = new Set(flat.map(name => name.toLowerCase()));
  const used = new Set<string>();
  return flat.map(name => {
    const dot = name.lastIndexOf('.');
    const base = dot > 0 ? name.slice(0, dot) : name;
    const ext = dot > 0 ? name.slice(dot) : '';
    let candidate = name;
    if (used.has(name.toLowerCase())) {
      let i = 2;
      do {
        candidate = base + ' (' + i++ + ')' + ext;
      } while (reserved.has(candidate.toLowerCase()) || used.has(candidate.toLowerCase()));
    }
    used.add(candidate.toLowerCase());
    return candidate;
  });
}
