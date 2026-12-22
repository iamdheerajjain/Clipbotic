"use client";
import React from "react";
import Wordmark from "@/components/Wordmark";

const links = [
  { href: "#why-clipbotic", label: "What you get back" },
  { href: "#how-it-works", label: "How it works" },
  { href: "/dashboard", label: "Dashboard" },
];

export default function Footer() {
  return (
    <footer className="border-t border-border py-12">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-6 px-6 sm:flex-row sm:items-center sm:justify-between lg:px-10">
        <Wordmark size="sm" />

        <nav className="flex flex-wrap items-center gap-6">
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="press hit-pad rounded-sm text-sm text-text-secondary hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <p className="font-mono text-xs tabular text-text-muted">
          &copy; {new Date().getFullYear()} Clipbotic
        </p>
      </div>
    </footer>
  );
}
