import { ArrowUpRightIcon } from "@/components/ui/arrow-up-right";

export function HomeExample() {
  return (
    <figure className="home-enter mx-auto w-full min-w-0 max-w-[390px]">
      <div className="overflow-hidden rounded-[2rem] border border-white/20 bg-black shadow-2xl shadow-black/50">
        <iframe
          title="Matheson Steplock’s live Linkeh page on mstep.link"
          src="https://mstep.link/?preview=home"
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          referrerPolicy="no-referrer"
          loading="lazy"
          className="block h-[clamp(30rem,68svh,43rem)] w-full border-0"
        />
      </div>
      <figcaption className="mt-2 flex items-center justify-between gap-3 px-3 text-sm text-white/65">
        Live creator page
        <a
          href="https://mstep.link/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 font-medium text-white hover:underline"
        >
          mstep.link <ArrowUpRightIcon size={16} aria-hidden="true" />
        </a>
      </figcaption>
    </figure>
  );
}
