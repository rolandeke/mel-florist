/**
 * Deterministic, non-destructive image preparation.
 *   pnpm images:prepare
 * Reads originals from "mels reference images/" and AI-generated sources from
 * assets/illustrative/, writes optimised WebP derivatives to public/images/.
 * Missing sources are reported and skipped; nothing is ever written to the
 * source folders.
 */
import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { jobs } from "./manifest";

const root = process.cwd();
const REF_DIR = path.join(root, "mels reference images");
const ILL_DIR = path.join(root, "assets", "illustrative");
const OUT_DIR = path.join(root, "public", "images");

async function run(): Promise<void> {
  let done = 0;
  const skipped: string[] = [];
  for (const job of jobs) {
    const src = path.join(job.kind === "reference" ? REF_DIR : ILL_DIR, job.source);
    if (!existsSync(src)) {
      skipped.push(`${job.source} → ${job.out}`);
      continue;
    }
    const out = path.join(OUT_DIR, `${job.out}.webp`);
    await mkdir(path.dirname(out), { recursive: true });
    let img = sharp(src).rotate();
    if (job.kind === "reference") {
      // Crop first (in source coordinates), then rotate the cropped buffer:
      // chaining both on one pipeline would rotate before extracting.
      const cropped = await sharp(src).extract(job.crop).toBuffer();
      img = sharp(cropped);
      if (job.rotate) img = sharp(await img.rotate(job.rotate).toBuffer());
      img = img.resize({ width: job.width });
    } else if (job.aspect) {
      const meta = await sharp(src).metadata();
      const w = meta.width ?? job.width;
      const h = meta.height ?? job.width;
      const targetH = Math.round(Math.min(h, w / job.aspect));
      const targetW = Math.round(targetH * job.aspect);
      img = img
        .resize({
          width: targetW,
          height: targetH,
          fit: "cover",
          position: job.position ?? "centre",
        })
        .resize({ width: Math.min(job.width, targetW) });
    } else {
      img = img.resize({ width: job.width, withoutEnlargement: true });
    }
    await img.webp({ quality: 82, effort: 5 }).toFile(out);
    done += 1;
  }
  // Index of available derivatives so seeds and components can fall back
  // gracefully when an illustrative source has not been supplied yet.
  const available = jobs
    .filter((j) => existsSync(path.join(OUT_DIR, `${j.out}.webp`)))
    .map((j) => ({
      path: `/images/${j.out}.webp`,
      illustrative: j.kind === "illustrative" && existsSync(path.join(ILL_DIR, j.source)),
    }));
  const index: Record<string, { illustrative: boolean }> = {};
  for (const a of available)
    index[a.path] = { illustrative: a.illustrative || (index[a.path]?.illustrative ?? false) };
  await writeFile(
    path.join(root, "src", "data", "image-index.json"),
    JSON.stringify(index, null, 2) + "\n",
  );
  console.log(`Prepared ${done} image(s) into public/images.`);
  if (skipped.length > 0) {
    console.log(`Skipped ${skipped.length} (source not found):\n  ${skipped.join("\n  ")}`);
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
