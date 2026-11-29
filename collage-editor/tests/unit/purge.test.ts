import { isRemovedSample, stripAssets } from "../../src/lib/purge";
import { makeGrid, makeMedia, makeProject } from "../../src/lib/factory";
import { newFill } from "../../src/lib/media-math";
import { DEFAULT_FORMAT } from "../../src/lib/formats";
import { cellsOf } from "../../src/lib/grid-engine";
import type { Element, GroupEl, Project } from "../../src/lib/types";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, extra?: unknown) => { c ? pass++ : fail++; if (!c || process.env.VERBOSE) console.log((c ? "PASS " : "FAIL ") + m + (c || extra === undefined ? "" : "  → " + JSON.stringify(extra))); };

// the names the old "Try your Dharamshala photos" button gave the copies it put in the library
for (const n of ["dharamshala-1.jpg", "dharamshala-9.jpg", "Dharamshala-3.JPG", " dharamshala-2.jpeg "]) ok(isRemovedSample(n), `"${n}" is a removed sample`);
for (const n of ["penguin.jpg", "sandpiper.jpg", "leaf.jpg", "IMG_0001.jpg", "my-dharamshala-trip.jpg", "dharamshala.jpg", "sample-1.jpg"]) ok(!isRemovedSample(n), `"${n}" is kept`);

const bad = new Set(["bad-a", "bad-b"]);
const p: Project = makeProject("collage", DEFAULT_FORMAT, "Test");
const sl = p.slides[0];
const frame = makeMedia("image", 300, 300, newFill("bad-a", "image"), { name: "removed frame" }, 10, 10);
const keep = makeMedia("image", 300, 300, newFill("good", "image"), { name: "kept frame" }, 400, 10);
const grid = makeGrid(undefined, 600, 600);
const cells = cellsOf(grid.tree);
cells[0].fill = newFill("bad-b", "image");
if (cells[1]) cells[1].fill = newFill("good", "image");
const group = { ...makeMedia("image", 10, 10, null), type: "group", children: [makeMedia("image", 100, 100, newFill("bad-a", "image"))] } as unknown as GroupEl;
sl.elements.push(frame, keep, grid, group);
sl.background = { type: "image", fill: newFill("bad-b", "image"), color: "#123456" };
const flat = (els: Element[]): Element[] => els.flatMap((e) => (e.type === "group" ? [e, ...flat(e.children)] : [e]));
const refs = (pr: Project) => JSON.stringify(pr).match(/"assetId":"([^"]+)"/g)?.map((m) => m.slice(11, -1)) ?? [];

const before = JSON.stringify(p);
const r = stripAssets(p, bad);
ok(JSON.stringify(p) === before, "the project passed in is left alone");
ok(r.removed === 4, "every place that showed a removed picture is counted (frame, cell, grouped frame, background)", r.removed);
ok(!refs(r.project).some((id) => bad.has(id)), "nothing in the result refers to a removed picture", refs(r.project));
ok(refs(r.project).filter((id) => id === "good").length >= 1, "pictures that were not removed stay");
const f2 = flat(r.project.slides[0].elements).find((e) => e.name === "removed frame");
ok(!!f2 && f2.type === "image" && f2.fill === null, "a frame that showed one is now empty, not deleted");
ok(r.project.slides[0].background.type === "solid" && (r.project.slides[0].background as { color: string }).color === "#123456", "a photo background becomes the plain colour behind it");
ok(flat(r.project.slides[0].elements).some((e) => e.name === "kept frame" && e.type === "image" && e.fill?.assetId === "good"), "a frame showing another picture is untouched");

const clean = stripAssets(makeProject("single", DEFAULT_FORMAT), bad);
ok(clean.removed === 0, "a project with none of them reports nothing removed");

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
