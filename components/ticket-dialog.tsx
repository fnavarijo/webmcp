"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type SubmitEvent } from "react";
import {
  PRIORITIES,
  PRIORITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  TICKET_TITLE_MAX,
  type Priority,
  type Status,
  type Ticket,
} from "@/lib/domain";
import { ignoreNotFound, store } from "@/lib/store";
import { useToast } from "./toast";
import { cx, iconButton, Modal, secondaryButton, textInput } from "./ui";

const SAVE_DELAY_MS = 600;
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

  /** Saves every field at once: when the user clicks Save, or an agent submits the form. */
  async function saveForm(data: FormData) {
    titleSave.discard();
    descriptionSave.discard();
    let saved = await store.updateTicket(ticket.id, {
      title: String(data.get("title")),
      description: String(data.get("description")),
      priority: data.get("priority") as Priority,
    });
    const status = data.get("status") as Status;
    if (status !== saved.status) saved = await store.moveTicket(ticket.id, status);
    setTitle(saved.title);
    setDescription(saved.description);
    return `Saved ticket "${saved.title}" with ${saved.priority} priority in ${STATUS_LABELS[saved.status]}.`;
  }

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const saving = saveForm(new FormData(event.currentTarget));
    // WebMCP declarative API: hand the result back to the agent that submitted the form.
    // if (event.nativeEvent.agentInvoked && event.nativeEvent.respondWith) {
    //   event.nativeEvent.respondWith(saving);
    //   return;
    // }
    saving.catch((error: unknown) => toast({ message: error instanceof Error ? error.message : "Could not save." }));
  }

  return (
    <form
      // toolname="editTicketTool"
      // tooldescription="Edit the ticket that is open: its title, description, priority, and status."
      onSubmit={submit}
      className="space-y-4"
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <input
            type="text"
            name="title"
            required
            // toolparamdescription="The ticket's title. Cannot be empty."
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
          name="description"
          // toolparamdescription="Longer details about the work."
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

      {/* Uncontrolled, so React never overwrites a value the user or an agent picked; saved on submit. */}
      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">Priority</span>
          <select
            name="priority"
            required
            // toolparamdescription="How urgent the ticket is."
            defaultValue={ticket.priority}
            className={textInput}
          >
            {PRIORITIES.map((priority) => (
              <option key={priority} value={priority}>
                {PRIORITY_LABELS[priority]}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-muted">Status</span>
          <select
            name="status"
            required
            // toolparamdescription="Which board column the ticket is in."
            defaultValue={ticket.status}
            className={textInput}
          >
            {STATUSES.map((status) => (
              <option key={status} value={status}>
                {STATUS_LABELS[status]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-xs text-muted">
          Created <time dateTime={new Date(ticket.createdAt).toISOString()}>{createdFormat.format(ticket.createdAt)}</time>
          <span aria-hidden> · </span>Priority and status save when you click Save
        </p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={deleteTicket}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-danger-ink hover:bg-hover"
          >
            <Trash2 className="size-4" aria-hidden />
            Delete
          </button>
          <button type="submit" className={secondaryButton}>
            Save
          </button>
        </div>
      </div>
    </form>
  );
}
