import { expect, test } from "@playwright/test";
import { createTask, register, taskRow } from "./helpers";

test("新增任務後出現在清單，可用關鍵字搜尋與狀態篩選", async ({ page }) => {
  await register(page, "任務測試員");
  await createTask(page, "準備期末簡報", { notes: "整理架構圖" });
  await createTask(page, "練習英文口說", { status: "doing" });

  await expect(page.locator("#count-all")).toHaveText("2");
  await expect(page.locator("#count-doing")).toHaveText("1");

  await page.locator("#search").fill("簡報");
  await expect(taskRow(page, "準備期末簡報")).toBeVisible();
  await expect(taskRow(page, "練習英文口說")).toHaveCount(0);

  await page.locator("#search").fill("");
  await page.locator('[data-filter="doing"]').click();
  await expect(taskRow(page, "練習英文口說")).toBeVisible();
  await expect(taskRow(page, "準備期末簡報")).toHaveCount(0);
});

test("編輯標題、切換狀態與刪除任務", async ({ page }) => {
  await register(page, "狀態測試員");
  await createTask(page, "舊的任務名稱");

  await page.getByRole("button", { name: "編輯 舊的任務名稱" }).click();
  const dialog = page.locator("dialog.task-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('input[name="title"]').fill("新的任務名稱");
  await dialog.getByRole("button", { name: /儲存變更/ }).click();
  await expect(dialog).toBeHidden();
  await expect(taskRow(page, "新的任務名稱")).toBeVisible();

  const row = taskRow(page, "新的任務名稱");
  await row.locator("select[data-status]").selectOption("done");
  await expect(row.locator("select[data-status]")).toHaveValue("done");
  await expect(page.locator("#count-done")).toHaveText("1");

  page.once("dialog", (confirm) => confirm.accept());
  await page.getByRole("button", { name: "刪除 新的任務名稱" }).click();
  await expect(taskRow(page, "新的任務名稱")).toHaveCount(0);
  await expect(page.locator("#toast")).toContainText("任務已刪除");
});
