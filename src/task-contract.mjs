export const TASK_STATUS = Object.freeze({
  TODO: "todo",
  DOING: "doing",
  DONE: "done",
});

export const TASK_STATUSES = Object.freeze(Object.values(TASK_STATUS));

export const TASK_FIELD_LIMITS = Object.freeze({
  title: 160,
  notes: 2000,
});
