#!/usr/bin/env node
// 證據截圖腳本：Auth／Firestore Emulator ＋ Vite ＋ Playwright。
// 由 firebase emulators:exec 包住執行，例如：
//   firebase emulators:exec --only auth,firestore --project uxd2026-413580134 \
//     "node scripts/capture-evidence.mjs"
// 只讀取與截圖，不改動產品程式碼。
import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(ROOT, "docs", "evidence", "screenshots");
const BASE = "http://127.0.0.1:5173";
const PASSWORD = "E2ePassw0rd!";
const PROJECT = "uxd2026-413580134";
const stamp = () => new Date().toISOString();

mkdirSync(OUT, { recursive: true });

const manifest = [];
let vite;

async function waitFor(url, timeoutMs = 90_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // 服務尚未啟動，繼續等
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`等待逾時：${url}`);
}

function uniqueEmail(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

async function shot(page, id, slug, caption, ac, post, note = "") {
  const file = `${id}-${slug}.png`;
  await page.screenshot({ path: join(OUT, file), fullPage: false });
  manifest.push({ id, file, caption, ac, post, note, capturedAt: stamp() });
  console.log(`captured ${id} ${file}`);
}

async function register(page, name, email) {
  await page.getByRole("button", { name: "註冊帳號" }).click();
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('#auth-form button[type="submit"]').click();
  await page.locator("#workspace-main").waitFor({ state: "visible" });
  await page.locator("#new-task").waitFor({ state: "visible" });
}

async function login(page, email) {
  await page.locator("#login-tab").click();
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('#auth-form button[type="submit"]').click();
  await page.locator("#workspace-main").waitFor({ state: "visible" });
}

async function logout(page) {
  await page.locator("#logout").click();
  await page.locator("#auth-form").waitFor({ state: "visible" });
}

async function createTask(page, title, options = {}) {
  await page.locator("#new-task").click();
  const dialog = page.locator("dialog.task-dialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.locator('input[name="title"]').fill(title);
  if (options.notes) await dialog.locator('textarea[name="notes"]').fill(options.notes);
  if (options.status) await dialog.locator('select[name="status"]').selectOption(options.status);
  await dialog.getByRole("button", { name: /新增任務/ }).click();
  await dialog.waitFor({ state: "hidden" });
  await page.locator("article.task-row", { hasText: title }).waitFor({ state: "visible" });
}

const emailA = uniqueEmail("capture-a");
const emailB = uniqueEmail("capture-b");

try {
  console.log("啟動 Vite…");
  vite = spawn("npx", ["vite", "--host", "127.0.0.1", "--port", "5173", "--strictPort"], {
    cwd: ROOT,
    env: { ...process.env, VITE_USE_EMULATORS: "true" },
    shell: true,
    stdio: "ignore",
  });
  await waitFor(BASE);

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    locale: "zh-TW",
  });
  const page = await context.newPage();

  // S01 登入頁
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.locator("#google-login").waitFor({ state: "visible" });
  await shot(page, "S01", "login-page", "登入頁：Google 與電子郵件兩種登入方式", "AC-01", "");

  // S02 Google 帳號選擇（Auth Emulator 模擬）：先建立一個模擬帳號
  const googleEmail = "demo.google@example.com";
  const openGooglePopup = async () => {
    const popupPromise = page.waitForEvent("popup", { timeout: 15_000 }).catch(() => null);
    await page.locator("#google-login").click();
    return popupPromise;
  };

  let popup = await openGooglePopup();
  if (popup) {
    await popup.waitForLoadState("domcontentloaded").catch(() => {});
    await popup.waitForTimeout(1_000);
    await popup.getByText("Add new account").click();
    await popup.locator("#email-input").fill(googleEmail);
    await popup.locator("#display-name-input").fill("Demo Google");
    await popup.locator("#screen-name-input").fill("demo_google");
    const closed = popup.waitForEvent("close", { timeout: 20_000 }).catch(() => null);
    await popup.locator("#sign-in").click();
    await closed;
    await page.locator("#workspace-main").waitFor({ state: "visible" });
    await page.waitForTimeout(800);
  }

  // 登出後再開一次，截「帳號選擇」清單
  await page.locator("#logout").click();
  await page.locator("#auth-form").waitFor({ state: "visible" });
  popup = await openGooglePopup();
  if (popup) {
    await popup.waitForLoadState("domcontentloaded").catch(() => {});
    await popup.waitForTimeout(1_200);
    await popup.screenshot({ path: join(OUT, "S02-google-account-chooser.png") });
    manifest.push({
      id: "S02",
      file: "S02-google-account-chooser.png",
      caption: "Google 帳號選擇（Auth Emulator 模擬帳號，非真實 OAuth）",
      ac: "AC-01",
      post: "",
      note: "Auth Emulator 模擬畫面",
      capturedAt: stamp(),
    });
    console.log("captured S02 S02-google-account-chooser.png");

    const done = popup.waitForEvent("close", { timeout: 20_000 }).catch(() => null);
    await popup.getByText(googleEmail).click();
    await done;
    await page.locator("#workspace-main").waitFor({ state: "visible" });
    await page.waitForTimeout(800);
    await shot(page, "S02b", "google-workspace", "以 Google 帳號登入後的工作台（Emulator 模擬帳號）", "AC-01", "");

    await page.locator("#nav-account").click();
    await page.waitForTimeout(800);
    await shot(page, "S02c", "google-linked", "帳號頁顯示 Google 已連結與使用者 ID", "AC-02", "");
    await logout(page);
  } else {
    await shot(page, "S02", "google-account-chooser", "Google 登入按鈕（popup 未開啟）", "AC-01", "", "popup 未開啟，僅拍按鈕");
  }
  await page.waitForTimeout(500);

  // S03 註冊後工作台空狀態
  await register(page, "王小明", emailA);
  await page.waitForTimeout(600);
  await shot(page, "S03", "workspace-empty", "註冊後進入工作台，尚無任務", "AC-01", "");

  // S04 新增兩筆任務
  await createTask(page, "準備期末簡報", { notes: "整理架構圖與測試證據" });
  await createTask(page, "練習英文口說", { status: "doing" });
  await page.waitForTimeout(400);
  await shot(page, "S04", "task-list", "新增任務後出現在清單，顯示狀態統計", "AC-01", "POST-04");

  // S05 搜尋
  await page.locator("#search").fill("簡報");
  await page.waitForTimeout(400);
  await shot(page, "S05", "search", "關鍵字搜尋「簡報」只剩一筆", "AC-01", "POST-04");

  // S06 篩選
  await page.locator("#search").fill("");
  await page.locator('[data-filter="doing"]').click();
  await page.waitForTimeout(400);
  await shot(page, "S06", "filter-doing", "狀態篩選「進行中」", "AC-01", "POST-04");

  // S07 編輯對話框
  await page.locator('[data-filter="all"]').click();
  await page.getByRole("button", { name: "編輯 準備期末簡報" }).click();
  const dialog = page.locator("dialog.task-dialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.locator('input[name="title"]').fill("準備期末簡報（更新）");
  await page.waitForTimeout(300);
  await shot(page, "S07", "edit-dialog", "編輯任務對話框", "AC-01", "POST-04");
  await dialog.getByRole("button", { name: /儲存變更/ }).click();
  await dialog.waitFor({ state: "hidden" });

  // S08 狀態切換
  const row = page.locator("article.task-row", { hasText: "準備期末簡報（更新）" });
  await row.locator("select[data-status]").selectOption("done");
  await page.waitForTimeout(600);
  await shot(page, "S08", "status-change", "任務狀態切換為已完成，統計同步更新", "AC-01", "POST-04");

  // S09 刪除後提示
  page.once("dialog", (confirm) => confirm.accept());
  await page.getByRole("button", { name: "刪除 準備期末簡報（更新）" }).click();
  await page.locator("#toast").waitFor({ state: "visible" });
  await page.waitForTimeout(300);
  await shot(page, "S09", "delete-toast", "刪除任務後顯示提示", "AC-01", "POST-04");

  // S10 租戶隔離
  await logout(page);
  await register(page, "帳號 B", emailB);
  await page.waitForTimeout(600);
  await page.locator("#search").fill("練習英文口說");
  await page.waitForTimeout(400);
  await shot(page, "S10", "tenant-isolation", "帳號 B 搜尋帳號 A 的任務，結果為 0 筆", "AC-03", "POST-05");

  // S11 空白標題
  await page.locator("#new-task").click();
  const blankDialog = page.locator("dialog.task-dialog");
  await blankDialog.waitFor({ state: "visible" });
  await blankDialog.locator('input[name="title"]').fill("   ");
  await blankDialog.getByRole("button", { name: /新增任務/ }).click();
  await blankDialog.locator(".form-error").waitFor({ state: "visible" });
  await page.waitForTimeout(300);
  await shot(page, "S11", "validation-blank", "空白標題被表單擋下並顯示錯誤", "AC-04", "");

  // S12 160 字邊界
  const maxTitle = `邊界-${"a".repeat(157)}`;
  await blankDialog.locator('input[name="title"]').fill(maxTitle);
  await blankDialog.locator('textarea[name="notes"]').fill("160 字元上限測試");
  await blankDialog.getByRole("button", { name: /新增任務/ }).click();
  await blankDialog.waitFor({ state: "hidden" });
  await page.locator("#search").fill("");
  await page.waitForTimeout(400);
  await shot(page, "S12", "validation-max-length", "160 字元標題可建立，符合契約上限", "AC-04", "");

  // S13 短密碼
  await logout(page);
  await page.getByRole("button", { name: "註冊帳號" }).click();
  await page.locator('input[name="name"]').fill("短密碼測試");
  await page.locator('input[name="email"]').fill(uniqueEmail("short"));
  await page.locator('input[name="password"]').fill("1234567");
  const valid = await page
    .locator("#auth-form")
    .evaluate((form) => form.checkValidity());
  await page.waitForTimeout(300);
  await shot(page, "S13", "validation-short-password", "7 字元密碼被 HTML 表單驗證擋下", "AC-04", "", `checkValidity=${valid}`);

  // S14 帳號頁
  await login(page, emailA);
  await page.locator("#nav-account").click();
  await page.waitForTimeout(600);
  await shot(page, "S14", "account-page", "帳號頁顯示電子郵件與使用者 ID", "AC-02", "");

  // S15 登出
  await logout(page);
  await page.waitForTimeout(400);
  await shot(page, "S15", "logout", "登出後回到登入頁", "AC-01", "POST-03");

  await browser.close();
} catch (error) {
  console.error("截圖失敗：", error.message);
  process.exitCode = 1;
} finally {
  if (vite && process.platform === "win32") {
    spawn("taskkill", ["/pid", String(vite.pid), "/T", "/F"], { stdio: "ignore" });
  } else if (vite) {
    vite.kill("SIGTERM");
  }
}

// ---- POST-05：以 Firestore REST 取得跨帳號 403 ----
const AUTH = "http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1";
const FIRESTORE = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`;

async function signIn(email) {
  const res = await fetch(`${AUTH}/accounts:signInWithPassword?key=fake-api-key`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password: PASSWORD, returnSecureToken: true }),
  });
  return { status: res.status, body: await res.json() };
}

const lines = [];
lines.push("POST-05 跨帳號讀取驗證（Firestore Emulator REST）");
lines.push(`執行時間：${stamp()}`);
lines.push(`專案：${PROJECT}（Emulator，非正式雲端）`);
lines.push("");

try {
  const a = await signIn(emailA);
  const b = await signIn(emailB);
  lines.push(`[1] 帳號 A 登入 status=${a.status} uid=${a.body.localId}`);
  lines.push(`[2] 帳號 B 登入 status=${b.status} uid=${b.body.localId}`);
  lines.push("");

  const listRes = await fetch(`${FIRESTORE}/users/${a.body.localId}/tasks`, {
    headers: { authorization: `Bearer ${a.body.idToken}` },
  });
  const listBody = await listRes.json();
  lines.push(`[3] GET users/${a.body.localId}/tasks（A 的 token）status=${listRes.status}`);
  const docs = listBody.documents ?? [];
  lines.push(`    回傳文件數：${docs.length}`);
  const target = docs[0]?.name;
  lines.push(`    目標文件：${target ?? "（無）"}`);
  lines.push("");

  if (!target) throw new Error("帳號 A 沒有可讀取的任務文件");
  const docPath = target.split("/documents/")[1];
  lines.push(`    文件路徑：${docPath}`);
  lines.push("");

  const forbidden = await fetch(`${FIRESTORE}/${docPath}`, {
    headers: { authorization: `Bearer ${b.body.idToken}` },
  });
  const forbiddenBody = await forbidden.json();
  lines.push(`[4] GET ${docPath}（B 的 token）status=${forbidden.status}`);
  lines.push(`    response: ${JSON.stringify(forbiddenBody)}`);
  lines.push("");

  const anon = await fetch(`${FIRESTORE}/${docPath}`);
  const anonBody = await anon.json();
  lines.push(`[5] 同上，不帶 token status=${anon.status}`);
  lines.push(`    response: ${JSON.stringify(anonBody)}`);
  lines.push("");

  const denied =
    forbidden.status === 403 &&
    JSON.stringify(forbiddenBody).includes("PERMISSION_DENIED");
  lines.push(`結論：${denied ? "PASS" : "FAIL"}，跨帳號讀取被 Rules 拒絕（403 PERMISSION_DENIED）`);
  lines.push("備註：本輸出為 Emulator REST 驗證，不是 Firebase Console 截圖。");
  writeFileSync(join(ROOT, "docs", "evidence", "post-05-rest-403.txt"), lines.join("\n") + "\n");
  console.log(`POST-05 REST：${denied ? "PASS" : "FAIL"}`);
  if (!denied) process.exitCode = 1;
} catch (error) {
  lines.push(`執行失敗：${error.message}`);
  writeFileSync(join(ROOT, "docs", "evidence", "post-05-rest-403.txt"), lines.join("\n") + "\n");
  console.error("POST-05 失敗：", error.message);
  process.exitCode = 1;
}

// ---- manifest ----
writeFileSync(
  join(OUT, "manifest.json"),
  JSON.stringify(
    {
      project: PROJECT,
      mode: "Firebase Auth／Firestore Emulator，非正式雲端",
      capturedAt: stamp(),
      items: manifest,
    },
    null,
    2,
  ) + "\n",
);

const rows = manifest
  .map((m) => `| ${m.id} | ${m.file} | ${m.caption} | ${m.ac} | ${m.post || "—"} | ${m.note || "—"} |`)
  .join("\n");
writeFileSync(
  join(OUT, "README.md"),
  `# 證據截圖索引\n\n` +
    `- 來源：Firebase Auth／Firestore Emulator ＋ 本機 Vite（\`VITE_USE_EMULATORS=true\`）\n` +
    `- 擷取時間：${stamp()}\n` +
    `- 限制：Emulator 模擬，非真實 Google OAuth、非 Firebase Console\n\n` +
    `| 編號 | 檔案 | 圖說 | 對應 AC | 對應 POST | 備註 |\n` +
    `| --- | --- | --- | --- | --- | --- |\n${rows}\n`,
);

console.log(`完成：${manifest.length} 張截圖，輸出於 docs/evidence/screenshots/`);
