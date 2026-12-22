"use client";
import React from "react";
import { useReveal } from "@/hooks/use-reveal";
import {
  FileText,
  AudioLines,
  Image as ImageIcon,
  Captions,
  Gauge,
  Download,
} from "lucide-react";

const capabilities = [
  {
    icon: FileText,
    title: "Two drafts per topic",
    desc: "Each one runs about thirty seconds, opens on a hook and closes on a call to action.",
  },
  {
    icon: AudioLines,
    title: "Four voices",
    desc: "Alpha, Sarah, Omega and Eric. One voice per project, no separate recording pass.",
  },
  {
    icon: ImageIcon,
    title: "Six visual styles",
    desc: "Realistic, Cinematic, Anime, Watercolor, Cyberpunk and GTA, applied across every scene.",
  },
  {
    icon: Captions,
    title: "Six caption looks",
    desc: "From a plain subtitle to uppercase YouTuber, burned into the render rather than overlaid later.",
  },
  {
    icon: Gauge,
    title: "Scrub before you commit",
    desc: "The full composition plays in the browser at 0.25x to 2x while it is still a draft.",
  },
  {
    icon: Download,
    title: "Vertical MP4 out",
    desc: "720 by 1280 at 30 frames a second, downloaded straight from the render.",
  },
];

export default function Features() {
  // Scroll reaches this section cold, so the content arrives instead of waiting
  // there already — one beat per row, capped so the list never dribbles in
  const sectionRef = useReveal({ stagger: 60, max: 5 });

  return (
    <section
      id="why-clipbotic"
      ref={sectionRef}
      className="scroll-mt-20 border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto grid w-full max-w-[1440px] gap-12 px-6 lg:grid-cols-[340px_1fr] lg:gap-20 lg:px-10">
        <div data-reveal>
          <h2 className="text-[28px] leading-[1.15] font-medium tracking-[-0.018em]">
            What you get back
          </h2>
          <p className="mt-3 max-w-[30rem] text-sm leading-6 text-text-secondary">
            Every part of a short, produced in one run: the words, the voice,
            the frames, the captions and the file you upload.
          </p>
        </div>

        <dl className="grid gap-x-16 sm:grid-cols-2">
          {capabilities.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                data-reveal
                className="group flex gap-4 border-b border-border py-6 first:border-t last:border-b-0 sm:last:border-b"
              >
                <span className="flex w-5 shrink-0 pt-0.5">
                  <Icon
                    className="size-4 text-text-secondary transition-colors duration-200 group-hover:text-foreground"
                    strokeWidth={1.5}
                  />
                </span>
                <div className="min-w-0">
                  <dt className="text-sm font-medium text-foreground">
                    {item.title}
                  </dt>
                  <dd className="mt-1 text-sm leading-6 text-text-secondary">
                    {item.desc}
                  </dd>
                </div>
              </div>
            );
          })}
        </dl>
      </div>
    </section>
  );
}
