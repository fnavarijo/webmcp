import Dexie, { type EntityTable } from "dexie";
import {
  PRIORITIES,
  PROJECT_COLORS,
  PROJECT_NAME_MAX,
  STATUSES,
  TICKET_TITLE_MAX,
  type Priority,
  type Progress,
  type Project,
  type ProjectColor,
  type Status,
  type Ticket,
} from "./domain";

/**
 * The store is the only module that touches the database. Every business rule
 * (ordering, timestamps, validation, cascades) lives here, and every function
 * takes and returns plain serializable values so the same operations can later
 * be registered as WebMCP tools.
 */

export class ValidationError extends Error {
  name = "StoreValidationError";
}

export class NotFoundError extends Error {
  // Not "NotFoundError": Dexie remaps errors carrying a DOM error name to its own classes.
  name = "StoreNotFoundError";
}

type KanbanDb = Dexie & {
  projects: EntityTable<Project, "id">;
  tickets: EntityTable<Ticket, "id">;
};

function openDb(name: string): KanbanDb {
  const db = new Dexie(name) as KanbanDb;
  db.version(1).stores({
    projects: "id, createdAt",
    tickets: "id, projectId, [projectId+status]",
  });
  return db;
}

function cleanText(value: unknown, label: string, max: number): string {
  if (typeof value !== "string") throw new ValidationError(`${label} is required.`);
  const text = value.trim();
  if (!text) throw new ValidationError(`${label} is required.`);
  if (text.length > max) throw new ValidationError(`${label} must be at most ${max} characters.`);
  return text;
}

function checkMember<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (!allowed.includes(value as T)) throw new ValidationError(`Unknown ${label}: ${String(value)}.`);
  return value as T;
}

const statusRank = (status: Status) => STATUSES.indexOf(status);

/** Board order: by column, then by position, with creation time as a stable tie-break. */
function byBoardOrder(a: Ticket, b: Ticket): number {
  return (
    statusRank(a.status) - statusRank(b.status) ||
    a.order - b.order ||
    a.createdAt - b.createdAt ||
    a.id.localeCompare(b.id)
  );
}

function summarize(tickets: Ticket[]): Progress {
  const counts: Progress["counts"] = { todo: 0, "in-progress": 0, done: 0 };
  for (const ticket of tickets) counts[ticket.status] += 1;
  const total = tickets.length;
  return { counts, total, percent: total === 0 ? 0 : Math.round((counts.done / total) * 100) };
}

export function createStore(dbName = "kanban") {
  const db = openDb(dbName);

  async function requireProject(id: string): Promise<Project> {
    const project = await db.projects.get(id);
    if (!project) throw new NotFoundError(`Project ${id} does not exist.`);
    return project;
  }

  async function requireTicket(id: string): Promise<Ticket> {
    const ticket = await db.tickets.get(id);
    if (!ticket) throw new NotFoundError(`Ticket ${id} does not exist.`);
    return ticket;
  }

  async function column(projectId: string, status: Status): Promise<Ticket[]> {
    const tickets = await db.tickets.where("[projectId+status]").equals([projectId, status]).toArray();
    return tickets.sort(byBoardOrder);
  }

  return {
    async createProject(input: { name: string; color: ProjectColor }): Promise<Project> {
      const name = cleanText(input.name, "Project name", PROJECT_NAME_MAX);
      const color = checkMember(input.color, PROJECT_COLORS, "project color");
      return db.transaction("rw", db.projects, async () => {
        // Creation order is the sidebar order, so it must be strict even when
        // two projects are created within the same millisecond.
        const newest = await db.projects.orderBy("createdAt").last();
        const createdAt = Math.max(Date.now(), (newest?.createdAt ?? -Infinity) + 1);
        const project: Project = { id: crypto.randomUUID(), name, color, createdAt };
        await db.projects.add(project);
        return project;
      });
    },

    async renameProject(id: string, name: string): Promise<Project> {
      const cleaned = cleanText(name, "Project name", PROJECT_NAME_MAX);
      return db.transaction("rw", db.projects, async () => {
        const project = { ...(await requireProject(id)), name: cleaned };
        await db.projects.put(project);
        return project;
      });
    },

    async setProjectColor(id: string, color: ProjectColor): Promise<Project> {
      const checked = checkMember(color, PROJECT_COLORS, "project color");
      return db.transaction("rw", db.projects, async () => {
        const project = { ...(await requireProject(id)), color: checked };
        await db.projects.put(project);
        return project;
      });
    },

    async deleteProject(id: string): Promise<void> {
      await db.transaction("rw", db.projects, db.tickets, async () => {
        await db.tickets.where("projectId").equals(id).delete();
        await db.projects.delete(id);
      });
    },

    listProjects(): Promise<Project[]> {
      return db.projects.orderBy("createdAt").toArray();
    },

    getProject(id: string): Promise<Project | undefined> {
      return db.projects.get(id);
    },

    async createTicket(input: { projectId: string; status: Status; title: string }): Promise<Ticket> {
      const title = cleanText(input.title, "Ticket title", TICKET_TITLE_MAX);
      const status = checkMember(input.status, STATUSES, "status");
      return db.transaction("rw", db.projects, db.tickets, async () => {
        await requireProject(input.projectId);
        const last = (await column(input.projectId, status)).at(-1);
        const now = Date.now();
        const ticket: Ticket = {
          id: crypto.randomUUID(),
          projectId: input.projectId,
          title,
          description: "",
          priority: "medium",
          status,
          order: last ? last.order + 1 : 0,
          createdAt: now,
          updatedAt: now,
          completedAt: status === "done" ? now : null,
        };
        await db.tickets.add(ticket);
        return ticket;
      });
    },

    async updateTicket(
      id: string,
      changes: { title?: string; description?: string; priority?: Priority },
    ): Promise<Ticket> {
      const patch: Partial<Ticket> = {};
      if (changes.title !== undefined) patch.title = cleanText(changes.title, "Ticket title", TICKET_TITLE_MAX);
      if (changes.description !== undefined) {
        if (typeof changes.description !== "string") throw new ValidationError("Description must be text.");
        patch.description = changes.description;
      }
      if (changes.priority !== undefined) patch.priority = checkMember(changes.priority, PRIORITIES, "priority");
      return db.transaction("rw", db.tickets, async () => {
        const ticket = { ...(await requireTicket(id)), ...patch, updatedAt: Date.now() };
        await db.tickets.put(ticket);
        return ticket;
      });
    },

    /**
     * Places a ticket at `index` of the `status` column, counting the column
     * without the ticket itself. Covers moves between columns, reordering
     * within one, and plain status changes (omit `index` to land at the bottom).
     */
    async moveTicket(id: string, status: Status, index = Infinity): Promise<Ticket> {
      const target = checkMember(status, STATUSES, "status");
      return db.transaction("rw", db.tickets, async () => {
        const ticket = await requireTicket(id);
        const others = (await column(ticket.projectId, target)).filter((t) => t.id !== id);
        // Anything that is not a usable position (omitted, NaN, too large) means "the bottom".
        const wanted = Number.isFinite(index) ? Math.trunc(index) : others.length;
        const at = Math.max(0, Math.min(wanted, others.length));
        const before = others[at - 1];
        const after = others[at];

        let order: number;
        if (before && after) order = (before.order + after.order) / 2;
        else if (before) order = before.order + 1;
        else if (after) order = after.order - 1;
        else order = 0;

        // A move normally writes one row. Only when the gap between two
        // neighbours is exhausted is the column renumbered.
        if (before && after && !(order > before.order && order < after.order)) {
          const renumbered = others.map((t, i) => ({ ...t, order: i < at ? i : i + 1 }));
          await db.tickets.bulkPut(renumbered);
          order = at;
        }

        const now = Date.now();
        const moved: Ticket = {
          ...ticket,
          status: target,
          order,
          updatedAt: now,
          completedAt: target === "done" ? (ticket.status === "done" ? ticket.completedAt : now) : null,
        };
        await db.tickets.put(moved);
        return moved;
      });
    },

    /**
     * Undo for `deleteTicket`: re-inserts the ticket exactly as it was, with
     * its original id, column and position.
     */
    async restoreTicket(ticket: Ticket): Promise<Ticket> {
      const restored: Ticket = {
        ...ticket,
        title: cleanText(ticket.title, "Ticket title", TICKET_TITLE_MAX),
        status: checkMember(ticket.status, STATUSES, "status"),
        priority: checkMember(ticket.priority, PRIORITIES, "priority"),
      };
      if (typeof restored.description !== "string") throw new ValidationError("Description must be text.");
      if (!Number.isFinite(restored.order)) throw new ValidationError("Ticket position is invalid.");
      return db.transaction("rw", db.projects, db.tickets, async () => {
        await requireProject(restored.projectId);
        // Restore only brings back what was deleted; it never overwrites a live ticket.
        if (await db.tickets.get(restored.id)) throw new ValidationError(`Ticket ${restored.id} already exists.`);
        await db.tickets.add(restored);
        return restored;
      });
    },

    /** Returns the deleted ticket so it can be handed back to `restoreTicket`. */
    async deleteTicket(id: string): Promise<Ticket> {
      return db.transaction("rw", db.tickets, async () => {
        const ticket = await requireTicket(id);
        await db.tickets.delete(id);
        return ticket;
      });
    },

    /** All tickets of a project in board order: Todo, In Progress, Done, each top to bottom. */
    async listTickets(projectId: string): Promise<Ticket[]> {
      const tickets = await db.tickets.where("projectId").equals(projectId).toArray();
      return tickets.sort(byBoardOrder);
    },

    async getProgress(projectId: string): Promise<Progress> {
      return summarize(await db.tickets.where("projectId").equals(projectId).toArray());
    },

    /** Progress for every project, keyed by project id. */
    async listProgress(): Promise<Record<string, Progress>> {
      return db.transaction("r", db.projects, db.tickets, async () => {
        const byProject = new Map<string, Ticket[]>();
        for (const id of await db.projects.toCollection().primaryKeys()) byProject.set(id, []);
        await db.tickets.each((ticket) => void byProject.get(ticket.projectId)?.push(ticket));
        return Object.fromEntries([...byProject].map(([id, tickets]) => [id, summarize(tickets)]));
      });
    },
  };
}

export type Store = ReturnType<typeof createStore>;

/**
 * For `.catch()` on writes from the UI: a project or ticket that vanished in
 * the meantime (deleted in another tab) is not an error worth surfacing.
 * Anything else still is.
 */
export function ignoreNotFound(error: unknown): void {
  if (!(error instanceof NotFoundError)) throw error;
}

/** The app's database. Tests build their own with `createStore(name)`. */
export const store = createStore();
