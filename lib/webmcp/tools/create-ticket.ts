import { PRIORITIES, STATUSES, TICKET_TITLE_MAX } from "@/lib/domain";
import { store } from "@/lib/store";
import { textResult, type Tool } from "../types";

export const createTicket: Tool = {
  name: "create-ticket",
  description:
    "Create a ticket (task) on a kanban project. It is added to the bottom of the chosen column " +
    "and appears on the board immediately. Get the projectId from list-projects first.",
  inputSchema: {
    type: "object",
    properties: {
      projectId: { type: "string", description: "Id of the project, as returned by list-projects." },
      title: { type: "string", description: `Short title of the ticket, at most ${TICKET_TITLE_MAX} characters.` },
      description: { type: "string", description: "Optional longer details." },
      status: { type: "string", enum: STATUSES, description: "Column to add it to. Defaults to todo." },
      priority: { type: "string", enum: PRIORITIES, description: "Defaults to medium." },
    },
    required: ["projectId", "title"],
  },
  async execute(input) {
    const { projectId, title, description, status = "todo", priority } = input ?? {};
    if (typeof projectId !== "string" || !projectId) {
      throw new Error("projectId is required. Call list-projects to find it.");
    }
    // The store validates the rest and throws errors with readable messages.
    let ticket = await store.createTicket({ projectId, title, status });
    if (description !== undefined || priority !== undefined) {
      ticket = await store.updateTicket(ticket.id, { description, priority });
    }
    return textResult(
      JSON.stringify({
        id: ticket.id,
        projectId: ticket.projectId,
        title: ticket.title,
        description: ticket.description,
        status: ticket.status,
        priority: ticket.priority,
      }),
    );
  },
};
