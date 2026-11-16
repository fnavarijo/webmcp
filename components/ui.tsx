"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Check } from "lucide-react";
import { useRef, type ReactNode } from "react";
import {
  PRIORITY_LABELS,
  PROJECT_COLORS,
  type Priority,
  type Progress,
  type ProjectColor,
} from "@/lib/domain";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

const buttonBase =
  "inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors disabled:opacity-50";
export const primaryButton = `${buttonBase} bg-accent text-white hover:bg-accent-hover`;
export const secondaryButton = `${buttonBase} border border-line text-ink hover:bg-hover`;
export const dangerButton = `${buttonBase} bg-danger text-white hover:bg-danger-hover`;
export const iconButton =
  "inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted transition-colors hover:bg-hover hover:text-ink";
export const textInput =
  "w-full rounded-lg border border-line-strong bg-card px-3 py-2 text-sm text-ink placeholder:text-muted";
export const menuContent =
  "z-50 min-w-44 rounded-lg border border-line bg-panel p-1 text-sm text-ink shadow-lg";
export const menuItem =
  "flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 outline-none select-none data-[highlighted]:bg-hover";

export const projectColorVar = (color: ProjectColor) => `var(--project-${color})`;

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  hideTitle = false,
  alert = false,
  focusDialog = false,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  hideTitle?: boolean;
  /** Use for confirmations of destructive actions. */
  alert?: boolean;
  /**
   * Focus the dialog itself on open instead of its first field. Focusing a
   * text field selects its content, so a stray keystroke would overwrite it.
   */
  focusDialog?: boolean;
  children: ReactNode;
}) {
  const content = useRef<HTMLDivElement>(null);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-slate-950/50" />
        <Dialog.Content
          ref={content}
          onOpenAutoFocus={(event) => {
            if (!focusDialog) return;
            event.preventDefault();
            content.current?.focus();
          }}
          // Spread conditionally: an explicit `role={undefined}` would erase Radix's own role="dialog".
          {...(alert ? { role: "alertdialog" } : {})}
          // Radix asks for an explicit `undefined` when there is no description.
          {...(description ? {} : { "aria-describedby": undefined })}
          className="fixed top-1/2 left-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border border-line bg-panel p-5 shadow-xl outline-none"
        >
          <Dialog.Title className={hideTitle ? "sr-only" : "text-base font-semibold"}>{title}</Dialog.Title>
          {description && <Dialog.Description className="mt-1 text-sm text-muted">{description}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function ProgressBar({
  progress,
  color,
  className,
}: {
  progress: Progress;
  color: ProjectColor;
  className?: string;
}) {
  return (
    <div
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={progress.percent}
      aria-valuetext={`${progress.percent}%, ${progress.counts.done} of ${progress.total} tickets done`}
      className={cx("h-1.5 overflow-hidden rounded-full bg-hover", className)}
    >
      <div
        className="h-full rounded-full transition-[width] duration-300"
        style={{ width: `${progress.percent}%`, background: projectColorVar(color) }}
      />
    </div>
  );
}

export function PriorityChip({ priority }: { priority: Priority }) {
  return (
    <span
      className="inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium"
      style={{ background: `var(--priority-${priority}-bg)`, color: `var(--priority-${priority}-ink)` }}
    >
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

/** A radio group rendered as buttons. Native radios keep it keyboard accessible. */
export function Segmented<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-xs font-medium text-muted">{legend}</legend>
      <div className="flex gap-1 rounded-lg bg-column p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex-1 rounded-md px-2 py-1 text-center text-sm text-muted has-checked:bg-card has-checked:font-medium has-checked:text-ink has-checked:shadow-sm has-focus-visible:outline-2 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ColorSwatches({
  name,
  value,
  onChange,
}: {
  name: string;
  value: ProjectColor;
  onChange: (color: ProjectColor) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-xs font-medium text-muted">Color</legend>
      <div className="flex flex-wrap gap-2.5">
        {PROJECT_COLORS.map((color) => (
          <label
            key={color}
            title={color}
            className="flex size-8 items-center justify-center rounded-full text-slate-950 ring-offset-2 ring-offset-panel has-checked:ring-2 has-checked:ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring"
            style={{ background: projectColorVar(color) }}
          >
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              aria-label={color}
              checked={color === value}
              onChange={() => onChange(color)}
            />
            <Check className="hidden size-4 peer-checked:block" strokeWidth={3} aria-hidden />
          </label>
        ))}
      </div>
    </fieldset>
  );
}
