import { cn } from "@/lib/utils";

/**
 * The choices the creation flow offers, in one file so the picker, the filter
 * on the videos list and the preview cannot drift apart from each other.
 */

export const VIDEO_STYLES = [
  { name: "Realistic", image: "/opt/realistic.webp" },
  { name: "Cinematic", image: "/opt/cinematic.webp" },
  { name: "Anime", image: "/opt/anime.webp" },
  { name: "Watercolor", image: "/opt/watercolor.webp" },
  { name: "Cyberpunk", image: "/opt/cyberpunk.webp" },
  { name: "GTA", image: "/opt/gta.webp" },
];

// Built once at module scope instead of scanning the list on every render.
const STYLE_IMAGES = new Map(
  VIDEO_STYLES.map((style) => [style.name, style.image]),
);

export const styleImage = (name) => STYLE_IMAGES.get(name) || null;

/**
 * These are the caption looks the render actually burns in, mirrored from
 * app/(main)/_components/RemotionComposition.jsx. They stay loud on purpose:
 * they show the product's output, not decoration. `frame` is the size used
 * inside the preview, `swatch` the smaller one in the picker.
 */
const CAPTION_LOOKS = [
  {
    name: "YouTuber",
    frame: "text-3xl",
    swatch: "text-2xl",
    look: "font-black uppercase tracking-wider drop-shadow-lg rounded-xl border border-red-500/30 bg-gradient-to-r from-red-500/20 to-orange-500/20 text-red-500",
  },
  {
    name: "Supreme",
    frame: "text-4xl",
    swatch: "text-3xl",
    look: "font-bold italic tracking-wide drop-shadow-2xl rounded-lg border-2 border-white/50 bg-gradient-to-r from-purple-600 to-pink-600 text-white",
  },
  {
    name: "Neon",
    frame: "text-3xl",
    swatch: "text-2xl",
    look: "font-extrabold uppercase tracking-widest drop-shadow-[0_0_20px_rgba(34,211,238,0.8)] rounded-lg border border-cyan-400/60 bg-black/80 text-cyan-400",
  },
  {
    name: "Glitch",
    frame: "text-3xl",
    swatch: "text-2xl",
    look: "font-mono font-bold tracking-tight drop-shadow-[2px_2px_0px_rgba(34,197,94,0.8)] rounded-md border-2 border-green-400/70 bg-black/90 text-green-400",
  },
  {
    name: "Fire",
    frame: "text-4xl",
    swatch: "text-3xl",
    look: "font-black uppercase tracking-wide drop-shadow-[0_0_15px_rgba(249,115,22,0.6)] rounded-xl border border-orange-400/50 bg-gradient-to-r from-orange-500/30 to-red-500/30 text-orange-500",
  },
  {
    name: "Futuristic",
    frame: "text-3xl",
    swatch: "text-2xl",
    look: "font-light uppercase tracking-[0.2em] drop-shadow-[0_0_10px_rgba(59,130,246,0.5)] rounded-full border border-blue-400/40 bg-gradient-to-r from-blue-500/20 to-indigo-500/20 text-blue-400",
  },
];

export const CAPTION_STYLES = CAPTION_LOOKS.map(({ name }) => name);

const CAPTION_LOOKS_BY_NAME = new Map(
  CAPTION_LOOKS.map((look) => [look.name, look]),
);

// The joined class string is stable per look, so it is computed once and reused.
const captionClassCache = new Map();

export function captionClasses(name, scale = "frame") {
  const key = `${name}|${scale}`;
  const cached = captionClassCache.get(key);
  if (cached !== undefined) return cached;

  const entry = CAPTION_LOOKS_BY_NAME.get(name);
  const value = entry
    ? cn(
        entry[scale] || entry.frame,
        entry.look,
        scale === "frame" ? "px-5 py-3" : "px-4 py-2",
      )
    : "";

  captionClassCache.set(key, value);
  return value;
}
