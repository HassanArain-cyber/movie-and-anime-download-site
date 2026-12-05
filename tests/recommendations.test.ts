import assert from "node:assert/strict";
import test from "node:test";
import { normalizeGenres, rankSimilarTitles } from "../src/lib/recommendations";

test("genre strings and JSON arrays normalize safely", () => {
  assert.deepEqual(normalizeGenres("Action, fantasy | action"), ["action", "fantasy"]);
  assert.deepEqual(normalizeGenres('["Action", "Comedy"]'), ["action", "comedy"]);
  assert.deepEqual(normalizeGenres(null), []);
});

test("similar titles use shared genres and categories, excluding other types/self", () => {
  const original = { id: 1, type: "anime" as const, categoryId: 7, genres: "Action, Drama", createdAt: "2024-01-01" };
  const options = [
    { id: 2, type: "anime" as const, categoryId: 7, genres: "Drama", createdAt: "2023-01-01" },
    { id: 3, type: "anime" as const, categoryId: 5, genres: "Action, Drama", createdAt: "2022-01-01" },
    { id: 4, type: "anime" as const, categoryId: 5, genres: "Comedy", createdAt: "2026-01-01" },
    { id: 5, type: "movie" as const, categoryId: 7, genres: "Action", createdAt: "2026-01-01" },
    original,
  ];
  assert.deepEqual(rankSimilarTitles(original, options).map((item) => item.id), [3, 2, 4]);
  assert.deepEqual(rankSimilarTitles(original, options, 1).map((item) => item.id), [3]);
});
