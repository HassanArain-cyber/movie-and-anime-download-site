"use client";

import { Children, useEffect, useState, type ReactNode } from "react";

type Season = { id: number; number: number; name: string | null; episodeIds: number[]; range: string };

export default function SeasonPicker({ seasons, children }: { seasons: Season[]; children: ReactNode }) {
  const [active, setActive] = useState(seasons[0]?.id);
  useEffect(() => {
    const sync = () => {
      const match = /^#episode-(\d+)$/.exec(location.hash);
      const season = match && seasons.find((item) => item.episodeIds.includes(Number(match[1])));
      if (season) setActive(season.id);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [seasons]);
  return <>
    <div role="group" aria-label="Choose season" className="flex gap-2 overflow-x-auto pb-2">
      {seasons.map((season) => <button key={season.id} type="button" aria-pressed={active === season.id}
        aria-controls={`season-panel-${season.id}`} onClick={() => setActive(season.id)}
        className="shrink-0 rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2.5 text-sm text-neutral-300 aria-pressed:border-purple-400 aria-pressed:bg-violet-950 aria-pressed:text-white">
        Season {season.number}{season.name && ` · ${season.name}`}{season.range && ` · ${season.range}`} ({season.episodeIds.length})
      </button>)}
    </div>
    {Children.map(children, (child, index) => <div id={`season-panel-${seasons[index].id}`} hidden={active !== seasons[index].id}>{child}</div>)}
  </>;
}
