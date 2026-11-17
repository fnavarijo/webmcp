import { EMPTY_PROGRESS } from "@/lib/domain";
import { store } from "@/lib/store";
import { textResult, type Tool } from "../types";

export const listProjects: Tool = {
  name: "list-projects",
  description:
    "List every kanban project in this app with its id, name, and ticket counts per status " +
    "(todo, in-progress, done). Use it to answer questions about the user's projects and their progress.",
  inputSchema: { type: "object", properties: {} },
  annotations: { readOnlyHint: true },
  async execute() {
    const [projects, progress] = await Promise.all([store.listProjects(), store.listProgress()]);
    const summary = projects.map((project) => {
      const { counts, total, percent } = progress[project.id] ?? EMPTY_PROGRESS;
      return { id: project.id, name: project.name, tickets: { ...counts, total }, percentDone: percent };
    });
    return textResult(JSON.stringify(summary));
  },
};
