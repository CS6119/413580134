import { expect, test } from "@playwright/test";
import { createTask, openRegister, register, taskRow } from "./helpers";

test("空白標題被前端擋下並顯示錯誤", async ({ page }) => {
  await register(page, "驗證測試員");
  await page.locator("#new-task").click();
  const dialog = page.locator("dialog.task-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('input[name="title"]').fill("   ");
  await dialog.getByRole("button", { name: /新增任務/ }).click();

  await expect(dialog.locator(".form-error")).toHaveText("任務名稱不能只有空白。");
  await expect(dialog).toBeVisible();
});

test("標題 160 字元可建立，表單上限與規則一致", async ({ page }) => {
  await register(page, "邊界測試員");
  const maxTitle = `邊界-${"a".repeat(157)}`;
  expect(maxTitle).toHaveLength(160);

  await page.locator("#new-task").click();
  const dialog = page.locator("dialog.task-dialog");
  await expect(dialog.locator('input[name="title"]')).toHaveAttribute(
    "maxlength",
    "160",
  );
  await expect(dialog.locator('textarea[name="notes"]')).toHaveAttribute(
    "maxlength",
    "2000",
  );
  await dialog.locator('button[type="button"]#cancel-dialog').click();

  await createTask(page, maxTitle);
  await expect(taskRow(page, maxTitle).locator("h3")).toHaveText(maxTitle);
});

test("註冊密碼少於 8 字元會被表單驗證擋下", async ({ page }) => {
  await openRegister(page);
  await page.locator('input[name="name"]').fill("短密碼");
  await page.locator('input[name="email"]').fill(`short-${Date.now()}@example.com`);
  await page.locator('input[name="password"]').fill("1234567");
  await expect(page.locator('input[name="password"]')).toHaveAttribute(
    "minlength",
    "8",
  );
  const valid = await page
    .locator("#auth-form")
    .evaluate((form) => (form as HTMLFormElement).checkValidity());
  expect(valid).toBe(false);
  await expect(page.locator("#auth-form")).toBeVisible();
});
