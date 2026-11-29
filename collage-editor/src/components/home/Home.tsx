"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Copy, LayoutGrid, Moon, SlidersHorizontal, Sun, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { projectSummary } from "@/lib/formats";
import { agoLabel } from "@/lib/util";
import type { ProjectMeta } from "@/lib/types";
import { Button, IconButton } from "@/components/ui/controls";
import Logo from "@/components/ui/Logo";
import Toast from "@/components/ui/Toast";
import { TemplateThumb } from "@/components/panels/TemplatesPanel";
import { TEMPLATES, type Template } from "@/lib/templates";
import { startFromTemplate } from "@/lib/workflows";

/** the first template of each kind of design, so the carousel opens with variety instead of twelve near-identical cards */
function featuredTemplates(): Template[] {
  const seen = new Set<string>(), out: Template[] = [];
  for (const t of TEMPLATES) { const k = t.categories[0] ?? t.id; if (!seen.has(k)) { seen.add(k); out.push(t); } }
  for (const t of TEMPLATES) if (out.length < 14 && !out.includes(t)) out.push(t);
  return out.slice(0, 14);
}

/** one template in the carousel: a real preview, its name, and one tap to start a project from it */
function TemplateCard({ t }: { t: Template }) {
  const slides = useMemo(() => t.build(), [t]);
  const kind = slides.length > 1 ? `${slides.length} slides` : t.kind === "story" ? "Story" : t.kind === "collage" ? "Collage" : "Post";
  return (
    <li className="w-[152px] shrink-0 snap-start sm:w-[184px]">
      <button type="button" onClick={() => startFromTemplate(t)} data-testid="home-template" aria-label={`Start from the ${t.name} template`}
        className="group block w-full text-left transition active:scale-[0.99]">
        <span className="block overflow-hidden rounded-in-12 ring-1 ring-line/70 transition group-hover:ring-ink/30"><TemplateThumb t={t} slide={slides[0]} /></span>
        <span className="mt-3 block space-y-1 px-1">
          <span className="block truncate text-sm font-semibold" title={t.name}>{t.name}</span>
          <span className="block truncate text-xs text-mute">{kind}</span>
        </span>
      </button>
    </li>
  );
}

/** a row of templates you can swipe or step through, each one starting a project on a tap */
function TemplateCarousel() {
  const rail = useRef<HTMLUListElement>(null);
  const list = useMemo(featuredTemplates, []);
  const step = (dir: 1 | -1) => { const el = rail.current; if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" }); };
  return (
    <section aria-labelledby="home-templates-title" className="space-y-4" data-testid="home-templates">
      <div className="flex h-9 items-center justify-between gap-3">
        <h2 id="home-templates-title" className="text-base font-extrabold tracking-tight">Start from a template</h2>
        <div className="flex gap-1 coarse:hidden">
          <IconButton icon={<ChevronLeft size={16} />} label="Previous templates" onClick={() => step(-1)} testId="home-templates-prev" />
          <IconButton icon={<ChevronRight size={16} />} label="Next templates" onClick={() => step(1)} testId="home-templates-next" />
        </div>
      </div>
      <ul ref={rail} className="no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 pb-1 sm:-mx-8 sm:scroll-px-8 sm:px-8" data-testid="home-template-rail">
        {list.map((t) => <TemplateCard key={t.id} t={t} />)}
      </ul>
    </section>
  );
}

function ProjectCard({ p }: { p: ProjectMeta }) {
  const st = useStore.getState;
  const [confirm, setConfirm] = useState(false);
  const summary = projectSummary(p);
  return (
    <li className="flex flex-col rounded-card bg-panel p-3 ring-1 ring-line/70" data-testid="home-project-card">
      <button type="button" onClick={() => void st().openProject(p.id)} data-testid="home-project" aria-label={`Open ${p.name}`}
        className="flex h-[232px] w-full flex-col rounded-in-12 text-left transition active:scale-[0.99]">
        <span className="flex h-40 shrink-0 items-center justify-center overflow-hidden rounded-in-12 bg-stage">
          {p.thumb ? <img src={p.thumb} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-faint">{p.size}</span>}
        </span>
        <span className="mt-3 block space-y-1 px-1">
          <span className="block truncate text-sm font-semibold" title={p.name}>{p.name}</span>
          <span className="block truncate text-xs text-mute" title={summary}>{summary}</span>
          <span className="block truncate text-2xs text-faint">Edited {agoLabel(p.updatedAt)}</span>
        </span>
      </button>
      <div className="mt-1 flex min-h-12 flex-wrap items-center justify-end gap-1">
        {confirm ? (
          <>
            <Button variant="danger" onClick={() => { void st().deleteProject(p.id); setConfirm(false); }} testId="home-delete-confirm">Delete for good?</Button>
            <IconButton icon={<X size={14} />} label="Keep project" onClick={() => setConfirm(false)} />
          </>
        ) : (
          <>
            <IconButton icon={<Copy size={14} />} label="Duplicate project" onClick={() => void st().duplicateProject(p.id)} testId="home-duplicate" />
            <IconButton icon={<Trash2 size={14} />} label="Delete project" onClick={() => setConfirm(true)} testId="home-delete" className="hover:!bg-red-500/15 hover:!text-red-500" />
          </>
        )}
      </div>
    </li>
  );
}

/** The front page: start something new, or open a saved project. The editor only opens once one of those is chosen. */
export default function Home() {
  const projects = useStore((s) => s.projects);
  const dark = useStore((s) => s.ui.theme === "dark");
  useEffect(() => { void useStore.getState().refreshProjects(); }, []);

  return (
    <div className="relative h-[100dvh] bg-bg text-ink">
      <div className="h-full overflow-y-auto" data-testid="home">
        <div className="mx-auto flex w-full max-w-[1120px] flex-col gap-10 px-4 pb-[max(4rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-8">
          <header className="flex min-h-12 items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-pill text-pillink"><Logo size={22} /></span>
              <span className="truncate text-sm font-extrabold tracking-tight max-[420px]:hidden">Collage Studio</span>
            </div>
            <div className="flex shrink-0 items-center gap-2" role="group" aria-label="Start something new">
              <Button variant="primary" onClick={() => useStore.getState().openNewProject("collage")} testId="home-create" className="whitespace-nowrap"><LayoutGrid size={15} /> Create</Button>
              <Button onClick={() => useStore.getState().openNewProject("edit")} testId="home-edit" className="whitespace-nowrap" title="Edit photos & videos">
                <SlidersHorizontal size={15} /> <span className="sm:hidden">Edit</span><span className="max-sm:hidden">Edit photos & videos</span>
              </Button>
              <IconButton icon={dark ? <Sun size={16} /> : <Moon size={16} />} label={dark ? "Light theme" : "Dark theme"} onClick={() => useStore.getState().setTheme(dark ? "light" : "dark")} testId="home-theme" />
            </div>
          </header>

          <section className="space-y-2">
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">What do you want to make?</h1>
            <p className="text-sm leading-6 text-mute">Pick a template, start from scratch with Create, or open a saved project.</p>
          </section>

          <TemplateCarousel />

          <section aria-labelledby="home-projects-title" className="space-y-4">
            <div className="flex items-baseline gap-3">
              <h2 id="home-projects-title" className="text-base font-extrabold tracking-tight">Your projects</h2>
              {projects.length > 0 && <span className="text-xs text-mute" data-testid="home-count">{projects.length}</span>}
            </div>
            {projects.length === 0 ? (
              <p className="rounded-card border-2 border-dotted border-faint/60 px-8 py-10 text-center text-xs leading-6 text-mute" data-testid="home-empty">
                Nothing here yet. Everything you make is saved on this device and shows up here.
              </p>
            ) : (
              <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 md:grid-cols-3 xl:grid-cols-4" data-testid="home-projects">
                {projects.map((p) => <ProjectCard key={p.id} p={p} />)}
              </ul>
            )}
          </section>
        </div>
      </div>
      <Toast />
    </div>
  );
}
