"use client";

import { useState } from "react";
import { basicThemes } from "@/lib/profile/theme";
import { BrandMark } from "@/components/brand-mark";
import { ArrowUpRightIcon } from "@/components/ui/arrow-up-right";

export function HomeExample() {
  const [look, setLook] = useState(basicThemes[2]);
  const { background, foreground, accent } = look.theme;
  return (
    <aside
      aria-label="Interactive example page"
      className="home-enter mx-auto w-full max-w-[24rem]"
    >
      <div
        className="example-page overflow-hidden rounded-[2rem] border border-white/20 shadow-2xl"
        style={{ backgroundColor: background, color: foreground }}
      >
        <div className="example-landscape" data-theme={look.id} aria-hidden="true">
          <div className="example-sun" />
        </div>
        <div className="relative -mt-10 px-5 pb-6 text-center sm:px-7 sm:pb-8">
          <div
            style={{ backgroundColor: background }}
            className="mx-auto grid size-20 place-items-center rounded-full text-[2.4rem]"
          >
            <BrandMark />
          </div>
          <h2 className="mt-1 text-3xl font-semibold tracking-[-.06em]">linkeh.</h2>
          <p className="mt-1 text-sm opacity-80">One home for everything you share.</p>
          <div className="mt-6 grid gap-2.5">
            {[
              ["See a creator’s page", "https://mstep.link/"],
              ["About Linkeh", "/about"],
              ["Get in touch", "/contact"],
            ].map(([label, url]) => (
              <a
                key={url}
                href={url}
                className="example-link grid min-h-14 grid-cols-[1rem_1fr_1rem] items-center rounded-2xl border px-4 text-sm font-medium"
                style={{
                  borderColor: `color-mix(in srgb, ${accent} 25%,transparent)`,
                  backgroundColor: `color-mix(in srgb, ${accent} 8%, transparent)`,
                }}
              >
                <span className="col-start-2">{label}</span>
                <ArrowUpRightIcon size={16} aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
      <fieldset className="mx-auto mt-5 flex w-fit max-w-full flex-wrap justify-center gap-1 rounded-2xl border border-white/10 bg-black/40 p-1">
        <legend className="sr-only">Preview a theme</legend>
        {basicThemes.map((preset) => (
          <button
            key={preset.id}
            type="button"
            aria-pressed={look.id === preset.id}
            onClick={() => setLook(preset)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-white/70 transition-colors hover:text-white aria-pressed:bg-white/15 aria-pressed:text-white sm:px-3"
          >
            <span
              className="size-3.5 rounded-full border border-white/40"
              style={{ background: preset.theme.background }}
            />
            {preset.name}
          </button>
        ))}
      </fieldset>
    </aside>
  );
}
