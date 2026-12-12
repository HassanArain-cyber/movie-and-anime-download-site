"use client";
import { useEffect, useState } from "react";
import { standardGenres } from "@/lib/admin-taxonomy";

export default function GenreChoices({value, onChange}: {value: string; onChange: (value: string) => void}) {
  const [names, setNames] = useState(standardGenres);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/genres", {signal: controller.signal}).then(async response => {
      if (response.ok) { const data = await response.json(); if (Array.isArray(data)) setNames(data); }
    }).catch(() => {});
    return () => controller.abort();
  }, []);
  const selected = value.split(",").map(name => name.trim()).filter(Boolean);
  return <details className="mt-1 text-sm"><summary className="cursor-pointer py-2 text-purple-300">Choose genres</summary>
    <div className="flex flex-wrap gap-2">{names.map(name => {
      const matches = (entry: string) => entry.toLowerCase() === name.toLowerCase();
      const active = selected.some(matches);
      const next = (active ? selected.filter(entry => !matches(entry)) : [...selected, name]).join(", ");
      return <button type="button" key={name} aria-pressed={active} disabled={next.length > 500} onClick={() => onChange(next)} className="rounded-md border border-neutral-700 px-2 py-1 aria-pressed:bg-violet-800">{name}</button>;
    })}</div></details>;
}
