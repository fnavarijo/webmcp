"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  TICKET_TITLE_MAX,
  type Ticket,
} from "@/lib/domain";
import { ignoreNotFound, store } from "@/lib/store";
import { useToast } from "./toast";
import { cx, iconButton, Modal, Segmented, textInput } from "./ui";

const SAVE_DELAY_MS = 600;
const PRIORITY_OPTIONS = PRIORITIES.map((value) => ({ value, label: PRIORITY_LABELS[value] }));
const STATUS_OPTIONS = STATUSES.map((value) => ({ value, label: STATUS_LABELS[value] }));
const createdFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });

export function TicketDialog({ ticket, onClose }: { ticket: Ticket | undefined; onClose: () => void }) {
  return (
    <Modal open={ticket !== undefined} onOpenChange={(open) => !open && onClose()} title="Ticket details" hideTitle focusDialog>
      {ticket && <TicketForm key={ticket.id} ticket={ticket} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Autosaves a text field: a short while after the last keystroke, on blur, and
 * when the dialog closes.
 */
function useAutosave(save: (value: string) => void) {
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  });

  const [controls] = useState(() => {
    let pending: string | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function flush() {
      clearTimeout(timer);
      if (pending === null) return;
      const value = pending;
      pending = null;
      saveRef.current(value);
    }

    return {
      schedule(value: string) {
        pending = value;
        clearTimeout(timer);
        timer = setTimeout(flush, SAVE_DELAY_MS);
      },
      flush,
      discard() {
        clearTimeout(timer);
        pending = null;
      },
    };
  });

  useEffect(() => controls.flush, [controls]);
  return controls;
}

function TicketForm({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);
  const titleMissing = title.trim() === "";

  const titleSave = useAutosave((value) => {
    if (value.trim()) store.updateTicket(ticket.id, { title: value }).catch(ignoreNotFound);
  });
  const descriptionSave = useAutosave((value) => {
    store.updateTicket(ticket.id, { description: value }).catch(ignoreNotFound);
  });

  async function deleteTicket() {
    titleSave.discard();
    descriptionSave.discard();
    try {
      const deleted = await store.deleteTicket(ticket.id);
      toast({
        message: "Ticket deleted",
        action: { label: "Undo", run: () => store.restoreTicket(deleted).catch(ignoreNotFound) },
      });
    } catch (error) {
      // Already deleted in another tab: there is nothing left to do but close.
      ignoreNotFound(error);
    }
    onClose();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <input
            aria-label="Title"
            aria-invalid={titleMissing}
            aria-describedby={titleMissing ? "ticket-title-error" : undefined}
            value={title}
            maxLength={TICKET_TITLE_MAX}
            onChange={(event) => {
              setTitle(event.target.value);
              titleSave.schedule(event.target.value);
            }}
            onBlur={() => {
              titleSave.flush();
              // An empty title is never saved; fall back to the last saved one.
              if (titleMissing) setTitle(ticket.title);
            }}
            className={cx(textInput, "text-base font-semibold", titleMissing && "border-danger")}
          />
          {titleMissing && (
            <p id="ticket-title-error" className="mt-1 text-xs text-danger-ink">
              A title is required. Your other changes are still saved.
            </p>
          )}
        </div>
        <Dialog.Close className={iconButton} aria-label="Close">
          <X className="size-4" aria-hidden />
        </Dialog.Close>
      </div>

      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-muted">Description</span>
        <textarea
          value={description}
          rows={5}
          onChange={(event) => {
            setDescription(event.target.value);
            descriptionSave.schedule(event.target.value);
          }}
          onBlur={descriptionSave.flush}
          placeholder="Add context for this work…"
          className={cx(textInput, "resize-y")}
        />
      </label>

      <Segmented
        legend="Priority"
        name="ticket-priority"
        options={PRIORITY_OPTIONS}
        value={ticket.priority}
        onChange={(priority) => store.updateTicket(ticket.id, { priority }).catch(ignoreNotFound)}
      />

      <Segmented
        legend="Status"
        name="ticket-status"
        options={STATUS_OPTIONS}
        value={ticket.status}
        onChange={(status) => store.moveTicket(ticket.id, status).catch(ignoreNotFound)}
      />

      <div className="flex items-center justify-between border-t border-line pt-3">
        <p className="text-xs text-muted">
          Created <time dateTime={new Date(ticket.createdAt).toISOString()}>{createdFormat.format(ticket.createdAt)}</time>
          <span aria-hidden> · </span>Changes save automatically
        </p>
        <button
          type="button"
          onClick={deleteTicket}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-danger-ink hover:bg-hover"
        >
          <Trash2 className="size-4" aria-hidden />
          Delete
        </button>
      </div>
    </div>
  );
}
