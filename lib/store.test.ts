import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createStore, NotFoundError, ValidationError, type Store } from "./store";

let dbCount = 0;
let dbName: string;
let store: Store;

beforeEach(() => {
  dbName = `kanban-test-${++dbCount}`;
  store = createStore(dbName);
  // Only the clock is faked: fake-indexeddb needs real timers to run.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-01-01T10:00:00Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

const T0 = new Date("2026-01-01T10:00:00Z").getTime();
const advance = (ms = 1000) => vi.setSystemTime(Date.now() + ms);

async function titles(projectId: string, status: string) {
  const tickets = await store.listTickets(projectId);
  return tickets.filter((t) => t.status === status).map((t) => t.title);
}

async function seedColumn(projectId: string, status: "todo" | "in-progress" | "done", names: string[]) {
  const created = [];
  for (const title of names) {
    created.push(await store.createTicket({ projectId, status, title }));
  }
  return created;
}

describe("projects", () => {
  it("creates a project with a name and color", async () => {
    const project = await store.createProject({ name: "Website", color: "teal" });

    expect(project).toMatchObject({ name: "Website", color: "teal", createdAt: T0 });
    expect(await store.getProject(project.id)).toEqual(project);
  });

  it("lists projects oldest first, even when created in the same instant", async () => {
    await store.createProject({ name: "First", color: "indigo" });
    await store.createProject({ name: "Second", color: "blue" });
    await store.createProject({ name: "Third", color: "rose" });

    const names = (await store.listProjects()).map((p) => p.name);
    expect(names).toEqual(["First", "Second", "Third"]);
  });

  it("renames and recolors a project without moving it in the list", async () => {
    const first = await store.createProject({ name: "First", color: "indigo" });
    await store.createProject({ name: "Second", color: "blue" });

    await store.renameProject(first.id, "  Renamed  ");
    await store.setProjectColor(first.id, "orange");

    const projects = await store.listProjects();
    expect(projects.map((p) => p.name)).toEqual(["Renamed", "Second"]);
    expect(projects[0].color).toBe("orange");
  });

  it("allows two projects with the same name", async () => {
    await store.createProject({ name: "Same", color: "indigo" });
    await store.createProject({ name: "Same", color: "indigo" });

    expect(await store.listProjects()).toHaveLength(2);
  });

  it("deletes a project together with all its tickets", async () => {
    const project = await store.createProject({ name: "Doomed", color: "rose" });
    await seedColumn(project.id, "todo", ["a", "b"]);
    await seedColumn(project.id, "done", ["c"]);

    await store.deleteProject(project.id);

    expect(await store.getProject(project.id)).toBeUndefined();
    expect(await store.listProjects()).toEqual([]);
    expect(await store.listTickets(project.id)).toEqual([]);
  });

  it("returns undefined for a project that does not exist", async () => {
    expect(await store.getProject("nope")).toBeUndefined();
  });

  it("rejects renaming a project that does not exist", async () => {
    await expect(store.renameProject("nope", "x")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("project validation", () => {
  it("trims the name", async () => {
    const project = await store.createProject({ name: "  Padded  ", color: "indigo" });
    expect(project.name).toBe("Padded");
  });

  it.each(["", "   ", "\n\t"])("rejects the blank name %j", async (name) => {
    await expect(store.createProject({ name, color: "indigo" })).rejects.toBeInstanceOf(ValidationError);
    expect(await store.listProjects()).toEqual([]);
  });

  it("accepts a 60 character name and rejects 61", async () => {
    await expect(store.createProject({ name: "x".repeat(60), color: "indigo" })).resolves.toBeDefined();
    await expect(store.createProject({ name: "x".repeat(61), color: "indigo" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("rejects a blank rename and keeps the old name", async () => {
    const project = await store.createProject({ name: "Keep", color: "indigo" });
    await expect(store.renameProject(project.id, "  ")).rejects.toBeInstanceOf(ValidationError);
    expect((await store.getProject(project.id))?.name).toBe("Keep");
  });

  it("rejects a color outside the fixed swatches", async () => {
    await expect(
      // @ts-expect-error deliberately invalid color
      store.createProject({ name: "Odd", color: "chartreuse" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("tickets", () => {
  it("creates a ticket with medium priority, an empty description and timestamps", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });

    const ticket = await store.createTicket({ projectId: project.id, status: "todo", title: "  Write spec  " });

    expect(ticket).toMatchObject({
      projectId: project.id,
      title: "Write spec",
      description: "",
      priority: "medium",
      status: "todo",
      createdAt: T0,
      updatedAt: T0,
      completedAt: null,
    });
    expect(await store.listTickets(project.id)).toEqual([ticket]);
  });

  it("appends new tickets to the bottom of their column", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    await seedColumn(project.id, "todo", ["one", "two"]);
    await seedColumn(project.id, "in-progress", ["other"]);
    await seedColumn(project.id, "todo", ["three"]);

    expect(await titles(project.id, "todo")).toEqual(["one", "two", "three"]);
    expect(await titles(project.id, "in-progress")).toEqual(["other"]);
  });

  it("lists tickets column by column: Todo, In Progress, Done", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    await seedColumn(project.id, "done", ["d"]);
    await seedColumn(project.id, "todo", ["t"]);
    await seedColumn(project.id, "in-progress", ["i"]);

    expect((await store.listTickets(project.id)).map((t) => t.title)).toEqual(["t", "i", "d"]);
  });

  it("rejects a ticket for a project that does not exist", async () => {
    await expect(store.createTicket({ projectId: "nope", status: "todo", title: "x" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("updates title, description and priority, and bumps updatedAt only", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["Old"]);

    advance(5000);
    const updated = await store.updateTicket(ticket.id, {
      title: "  New  ",
      description: "line one\nline two",
      priority: "high",
    });

    expect(updated).toMatchObject({
      title: "New",
      description: "line one\nline two",
      priority: "high",
      createdAt: T0,
      updatedAt: T0 + 5000,
    });
    expect(await store.listTickets(project.id)).toEqual([updated]);
  });

  it("leaves fields that are not part of the update untouched", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["Keep me"]);
    await store.updateTicket(ticket.id, { description: "context" });

    const updated = await store.updateTicket(ticket.id, { priority: "low" });

    expect(updated).toMatchObject({ title: "Keep me", description: "context", priority: "low" });
  });

  it("deletes a ticket and keeps the rest of the column in order", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [, b] = await seedColumn(project.id, "todo", ["a", "b", "c"]);

    await store.deleteTicket(b.id);

    expect(await titles(project.id, "todo")).toEqual(["a", "c"]);
  });

  it("rejects updating or deleting a ticket that does not exist", async () => {
    await expect(store.updateTicket("nope", { title: "x" })).rejects.toBeInstanceOf(NotFoundError);
    await expect(store.deleteTicket("nope")).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("ticket validation", () => {
  it.each(["", "   "])("rejects creating a ticket with the blank title %j", async (title) => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    await expect(store.createTicket({ projectId: project.id, status: "todo", title })).rejects.toBeInstanceOf(
      ValidationError,
    );
    expect(await store.listTickets(project.id)).toEqual([]);
  });

  it("accepts a 120 character title and rejects 121", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const create = (title: string) => store.createTicket({ projectId: project.id, status: "todo", title });

    await expect(create("x".repeat(120))).resolves.toBeDefined();
    await expect(create("x".repeat(121))).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects a blank title on update and keeps the old one", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["Keep"]);

    await expect(store.updateTicket(ticket.id, { title: "   " })).rejects.toBeInstanceOf(ValidationError);
    expect(await titles(project.id, "todo")).toEqual(["Keep"]);
  });

  it("rejects an unknown priority or status", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["t"]);

    await expect(
      // @ts-expect-error deliberately invalid priority
      store.updateTicket(ticket.id, { priority: "urgent" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      // @ts-expect-error deliberately invalid status
      store.createTicket({ projectId: project.id, status: "blocked", title: "x" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("progress", () => {
  it("reports 0% and zero counts for a project with no tickets", async () => {
    const project = await store.createProject({ name: "Empty", color: "indigo" });

    expect(await store.getProgress(project.id)).toEqual({
      counts: { todo: 0, "in-progress": 0, done: 0 },
      total: 0,
      percent: 0,
    });
  });

  it("counts tickets per status and reports done over total", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    await seedColumn(project.id, "todo", ["a", "b"]);
    await seedColumn(project.id, "in-progress", ["c"]);
    await seedColumn(project.id, "done", ["d"]);

    expect(await store.getProgress(project.id)).toEqual({
      counts: { todo: 2, "in-progress": 1, done: 1 },
      total: 4,
      percent: 25,
    });
  });

  it("rounds the percentage to a whole number", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    await seedColumn(project.id, "todo", ["a"]);
    await seedColumn(project.id, "done", ["b", "c"]);

    expect((await store.getProgress(project.id)).percent).toBe(67);
  });

  it("reports progress for every project at once", async () => {
    const empty = await store.createProject({ name: "Empty", color: "indigo" });
    const busy = await store.createProject({ name: "Busy", color: "blue" });
    await seedColumn(busy.id, "done", ["a"]);

    const all = await store.listProgress();

    expect(all[empty.id]).toMatchObject({ total: 0, percent: 0 });
    expect(all[busy.id]).toMatchObject({ total: 1, percent: 100 });
  });
});

describe("moving tickets", () => {
  async function board() {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const todo = await seedColumn(project.id, "todo", ["a", "b", "c", "d"]);
    const doing = await seedColumn(project.id, "in-progress", ["x", "y", "z"]);
    return { project, todo, doing };
  }

  it("moves a ticket to the top of another column", async () => {
    const { project, todo } = await board();

    const moved = await store.moveTicket(todo[1].id, "in-progress", 0);

    expect(moved.status).toBe("in-progress");
    expect(await titles(project.id, "todo")).toEqual(["a", "c", "d"]);
    expect(await titles(project.id, "in-progress")).toEqual(["b", "x", "y", "z"]);
  });

  it("moves a ticket to the middle of another column", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[0].id, "in-progress", 2);

    expect(await titles(project.id, "todo")).toEqual(["b", "c", "d"]);
    expect(await titles(project.id, "in-progress")).toEqual(["x", "y", "a", "z"]);
  });

  it("moves a ticket to the bottom of another column", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[3].id, "in-progress", 3);

    expect(await titles(project.id, "in-progress")).toEqual(["x", "y", "z", "d"]);
  });

  it("puts a ticket at the bottom when no index is given or the index is too large", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[0].id, "in-progress");
    await store.moveTicket(todo[1].id, "in-progress", 99);

    expect(await titles(project.id, "in-progress")).toEqual(["x", "y", "z", "a", "b"]);
  });

  it("moves a ticket into an empty column", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[2].id, "done", 0);

    expect(await titles(project.id, "done")).toEqual(["c"]);
    expect(await titles(project.id, "todo")).toEqual(["a", "b", "d"]);
  });

  it("reorders downwards within a column", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[0].id, "todo", 2);

    expect(await titles(project.id, "todo")).toEqual(["b", "c", "a", "d"]);
  });

  it("reorders upwards within a column", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[3].id, "todo", 1);

    expect(await titles(project.id, "todo")).toEqual(["a", "d", "b", "c"]);
  });

  it("reorders to the top and to the bottom of a column", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[2].id, "todo", 0);
    await store.moveTicket(todo[0].id, "todo", 3);

    expect(await titles(project.id, "todo")).toEqual(["c", "b", "d", "a"]);
  });

  it("keeps a ticket in place when moved to its own position", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[1].id, "todo", 1);

    expect(await titles(project.id, "todo")).toEqual(["a", "b", "c", "d"]);
  });

  it("stays correct after many moves into the same gap", async () => {
    const { project, todo } = await board();

    // Repeatedly swap the two tickets under "a": each move lands between the same neighbours.
    for (let i = 0; i < 200; i++) {
      const second = (await store.listTickets(project.id)).filter((t) => t.status === "todo")[2];
      await store.moveTicket(second.id, "todo", 1);
    }

    expect(await titles(project.id, "todo")).toEqual(["a", "b", "c", "d"]);
    await store.moveTicket(todo[3].id, "todo", 1);
    expect(await titles(project.id, "todo")).toEqual(["a", "d", "b", "c"]);
  });

  it("remembers the order for new tickets added after a move", async () => {
    const { project, todo } = await board();
    await store.moveTicket(todo[0].id, "todo", 3);

    await seedColumn(project.id, "todo", ["e"]);

    expect(await titles(project.id, "todo")).toEqual(["b", "c", "d", "a", "e"]);
  });

  it("rejects moving a ticket that does not exist or to an unknown status", async () => {
    const { todo } = await board();

    await expect(store.moveTicket("nope", "done", 0)).rejects.toBeInstanceOf(NotFoundError);
    await expect(
      // @ts-expect-error deliberately invalid status
      store.moveTicket(todo[0].id, "archived", 0),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("updates progress as tickets reach Done", async () => {
    const { project, todo } = await board();

    await store.moveTicket(todo[0].id, "done");

    expect(await store.getProgress(project.id)).toMatchObject({
      counts: { todo: 3, "in-progress": 3, done: 1 },
      percent: 14,
    });
  });
});

describe("ticket timestamps", () => {
  it("sets completedAt when a ticket enters Done and clears it when it leaves", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["t"]);

    advance(1000);
    const done = await store.moveTicket(ticket.id, "done");
    expect(done).toMatchObject({ completedAt: T0 + 1000, updatedAt: T0 + 1000 });

    advance(1000);
    const reopened = await store.moveTicket(ticket.id, "in-progress");
    expect(reopened).toMatchObject({ completedAt: null, updatedAt: T0 + 2000 });
  });

  it("keeps the original completedAt when reordering within Done", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [first] = await seedColumn(project.id, "done", ["first", "second"]);

    advance(1000);
    const moved = await store.moveTicket(first.id, "done", 1);

    expect(moved).toMatchObject({ completedAt: T0, updatedAt: T0 + 1000 });
  });

  it("marks a ticket created directly in Done as completed", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "done", ["t"]);

    expect(ticket.completedAt).toBe(T0);
  });

  it("never changes createdAt", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["t"]);

    advance(1000);
    await store.updateTicket(ticket.id, { title: "renamed" });
    const moved = await store.moveTicket(ticket.id, "done");

    expect(moved.createdAt).toBe(T0);
  });
});

describe("restoring a deleted ticket", () => {
  it("returns the ticket to its original column and position", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [, b] = await seedColumn(project.id, "todo", ["a", "b", "c"]);
    await store.updateTicket(b.id, { description: "notes", priority: "high" });
    const before = await store.listTickets(project.id);

    const deleted = await store.deleteTicket(b.id);
    await store.restoreTicket(deleted);

    expect(await store.listTickets(project.id)).toEqual(before);
  });

  it("restores the top and the bottom ticket of a column", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [a, , c] = await seedColumn(project.id, "done", ["a", "b", "c"]);

    await store.restoreTicket(await store.deleteTicket(a.id));
    await store.restoreTicket(await store.deleteTicket(c.id));

    expect(await titles(project.id, "done")).toEqual(["a", "b", "c"]);
  });

  it("restores the only ticket of a column", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [only] = await seedColumn(project.id, "in-progress", ["only"]);

    await store.restoreTicket(await store.deleteTicket(only.id));

    expect(await store.listTickets(project.id)).toEqual([only]);
  });

  it("refuses to restore a ticket whose project is gone", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["t"]);
    const deleted = await store.deleteTicket(ticket.id);
    await store.deleteProject(project.id);

    await expect(store.restoreTicket(deleted)).rejects.toBeInstanceOf(NotFoundError);
    expect(await store.listTickets(project.id)).toEqual([]);
  });
});

describe("isolation between projects", () => {
  it("never touches another project's tickets", async () => {
    const mine = await store.createProject({ name: "Mine", color: "indigo" });
    const other = await store.createProject({ name: "Other", color: "blue" });
    const [a, b] = await seedColumn(mine.id, "todo", ["a", "b"]);
    await seedColumn(other.id, "todo", ["o1", "o2"]);
    await seedColumn(other.id, "done", ["o3"]);
    const otherBefore = await store.listTickets(other.id);
    const otherProgress = await store.getProgress(other.id);

    await store.moveTicket(a.id, "done", 0);
    await store.updateTicket(b.id, { title: "changed" });
    await store.deleteTicket(b.id);
    await seedColumn(mine.id, "todo", ["new"]);

    expect(await store.listTickets(other.id)).toEqual(otherBefore);
    expect(await store.getProgress(other.id)).toEqual(otherProgress);
  });

  it("keeps other projects intact when a project is deleted", async () => {
    const doomed = await store.createProject({ name: "Doomed", color: "indigo" });
    const kept = await store.createProject({ name: "Kept", color: "blue" });
    await seedColumn(doomed.id, "todo", ["x"]);
    await seedColumn(kept.id, "todo", ["k1", "k2"]);

    await store.deleteProject(doomed.id);

    expect((await store.listProjects()).map((p) => p.name)).toEqual(["Kept"]);
    expect(await titles(kept.id, "todo")).toEqual(["k1", "k2"]);
  });
});

describe("persistence", () => {
  it("reads back through a new instance what another instance wrote", async () => {
    const project = await store.createProject({ name: "Durable", color: "green" });
    const [a] = await seedColumn(project.id, "todo", ["a", "b"]);
    await store.moveTicket(a.id, "todo", 1);
    await store.moveTicket(a.id, "done");

    const reopened = createStore(dbName);

    expect(await reopened.listProjects()).toEqual([project]);
    expect((await reopened.listTickets(project.id)).map((t) => [t.title, t.status])).toEqual([
      ["b", "todo"],
      ["a", "done"],
    ]);
    expect(await reopened.getProgress(project.id)).toMatchObject({ total: 2, percent: 50 });
  });
});

describe("store input hardening", () => {
  it("treats a fractional index as the position it falls in", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [a] = await seedColumn(project.id, "todo", ["a", "b", "c"]);

    await store.moveTicket(a.id, "todo", 1.7);

    expect(await titles(project.id, "todo")).toEqual(["b", "a", "c"]);
  });

  it("treats a negative index as the top", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [, , c] = await seedColumn(project.id, "todo", ["a", "b", "c"]);

    await store.moveTicket(c.id, "todo", -3);

    expect(await titles(project.id, "todo")).toEqual(["c", "a", "b"]);
  });

  it("refuses to restore a ticket with invalid fields", async () => {
    const project = await store.createProject({ name: "P", color: "indigo" });
    const [ticket] = await seedColumn(project.id, "todo", ["t"]);
    const deleted = await store.deleteTicket(ticket.id);

    await expect(store.restoreTicket({ ...deleted, title: "   " })).rejects.toBeInstanceOf(ValidationError);
    await expect(
      // @ts-expect-error deliberately invalid status
      store.restoreTicket({ ...deleted, status: "archived" }),
    ).rejects.toBeInstanceOf(ValidationError);
    expect(await store.listTickets(project.id)).toEqual([]);
  });
});
