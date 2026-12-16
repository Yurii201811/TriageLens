import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { example } from "@/worksheet/example";

const offline = pathToFileURL(resolve("public/retest/TriageLens-Retest.html")).href;
const text = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const build = (page: Page, side: string) => page.getByRole("group", { name: "Build " + side, exact: true });
const sampleFile = (body: string) => ({
  name: "sample.txt",
  mimeType: "text/plain",
  buffer: Buffer.from(body)
});
async function upload(page: Page, file: string) {
  const waiting = page.waitForEvent("filechooser");
  await button(page, "Open JSON").click();
  const chooser = await waiting;
  await chooser.setFiles({ name: "sample.json", mimeType: "application/json", buffer: Buffer.from(file) });
}
async function replaceFile(page: Page, file: string, accept: boolean) {
  const decision = page.waitForEvent("dialog").then(async (dialog) => {
    expect(dialog.type()).toBe("confirm");
    if (accept) await dialog.accept();
    else await dialog.dismiss();
  });
  await Promise.all([decision, upload(page, file)]);
  await expect(page.locator("body")).not.toHaveAttribute("inert", "");
}
async function save(page: Page, name: string) {
  const ready = page.waitForEvent("download");
  await button(page, name).click();
  const download = await ready;
  return { name: download.suggestedFilename(), contents: await readFile(await download.path(), "utf8") };
}
async function fits(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}
async function create(page: Page) {
  await button(page, "New retest").click();
  await text(page, "Neutral title").fill("Sort a list");
  await text(page, "Steps to repeat on both builds").fill("Load the sample.\nSort the list.");
  await text(page, "Question for the tester").fill("Which row comes first?");
  await build(page, "A").getByRole("textbox").fill("Build red");
  await build(page, "B").getByRole("textbox").fill("Build blue");
  await text(page, "Reported behavior").fill("PRIVATE-REPORT");
  await text(page, "Who is affected").fill("PRIVATE-IMPACT");
  await text(page, "Expected result").fill("PRIVATE-EXPECTATION");
}

test("the dashboard opens the real worksheet and downloads a self-contained copy", async ({
  page,
  context
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Open worksheet" }).click();
  await expect(page.getByText("Observed only in A", { exact: true })).toBeVisible();
  const portable = await page.request.get("/retest/TriageLens-Retest.html");
  expect(portable.headers()["content-disposition"]).toContain("attachment");
  expect((await portable.body()).toString()).toContain('href="" download="TriageLens-Retest.html"');
  const ready = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download offline app" }).click();
  const file = await ready;
  expect(file.suggestedFilename()).toBe("TriageLens-Retest.html");
  expect(await readFile(await file.path())).toEqual(
    await readFile(resolve("public/retest/TriageLens-Retest.html"))
  );
  const original = await page.evaluate(() => JSON.stringify(localStorage));
  await context.setOffline(true);
  await page.getByLabel("Reported behavior in B").selectOption("mixed");
  await expect(page.getByText("Inconclusive result", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(original);
});

test("independent phone retest, private save, restore, mismatch and edited report all work offline", async ({
  browser
}) => {
  const author = await browser.newContext({ offline: true, viewport: { width: 1280, height: 820 } });
  const remote = await browser.newContext({ offline: true, viewport: { width: 320, height: 680 } });
  const requests: string[] = [],
    errors: string[] = [];
  for (const c of [author, remote]) {
    c.on("request", (r) => {
      if (/^https?:/.test(r.url())) requests.push(r.url());
    });
    c.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  }
  try {
    const owner = await author.newPage();
    await owner.goto(offline);
    await create(owner);
    await build(owner, "A").getByText("Add a file digest").click();
    await build(owner, "A").locator('input[type="file"]').setInputFiles(sampleFile("copy A"));
    await expect(build(owner, "A").getByText("File digest recorded")).toBeVisible();
    await button(owner, "Prepare request").click();
    await expect(owner.getByText("Awaiting observations", { exact: true })).toBeVisible();
    const backup = await save(owner, "Save private review");
    const request = await save(owner, "Download request");
    expect(request.name).toMatch(/^triagelens-request-.+\.json$/);
    expect(backup.name).toContain("-private-");
    expect(backup.contents).toContain("PRIVATE-EXPECTATION");
    expect(request.contents).not.toMatch(/PRIVATE-|sample\.txt|copy A/);
    expect(JSON.parse(request.contents).plan.a.sha256).toBe(
      createHash("sha256").update("copy A").digest("hex")
    );
    await owner.close();

    const tester = await remote.newPage();
    await tester.goto(offline);
    await upload(tester, request.contents);
    await expect(tester.getByRole("heading", { name: "Sort a list" })).toBeVisible();
    await expect(tester.getByText("PRIVATE-IMPACT")).toHaveCount(0);
    await expect(button(tester, "Preview Markdown")).toBeHidden();
    await fits(tester);
    const a = build(tester, "A"),
      b = build(tester, "B");
    await a.getByText("Check your copy").click();
    const file = a.locator('input[type="file"]');
    await file.setInputFiles(sampleFile("copy B"));
    await expect(tester.getByRole("alert")).toContainText("differs");
    await file.setInputFiles(sampleFile(""));
    await expect(tester.getByRole("alert")).toContainText("nonempty");
    await expect(a.getByRole("button", { name: "Clear file" })).toBeVisible();
    await file.setInputFiles(sampleFile("copy A"));
    await expect(a.getByText("File digest matches")).toBeVisible();
    await tester.getByLabel(/Test environment/).fill("Sample phone 1");
    await a.getByRole("textbox").fill("Row 9");
    await b.getByRole("textbox").fill("Row 10");
    await fits(tester);
    const observations = await save(tester, "Download observations");
    await expect(
      tester.getByRole("status").filter({ hasText: "Return the observations JSON" })
    ).toBeInViewport();
    expect(observations.name).toContain("-observations-");
    expect(observations.contents).not.toMatch(/PRIVATE-|Which row|copy A/);

    const reviewer = await author.newPage();
    await reviewer.goto(offline);
    await upload(reviewer, observations.contents);
    await expect(reviewer.getByRole("alert")).toContainText("different request");
    await expect(reviewer.getByText("Observed only in A", { exact: true })).toBeVisible();
    await upload(reviewer, backup.contents);
    await upload(reviewer, observations.contents);
    await expect(reviewer.getByText("Review both observations", { exact: true })).toBeVisible();
    await expect(reviewer.getByText("Matching file digest")).toHaveCount(1);
    await expect(reviewer.getByText("File not checked")).toHaveCount(1);
    await reviewer.getByLabel("Reported behavior in A").selectOption("seen");
    await reviewer.getByLabel("Reported behavior in B").selectOption("absent");
    const reviewed = await save(reviewer, "Save judgements");
    await expect(
      reviewer.getByRole("status").filter({ hasText: "Private review download" })
    ).toBeInViewport();
    await upload(reviewer, observations.contents);
    await expect(reviewer.getByRole("status").filter({ hasText: "already in the review" })).toBeVisible();
    await expect(reviewer.getByText("Observed only in A", { exact: true })).toBeVisible();
    const altered = JSON.parse(observations.contents);
    altered.a.notes = "Another observation";
    await replaceFile(reviewer, JSON.stringify(altered), false);
    await expect(reviewer.getByText("Row 9", { exact: true })).toBeVisible();
    await replaceFile(reviewer, JSON.stringify(altered), true);
    await expect(reviewer.getByText("Review both observations", { exact: true })).toBeVisible();
    await expect(reviewer.getByText("Another observation", { exact: true })).toBeVisible();
    await replaceFile(reviewer, reviewed.contents, true);
    await button(reviewer, "Preview Markdown").click();
    const draft = text(reviewer, "Review and edit");
    const include = reviewer.getByLabel(/Include private notes/);
    expect(await draft.inputValue()).not.toContain("PRIVATE-");
    expect(await draft.inputValue()).toContain("Row 9");
    await include.check();
    expect(await draft.inputValue()).toContain("PRIVATE-IMPACT");
    await draft.fill("A showed 9. B showed 10.");
    reviewer.once("dialog", (dialog) => dialog.dismiss());
    await include.click();
    await expect(include).toBeChecked();
    await expect(draft).toHaveValue("A showed 9. B showed 10.");
    const exported = await save(reviewer, "Download Markdown");
    expect(exported.contents).toBe("A showed 9. B showed 10.");
    await button(reviewer, "Close").click();
    await button(reviewer, "Preview Markdown").click();
    await expect(include).not.toBeChecked();
    expect(await draft.inputValue()).not.toContain("PRIVATE-");
    await button(reviewer, "Close").click();
    expect((await save(reviewer, "Save private review")).contents).toBe(reviewed.contents);
    expect(requests).toEqual([]);
    expect(errors).toEqual([]);
  } finally {
    await Promise.all([remote.close(), author.close()]);
  }
});

test("a blocked build stays incomplete and a cancelled retest keeps unsaved judgements", async ({
  page
}) => {
  await page.setViewportSize({ width: 360, height: 770 });
  await page.goto(offline);
  await page.getByLabel("Reported behavior in B").selectOption("seen");
  await button(page, "Retest both").click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await button(page, "Load example").click();
  await expect(page.getByRole("heading", { name: "Record what happened" })).toBeVisible();
  await button(page, "Cancel").click();
  await expect(page.getByText("Observed in both builds", { exact: true })).toBeVisible();
  await expect(button(page, "Save judgements")).toBeVisible();
  await button(page, "Retest both").click();
  await page.getByLabel(/Test environment/).fill("Test setup");
  await build(page, "A").getByRole("textbox").fill("Four");
  await build(page, "B").getByRole("checkbox").check();
  await text(page, "What prevented the test?").fill("The fixture is absent.");
  page.once("dialog", (dialog) => dialog.accept());
  await button(page, "Apply observations").click();
  await expect(page.getByText("Comparison incomplete", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Reported behavior in B")).toHaveCount(0);
  await expect(page.getByLabel("Reported behavior in A")).toHaveValue("pending");
  await fits(page);
});

test("a phone can reject broken files and load a clean request after an error", async ({ page }) => {
  await page.goto(offline);
  await upload(page, "not JSON");
  await expect(page.getByRole("alert")).toContainText("Cannot read");
  const { request } = await example();
  const changed = structuredClone(request);
  changed.plan.title = "Title after handoff";
  await upload(page, JSON.stringify(changed));
  await expect(page.getByRole("alert")).toContainText("changed");
  await upload(page, JSON.stringify(request));
  await expect(page.getByRole("alert")).toBeHidden();
  for (const width of [320, 375, 390, 600, 675, 780, 801, 900, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 740 });
    await fits(page);
  }
});
test("starting another plan keeps the previous unsaved review until replacement is confirmed", async ({
  page
}) => {
  await page.goto(offline);
  await page.getByLabel("Reported behavior in A").selectOption("mixed");
  await button(page, "Edit as new").click();
  await text(page, "Neutral title").fill("Another test");
  page.once("dialog", (d) => d.dismiss());
  await button(page, "Prepare request").click();
  await expect(text(page, "Neutral title")).toHaveValue("Another test");
  page.once("dialog", (d) => d.accept());
  await button(page, "New retest").click();
  await button(page, "Cancel").click();
  await expect(page.getByText("Inconclusive result", { exact: true })).toBeVisible();
  await expect(button(page, "Save judgements")).toBeVisible();
});
