import { expect, type Page } from "@playwright/test";

export const PASSWORD = "E2ePassw0rd!";

export function uniqueEmail(prefix = "e2e") {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.com`;
}

export async function openRegister(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "註冊帳號" }).click();
  await expect(page.locator('input[name="name"]')).toBeVisible();
}

export async function openLogin(page: Page) {
  await page.goto("/");
  await page.locator("#login-tab").click();
  await expect(page.locator('input[name="email"]')).toBeVisible();
}

export async function register(
  page: Page,
  name = "E2E 組員",
): Promise<{ email: string; name: string }> {
  const email = uniqueEmail();
  await openRegister(page);
  await page.locator('input[name="name"]').fill(name);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(PASSWORD);
  await page.locator('#auth-form button[type="submit"]').click();
  await expect(page.locator("#workspace-main")).toBeVisible();
  await expect(page.locator("#new-task")).toBeEnabled();
  return { email, name };
}

export async function login(page: Page, email: string, password = PASSWORD) {
  await openLogin(page);
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.locator('#auth-form button[type="submit"]').click();
  await expect(page.locator("#workspace-main")).toBeVisible();
  await expect(page.locator("#new-task")).toBeEnabled();
}

export async function logout(page: Page) {
  await page.locator("#logout").click();
  await expect(page.locator("#auth-form")).toBeVisible();
}

export function taskRow(page: Page, title: string) {
  return page.locator("article.task-row", { hasText: title });
}

export async function createTask(
  page: Page,
  title: string,
  options: { notes?: string; status?: "todo" | "doing" | "done" } = {},
) {
  await page.locator("#new-task").click();
  const dialog = page.locator("dialog.task-dialog");
  await expect(dialog).toBeVisible();
  await dialog.locator('input[name="title"]').fill(title);
  if (options.notes) await dialog.locator('textarea[name="notes"]').fill(options.notes);
  if (options.status) {
    await dialog.locator('select[name="status"]').selectOption(options.status);
  }
  await dialog.getByRole("button", { name: /新增任務/ }).click();
  await expect(dialog).toBeHidden();
  await expect(taskRow(page, title)).toBeVisible();
}
