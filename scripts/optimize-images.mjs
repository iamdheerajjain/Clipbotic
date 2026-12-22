/**
 * Build small, display-sized derivatives of the heavyweight art in public/.
 *
 * The source PNGs are 0.1-3 MB each and are only ever shown a few hundred
 * pixels wide, so shipping them as-is costs the optimizer CPU and the visitor
 * bandwidth on every cold cache. Output lands in public/opt/ with the same
 * base name, which keeps the originals untouched and the swap reversible:
 *
 *   node scripts/optimize-images.mjs
 */
import { mkdir, readdir, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const ROOT = path.resolve(process.cwd(), "public");
const OUT = path.join(ROOT, "opt");

/** name -> widest edge we ever render it at, and the encode quality. */
const TARGETS = [
  { file: "home/edit-bay.png", width: 1600, quality: 72 },
  { file: "cinematic.png", width: 720, quality: 80 },
  { file: "realistic.png", width: 720, quality: 80 },
  { file: "anime.png", width: 720, quality: 80 },
  { file: "watercolor.png", width: 720, quality: 80 },
  { file: "cyberpunk.jpg", width: 720, quality: 80 },
  { file: "gta.png", width: 720, quality: 80 },
];

const kb = (bytes) => `${Math.round(bytes / 1024)} KB`;

async function main() {
  await mkdir(OUT, { recursive: true });

  for (const target of TARGETS) {
    const source = path.join(ROOT, target.file);
    const relative = path.dirname(target.file);
    const base = path.basename(target.file, path.extname(target.file));

    let info;
    try {
      info = await stat(source);
    } catch {
      console.warn(`skipping missing source: ${target.file}`);
      continue;
    }

    const outDir = path.join(OUT, relative);
    await mkdir(outDir, { recursive: true });

    const outFile = path.join(outDir, `${base}.webp`);
    await sharp(source)
      .resize({ width: target.width, withoutEnlargement: true })
      .webp({ quality: target.quality, effort: 6, metadata: false })
      .toFile(outFile);

    const written = await stat(outFile);
    console.log(
      `${target.file}: ${kb(info.size)} -> ${path
        .relative(ROOT, outFile)
        .replace(/\\/g, "/")} ${kb(written.size)}`,
    );
  }

  // Anything already in opt/ that no longer has a source is stale.
  const kept = new Set(
    TARGETS.map((t) => `${path.basename(t.file, path.extname(t.file))}.webp`),
  );
  for (const dir of await readdir(OUT, { withFileTypes: true })) {
    if (!dir.isFile() || kept.has(dir.name)) continue;
    console.log(`note: ${path.join("opt", dir.name)} has no source listed`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
