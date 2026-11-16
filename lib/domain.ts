export const STATUSES = ["todo", "in-progress", "done"] as const;
export type Status = (typeof STATUSES)[number];

export const PRIORITIES = ["low", "medium", "high"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PROJECT_COLORS = [
  "indigo",
  "blue",
  "teal",
  "green",
  "amber",
  "orange",
  "rose",
  "purple",
] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];

export const PROJECT_NAME_MAX = 60;
export const TICKET_TITLE_MAX = 120;

export const STATUS_LABELS: Record<Status, string> = {
  todo: "Todo",
  "in-progress": "In Progress",
  done: "Done",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
};

/** Timestamps are epoch milliseconds so every value stays plain and serializable. */
export type Project = {
  id: string;
  name: string;
  color: ProjectColor;
  createdAt: number;
};

export type Ticket = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  priority: Priority;
  status: Status;
  /** Sorts tickets within one project and status. Opaque outside the store. */
  order: number;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
};

export type Progress = {
  counts: Record<Status, number>;
  total: number;
  /** Done tickets over total, as a whole number from 0 to 100. */
  percent: number;
};

export const EMPTY_PROGRESS: Progress = {
  counts: { todo: 0, "in-progress": 0, done: 0 },
  total: 0,
  percent: 0,
};
