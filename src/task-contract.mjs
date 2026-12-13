export const TASK_STATUS = Object.freeze({
  todo: "todo",
  doing: "doing",
  done: "done",
});

export const TASK_STATUSES = Object.freeze(Object.values(TASK_STATUS));

export const TASK_STATUS_LABELS = Object.freeze({
  todo: "待開始",
  doing: "進行中",
  done: "已完成",
});

export const TASK_TITLE_MAX_LENGTH = 160;
export const TASK_NOTES_MAX_LENGTH = 2000;
