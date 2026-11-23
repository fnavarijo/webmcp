import { PRIORITIES, STATUSES } from "@/lib/domain";
import { store } from "@/lib/store";
import { textResult, type Tool } from "../types";

const MAX_RESULTS = 50;

function checkOption(value: unknown, allowed: readonly string[], label: string) {
  if (value !== undefined && !allowed.includes(value as string)) {
    throw new Error(`Unknown ${label} "${String(value)}". Use one of: ${allowed.join(", ")}.`);
  }
}

export const searchTickets: Tool = {
  name: "search-tickets",
  description:
    "Find tickets (tasks) across kanban projects. Every filter is optional and they combine with AND; " +
    `with no filters it lists all tickets. Returns at most ${MAX_RESULTS} tickets.`,
  inputSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Text to look for in the title or description, ignoring case." },
      projectId: { type: "string", description: "Only tickets of this project, as returned by list-projects." },
      status: { type: "string", enum: STATUSES, description: "Only tickets in this column." },
      priority: { type: "string", enum: PRIORITIES, description: "Only tickets with this priority." },
    },
  },
  annotations: { readOnlyHint: true },
  async execute(input) {
    const { query, projectId, status, priority } = input ?? {};
    checkOption(status, STATUSES, "status");
    checkOption(priority, PRIORITIES, "priority");
    const needle = typeof query === "string" ? query.trim().toLowerCase() : "";

    const allProjects = await store.listProjects();
    const projects = projectId === undefined ? allProjects : allProjects.filter((p) => p.id === projectId);
    if (projectId !== undefined && projects.length === 0) {
      throw new Error(`Project ${String(projectId)} does not exist. Call list-projects to find valid ids.`);
    }

    const matches = [];
    for (const project of projects) {
      for (const ticket of await store.listTickets(project.id)) {
        if (status !== undefined && ticket.status !== status) continue;
        if (priority !== undefined && ticket.priority !== priority) continue;
        if (needle && !`${ticket.title}\n${ticket.description}`.toLowerCase().includes(needle)) continue;
        matches.push({
          id: ticket.id,
          projectId: project.id,
          projectName: project.name,
          title: ticket.title,
          description: ticket.description,
          status: ticket.status,
          priority: ticket.priority,
        });
      }
    }

    return textResult(JSON.stringify({ total: matches.length, tickets: matches.slice(0, MAX_RESULTS) }));
  },
};
