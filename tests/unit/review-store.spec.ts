import { expect, test } from "@playwright/test";
import { createMockDraft } from "@/lib/provider";
import { createReviewStore } from "@/lib/review-store";
import { createSeedWorkspace, parseStoredWorkspace } from "@/lib/review-workspace";
import type { ReviewAction } from "@/lib/review-actions";

function memoryStorage(raw: string | null = null) {
  return {
    raw,
    writes: 0,
    getItem() { return this.raw; },
    setItem(_key: string, value: string) { this.raw = value; this.writes++; },
    removeItem() { this.raw = null; this.writes++; }
  };
}

function setup(storage = memoryStorage()) {
  const store = createReviewStore(() => storage);
  store.refresh();
  const ledger = () => store.getSnapshot().workspace;
  const act = (index: number, action: ReviewAction) =>
    store.recordReview(ledger().issues[index], ledger().reviewerName, action);
  return { store, storage, ledger, act };
}

const note = "Verified in the demo";
const approval = { type: "approve", note } as const;

test("no implicit write on load, denied decisions, or another tab's reset", () => {
  const { storage, store, ledger, act } = setup();
  const before = ledger();
  expect(act(0, approval).ok).toBe(false);
  expect(ledger()).toBe(before);
  expect(storage.writes).toBe(0);
  store.setReviewerName("Max");
  expect(act(0, { type: "reject", note: "  " }).ok).toBe(false);
  expect(act(0, { type: "reopen", note }).ok).toBe(false);
  expect(act(2, approval).ok).toBe(false);
  expect(storage.writes).toBe(1);
  storage.raw = null;
  store.refresh();
  expect(ledger().reviewerName).toBe("");
  expect(storage.writes).toBe(1);
});

test("only a saved draft with all gates passed can be approved, locked, and reopened", () => {
  const { storage, store, ledger, act } = setup();
  store.setReviewerName("  Max  ");
  const original = ledger().issues[1];
  expect(act(1, { type: "save", draft: " ", note }).ok).toBe(false);
  expect(act(1, { type: "save", draft: "Follow up", note }).ok).toBe(true);
  expect(ledger().issues[1].status).toBe("Needs review");
  expect(original.draftReply).not.toBe("Follow up");
  const gate = { type: "gate", label: "Evidence completeness", status: "Passed", note } as const;
  expect(act(1, { ...gate, label: "Missing" }).ok).toBe(false);
  expect(act(1, gate).ok).toBe(true);
  expect(act(1, gate).ok).toBe(false);
  expect(ledger().issues[1].status).toBe("Draft ready");
  expect(act(1, approval).ok).toBe(true);
  const approved = ledger().issues[1];
  expect(approved.auditTrail[0]).toMatchObject({ actor: "Max", action: "Draft approved locally" });
  expect(approved.auditTrail[0].detail).toContain(`Draft ready → Approved. Rationale: ${note}`);
  expect(Date.parse(approved.auditTrail[0].time)).toBeGreaterThan(0);
  expect(act(1, { ...gate, status: "Blocked" }).ok).toBe(false);
  expect(act(1, { type: "reject", note }).ok).toBe(false);
  expect(act(1, { type: "save", draft: "Other text", note }).ok).toBe(false);
  expect(parseStoredWorkspace(storage.raw)?.issues[1]).toEqual(approved);
  expect(act(1, { type: "reopen", note }).ok).toBe(true);
  expect(ledger().issues[1].status).toBe("Draft ready");
  expect(act(1, { type: "reject", note }).ok).toBe(true);
  expect(ledger().issues[1].status).toBe("Rejected");
  expect(act(1, approval).ok).toBe(false);
});

test("mock replies must match the issue and preserve the human decision boundary", () => {
  const { store, act, ledger } = setup();
  store.setReviewerName("Max");
  const response = createMockDraft({ issueId: "issue-1840", provider: "mock" });
  const initial = ledger();
  for (const patch of [
    { provider: "Other" }, { issueId: "issue-1842" }, { automaticAction: true },
    { requiredApproval: false }, { draft: " " }, { recommendation: null }
  ]) {
    expect(act(2, { type: "mock", response: { ...response, ...patch } }).ok).toBe(false);
  }
  expect(ledger()).toBe(initial);
  expect(act(2, { type: "mock", response }).ok).toBe(true);
  expect(ledger().issues[2].status).toBe("Needs review");
  expect(act(2, approval).ok).toBe(false);
});

test("stale tabs, delayed mock responses, and stale reviewers cannot overwrite newer work", () => {
  const first = setup();
  first.store.setReviewerName("Max");
  const second = setup(first.storage);
  const oldIssue = second.ledger().issues[0];
  first.act(0, { type: "save", draft: "First tab", note });
  expect(second.act(0, approval).ok).toBe(false);
  expect(second.ledger().issues[0].draftReply).toBe("First tab");
  const response = createMockDraft({ issueId: oldIssue.id, provider: "mock" });
  expect(second.store.recordReview(oldIssue, "Max", { type: "mock", response }).ok).toBe(false);
  first.store.setReviewerName("Pat");
  second.store.refresh();
  expect(second.store.recordReview(second.ledger().issues[0], "Max", approval).ok).toBe(false);
  expect(first.storage.writes).toBe(3);
});

test("unreadable and incompatible ledgers are preserved until an explicit reset", () => {
  const invalid = createSeedWorkspace();
  invalid.issues[2].status = "Approved";
  for (const raw of ["", "bad json", '{"version":2}', JSON.stringify(invalid)]) {
    const { store, storage, ledger } = setup(memoryStorage(raw));
    expect(store.getSnapshot().persistence).toBe("invalid");
    store.setReviewerName("Max");
    expect(storage.raw).toBe(raw);
    expect(ledger().reviewerName).toBe("Max");
    expect(store.reset().ok).toBe(true);
    expect(storage.raw).toBeNull();
    expect(ledger().reviewerName).toBe("");
  }
});

test("legacy ledgers retain drafts and audit history but inherit current gate policy", () => {
  const legacy = createSeedWorkspace();
  legacy.issues[1].status = "Draft ready";
  legacy.issues[1].draftReply = "My previous edit";
  legacy.issues[1].reviewGates[1].required = false;
  const restored = parseStoredWorkspace(JSON.stringify(legacy));
  expect(restored?.issues[1].draftReply).toBe("My previous edit");
  expect(restored?.issues[1].status).toBe("Needs review");
  expect(restored?.issues[1].reviewGates[1].required).toBe(true);
  expect(restored?.issues[1].auditTrail).toEqual(legacy.issues[1].auditTrail);
});

test("read and write failures keep the ledger usable in memory and report a failed reset", () => {
  const fail = () => { throw new Error("Storage unavailable"); };
  const denied = createReviewStore(fail);
  denied.refresh();
  expect(denied.getSnapshot().persistence).toBe("unavailable");
  expect(denied.setReviewerName("Max").ok).toBe(true);
  expect(denied.reset().ok).toBe(false);
  expect(denied.getSnapshot().workspace.reviewerName).toBe("Max");
  const full = setup({ ...memoryStorage(), setItem: fail });
  full.store.setReviewerName("Pat");
  expect(full.store.getSnapshot().persistence).toBe("unavailable");
  expect(full.act(0, approval).ok).toBe(true);
  full.store.refresh();
  expect(full.ledger().issues[0].status).toBe("Approved");
});
