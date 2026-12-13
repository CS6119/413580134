import "./style.css";
import { auth } from "./firebase";
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  updatePassword,
  reload,
  linkWithPopup,
  sendPasswordResetEmail,
  type User,
} from "firebase/auth";
import {
  ensureProfile,
  startAccountLifecycle,
} from "./account-lifecycle";
import { type TaskStatus } from "./task-contract.mjs";
import {
  removeTask,
  saveTask,
  updateTaskStatus,
  type Task,
} from "./task-store";
import {
  accountMarkup,
  loginMarkup,
  taskDialogMarkup,
  taskListMarkup,
  tasksPageMarkup,
  workspaceMarkup,
} from "./views";
const root = document.querySelector<HTMLDivElement>("#app")!;
let currentUser: User | null = null;
let tasks: Task[] = [];
let mode: "login" | "register" = "login";
let filter: "all" | TaskStatus = "all";
let search = "";
let view: "tasks" | "account" = "tasks";
let ready = false;
let loadingTasks = true;
let messageTimer: ReturnType<typeof setTimeout>;
const google = new GoogleAuthProvider();
google.setCustomParameters({ prompt: "select_account" });

const get = <T extends HTMLElement>(selector: string) =>
  root.querySelector<T>(selector)!;

function toast(text: string, error = false) {
  const el = document.querySelector<HTMLDivElement>("#toast")!;
  el.textContent = text;
  el.className = `toast visible${error ? " error" : ""}`;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => el.classList.remove("visible"), 6500);
}

function errorText(error: unknown) {
  const code = (error as { code?: string })?.code;
  const messages: Record<string, string> = {
    "auth/invalid-credential": "電子郵件或密碼不正確，請重新確認。",
    "auth/email-already-in-use":
      "這個信箱已經註冊。若曾用 Google 登入，請先用 Google 登入，再到帳號設定連結密碼。",
    "auth/weak-password": "密碼強度不足，請使用至少 8 個字元。",
    "auth/invalid-email": "請輸入有效的電子郵件地址。",
    "auth/popup-closed-by-user": "登入視窗已關閉，可以重新嘗試。",
    "auth/popup-blocked": "瀏覽器封鎖了登入視窗，請允許此網站開啟彈出式視窗。",
    "auth/unauthorized-domain": "此網站網址尚未加入 Firebase 的授權網域。",
    "auth/account-exists-with-different-credential":
      "此信箱已有其他登入方式。請先使用原本的方式登入，再到帳號設定連結 Google。",
    "auth/credential-already-in-use":
      "這個登入方式已屬於另一個帳號，無法自動合併。請先確認原本的帳號。",
    "auth/provider-already-linked": "這個登入方式已完成連結。",
    "auth/requires-recent-login":
      "為了確認身分，請登出並重新登入，再執行這項操作。",
    "auth/too-many-requests": "嘗試次數過多，請稍後再試。",
    "auth/network-request-failed": "連線失敗，請檢查網路後重試。",
    "auth/operation-not-allowed": "此登入方式尚未在 Firebase 啟用。",
    "permission-denied": "資料存取權限不足，請確認登入狀態及 Firestore 規則。",
    unavailable: "目前無法連線到資料庫，請稍後重試。",
  };
  return (
    messages[code ?? ""] ??
    `操作未完成，請稍後再試${code ? `（${code}）` : "。"}`
  );
}

async function action(button: HTMLButtonElement, task: () => Promise<unknown>) {
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  try {
    await task();
  } catch (error) {
    toast(errorText(error), true);
  } finally {
    button.disabled = false;
    button.removeAttribute("aria-busy");
  }
}

function renderLogin() {
  root.innerHTML = loginMarkup(mode);
  get<HTMLButtonElement>("#login-tab").onclick = () => {
    mode = "login";
    renderLogin();
  };
  get<HTMLButtonElement>("#register-tab").onclick = () => {
    mode = "register";
    renderLogin();
  };
  get<HTMLButtonElement>("#google-login").onclick = (e) =>
    action(e.currentTarget as HTMLButtonElement, () =>
      signInWithPopup(auth, google),
    );
  get<HTMLFormElement>("#auth-form").onsubmit = (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const email = String(data.get("email")).trim();
    const password = String(data.get("password"));
    const name = String(data.get("name") ?? "").trim();
    void action(form.querySelector('button[type="submit"]')!, async () => {
      if (mode === "register") {
        if (!name) {
          toast("請輸入顯示名稱。", true);
          return;
        }
        const result = await createUserWithEmailAndPassword(
          auth,
          email,
          password,
        );
        await updateProfile(result.user, { displayName: name });
        await ensureProfile(result.user);
        if (currentUser?.uid === result.user.uid) renderWorkspace();
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    });
  };
  const forgot = root.querySelector<HTMLButtonElement>("#forgot");
  if (forgot)
    forgot.onclick = () => {
      const email = get<HTMLInputElement>('input[name="email"]');
      if (!email.value || !email.checkValidity()) {
        email.reportValidity();
        email.focus();
        toast("請先輸入有效的電子郵件地址。", true);
        return;
      }
      if (!window.confirm(`要寄送密碼重設郵件至 ${email.value.trim()} 嗎？`))
        return;
      void action(forgot, async () => {
        await sendPasswordResetEmail(auth, email.value.trim());
        toast("若此信箱有可用帳號，你將收到密碼重設郵件。");
      });
    };
}

function renderWorkspace() {
  const user = currentUser!;
  const name = user.displayName || user.email?.split("@")[0] || "使用者";
  root.innerHTML = workspaceMarkup(name, view, ready);
  get<HTMLButtonElement>("#nav-tasks").onclick = () => {
    view = "tasks";
    renderWorkspace();
  };
  get<HTMLButtonElement>("#nav-account").onclick = () => {
    view = "account";
    renderWorkspace();
  };
  get<HTMLButtonElement>("#logout").onclick = (e) =>
    action(e.currentTarget as HTMLButtonElement, () => signOut(auth));
  if (view === "tasks") renderTasksPage();
  else renderAccount();
}

function renderTasksPage() {
  get<HTMLElement>("#workspace-main").innerHTML = tasksPageMarkup(
    ready,
    filter,
    search,
  );
  get<HTMLButtonElement>("#new-task").onclick = () => openTaskDialog();
  root.querySelectorAll<HTMLButtonElement>("[data-filter]").forEach(
    (button) =>
      (button.onclick = () => {
        filter = button.dataset.filter as typeof filter;
        root
          .querySelectorAll<HTMLButtonElement>("[data-filter]")
          .forEach((b) => {
            b.classList.toggle("selected", b === button);
            b.setAttribute("aria-pressed", String(b === button));
          });
        renderTaskList();
      }),
  );
  get<HTMLInputElement>("#search").oninput = (e) => {
    search = (e.currentTarget as HTMLInputElement).value;
    renderTaskList();
  };
  renderTaskList();
}

function renderTaskList() {
  if (!currentUser || view !== "tasks" || !root.querySelector("#task-list"))
    return;
  get<HTMLElement>("#count-all").textContent = loadingTasks
    ? "—"
    : String(tasks.length);
  get<HTMLElement>("#count-doing").textContent = loadingTasks
    ? "—"
    : String(tasks.filter((t) => t.status === "doing").length);
  get<HTMLElement>("#count-done").textContent = loadingTasks
    ? "—"
    : String(tasks.filter((t) => t.status === "done").length);
  const visible = tasks.filter(
    (t) =>
      (filter === "all" || t.status === filter) &&
      `${t.title} ${t.notes}`
        .toLocaleLowerCase()
        .includes(search.toLocaleLowerCase()),
  );
  get<HTMLElement>("#task-list").innerHTML = taskListMarkup(
    visible,
    tasks.length,
    loadingTasks,
  );
  root.querySelectorAll<HTMLSelectElement>("[data-status]").forEach(
    (select) =>
      (select.onchange = async () => {
        select.disabled = true;
        try {
          await updateTaskStatus(
            currentUser!.uid,
            select.dataset.status!,
            select.value as TaskStatus,
          );
        } catch (error) {
          toast(errorText(error), true);
          renderTaskList();
        } finally {
          select.disabled = false;
        }
      }),
  );
  root
    .querySelectorAll<HTMLButtonElement>("[data-edit]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          openTaskDialog(tasks.find((t) => t.id === button.dataset.edit))),
    );
  root.querySelectorAll<HTMLButtonElement>("[data-delete]").forEach(
    (button) =>
      (button.onclick = () => {
        const task = tasks.find((t) => t.id === button.dataset.delete)!;
        if (!window.confirm(`確定刪除「${task.title}」？此操作無法復原。`))
          return;
        void action(button, async () => {
          await removeTask(currentUser!.uid, task.id);
          toast("任務已刪除。");
        });
      }),
  );
}

function openTaskDialog(task?: Task) {
  const dialog = document.createElement("dialog");
  dialog.className = "task-dialog";
  dialog.innerHTML = taskDialogMarkup(task);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove());
  dialog.querySelector<HTMLButtonElement>("#close-dialog")!.onclick = () =>
    dialog.close();
  dialog.querySelector<HTMLButtonElement>("#cancel-dialog")!.onclick = () =>
    dialog.close();
  dialog.querySelector("form")!.onsubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget as HTMLFormElement;
    const data = new FormData(form);
    const title = String(data.get("title")).trim();
    const error = form.querySelector<HTMLElement>(".form-error")!;
    if (!title) {
      error.textContent = "任務名稱不能只有空白。";
      return;
    }
    const button = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    )!;
    button.disabled = true;
    try {
      if (!currentUser || !ready) throw new Error("not-ready");
      const fields = {
        title,
        notes: String(data.get("notes")).trim(),
        status: String(data.get("status")) as TaskStatus,
      };
      await saveTask(currentUser.uid, task?.id, fields);
      dialog.close();
      toast(task ? "變更已儲存。" : "任務已新增，往前一步！");
    } catch (err) {
      error.textContent = errorText(err);
    } finally {
      button.disabled = false;
    }
  };
  dialog.showModal();
}

function renderAccount() {
  const user = currentUser!;
  const hasGoogle = user.providerData.some(
    (p) => p.providerId === "google.com",
  );
  const hasPassword = user.providerData.some(
    (p) => p.providerId === "password",
  );
  get<HTMLElement>("#workspace-main").innerHTML = accountMarkup(
    user,
    hasGoogle,
    hasPassword,
  );
  const linkGoogle = root.querySelector<HTMLButtonElement>("#link-google");
  if (linkGoogle)
    linkGoogle.onclick = () =>
      action(linkGoogle, async () => {
        await linkWithPopup(user, google);
        renderAccount();
        toast("Google 已連結，原本的任務資料會保留。");
      });
  const passwordForm = root.querySelector<HTMLFormElement>("#link-password");
  if (passwordForm)
    passwordForm.onsubmit = (e) => {
      e.preventDefault();
      const data = new FormData(passwordForm);
      const password = String(data.get("password"));
      if (password !== data.get("confirm")) {
        toast("兩次密碼輸入不一致。", true);
        return;
      }
      void action(
        passwordForm.querySelector<HTMLButtonElement>("button")!,
        async () => {
          // Set a password on the signed-in Google user. This keeps the same UID
          // and avoids the linkWithCredential email-already-in-use SDK issue.
          await updatePassword(user, password);
          await reload(user);
          passwordForm.reset();
          renderAccount();
          toast("密碼登入已連結，兩種方式會使用同一個帳號。");
        },
      );
    };
}

root.innerHTML = '<main class="loading-screen">正在開啟第 04 組工作台…</main>';
startAccountLifecycle({
  onUserChanged(user) {
    document.querySelectorAll("dialog").forEach((dialog) => dialog.remove());
    tasks = [];
    ready = false;
    loadingTasks = true;
    currentUser = user;
    if (!user) {
      view = "tasks";
      filter = "all";
      search = "";
      renderLogin();
      return;
    }
    renderWorkspace();
  },
  onReady() {
    ready = true;
    get<HTMLElement>("#connection").textContent = "已連線";
    const newButton = root.querySelector<HTMLButtonElement>("#new-task");
    if (newButton) newButton.disabled = false;
  },
  onTasksChanged(nextTasks, metadata) {
    tasks = nextTasks;
    loadingTasks = false;
    get<HTMLElement>("#connection").textContent = metadata.hasPendingWrites
      ? "正在同步…"
      : metadata.fromCache
        ? "正在連線…"
        : "已同步至雲端";
    renderTaskList();
  },
  onTasksError(error) {
    loadingTasks = false;
    ready = false;
    get<HTMLElement>("#connection").textContent = "資料連線失敗";
    const button = root.querySelector<HTMLButtonElement>("#new-task");
    if (button) button.disabled = true;
    renderTaskList();
    toast(errorText(error), true);
  },
  onProfileError(error) {
    loadingTasks = false;
    get<HTMLElement>("#connection").textContent = "資料連線失敗";
    renderTaskList();
    toast(`${errorText(error)} 請重新整理頁面以重試。`, true);
  },
});
