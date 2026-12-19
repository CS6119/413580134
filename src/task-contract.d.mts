export const TASK_STATUS: Readonly<{
  TODO: "todo";
  DOING: "doing";
  DONE: "done";
}>;

export const TASK_STATUSES: readonly ("todo" | "doing" | "done")[];

export const TASK_FIELD_LIMITS: Readonly<{
  title: 160;
  notes: 2000;
}>;
