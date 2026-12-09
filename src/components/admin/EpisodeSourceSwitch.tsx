export type EpisodeSource = "link" | "file";

export default function EpisodeSourceSwitch({ value, onChange, disabled }: { value: EpisodeSource; onChange: (value: EpisodeSource) => void; disabled?: boolean }) {
  return <div role="group" aria-label="Episode source" className="grid grid-cols-2 gap-1 rounded-xl border border-neutral-800 bg-neutral-950 p-1">
    {(["link", "file"] as const).map(source => <button key={source} type="button" disabled={disabled} aria-pressed={value === source} onClick={() => onChange(source)} className="min-h-11 rounded-lg text-sm text-neutral-300 aria-pressed:bg-violet-800 aria-pressed:text-white">{source === "file" ? "Direct file" : "Link"}</button>)}
  </div>;
}
