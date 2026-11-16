"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { KanbanSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { getLastProjectId } from "@/lib/prefs";
import { store } from "@/lib/store";
import { TopBar, useShell } from "./app-shell";
import { BoardSkeleton } from "./board";
import { primaryButton } from "./ui";

/** `/`: the welcome screen for a new user, otherwise a redirect to the last opened project. */
export function Home() {
  const router = useRouter();
  const { openNewProject } = useShell();
  const projects = useLiveQuery(() => store.listProjects());

  // Next.js keeps visited routes mounted while hidden, so `projects` can be
  // stale when this page is shown again. Decide where to go from a fresh read;
  // `projects` only re-triggers the decision.
  useEffect(() => {
    let cancelled = false;
    void store.listProjects().then((current) => {
      if (cancelled || current.length === 0) return;
      const lastId = getLastProjectId();
      const target = current.find((project) => project.id === lastId) ?? current[0];
      router.replace(`/projects/${target.id}`);
    });
    return () => {
      cancelled = true;
    };
  }, [projects, router]);

  if (!projects || projects.length > 0) return <BoardSkeleton />;

  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col items-center justify-center p-6 text-center">
        <span className="flex size-12 items-center justify-center rounded-xl bg-accent-soft text-accent-ink">
          <KanbanSquare className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-tight">Welcome to Boards</h1>
        <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted">
          Track each project on its own board. Add tickets, move them from Todo to Done, and see how far along you are.
        </p>
        <button type="button" onClick={openNewProject} className={`${primaryButton} mt-6`}>
          Create your first project
        </button>
        <p className="mt-6 max-w-sm text-xs leading-relaxed text-muted">
          No account needed. Everything is saved in this browser, so clearing its site data erases your boards.
        </p>
      </main>
    </>
  );
}
