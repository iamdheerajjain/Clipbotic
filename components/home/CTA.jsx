"use client";
import React from "react";
import { Button } from "@/components/ui/button";
import Authentication from "@/components/Authentication";
import { useReveal } from "@/hooks/use-reveal";

export default function CTA() {
  const sectionRef = useReveal({ stagger: 90, max: 2 });

  return (
    <section ref={sectionRef} className="border-t border-border py-20 md:py-28">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-8 px-6 lg:flex-row lg:items-end lg:justify-between lg:px-10">
        <div data-reveal>
          <h2 className="max-w-[22ch] text-[28px] leading-[1.12] font-medium tracking-[-0.02em] text-foreground md:text-[36px]">
            Start the first one from a topic you already have
          </h2>
          <p className="mt-4 max-w-[38rem] text-sm leading-6 text-text-secondary">
            Sign in with Google, type a topic, and two drafts come back before
            you pick a voice, a style and a caption look.
          </p>
        </div>

        <div data-reveal>
          <Authentication>
            <Button size="lg" className="shrink-0">
              Continue with Google
            </Button>
          </Authentication>
        </div>
      </div>
    </section>
  );
}
