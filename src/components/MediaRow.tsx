import type { Media } from "@/lib/types";
import MediaCard from "./MediaCard";
import QuickPreviewHost from "./QuickPreviewHost";

export default function MediaRow({
  title, eyebrow, items, href, label,
}: {
  title: string; eyebrow: string; items: Media[];
  href?: string; label?: string;
}) {
  if (!items.length) return null;
  return (
    <section className="space-y-3" aria-label={label || title}>
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="vault-eyebrow">{eyebrow}</p>
          <h2 className="mt-1 text-lg font-bold text-white sm:text-xl">{title}</h2>
        </div>
        {href && <a href={href} className="shrink-0 text-xs font-semibold text-purple-300 hover:text-white">View all →</a>}
      </div>
      <QuickPreviewHost>
        <div className="vault-media-row -mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-3 [scrollbar-width:thin] sm:gap-4">
          {items.map((item) => <div className="w-[38%] min-w-[125px] max-w-[184px] shrink-0 snap-start sm:w-[23%]" key={item.id}><MediaCard item={item} /></div>)}
        </div>
      </QuickPreviewHost>
    </section>
  );
}
