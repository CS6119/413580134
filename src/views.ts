import type { User } from "firebase/auth";
import {
  TASK_NOTES_MAX_LENGTH,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
  TASK_TITLE_MAX_LENGTH,
  type TaskStatus,
} from "./task-contract.mjs";
import type { Task } from "./task-store";

type AuthMode = "login" | "register";
type WorkspaceView = "tasks" | "account";
type TaskFilter = "all" | TaskStatus;

export function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]!,
  );
}

const brand = `<a class="brand" href="/" aria-label="第 04 組首頁"><span class="brand-mark">04<span>↗</span></span><span>第 04 組<small>COURSE WORKSPACE</small></span></a>`;

export function loginMarkup(mode: AuthMode): string {
  return `<div class="login-page"><header>${brand}<span class="header-note">人工智慧增強軟體工程 · 小組作業</span></header>
    <main class="login-layout"><section class="intro"><span class="eyebrow">GROUP 04 / 一起把想法做好</span>
      <h1>讓每一份努力，<br>都有<span>進度。</span></h1>
      <p>整理課堂任務，記下下一步。<br>從登入開始，讓今天的想法接上明天的行動。</p>
      <div class="preview-card" aria-hidden="true"><div class="preview-top"><span>本週的下一步</span><span>↗</span></div><div class="sample-task"><b>✓</b><span>準備專案開發環境<small>把基礎打好，再往前走</small></span><i>已完成</i></div><div class="sample-task"><b class="outlined">↗</b><span>完成登入與資料庫<small>讓每一次進度都被保存</small></span><i class="amber">進行中</i></div><div class="preview-progress"><span></span></div><small>一步一步，讓事情發生。</small></div>
      <div class="intro-footer"><span>01 / 整理</span><span>02 / 行動</span><span>03 / 完成</span></div>
    </section><section class="auth-card" aria-labelledby="auth-title"><span class="eyebrow">YOUR NEXT STEP STARTS HERE</span>
      <h2 id="auth-title">${mode === "login" ? "歡迎回來" : "開始你的第一步"}</h2><p>${mode === "login" ? "登入你的帳號，接續上次的進度。" : "建立帳號，讓你的任務有個家。"}</p>
      <div class="auth-tabs"><button id="login-tab" class="${mode === "login" ? "selected" : ""}" aria-pressed="${mode === "login"}">登入</button><button id="register-tab" class="${mode === "register" ? "selected" : ""}" aria-pressed="${mode === "register"}">註冊帳號</button></div>
      <button class="google-button" id="google-login"><b class="google-g">G</b>使用 Google 帳號${mode === "login" ? "登入" : "繼續"}</button>
      <div class="divider"><span>或使用電子郵件</span></div>
      <form id="auth-form">${mode === "register" ? '<label>顯示名稱<input name="name" autocomplete="nickname" maxlength="80" required placeholder="你希望大家怎麼稱呼你？"></label>' : ""}
      <label>電子郵件<input name="email" type="email" autocomplete="email" maxlength="254" required placeholder="you@example.com"></label>
      <label>密碼<input name="password" type="password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" ${mode === "register" ? 'minlength="8"' : ""} maxlength="128" required placeholder="${mode === "login" ? "輸入你的密碼" : "至少 8 個字元"}"></label>
      ${mode === "login" ? '<button type="button" class="text-button forgot" id="forgot">忘記密碼？</button>' : ""}
      <button type="submit" class="primary full">${mode === "login" ? "登入工作台" : "建立帳號"}<span>↗</span></button></form>
      <p class="auth-footnote">你的待辦資料僅供自己的帳號存取。<br>Google 與密碼可在登入後連結為同一個帳號。</p>
    </section></main><footer class="login-footer">第 04 組 · 把每一步，變成看得見的進度。<span>2026 COURSE PROJECT</span></footer></div><div id="toast" role="status" aria-live="polite" class="toast"></div>`;
}

export function workspaceMarkup(
  name: string,
  view: WorkspaceView,
  ready: boolean,
): string {
  return `<div class="workspace"><aside class="sidebar">${brand}<span class="nav-caption">我的工作空間</span><nav aria-label="工作台導覽"><button id="nav-tasks" class="nav-button ${view === "tasks" ? "active" : ""}"><span>▦</span>我的任務<span class="nav-arrow">↗</span></button><button id="nav-account" class="nav-button ${view === "account" ? "active" : ""}"><span>◉</span>帳號設定</button></nav><div class="sidebar-note"><span>MAKE IT HAPPEN</span><p>好的進度，<br>從下一小步開始。</p><div class="tiny-line"></div></div><div class="sidebar-user"><span class="avatar">${escapeHtml(Array.from(name)[0])}</span><div><b>${escapeHtml(name)}</b><small>個人工作空間</small></div><button id="logout" class="icon-button" aria-label="登出">↪</button></div></aside>
    <div class="workspace-body"><header class="workspace-header"><span>第 04 組 <span class="slash">/</span> ${view === "tasks" ? "我的任務" : "帳號設定"}</span><span class="connection" id="connection">${ready ? "已連線" : "正在連接資料庫"}</span></header><main id="workspace-main"></main><footer class="workspace-footer">GROUP 04 · COURSE WORKSPACE<span>一小步，也是一種前進。</span></footer></div></div><div id="toast" role="status" aria-live="polite" class="toast"></div>`;
}

export function tasksPageMarkup(
  ready: boolean,
  filter: TaskFilter,
  search: string,
): string {
  return `<section class="page-heading"><div><span class="eyebrow">A LITTLE PROGRESS, EVERY DAY</span><h1>今天，往前一點。</h1><p>把想法整理成任務，把任務慢慢變成完成。</p></div><span class="date-badge">${escapeHtml(new Intl.DateTimeFormat("zh-TW", { month: "long", day: "numeric", weekday: "long" }).format(new Date()))}</span></section>
    <section class="stats" aria-label="任務統計"><article><span>全部任務</span><b id="count-all">—</b><small>每個想法的起點</small></article><article><span><i class="dot amber-dot"></i>進行中</span><b id="count-doing">—</b><small>專注在眼前這一步</small></article><article><span><i class="dot"></i>已完成</span><b id="count-done">—</b><small>值得記下的小小成就</small></article></section>
    <section class="task-section"><div class="section-heading"><h2>我的任務<span> / MY TASKS</span></h2><button class="primary" id="new-task" ${ready ? "" : "disabled"}>＋ 新增任務</button></div><div class="task-toolbar"><div class="filters" role="group" aria-label="任務狀態篩選">${(["all", ...TASK_STATUSES] as const).map((status) => `<button data-filter="${status}" class="${filter === status ? "selected" : ""}" aria-pressed="${filter === status}">${status === "all" ? "全部" : TASK_STATUS_LABELS[status]}</button>`).join("")}</div><label class="search"><span>⌕</span><input id="search" type="search" placeholder="搜尋任務" aria-label="搜尋任務" value="${escapeHtml(search)}"></label></div><div id="task-list" aria-live="polite"></div><p class="list-note">顯示最近 100 筆任務 · 僅供自己的帳號存取</p></section>`;
}

export function taskListMarkup(
  visible: Task[],
  totalCount: number,
  loading: boolean,
): string {
  if (loading)
    return '<div class="empty-state"><span class="empty-icon">⋯</span><h3>正在讀取你的任務</h3><p>稍候一下，進度馬上就到。</p></div>';
  if (!visible.length)
    return `<div class="empty-state"><span class="empty-icon">${totalCount ? "⌕" : "↗"}</span><h3>${totalCount ? "沒有符合的任務" : "從第一個小目標開始"}</h3><p>${totalCount ? "試試其他關鍵字或狀態。" : "點選「新增任務」，為今天留下一個開始。"}</p></div>`;
  return visible
    .map(
      (task) =>
        `<article class="task-row ${task.status === "done" ? "completed" : ""}"><span class="task-symbol">${task.status === "done" ? "✓" : task.status === "doing" ? "↗" : "○"}</span><div class="task-copy"><h3>${escapeHtml(task.title)}</h3>${task.notes ? `<p>${escapeHtml(task.notes)}</p>` : ""}<small>${task.createdAt ? escapeHtml(task.createdAt.toDate().toLocaleDateString("zh-TW")) : "正在儲存…"}</small></div><label class="status-control"><span class="sr-only">${escapeHtml(task.title)}的狀態</span><select data-status="${escapeHtml(task.id)}">${Object.entries(
          TASK_STATUS_LABELS,
        )
          .map(
            ([value, label]) =>
              `<option value="${value}" ${task.status === value ? "selected" : ""}>${label}</option>`,
          )
          .join(
            "",
          )}</select></label><button class="icon-button" data-edit="${escapeHtml(task.id)}" aria-label="編輯 ${escapeHtml(task.title)}">✎</button><button class="icon-button delete" data-delete="${escapeHtml(task.id)}" aria-label="刪除 ${escapeHtml(task.title)}">×</button></article>`,
    )
    .join("");
}

export function taskDialogMarkup(task?: Task): string {
  return `<form><div class="dialog-heading"><h2>${task ? "編輯任務" : "新增一個小目標"}</h2><button type="button" class="icon-button" id="close-dialog" aria-label="關閉">×</button></div><label>任務名稱<input name="title" required maxlength="${TASK_TITLE_MAX_LENGTH}" placeholder="接下來想完成什麼？" value="${escapeHtml(task?.title ?? "")}"></label><label>補充說明 <span class="optional">選填</span><textarea name="notes" maxlength="${TASK_NOTES_MAX_LENGTH}" rows="4" placeholder="記下需要留意的細節…">${escapeHtml(task?.notes ?? "")}</textarea></label><label>狀態<select name="status">${Object.entries(
    TASK_STATUS_LABELS,
  )
    .map(
      ([value, label]) =>
        `<option value="${value}" ${(task?.status ?? "todo") === value ? "selected" : ""}>${label}</option>`,
    )
    .join(
      "",
    )}</select></label><div class="dialog-actions"><button type="button" class="secondary" id="cancel-dialog">取消</button><button type="submit" class="primary">${task ? "儲存變更" : "新增任務"} ↗</button></div><p class="form-error" role="alert"></p></form>`;
}

export function accountMarkup(
  user: User,
  hasGoogle: boolean,
  hasPassword: boolean,
): string {
  return `<section class="page-heading"><div><span class="eyebrow">ONE ACCOUNT, YOUR PROGRESS</span><h1>你的帳號，你的進度。</h1><p>連結登入方式，讓資料始終留在同一個帳號。</p></div></section><section class="account-card"><h2>帳號資訊</h2><dl><div><dt>電子郵件</dt><dd>${escapeHtml(user.email)}</dd></div><div><dt>使用者 ID</dt><dd class="uid">${escapeHtml(user.uid)}</dd></div></dl><div class="provider"><div><b>Google 帳號</b><p>${hasGoogle ? "已連結，可使用 Google 登入。" : "連結後可用 Google 登入相同帳號。"}</p></div>${hasGoogle ? '<span class="provider-badge">已連結 ✓</span>' : '<button class="secondary" id="link-google">連結 Google</button>'}</div><div class="provider"><div><b>電子郵件與密碼</b><p>${hasPassword ? "已連結，可使用電子郵件與密碼登入。" : "為目前的 Google 帳號新增密碼登入方式。"}</p></div>${hasPassword ? '<span class="provider-badge">已連結 ✓</span>' : ""}</div>${!hasPassword ? '<form id="link-password"><label>新增密碼<input name="password" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="至少 8 個字元"></label><label>確認密碼<input name="confirm" type="password" autocomplete="new-password" minlength="8" maxlength="128" required placeholder="再輸入一次密碼"></label><button class="primary" type="submit">連結密碼登入 ↗</button></form>' : '<p class="account-help">若忘記密碼，可登出後在登入頁面申請重設。</p>'}<div class="account-note">連結時會驗證你對登入方式的控制權，不會僅憑相同信箱合併兩個既有帳號。連結成功後，兩種登入方式使用相同的使用者 ID 與待辦資料。</div></section>`;
}
