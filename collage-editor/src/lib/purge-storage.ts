import { dbAll, dbDelete, dbPut } from "./db";
import { isRemovedSample, stripAssets, stripAssetsFromSlide } from "./purge";
import type { Asset, Project, Slide } from "./types";

const TEMPLATES_KEY = "collage-studio:templates";

/**
 * Runs every time the app starts, before the library loads: deletes any copy of the removed sample photos from this device (the library,
 * their stored originals, the frames and cells in saved projects that showed them, and the thumbnails of those projects) and from the
 * saved-templates list. Cheap when there is nothing to do. Returns how many pictures it removed.
 */
export async function purgeRemovedSamples(): Promise<number> {
  const library = await dbAll<Asset>("assets");
  const ids = new Set(library.filter((a) => isRemovedSample(a.name)).map((a) => a.id));
  if (!ids.size) return 0;

  for (const id of ids) await Promise.all([dbDelete("assets", id), dbDelete("blobs", `${id}:original`), dbDelete("blobs", `${id}:preview`)]);

  for (const p of await dbAll<Project>("projects")) {
    const r = stripAssets(p, ids);
    if (!r.removed) continue;
    await dbPut("projects", p.id, r.project);
    await dbDelete("kv", `thumb:${p.id}`).catch(() => {}); // the old thumbnail still shows the picture
  }

  try {
    const raw = localStorage.getItem(TEMPLATES_KEY);
    if (raw) {
      const saved = JSON.parse(raw) as { slides: Slide[] }[];
      let changed = 0;
      for (const t of saved) for (const s of t.slides ?? []) changed += stripAssetsFromSlide(s, ids);
      if (changed) localStorage.setItem(TEMPLATES_KEY, JSON.stringify(saved));
    }
  } catch { /* saved templates are a nicety; a blocked or corrupt list is left alone */ }

  return ids.size;
}
