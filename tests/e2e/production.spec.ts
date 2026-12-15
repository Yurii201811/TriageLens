import { expect, test } from "@playwright/test";
import pkg from "../../package.json" with { type: "json" };

test("the production queue hydrates and responds to filtering", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  await page.goto("/queue");
  await expect(page.getByText(`v${pkg.version}`, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: /High risk/ }).click();
  await expect(page.getByRole("link", { name: /^Review issue #/ })).toHaveCount(1);
  await expect(page.getByRole("link", { name: /^Review issue #1840/ })).toBeVisible();
  expect(errors).toEqual([]);
});
