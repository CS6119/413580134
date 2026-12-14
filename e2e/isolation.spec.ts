import { expect, test } from "@playwright/test";
import { createTask, logout, register, taskRow } from "./helpers";

test("帳號 B 看不到帳號 A 的任務", async ({ page }) => {
  await register(page, "帳號 A");
  await createTask(page, "只屬於 A 的任務");
  await logout(page);

  await register(page, "帳號 B");
  await expect(page.locator("#count-all")).toHaveText("0");
  await expect(page.locator("#task-list")).toContainText("從第一個小目標開始");
  await expect(taskRow(page, "只屬於 A 的任務")).toHaveCount(0);

  await page.locator("#search").fill("只屬於 A 的任務");
  await expect(taskRow(page, "只屬於 A 的任務")).toHaveCount(0);
});
