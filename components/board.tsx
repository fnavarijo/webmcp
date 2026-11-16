"use client";

import {
  closestCenter,
  closestCorners,
  DndContext,
  DragOverlay,
  KeyboardCode,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  rectIntersection,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { useLiveQuery } from "dexie-react-hooks";
import { AlignLeft, ArrowRightLeft, Plus } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type SyntheticEvent } from "react";
import {
  EMPTY_PROGRESS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  STATUSES,
  TICKET_TITLE_MAX,
  type Project,
  type Status,
  type Ticket,
} from "@/lib/domain";
import { setLastProjectId } from "@/lib/prefs";
import { ignoreNotFound, store } from "@/lib/store";
import { TopBar } from "./app-shell";
import { BoardHeader } from "./board-header";
import { TicketDialog } from "./ticket-dialog";
import { cx, menuContent, menuItem, primaryButton, PriorityChip, textInput } from "./ui";

/* ---------------------------------------------------------------- route */

export function BoardRoute() {
  const { id } = useParams<{ id: string }>();
  // Keyed so one project's state never shows under another project's URL.
  return <BoardLoader key={id} id={id} />;
}

function BoardLoader({ id }: { id: string }) {
  // `null` means "looked and found nothing"; `undefined` means still loading.
  const project = useLiveQuery(async () => (await store.getProject(id)) ?? null, [id]);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (project) setLastProjectId(project.id);
  }, [project]);

  // Next.js keeps this route mounted while hidden. Clear the flag on the way
  // out so that coming back to a deleted project shows "not found", not a skeleton.
  useLayoutEffect(() => () => setDeleting(false), []);

  if (project === undefined || deleting) return <BoardSkeleton />;
  if (project === null) return <ProjectNotFound />;
  return <Board project={project} onDeletingChange={setDeleting} />;
}

export function BoardSkeleton() {
  return (
    <>
      <div className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-panel px-5" aria-hidden>
        <div className="skeleton h-5 w-40" />
        <div className="skeleton hidden h-2 w-56 md:block" />
      </div>
      <ColumnsSkeleton />
    </>
  );
}

function ColumnsSkeleton() {
  return (
    <div className="flex flex-1 gap-4 overflow-hidden p-4 md:p-5" role="status" aria-label="Loading board">
      {STATUSES.map((status) => (
        <div key={status} className="skeleton h-72 w-[85vw] max-w-sm shrink-0 md:w-auto md:max-w-none md:flex-1" />
      ))}
    </div>
  );
}

function ProjectNotFound() {
  return (
    <>
      <TopBar />
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="text-xl font-semibold">Project not found</h1>
        <p className="max-w-sm text-sm text-muted">
          This project doesn’t exist in this browser. It may have been deleted, or the link may be from another device.
        </p>
        <Link href="/" className={cx(primaryButton, "mt-2")}>
          Back to your projects
        </Link>
      </main>
    </>
  );
}

function Board({ project, onDeletingChange }: { project: Project; onDeletingChange: (deleting: boolean) => void }) {
  const tickets = useLiveQuery(() => store.listTickets(project.id), [project.id]);
  const progress = useLiveQuery(() => store.getProgress(project.id), [project.id]) ?? EMPTY_PROGRESS;

  return (
    <>
      <BoardHeader project={project} progress={progress} onDeletingChange={onDeletingChange} />
      {tickets ? <Columns projectId={project.id} tickets={tickets} /> : <ColumnsSkeleton />}
    </>
  );
}

/* -------------------------------------------------------------- columns */

type ColumnIds = Record<Status, string[]>;

const isStatus = (id: UniqueIdentifier): id is Status => STATUSES.includes(id as Status);

/** `tickets` arrive in board order, so pushing preserves each column's order. */
function toColumns(tickets: Ticket[]): ColumnIds {
  const columns: ColumnIds = { todo: [], "in-progress": [], done: [] };
  for (const ticket of tickets) columns[ticket.status].push(ticket.id);
  return columns;
}

const columnOf = (columns: ColumnIds, id: UniqueIdentifier) =>
  isStatus(id) ? id : STATUSES.find((status) => columns[status].includes(String(id)));

/**
 * The arrangement shown while a ticket is dragged and, after the drop, until
 * the database reports the move. `base` is the ticket list the arrangement was
 * made against: once a newer list arrives, the arrangement is obsolete.
 */
type Arrangement = { activeId: string | null; columns: ColumnIds; base: Ticket[] };

const KEYBOARD_CODES = {
  // Enter is left free to open the ticket.
  start: [KeyboardCode.Space],
  cancel: [KeyboardCode.Esc],
  end: [KeyboardCode.Space, KeyboardCode.Enter],
};

const SCREEN_READER_INSTRUCTIONS = {
  draggable:
    "Press Enter to open this ticket. To move it, press Space to pick it up, use the arrow keys to move it, Space to drop it, or Escape to cancel.",
};

function Columns({ projectId, tickets }: { projectId: string; tickets: Ticket[] }) {
  // Unique per mounted board: hidden routes stay in the document alongside this one.
  const dndId = useId();
  const [arrangement, setArrangement] = useState<Arrangement | null>(null);
  const [openTicketId, setOpenTicketId] = useState<string | null>(null);
  const [addingIn, setAddingIn] = useState<Status | null>(null);

  const saved = useMemo(() => toColumns(tickets), [tickets]);
  const byId = useMemo(() => new Map(tickets.map((ticket) => [ticket.id, ticket])), [tickets]);

  const activeId = arrangement?.activeId ?? null;
  const columns =
    arrangement && (activeId !== null || arrangement.base === tickets) ? arrangement.columns : saved;

  const sensors = useSensors(
    // A small distance keeps a plain click free to open the ticket.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // A press-and-hold keeps a swipe free to scroll between columns.
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates, keyboardCodes: KEYBOARD_CODES }),
  );

  // Next.js keeps this route mounted while hidden; don't come back to it with a ticket dialog still open.
  useLayoutEffect(() => () => setOpenTicketId(null), []);

  // `N` starts a ticket in Todo, unless the user is typing or something is open on top.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "n" || event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("input, textarea, select, [contenteditable]")) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]')) return;
      event.preventDefault();
      setAddingIn("todo");
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  /**
   * Cards win over the column behind them. Over a column but between or beside
   * its cards, the nearest card wins; below the last card, the column itself
   * does, which means "drop at the bottom".
   */
  const detectCollision: CollisionDetection = useCallback(
    (args) => {
      const hits = args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);
      const card = hits.find((hit) => !isStatus(hit.id));
      if (card) return [card];
      const column = hits.find((hit) => isStatus(hit.id));
      if (!column) return closestCorners(args);

      const cardIds = columns[column.id as Status];
      const lastCard = args.droppableRects.get(cardIds[cardIds.length - 1]);
      if (args.pointerCoordinates && lastCard && args.pointerCoordinates.y < lastCard.bottom) {
        return closestCenter({
          ...args,
          droppableContainers: args.droppableContainers.filter((c) => cardIds.includes(String(c.id))),
        });
      }
      return [column];
    },
    [columns],
  );

  function handleDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setArrangement((current) => {
      if (!current) return current;
      const id = String(active.id);
      const from = columnOf(current.columns, id);
      const to = columnOf(current.columns, over.id);
      if (!from || !to) return current;

      const target = current.columns[to];
      let index: number;
      if (isStatus(over.id)) {
        index = target.length;
        // Already at the bottom of this column: nothing to do.
        if (from === to && target[target.length - 1] === id) return current;
      } else {
        // Moves inside one column are animated by the sortable list and applied on drop.
        if (from === to) return current;
        const overIndex = target.indexOf(String(over.id));
        const draggedRect = active.rect.current.translated;
        const below = draggedRect ? draggedRect.top > over.rect.top + over.rect.height / 2 : false;
        index = overIndex + (below ? 1 : 0);
      }

      const withoutActive = { ...current.columns, [from]: current.columns[from].filter((other) => other !== id) };
      const next = withoutActive[to].slice();
      next.splice(Math.min(index, next.length), 0, id);
      return { ...current, columns: { ...withoutActive, [to]: next } };
    });
  }

  function handleDragEnd({ active, over }: DragEndEvent) {
    const id = String(active.id);
    const ticket = byId.get(id);
    const status = arrangement && columnOf(arrangement.columns, id);
    // Released over nothing: treat it as a cancelled move.
    if (!arrangement || !ticket || !status || !over) return setArrangement(null);

    let final = arrangement.columns;
    if (!isStatus(over.id) && over.id !== id && columnOf(final, over.id) === status) {
      const column = final[status];
      final = { ...final, [status]: arrayMove(column, column.indexOf(id), column.indexOf(String(over.id))) };
    }

    const index = final[status].indexOf(id);
    if (ticket.status === status && saved[status].indexOf(id) === index) return setArrangement(null);

    // Keep showing the dropped arrangement until the database confirms it.
    setArrangement({ activeId: null, columns: final, base: tickets });
    store.moveTicket(id, status, index).catch(() => {
      setArrangement((current) => (current?.activeId === null ? null : current));
    });
  }

  const announcements: Announcements = useMemo(() => {
    const title = (id: UniqueIdentifier) => byId.get(String(id))?.title ?? "ticket";
    const place = (id: UniqueIdentifier) => {
      const status = columnOf(columns, id);
      if (!status) return "the board";
      if (isStatus(id)) return `the bottom of ${STATUS_LABELS[status]}`;
      return `position ${columns[status].indexOf(String(id)) + 1} of ${columns[status].length} in ${STATUS_LABELS[status]}`;
    };
    return {
      onDragStart: ({ active }) => `Picked up ticket ${title(active.id)}.`,
      onDragOver: ({ active, over }) => (over ? `Ticket ${title(active.id)} is over ${place(over.id)}.` : undefined),
      onDragEnd: ({ active, over }) =>
        over ? `Ticket ${title(active.id)} was dropped at ${place(over.id)}.` : `Ticket ${title(active.id)} was dropped.`,
      onDragCancel: ({ active }) => `Moving ticket ${title(active.id)} was cancelled.`,
    };
  }, [byId, columns]);

  const activeTicket = activeId ? byId.get(activeId) : undefined;

  return (
    <DndContext
      id={dndId}
      sensors={sensors}
      collisionDetection={detectCollision}
      accessibility={{ announcements, screenReaderInstructions: SCREEN_READER_INSTRUCTIONS }}
      onDragStart={({ active }) => setArrangement({ activeId: String(active.id), columns: saved, base: tickets })}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setArrangement(null)}
    >
      <main className="relative flex min-h-0 flex-1 snap-x snap-mandatory gap-4 overflow-x-auto p-4 md:snap-none md:p-5">
        {STATUSES.map((status) => (
          <Column
            key={status}
            projectId={projectId}
            status={status}
            tickets={columns[status].flatMap((id) => byId.get(id) ?? [])}
            adding={addingIn === status}
            onAddingChange={(adding) => setAddingIn(adding ? status : null)}
            onOpenTicket={setOpenTicketId}
          />
        ))}
      </main>
      {/* No transform on the dragged card: dnd-kit measures it, and a rotated box breaks keyboard moves between columns. */}
      <DragOverlay>{activeTicket && <TicketCard ticket={activeTicket} className="cursor-grabbing shadow-xl ring-1 ring-ring" />}</DragOverlay>
      <TicketDialog
        ticket={openTicketId ? byId.get(openTicketId) : undefined}
        onClose={() => setOpenTicketId(null)}
      />
    </DndContext>
  );
}

function Column({
  projectId,
  status,
  tickets,
  adding,
  onAddingChange,
  onOpenTicket,
}: {
  projectId: string;
  status: Status;
  tickets: Ticket[];
  adding: boolean;
  onAddingChange: (adding: boolean) => void;
  onOpenTicket: (id: string) => void;
}) {
  // The scrollers are `relative` so visually hidden (absolutely positioned) text inside cards scrolls and clips with them.
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const list = useRef<HTMLDivElement | null>(null);
  const headingId = useId();

  // Keep the newest ticket in view while adding several in a row.
  useEffect(() => {
    if (adding) list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [adding, tickets.length]);

  return (
    <section
      aria-labelledby={headingId}
      className={cx(
        "flex min-h-0 w-[85vw] max-w-sm shrink-0 snap-center flex-col rounded-xl bg-column md:w-auto md:max-w-none md:min-w-64 md:flex-1",
        isOver && "ring-2 ring-ring",
      )}
    >
      <header className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-2">
        <span className="size-2.5 rounded-full" style={{ background: `var(--status-${status})` }} aria-hidden />
        <h2 id={headingId} className="text-sm font-semibold">
          {STATUS_LABELS[status]}
        </h2>
        <span className="text-sm text-muted tabular-nums" aria-label={`${tickets.length} tickets`}>
          {tickets.length}
        </span>
      </header>

      <div
        ref={(node) => {
          setNodeRef(node);
          list.current = node;
        }}
        className="relative flex min-h-20 flex-1 flex-col gap-2 overflow-y-auto px-2 py-1"
      >
        <SortableContext items={tickets.map((ticket) => ticket.id)} strategy={verticalListSortingStrategy}>
          {tickets.map((ticket) => (
            <SortableTicket key={ticket.id} ticket={ticket} onOpen={() => onOpenTicket(ticket.id)} />
          ))}
        </SortableContext>
        {tickets.length === 0 && (
          <p className="m-auto px-4 py-3 text-center text-sm text-muted">No tickets here yet. Drop one in or add one below.</p>
        )}
      </div>

      <AddTicket projectId={projectId} status={status} open={adding} onOpenChange={onAddingChange} />
    </section>
  );
}

/* --------------------------------------------------------------- ticket */

function SortableTicket({ ticket, onOpen }: { ticket: Ticket; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: ticket.id });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      {...attributes}
      {...listeners}
      aria-roledescription="ticket"
      aria-label={`${ticket.title}. ${PRIORITY_LABELS[ticket.priority]} priority.`}
      onClick={onOpen}
      onKeyDown={(event) => {
        listeners?.onKeyDown?.(event);
        if (event.key === "Enter" && event.target === event.currentTarget && !isDragging) onOpen();
      }}
      className="shrink-0 rounded-lg"
    >
      {/* While dragged, the card's own slot shows where it will land. */}
      <TicketCard
        ticket={ticket}
        className={cx(isDragging && "border-dashed border-ring bg-accent-soft [&>*]:invisible")}
        menu={<MoveMenu ticket={ticket} />}
      />
    </div>
  );
}

function TicketCard({ ticket, className, menu }: { ticket: Ticket; className?: string; menu?: React.ReactNode }) {
  return (
    <article
      className={cx(
        "cursor-grab rounded-lg border border-line bg-card p-3 shadow-sm select-none [-webkit-touch-callout:none] hover:border-line-strong",
        className,
      )}
    >
      <div className="flex items-start gap-1">
        <h3 className="min-w-0 flex-1 text-sm leading-snug font-medium break-words">{ticket.title}</h3>
        {menu}
      </div>
      <div className="mt-2 flex items-center gap-2">
        <PriorityChip priority={ticket.priority} />
        {ticket.description.trim() && (
          <span title="Has a description" className="text-muted">
            <AlignLeft className="size-4" aria-hidden />
            <span className="sr-only">Has a description</span>
          </span>
        )}
      </div>
    </article>
  );
}

/** The menu is portalled, but React events still bubble to the card; keep them out of its click and drag handlers. */
const stop = (event: SyntheticEvent) => event.stopPropagation();

function MoveMenu({ ticket }: { ticket: Ticket }) {
  return (
    <Menu.Root>
      <Menu.Trigger
        onClick={stop}
        aria-label={`Move “${ticket.title}” to another column`}
        className="-mt-1 -mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted hover:bg-hover hover:text-ink"
      >
        <ArrowRightLeft className="size-4" aria-hidden />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="end"
          sideOffset={4}
          className={menuContent}
          onClick={stop}
          onKeyDown={stop}
          onMouseDown={stop}
          onTouchStart={stop}
        >
          <Menu.Label className="px-2.5 py-1.5 text-xs font-medium text-muted">Move to…</Menu.Label>
          {STATUSES.filter((status) => status !== ticket.status).map((status) => (
            <Menu.Item key={status} className={menuItem} onSelect={() => store.moveTicket(ticket.id, status).catch(ignoreNotFound)}>
              <span className="size-2.5 rounded-full" style={{ background: `var(--status-${status})` }} aria-hidden />
              {STATUS_LABELS[status]}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/* ----------------------------------------------------------- add ticket */

function AddTicket({
  projectId,
  status,
  open,
  onOpenChange,
}: {
  projectId: string;
  status: Status;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [title, setTitle] = useState("");
  // After Escape, focus returns to the button so keyboard users keep their place.
  const refocusButton = useRef(false);

  function close() {
    setTitle("");
    onOpenChange(false);
  }

  if (!open) {
    return (
      <div className="shrink-0 p-2">
        <button
          type="button"
          ref={(button) => {
            if (button && refocusButton.current) button.focus();
            refocusButton.current = false;
          }}
          onClick={() => onOpenChange(true)}
          className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-hover hover:text-ink"
        >
          <Plus className="size-4" aria-hidden />
          Add ticket
          {status === "todo" && (
            <kbd className="ml-auto hidden rounded border border-line-strong px-1.5 font-sans text-xs md:inline">N</kbd>
          )}
        </button>
      </div>
    );
  }

  return (
    <form
      className="shrink-0 p-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (!title.trim()) return;
        // The field stays open and empty, ready for the next ticket.
        store.createTicket({ projectId, status, title }).catch(ignoreNotFound);
        setTitle("");
      }}
    >
      <input
        autoFocus
        aria-label={`New ticket in ${STATUS_LABELS[status]}`}
        placeholder="Ticket title, then Enter"
        value={title}
        maxLength={TICKET_TITLE_MAX}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => {
          if (!title.trim()) close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            refocusButton.current = true;
            close();
          }
        }}
        className={textInput}
      />
    </form>
  );
}
