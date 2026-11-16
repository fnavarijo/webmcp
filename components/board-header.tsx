"use client";

import * as Menu from "@radix-ui/react-dropdown-menu";
import { MoreHorizontal, Palette, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { PROJECT_NAME_MAX, type Progress, type Project } from "@/lib/domain";
import { getLastProjectId, setLastProjectId } from "@/lib/prefs";
import { ignoreNotFound, store } from "@/lib/store";
import { TopBar } from "./app-shell";
import {
  ColorSwatches,
  cx,
  dangerButton,
  iconButton,
  menuContent,
  menuItem,
  Modal,
  primaryButton,
  ProgressBar,
  projectColorVar,
  secondaryButton,
} from "./ui";

export function BoardHeader({
  project,
  progress,
  onDeletingChange,
}: {
  project: Project;
  progress: Progress;
  /** True from just before the project is deleted, so the board can stop rendering it. */
  onDeletingChange: (deleting: boolean) => void;
}) {
  const router = useRouter();
  const [renaming, setRenaming] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [choosingColor, setChoosingColor] = useState(false);
  const renameInput = useRef<HTMLInputElement>(null);
  // Set when a menu item hands focus to something else, so the closing menu
  // does not pull it back to its trigger.
  const focusAfterMenu = useRef<"rename" | "keep" | null>(null);

  // Next.js keeps this route mounted while hidden; don't come back to it with a dialog still open.
  useLayoutEffect(
    () => () => {
      setRenaming(false);
      setConfirmingDelete(false);
      setChoosingColor(false);
    },
    [],
  );

  async function deleteProject() {
    setConfirmingDelete(false);
    onDeletingChange(true);
    try {
      await store.deleteProject(project.id);
    } catch (error) {
      onDeletingChange(false);
      throw error;
    }
    if (getLastProjectId() === project.id) setLastProjectId(null);
    router.replace("/");
  }

  return (
    <TopBar
      actions={
        <Menu.Root>
          <Menu.Trigger className={iconButton} aria-label="Project actions">
            <MoreHorizontal className="size-5" aria-hidden />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content
              align="end"
              sideOffset={6}
              className={menuContent}
              onCloseAutoFocus={(event) => {
                if (focusAfterMenu.current) event.preventDefault();
                if (focusAfterMenu.current === "rename") renameInput.current?.focus();
                focusAfterMenu.current = null;
              }}
            >
              <Menu.Item
                className={menuItem}
                onSelect={() => {
                  focusAfterMenu.current = "rename";
                  setRenaming(true);
                }}
              >
                <Pencil className="size-4 text-muted" aria-hidden />
                Rename
              </Menu.Item>
              <Menu.Item
                className={menuItem}
                onSelect={() => {
                  focusAfterMenu.current = "keep";
                  setChoosingColor(true);
                }}
              >
                <Palette className="size-4 text-muted" aria-hidden />
                Change color
              </Menu.Item>
              <Menu.Separator className="my-1 h-px bg-line" />
              <Menu.Item
                className={cx(menuItem, "text-danger-ink")}
                onSelect={() => {
                  focusAfterMenu.current = "keep";
                  setConfirmingDelete(true);
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                Delete project
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      }
    >
      <span
        className="size-3 shrink-0 rounded-full"
        style={{ background: projectColorVar(project.color) }}
        aria-hidden
      />
      <div className="min-w-0 flex-1 md:flex-none">
        {renaming ? (
          <RenameField ref={renameInput} project={project} onDone={() => setRenaming(false)} />
        ) : (
          <h1 className="min-w-0">
            <button
              type="button"
              onClick={() => setRenaming(true)}
              title="Rename project"
              className="-mx-1.5 block max-w-full truncate rounded-md px-1.5 py-1 text-left text-base font-semibold hover:bg-hover md:max-w-md"
            >
              {project.name}
            </button>
          </h1>
        )}
      </div>

      {/* Wraps onto its own row on small screens. */}
      <div className="order-last flex w-full items-center gap-3 md:order-none md:ml-4 md:w-64">
        <ProgressBar progress={progress} color={project.color} className="flex-1" />
        <span className="text-sm font-medium tabular-nums">{progress.percent}%</span>
        <span className="text-xs text-muted tabular-nums">
          {progress.counts.done}/{progress.total} done
        </span>
      </div>

      <Modal open={choosingColor} onOpenChange={setChoosingColor} title="Project color">
        <div className="mt-4">
          <ColorSwatches
            name="project-color"
            value={project.color}
            onChange={(color) => store.setProjectColor(project.id, color).catch(ignoreNotFound)}
          />
        </div>
        <div className="mt-5 flex justify-end">
          <button type="button" className={primaryButton} onClick={() => setChoosingColor(false)}>
            Done
          </button>
        </div>
      </Modal>

      <Modal
        alert
        open={confirmingDelete}
        onOpenChange={setConfirmingDelete}
        title={`Delete “${project.name}”?`}
        description={
          progress.total === 0
            ? "This project will be deleted. This cannot be undone."
            : `This project and its ${progress.total} ${progress.total === 1 ? "ticket" : "tickets"} will be deleted. This cannot be undone.`
        }
      >
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className={secondaryButton} onClick={() => setConfirmingDelete(false)}>
            Cancel
          </button>
          <button type="button" className={dangerButton} onClick={deleteProject}>
            Delete project
          </button>
        </div>
      </Modal>
    </TopBar>
  );
}

function RenameField({
  ref,
  project,
  onDone,
}: {
  ref: RefObject<HTMLInputElement | null>;
  project: Project;
  onDone: () => void;
}) {
  const [name, setName] = useState(project.name);
  const cancelled = useRef(false);

  function commit() {
    const trimmed = name.trim();
    if (!cancelled.current && trimmed && trimmed !== project.name) {
      store.renameProject(project.id, trimmed).catch(ignoreNotFound);
    }
    onDone();
  }

  return (
    <input
      ref={ref}
      autoFocus
      aria-label="Project name"
      value={name}
      maxLength={PROJECT_NAME_MAX}
      onChange={(event) => setName(event.target.value)}
      onFocus={(event) => event.target.select()}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") {
          cancelled.current = true;
          event.currentTarget.blur();
        }
      }}
      className="w-full rounded-md border border-line-strong bg-card px-1.5 py-1 text-base font-semibold md:w-80"
    />
  );
}
