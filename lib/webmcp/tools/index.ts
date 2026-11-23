import type { Tool } from "../types";
import { createTicket } from "./create-ticket";
import { listProjects } from "./list-projects";
import { searchTickets } from "./search-tickets";

/** Every tool the app exposes to agents. Add a file next to this one, then list it here. */
export const tools: Tool[] = [listProjects, createTicket, searchTickets];
