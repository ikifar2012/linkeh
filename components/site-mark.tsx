export function SiteMark({ label, accent }: { label: string; accent: string }) {
  return (
    <span
      aria-hidden="true"
      className="grid size-5 shrink-0 place-items-center rounded-md text-[10px] font-semibold uppercase"
      style={{
        backgroundColor: `color-mix(in srgb, ${accent} 14%, transparent)`,
        color: accent,
      }}
    >
      {label.slice(0, 1)}
    </span>
  );
}
