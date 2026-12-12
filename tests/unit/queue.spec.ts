import { expect, test } from "@playwright/test";
import { issues } from "@/lib/demo-data";
import { defaultQueue, getQueue, nextOpenIssue, queueHref, readQueueOptions } from "@/lib/queue";

test("dashboard counts and queue views agree, excluding resolved blockers", () => {
  const { rows, counts } = getQueue(issues);
  expect(counts).toEqual({
    all: 4, open: 3, review: 2, ready: 1, blocked: 1, high: 1, approved: 0, rejected: 1
  });
  expect(rows.map((issue) => issue.number)).toEqual([1840, 1842, 1841, 1839]);
  expect(getQueue(issues, { ...defaultQueue, view: "blocked" }).rows).toEqual([issues[2]]);
  expect(nextOpenIssue(rows)?.number).toBe(1840);
  expect(nextOpenIssue(rows, "issue-1841")?.number).toBe(1840);
  expect(nextOpenIssue([issues[3]])).toBeUndefined();
  expect(nextOpenIssue([])).toBeUndefined();
});

test("multi-term search includes audit data, evidence, draft and exact issue numbers", () => {
  expect(getQueue(issues, defaultQueue, "  #1840   CONSOLE  screenshot  denial   ").rows).toEqual([issues[2]]);
  expect(getQueue(issues, defaultQueue, "maintainer rejected offline").rows).toEqual([issues[3]]);
  expect(getQueue(issues, defaultQueue, "#184").rows).toEqual([]);
  const filtered = getQueue(issues, { ...defaultQueue, owner: "Payments", view: "blocked" }, "billing");
  expect(filtered.rows).toEqual([]);
  expect(filtered.counts.all).toBe(1);
  expect(filtered.counts.ready).toBe(1);
});

test("sorting never mutates the ledger and a closed queue has no next issue", () => {
  expect(getQueue(issues, { ...defaultQueue, sort: "gates", view: "open" }).rows[0].number).toBe(1840);
  expect(getQueue(issues, { ...defaultQueue, sort: "confidence" }).rows[0].number).toBe(1839);
  expect(getQueue(issues, { ...defaultQueue, sort: "intake" }).rows).toEqual(issues);
  expect(issues.map((issue) => issue.number)).toEqual([1842, 1841, 1840, 1839]);
  const closed = issues.map((issue) => ({ ...issue, status: "Rejected" as const }));
  expect(getQueue(closed).counts.open).toBe(0);
  expect(nextOpenIssue(closed)).toBeUndefined();
});

test("only known queue options round-trip through links", () => {
  const params = new URLSearchParams("view=review&owner=API&sort=gates&q=local");
  const options = readQueueOptions(params, issues);
  expect(queueHref(options)).toBe("/queue?view=review&owner=API&sort=gates");
  expect(queueHref(options, "/issues/issue-1841")).toBe("/issues/issue-1841?view=review&owner=API&sort=gates");
  expect(readQueueOptions(new URLSearchParams("view=constructor&owner=unknown&sort=toString"), issues)).toEqual(defaultQueue);
  expect(queueHref(defaultQueue)).toBe("/queue");
});
