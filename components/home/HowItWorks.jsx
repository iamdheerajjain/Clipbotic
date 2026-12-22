"use client";
import React from "react";
import { useReveal } from "@/hooks/use-reveal";

const steps = [
  {
    step: "01",
    title: "Write the topic",
    desc: "One line is enough. Clipbotic returns two drafts of about thirty seconds and you keep one.",
  },
  {
    step: "02",
    title: "Choose the look",
    desc: "A voice, a visual style and a caption style. Scenes, images and subtitles follow from those three.",
  },
  {
    step: "03",
    title: "Scrub, then export",
    desc: "Play the composition in the browser at up to 2x, and download the rendered MP4 when it reads right.",
  },
];

export default function HowItWorks() {
  const sectionRef = useReveal({ stagger: 90, max: 3 });

  return (
    <section
      id="how-it-works"
      ref={sectionRef}
      className="scroll-mt-20 border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto w-full max-w-[1440px] px-6 lg:px-10">
        <div data-reveal>
          <h2 className="text-[28px] leading-[1.15] font-medium tracking-[-0.018em] text-foreground">
            How it works
          </h2>
          <p className="mt-3 max-w-[34rem] text-sm leading-6 text-text-secondary">
            Three screens in the dashboard: the topic, the studio, the render.
          </p>
        </div>

        <ol className="mt-12 grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-3">
          {steps.map((s) => (
            <li
              key={s.step}
              data-reveal
              className="group bg-card p-6 transition-colors duration-200 hover:bg-surface-raised"
            >
              <span className="font-mono text-xs tabular text-text-muted transition-colors duration-200 group-hover:text-primary">
                {s.step}
              </span>
              <h3 className="mt-4 text-sm font-medium text-foreground">
                {s.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-text-secondary">
                {s.desc}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
