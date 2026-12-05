// Drizzle's varchar media.type is a string; the recommendation helper
// preserves the incoming row type and compares it to the validated current item.
type SimilarMedia = {
  id: number;
  type: string;
  categoryId: number | null;
  genres?: string | null;
  createdAt?: Date | string | null;
};

/** Genre metadata may be a comma-list or a JSON array on older titles. */
export function normalizeGenres(input: string | null | undefined): string[] {
  if (!input) return [];
  let values: string[];
  try {
    const parsed: unknown = JSON.parse(input);
    values = Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : [input];
  } catch {
    values = [input];
  }
  return [...new Set(values.flatMap((value) => value.split(/[,|;]/))
    .map((value) => value.trim().toLocaleLowerCase("en"))
    .filter(Boolean))];
}

/** Similarity is grounded in local category and shared genre metadata. */
export function rankSimilarTitles<T extends SimilarMedia>(
  item: SimilarMedia,
  candidates: T[],
  limit = 10,
): T[] {
  const genres = new Set(normalizeGenres(item.genres));
  return candidates
    .filter((candidate) => candidate.id !== item.id && candidate.type === item.type)
    .map((candidate) => {
      const commonGenres = normalizeGenres(candidate.genres)
        .filter((genre) => genres.has(genre)).length;
      const sharedCategory = item.categoryId !== null &&
        candidate.categoryId === item.categoryId;
      return { candidate, score: commonGenres * 4 + (sharedCategory ? 3 : 0) };
    })
    .sort((a, b) => b.score - a.score ||
      (new Date(b.candidate.createdAt ?? 0).getTime() -
        new Date(a.candidate.createdAt ?? 0).getTime()) ||
      b.candidate.id - a.candidate.id)
    .slice(0, Math.max(0, limit))
    .map(({ candidate }) => candidate);
}
