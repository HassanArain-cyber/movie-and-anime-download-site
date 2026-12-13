// Use explicit names only. Telegram message IDs and quality numbers are not episodes.
export function episodeTag(name: string) {
  const match = /(?:^|[^a-z0-9])s(?:eason)?[ ._-]*(\d{1,3})(?:[ ._-]*e(?:p(?:isode)?)?[ ._-]*|[ ._-]+)(\d{1,6})(?![a-z0-9])/i.exec(name);
  if (match) return { season: Number(match[1]), episode: Number(match[2]) };
  const ep = /(?:^|[^a-z0-9])e(?:p(?:isode)?)?[ ._:#-]*(\d{1,6})(?![a-z0-9])/i.exec(name)
    ?? /^(\d{1,6})(?=$|[\s._:-])/.exec(name);
  return ep ? { season: null, episode: Number(ep[1]) } : null;
}

export function orderLinks<T extends { label?: string | null }>(links: T[]) {
  const tagged = links.map(link => ({ link, tag: episodeTag(link.label?.trim() ?? "") }));
  if (!tagged.some(row => row.tag)) return links;
  return tagged.sort((a, b) => {
    if (!a.tag || !b.tag) return Number(!a.tag) - Number(!b.tag);
    return (a.tag.season ?? 0) - (b.tag.season ?? 0) || a.tag.episode - b.tag.episode;
  }).map(row => row.link);
}

export function parseEpisodePaste(text: string, season: number) {
  if (text.length > 250_000) throw new Error("Paste a smaller batch.");
  const lines = text.trim().split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 500) throw new Error("Paste 1–500 numbered links.");
  const rows = new Map<number, string>();
  for (const [index, line] of lines.entries()) {
    const match = /^(.+?)\s+((?:https?:\/\/|tg:\/\/|magnet:\?)\S+)$/i.exec(line);
    const tag = match && !/\d\s*[-–]\s*\d/.test(match[1].replace(/\bs(?:eason)?\s*\d+\s*-\s*/i, "")) && episodeTag(match[1]);
    if (!match || !tag || !tag.episode || /:\/\/|magnet:\?/i.test(match[1])) {
      throw new Error("Line " + (index + 1) + " needs an episode number and one link.");
    }
    if (tag.season !== null && tag.season !== season) throw new Error("Line " + (index + 1) + " belongs to Season " + tag.season + ".");
    if (rows.has(tag.episode)) throw new Error("Duplicate episode " + tag.episode + ".");
    rows.set(tag.episode, match[2]);
  }
  return rows;
}
