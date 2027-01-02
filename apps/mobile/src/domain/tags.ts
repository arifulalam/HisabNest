/** "Eid, office trip,eid" -> ['Eid', 'office trip']. A leading # is ignored. */
export function parseTags(text: string): string[] {
  const seen = new Map<string, string>();
  for (const part of text.split(',')) {
    const name = part.trim().replace(/^#+/, '').trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()];
}
