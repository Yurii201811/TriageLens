import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { REVIEW_WORKSPACE_STORAGE_KEY } from "@/lib/review-workspace";

const reviewer = (page: Page) => page.getByRole("textbox", { name: /^Reviewer name/ });
const approve = (page: Page) => page.getByRole("button", { name: "Approve locally" });

test("filter context survives a review round trip without leaking free text", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.goto("/");
  await page.getByRole("link", { name: /^Needs review 2/ }).click();
  await page.getByRole("combobox", { name: "Owner", exact: true }).selectOption("API");
  await page.getByRole("combobox", { name: "Sort by", exact: true }).selectOption("confidence");
  const search = page.getByRole("searchbox");
  await search.fill("sandbox #1841");
  await page.getByRole("link", { name: /^Review issue #1841/ }).click();
  await expect(page.getByRole("link", { name: "Review", exact: true })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Back to queue" }).click();
  await expect(page).toHaveURL(/queue\?view=review&owner=API&sort=confidence$/);
  await expect(search).toHaveValue("sandbox #1841");
  await expect(page.getByRole("link", { name: /^Review issue/ })).toHaveCount(1);
  expect(requests.every((url) => !url.includes("sandbox"))).toBe(true);
  await search.fill("no such result");
  await expect(page.getByText("No matching issues")).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/queue$/);
  await expect(page.getByRole("link", { name: /^Review issue/ })).toHaveCount(4);
});

test("edited drafts, gates, approval, reopen, rejection, export and reset agree", async ({ page }) => {
  await page.goto("/issues/issue-1841");
  await reviewer(page).fill("Demo Reviewer");
  const draft = page.getByRole("textbox", { name: "Draft reply", exact: true });
  await draft.fill("Could you share the cache age?");
  await expect(approve(page)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Reject locally" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Generate mock draft" })).toBeDisabled();
  await page.getByRole("textbox", { name: "Draft change note", exact: true }).fill("Focus on evidence");
  await page.getByRole("button", { name: "Save local draft" }).click();
  await expect(approve(page)).toBeDisabled();
  await page.getByRole("button", { name: /Review gate · Evidence completeness/ }).click();
  await page.getByRole("combobox", { name: "Gate decision", exact: true }).selectOption("Passed");
  await page.getByRole("textbox", { name: "Review note", exact: true }).fill("Headers verified");
  await page.getByRole("button", { name: "Record gate decision" }).click();
  await approve(page).click();
  const rationale = page.getByRole("textbox", { name: "Decision rationale", exact: true });
  await expect(page.getByRole("button", { name: "Confirm approval" })).toBeDisabled();
  await rationale.fill("Evidence verified");
  await page.getByRole("button", { name: "Confirm approval" }).click();
  await expect(page.getByText("Approved locally", { exact: true })).toBeVisible();
  await page.reload();
  await expect(draft).toBeDisabled();
  await expect(draft).toHaveValue("Could you share the cache age?");
  await expect(page.getByRole("button", { name: /Review gate ·/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Reopen review" }).click();
  await rationale.fill("More evidence received");
  await page.getByRole("button", { name: "Confirm reopen" }).click();
  await page.getByRole("button", { name: "Reject locally" }).click();
  await rationale.fill("Owner requested changes");
  await page.getByRole("button", { name: "Confirm rejection" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download ledger" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^triagelens-ledger-.*\.json$/);
  const ledger = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(ledger.issues[1]).toMatchObject({ id: "issue-1841", status: "Rejected", draftReply: "Could you share the cache age?" });
  expect(ledger.issues[1].auditTrail[0]).toMatchObject({ action: "Draft rejected locally", actor: "Demo Reviewer" });
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await page.getByRole("button", { name: "Reset local data" }).click();
  await expect(reviewer(page)).toHaveValue("");
  await page.reload();
  await expect(reviewer(page)).toHaveValue("");
  await expect(page.getByText("Changes are saved in this browser.")).toBeVisible();
});

test("a decision can't lock a stale draft from another tab", async ({ page, context }) => {
  await page.goto("/issues/issue-1842");
  await reviewer(page).fill("Alex");
  await approve(page).click();
  await page.getByRole("textbox", { name: "Decision rationale", exact: true }).fill("Old decision");
  await expect(page.getByRole("button", { name: "Reject locally" })).toBeDisabled();
  const other = await context.newPage();
  await other.goto("/issues/issue-1842");
  await expect(reviewer(other)).toHaveValue("Alex");
  await other.getByRole("textbox", { name: "Draft reply", exact: true }).fill("Changed in the other tab");
  await other.getByRole("textbox", { name: "Draft change note", exact: true }).fill("Updated evidence");
  await other.getByRole("button", { name: "Save local draft" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("review or reviewer changed");
  await expect(page.getByRole("button", { name: "Confirm approval" })).toHaveCount(0);
  const unsaved = page.getByRole("textbox", { name: "Unsaved decision rationale" });
  await expect(unsaved).toHaveValue("Old decision");
  await expect(unsaved).toHaveJSProperty("readOnly", true);
  await expect(approve(page)).toBeDisabled();
  await page.getByRole("button", { name: "Discard rationale" }).click();
  await expect(approve(page)).toBeEnabled();
  await expect(page.getByRole("textbox", { name: "Draft reply", exact: true })).toHaveValue("Changed in the other tab");
});

test("a locked review keeps unsaved reply, change note and gate evidence available to copy", async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/issues/issue-1841");
  await reviewer(page).fill("Alex");
  const reply = "Does the stale result persist after a new search?";
  const note = "Separate the sandbox reproduction from user impact.";
  const evidence = "Sandbox only.\nWaiting for a cache age.";
  await page.getByRole("textbox", { name: "Draft reply", exact: true }).fill(reply);
  await page.getByRole("textbox", { name: "Draft change note" }).fill(note);
  await page.getByRole("button", { name: /Review gate · Evidence completeness/ }).click();
  await page.getByRole("textbox", { name: "Review note" }).fill(evidence);
  const other = await context.newPage();
  await other.goto("/issues/issue-1841");
  await expect(reviewer(other)).toHaveValue("Alex");
  await other.getByRole("button", { name: "Reject locally" }).click();
  await other.getByRole("textbox", { name: "Decision rationale", exact: true }).fill("Missing response details");
  await other.getByRole("button", { name: "Confirm rejection" }).click();
  await expect(page.getByText("Rejected locally", { exact: true })).toBeVisible();

  for (const [name, text] of [
    ["Unsaved reply", reply],
    ["Unsaved draft change note", note],
    ["Unsaved gate note · Evidence completeness", evidence]
  ]) {
    const field = page.getByRole("textbox", { name, exact: true });
    await expect(field).toHaveValue(text);
    await expect(field).toHaveJSProperty("readOnly", true);
    await field.focus();
    await expect(field).toBeFocused();
  }
  const ledger = await page.evaluate((key) => localStorage.getItem(key), REVIEW_WORKSPACE_STORAGE_KEY);
  expect(ledger).not.toContain(reply);
  expect(ledger).not.toContain(note);
  expect(ledger).not.toContain("Sandbox only.");
  const reopen = page.getByRole("button", { name: "Reopen review" });
  await expect(reopen).toBeDisabled();
  await page.getByRole("button", { name: "Discard edits" }).click();
  await expect(reopen).toBeDisabled();
  await page.getByRole("button", { name: "Discard gate note" }).click();
  await expect(reopen).toBeEnabled();
  expect(await page.evaluate((key) => localStorage.getItem(key), REVIEW_WORKSPACE_STORAGE_KEY)).toBe(ledger);
});

test("an unreadable ledger is preserved through edits and reload", async ({ page }) => {
  await page.addInitScript((key) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, "not-json");
  }, REVIEW_WORKSPACE_STORAGE_KEY);
  await page.goto("/settings");
  await expect(page.getByRole("main").getByRole("alert")).toContainText("left untouched");
  await reviewer(page).fill("Temporary");
  expect(await page.evaluate((key) => localStorage.getItem(key), REVIEW_WORKSPACE_STORAGE_KEY)).toBe("not-json");
  await page.reload();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("left untouched");
  await expect(reviewer(page)).toHaveValue("");
});

test("phone layout keeps filters and decision controls reachable", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/queue");
  await page.getByRole("button", { name: /Approval ready/ }).click();
  await page.getByRole("link", { name: /^Review issue #1842/ }).click();
  await reviewer(page).fill("Alex");
  await page.getByRole("textbox", { name: "Draft reply", exact: true }).fill("Unsaved draft");
  await expect(approve(page)).toBeDisabled();
  await page.getByRole("button", { name: "Discard edits" }).click();
  await approve(page).click();
  const confirm = page.getByRole("button", { name: "Confirm approval" });
  await confirm.scrollIntoViewIfNeeded();
  await expect(confirm).toBeInViewport({ ratio: 1 });
});

test("leaving with unsaved edits and replacing saved work both need confirmation", async ({ page }) => {
  await page.goto("/issues/issue-1842");
  await reviewer(page).fill("Alex");
  const draft = page.getByRole("textbox", { name: "Draft reply" });
  await draft.fill("Reviewed text");
  let prompted = false;
  page.once("dialog", async (dialog) => {
    prompted = dialog.message().includes("unsaved edits");
    await dialog.dismiss();
  });
  await page.getByRole("link", { name: "Back to queue" }).click();
  expect(prompted).toBe(true);
  await expect(draft).toHaveValue("Reviewed text");
  await page.getByRole("textbox", { name: "Draft change note" }).fill("More concise");
  await page.getByRole("button", { name: "Save local draft" }).click();
  await page.getByRole("button", { name: "Generate mock draft" }).click();
  await page.getByRole("button", { name: "Keep saved reply" }).click();
  await expect(draft).toHaveValue("Reviewed text");
  await page.getByRole("button", { name: "Generate mock draft" }).click();
  await page.getByRole("button", { name: "Replace saved reply" }).click();
  await expect(draft).toHaveValue(/^Thanks for the detailed replay steps/);
  await page.getByRole("link", { name: /Next open/ }).click();
  await expect(page).toHaveURL(/\/issues\/issue-1841$/);
});
