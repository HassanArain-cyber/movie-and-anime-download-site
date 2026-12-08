// Provider IDs come from the title's saved import metadata. Never guess a match by name.
export async function episodeArt(source?: string | null, id?: string | null): Promise<Record<string, string>> {
  const images: Record<string, string> = {};
  if (!id || !/^\d+$/.test(id) || !["tvmaze", "anilist"].includes(source || "")) return images;
  try {
    const options = { next: { revalidate: 86400 }, signal: AbortSignal.timeout(1600) };
    if (source === "tvmaze") {
      const res = await fetch(`https://api.tvmaze.com/shows/${id}/episodes`, options);
      if (res.ok) for (const ep of await res.json()) {
        if (ep.image?.medium?.startsWith("https://")) images[`${ep.season}:${ep.number}`] = ep.image.medium;
      }
    } else {
      const res = await fetch("https://graphql.anilist.co", { ...options, method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: "query($id:Int!){Media(id:$id,type:ANIME){streamingEpisodes{title thumbnail}}}", variables: { id: Number(id) } }) });
      if (res.ok) for (const ep of (await res.json()).data?.Media?.streamingEpisodes || []) {
        const number = /^Episode\s+(\d+)\s*(?:-|$)/i.exec(ep.title || "");
        if (number && ep.thumbnail?.startsWith("https://")) images[`1:${Number(number[1])}`] = ep.thumbnail;
      }
    }
  } catch { /* Missing provider artwork falls back to the library poster. */ }
  return images;
}
