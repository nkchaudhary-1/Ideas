import type { Element, GridNode, Project, Slide } from "./types";

/**
 * Hard rule: no personal pictures, and nothing fetched from the owner's Figma files, ships with or stays in the app. Older versions had a
 * "Try your Dharamshala photos" button that copied those photos into the browser's own library, so they can still be sitting on a device
 * long after the files left the repository. This is what they were called.
 */
const REMOVED_SAMPLE = /^dharamshala-\d+\.(jpe?g|png|webp)$/i;
export const isRemovedSample = (name: string) => REMOVED_SAMPLE.test(name.trim());

const emptyTree = (n: GridNode, ids: Set<string>): number => {
  if (n.kind === "cell") {
    if (n.fill?.assetId && ids.has(n.fill.assetId)) { n.fill = null; return 1; }
    return 0;
  }
  return n.children.reduce((s, c) => s + emptyTree(c, ids), 0);
};

const emptyElements = (els: Element[], ids: Set<string>): number =>
  els.reduce((s, e) => {
    if (e.type === "group") return s + emptyElements(e.children, ids);
    if (e.type === "grid") return s + emptyTree(e.tree, ids);
    if ((e.type === "image" || e.type === "video") && e.fill?.assetId && ids.has(e.fill.assetId)) { e.fill = null; return s + 1; }
    return s;
  }, 0);

/** take the given pictures out of one slide (in place): frames and cells that showed one become empty, a photo background becomes plain */
export function stripAssetsFromSlide(slide: Slide, ids: Set<string>): number {
  let n = emptyElements(slide.elements, ids);
  const bg = slide.background;
  if (bg.type === "image" && bg.fill.assetId && ids.has(bg.fill.assetId)) { slide.background = { type: "solid", color: bg.color || "#ffffff" }; n++; }
  return n;
}

/** a copy of the project with the given pictures taken out; `removed` counts the places that showed one */
export function stripAssets(project: Project, ids: Set<string>): { project: Project; removed: number } {
  const copy = structuredClone(project);
  const removed = copy.slides.reduce((s, sl) => s + stripAssetsFromSlide(sl, ids), 0);
  return { project: removed ? copy : project, removed };
}
