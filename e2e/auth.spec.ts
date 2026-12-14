import { expect, test } from "@playwright/test";
import { login, logout, register } from "./helpers";

test("註冊後進入工作台，登出後回到登入頁", async ({ page }) => {
  const { name } = await register(page, "王小明");
  await expect(page.locator(".sidebar-user b")).toHaveText(name);
  await expect(page.locator("#connection")).toHaveText(/已連線|已同步至雲端/);

  await logout(page);
  await expect(page.locator("#auth-title")).toHaveText("歡迎回來");
});

test("已註冊的帳號可以用電子郵件與密碼登入", async ({ page }) => {
  const { email, name } = await register(page, "陳大華");
  await logout(page);

  await login(page, email);
  await expect(page.locator(".sidebar-user b")).toHaveText(name);
  await expect(page.locator("#auth-form")).toHaveCount(0);
});
