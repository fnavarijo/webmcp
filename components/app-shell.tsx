"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { useLiveQuery } from "dexie-react-hooks";
import { Menu, Plus, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { createContext, Suspense, use, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { PROJECT_NAME_MAX, EMPTY_PROGRESS, type ProjectColor } from "@/lib/domain";
import { store } from "@/lib/store";
import { ThemeSync, ThemeToggle } from "./theme";
import { ToastProvider } from "./toast";
import { WebMCP } from "./webmcp";
import {
  ColorSwatches,
  cx,
  iconButton,
  Modal,
  primaryButton,
  ProgressBar,
  projectColorVar,
  secondaryButton,
  textInput,
} from "./ui";

type Shell = {
  /** False once we know there are no projects: the welcome screen stands alone. */
  showNavigation: boolean;
  openDrawer: () => void;
  openNewProject: () => void;
};

const ShellContext = createContext<Shell | null>(null);

export function useShell(): Shell {
  const shell = use(ShellContext);
  if (!shell) throw new Error("useShell must be used inside AppShell");
  return shell;
}

export function AppShell({ children }: { children: ReactNode }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const projectCount = useLiveQuery(async () => (await store.listProjects()).length);
  const showNavigation = projectCount !== 0;

  const shell = useMemo<Shell>(
    () => ({
      showNavigation,
      openDrawer: () => setDrawerOpen(true),
      openNewProject: () => setNewProjectOpen(true),
    }),
    [showNavigation],
  );

  return (
    <ToastProvider>
      <ShellContext value={shell}>
        <ThemeSync />
        <WebMCP />
        <div className="flex h-dvh">
          {showNavigation && (
            <aside className="hidden w-64 shrink-0 border-r border-line bg-panel md:block">
              <Sidebar />
            </aside>
          )}
          <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        </div>

        <Dialog.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50 md:hidden" />
            <Dialog.Content
              aria-describedby={undefined}
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] border-r border-line bg-panel shadow-xl md:hidden"
            >
              <Dialog.Title className="sr-only">Projects</Dialog.Title>
              <Dialog.Close className={cx(iconButton, "absolute top-2.5 right-2")} aria-label="Close menu">
                <X className="size-4" aria-hidden />
              </Dialog.Close>
              <Sidebar onNavigate={() => setDrawerOpen(false)} />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <Modal open={newProjectOpen} onOpenChange={setNewProjectOpen} title="New project">
          <NewProjectForm onDone={() => setNewProjectOpen(false)} />
        </Modal>
      </ShellContext>
    </ToastProvider>
  );
}

/** The bar at the top of every page: drawer button on small screens, theme toggle on the right. */
export function TopBar({ children, actions }: { children?: ReactNode; actions?: ReactNode }) {
  const { showNavigation, openDrawer } = useShell();
  return (
    <header className="flex min-h-14 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-panel px-3 py-2 md:px-5">
      {showNavigation && (
        <button type="button" onClick={openDrawer} className={cx(iconButton, "md:hidden")} aria-label="Open projects menu">
          <Menu className="size-5" aria-hidden />
        </button>
      )}
      {children}
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
        {actions}
      </div>
    </header>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { openNewProject } = useShell();
  return (
    <nav aria-label="Projects" className="flex h-full flex-col">
      <p className="flex h-14 shrink-0 items-center px-4 text-sm font-semibold tracking-tight">Boards</p>
      <div className="min-h-0 flex-1 overflow-y-auto px-2">
        {/* The active project comes from the URL, which is unknown while prerendering. */}
        <Suspense fallback={<ProjectListSkeleton />}>
          <ProjectList onNavigate={onNavigate} />
        </Suspense>
      </div>
      <div className="shrink-0 space-y-3 border-t border-line p-3">
        <button
          type="button"
          className={cx(secondaryButton, "w-full")}
          onClick={() => {
            onNavigate?.();
            openNewProject();
          }}
        >
          <Plus className="size-4" aria-hidden />
          New project
        </button>
        <p className="px-1 text-xs leading-relaxed text-muted">
          Saved in this browser only. Clearing site data erases your boards.
        </p>
      </div>
    </nav>
  );
}

function ProjectListSkeleton() {
  return (
    <div className="space-y-2 p-2" aria-hidden>
      <div className="skeleton h-9" />
      <div className="skeleton h-9" />
      <div className="skeleton h-9" />
    </div>
  );
}

function ProjectList({ onNavigate }: { onNavigate?: () => void }) {
  const activeId = useParams<{ id?: string }>().id;
  const projects = useLiveQuery(() => store.listProjects());
  const progress = useLiveQuery(() => store.listProgress());

  if (!projects) return <ProjectListSkeleton />;

  return (
    <ul className="space-y-0.5">
      {projects.map((project) => {
        const active = project.id === activeId;
        const projectProgress = progress?.[project.id] ?? EMPTY_PROGRESS;
        return (
          <li key={project.id}>
            <Link
              href={`/projects/${project.id}`}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cx(
                "block rounded-lg px-2.5 py-2 transition-colors",
                active ? "bg-accent-soft text-accent-ink" : "text-ink hover:bg-hover",
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  className="size-2.5 shrink-0 rounded-full"
                  style={{ background: projectColorVar(project.color) }}
                  aria-hidden
                />
                <span className={cx("min-w-0 flex-1 truncate text-sm", active && "font-medium")}>{project.name}</span>
                <span className={cx("text-xs tabular-nums", !active && "text-muted")}>{projectProgress.percent}%</span>
              </span>
              <ProgressBar progress={projectProgress} color={project.color} className="mt-2 h-1" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function NewProjectForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [color, setColor] = useState<ProjectColor>("indigo");
  const valid = name.trim().length > 0;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!valid) return;
    const project = await store.createProject({ name, color });
    onDone();
    router.push(`/projects/${project.id}`);
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-4">
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">Name</span>
        <input
          autoFocus
          required
          value={name}
          maxLength={PROJECT_NAME_MAX}
          onChange={(event) => setName(event.target.value)}
          placeholder="e.g. Website redesign"
          className={textInput}
        />
      </label>
      <ColorSwatches name="new-project-color" value={color} onChange={setColor} />
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className={secondaryButton} onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className={primaryButton} disabled={!valid}>
          Create project
        </button>
      </div>
    </form>
  );
}
