"use client";
import React from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import Authentication from "@/components/Authentication";
import { useAuthContext } from "@/app/providers";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useParallax } from "@/hooks/use-parallax";

/* The stills and the caption below are real product output, so the
   hero shows what the page is promising instead of decorating it. */
const reel = [
  { src: "/opt/cinematic.webp", label: "01" },
  { src: "/opt/realistic.webp", label: "02" },
  { src: "/opt/anime.webp", label: "03" },
  { src: "/opt/watercolor.webp", label: "04" },
  { src: "/opt/cyberpunk.webp", label: "05" },
];

export default function Hero() {
  const { user, loading } = useAuthContext();
  const router = useRouter();
  const reelRef = useParallax({ strength: 8 });

  return (
    <section className="relative isolate overflow-hidden bg-background">
      <Image
        src="/opt/home/edit-bay.webp"
        alt="A film light table in a dark cutting room, negatives curling under a tungsten lamp"
        fill
        priority
        sizes="100vw"
        className="object-cover object-[70%_center]"
      />
      {/* Scrim so the headline sits on the part of the scene left empty */}
      <div className="absolute inset-0 bg-gradient-to-r from-background via-background/92 to-background/45 dark:via-background/86 dark:to-background/10" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-background to-transparent" />

      <div className="relative mx-auto flex min-h-[calc(100vh-4rem)] w-full max-w-[1440px] flex-col px-6 lg:px-10">
        <div className="max-w-xl pt-20 pb-16 lg:pt-28">
          {/* Display type wants negative tracking; the sizes are set together */}
          <h1 className="motion-enter text-[38px] leading-[1.06] font-medium tracking-[-0.022em] text-foreground sm:text-[52px] lg:text-[64px]">
            Write a topic.
            <br />
            Get a finished short.
          </h1>

          <p
            className="motion-enter mt-6 max-w-[36rem] text-lg leading-7 text-text-secondary"
            style={{ animationDelay: "90ms" }}
          >
            Clipbotic takes one line of intent and returns a scripted, voiced,
            captioned 9:16 video, rendered to MP4 and ready to upload.
          </p>

          <div
            className="motion-enter mt-8 flex flex-wrap items-center gap-3"
            style={{ animationDelay: "170ms" }}
          >
            {!loading &&
              (!user ? (
                <Authentication>
                  <Button size="lg">Get started</Button>
                </Authentication>
              ) : (
                <Button size="lg" onClick={() => router.push("/dashboard")}>
                  Go to dashboard
                  <ArrowRight className="size-4" />
                </Button>
              ))}
            <a
              href="#why-clipbotic"
              className="press rounded-sm text-sm text-text-secondary underline-offset-4 hover:text-foreground hover:underline"
            >
              How it works
            </a>
          </div>
        </div>

        {/* The product view runs past the bottom edge so the page invites a scroll */}
        <div className="mt-auto flex justify-center lg:justify-end">
          <div
            ref={reelRef}
            className="motion-enter w-[320px] translate-y-16 rounded-lg border border-border bg-card p-3 shadow-float will-change-transform sm:w-[360px] lg:mb-0"
            style={{ animationDelay: "240ms" }}
          >
            <div className="flex h-9 items-center justify-between px-1">
              <span className="truncate text-sm text-foreground">
                The canals of Rome
              </span>
              <span className="inline-flex h-5 items-center gap-1.5 text-xs text-text-secondary">
                <span className="size-1.5 rounded-full bg-positive" />
                Ready
              </span>
            </div>

            <div className="relative mt-1 aspect-[9/16] w-full overflow-hidden rounded-md bg-surface-sunken">
              <Image
                src="/opt/cinematic.webp"
                alt="Frame from the generated short"
                fill
                sizes="360px"
                className="object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 flex justify-center pb-16">
                <span className="rounded-md bg-black/75 px-3 py-1.5 text-xl font-black uppercase leading-none tracking-wide text-white">
                  Built on water
                </span>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5">
              {reel.map((frame, i) => (
                <div
                  key={frame.src}
                  className={`relative h-10 flex-1 overflow-hidden rounded-sm border ${
                    i === 1 ? "border-primary" : "border-transparent"
                  }`}
                >
                  <Image
                    src={frame.src}
                    alt=""
                    fill
                    sizes="60px"
                    className="object-cover opacity-80"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between px-1 pt-2 pb-1 font-mono text-xs tabular text-text-muted">
              <span>00:00:14:06</span>
              <span>720 &times; 1280 &middot; 30 fps</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
