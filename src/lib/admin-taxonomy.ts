import type { Category } from "./types";

export const standardGenres = ["Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror", "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"];

export function importedCategory(genres: string, categories: Category[]) {
  const names = genres.split(",").map(name => name.trim()).filter(Boolean);
  for (const name of names) {
    const match = categories.find(category => category.name.toLowerCase() === name.toLowerCase());
    if (match) return String(match.id);
  }
  return names.length ? "new:" + names[0] : "";
}

export async function resolveCategory(value: string) {
  if (!value.startsWith("new:")) return value ? Number(value) : null;
  const response = await fetch("/api/categories", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: value.slice(4), ensure: true }) });
  const result = await response.json();
  if (!response.ok || !Number.isInteger(result.id)) throw new Error(result.error || "Could not save category.");
  return result.id as number;
}
