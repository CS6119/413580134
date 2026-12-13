export const TASK_STATUS: {
  readonly todo: "todo";
  readonly doing: "doing";
  readonly done: "done";
};

export type TaskStatus = (typeof TASK_STATUS)[keyof typeof TASK_STATUS];

export const TASK_STATUSES: readonly TaskStatus[];
export const TASK_STATUS_LABELS: Readonly<Record<TaskStatus, string>>;
export const TASK_TITLE_MAX_LENGTH: number;
export const TASK_NOTES_MAX_LENGTH: number;
