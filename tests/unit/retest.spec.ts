import { expect, test } from "@playwright/test";
import {
  buildLimit,
  evidenceLabel,
  fileLimit,
  hashBuild,
  matchReply,
  outcome,
  readFile,
  report,
  requestFor,
  reviewFrom,
  type Review
} from "@/worksheet/model";
import { example } from "@/worksheet/example";

const read = (value: unknown) => readFile(new File([JSON.stringify(value)], "worksheet.json"));
const review = async (): Promise<Review> => {
  const request = await requestFor({
    title: "Sorting test",
    steps: "Open the list.\nChoose the heading.",
    question: "What is the first entry?",
    a: { label: "Release A", sha256: "" },
    b: { label: "Candidate B", sha256: "" }
  });
  return reviewFrom({
    type: "triagelens/review/1",
    request,
    reported: "The first entry is 9.",
    impact: "Private impact note",
    expected: "10 should come first.",
    a: "pending",
    b: "pending",
    reply: {
      type: "triagelens/observations/1",
      id: request.id,
      environment: "Fictional OS",
      a: { state: "observed", notes: "9 first", sha256: "" },
      b: { state: "observed", notes: "10 first", sha256: "" }
    }
  });
};

test("tester request excludes all private fields and keeps a stable ID across equivalent JSON", async () => {
  const value = await review();
  const { plan, id } = value.request;
  expect(Object.keys(value.request).sort()).toEqual(["id", "plan", "type"]);
  const request = JSON.stringify(value.request);
  for (const field of [value.reported, value.expected, value.impact, value.reply!.environment, "9 first"]) {
    expect(request).not.toContain(field);
  }
  expect(await requestFor({ ...plan, steps: "Open the list.\r\nChoose the heading." })).toEqual(
    value.request
  );
  expect(await read(value.request)).toEqual(value.request);
  expect(await read(value.reply)).toEqual(value.reply);
  expect(await read(value)).toEqual(value);
  for (const changed of [
    { ...plan, a: plan.b, b: plan.a },
    { ...plan, steps: plan.steps + " Repeat." },
    { ...plan, question: "Which value is last?" },
    { ...plan, b: { ...plan.b, sha256: "a".repeat(64) } }
  ]) {
    const different = await requestFor(changed);
    expect(different.id).not.toBe(id);
    expect(() => matchReply(different, value.reply)).toThrow(/different request/);
    await expect(read({ ...value.request, plan: changed })).rejects.toThrow(/changed/);
  }
});

test("distinguish blocked runs, mixed results, gaps and both directions of a change", async () => {
  const data = await review();
  expect(outcome({ ...data, reply: null })).toBe("Awaiting observations");
  expect(outcome(data)).toBe("Review both observations");
  expect(outcome({ ...data, a: "seen", b: "absent" })).toBe("Observed only in A");
  expect(outcome({ ...data, a: "absent", b: "seen" })).toBe("Observed only in B");
  expect(outcome({ ...data, a: "absent", b: "absent" })).toBe("Not observed in either build");
  expect(outcome({ ...data, a: "seen", b: "seen" })).toBe("Observed in both builds");
  expect(outcome({ ...data, a: "seen", b: "mixed" })).toBe("Inconclusive result");
  data.reply!.a.state = "blocked";
  expect(outcome(data)).toBe("Comparison incomplete");
  expect(report(data)).toContain("Could not run");
  await expect(read({ ...data, a: "absent" })).rejects.toThrow(/recorded observation/);
  await expect(read({ ...data, b: "seen", reply: null })).rejects.toThrow(/recorded observation/);
});

test("the worked example records matching digests and detects the real changed outcome", async () => {
  const r = await example();
  expect(outcome(r)).toBe("Observed only in A");
  expect(r.reply!.a.notes).toContain("6 to check");
  expect(r.reply!.b.notes).toContain("4 to check");
  expect(await read(r)).toEqual(r);
  const run = r.reply!.a;
  expect(evidenceLabel(r.request.plan.a, run)).toBe("Matching file digest");
  expect(evidenceLabel(r.request.plan.a, { ...run, sha256: "" })).toBe("File not checked");
  expect(evidenceLabel({ ...r.request.plan.a, sha256: "" }, run)).toBe("No reference digest");
  expect(() => matchReply(r.request, { ...r.reply, a: { ...run, sha256: "a".repeat(64) } })).toThrow(
    /differs/
  );
});

for (const known of ["a", "b"] as const) {
  const other = known === "a" ? "b" : "a";
  test(`a request with only build ${known.toUpperCase()}'s digest rejects that file under ${other.toUpperCase()}`, async () => {
    const r = await review();
    const { plan } = r.request;
    const digest = "a".repeat(64);
    const request = await requestFor({ ...plan, [known]: { ...plan[known], sha256: digest } });
    const reply = { ...r.reply!, id: request.id };
    reply[other].sha256 = digest;
    const message = `build ${other.toUpperCase()} matches build ${known.toUpperCase()}`;
    expect(() => matchReply(request, reply)).toThrow(message);
    await expect(read({ ...r, request, reply, a: "seen", b: "absent" })).rejects.toThrow(message);

    // A different file is still allowed, even when the referenced side is unchecked.
    reply[other].sha256 = "b".repeat(64);
    expect(matchReply(request, reply)).toEqual(reply);
  });
}

test("a label-only request accepts optional file checks", async () => {
  const { request, reply } = await review();
  reply!.a.sha256 = "a".repeat(64);
  expect(matchReply(request, reply)).toEqual(reply);
});

test("invalid records, changed versions, unsupported fields and blank explanations are rejected", async () => {
  const r = await review();
  const reply = r.reply!;
  for (const item of [
    { ...r, type: "triagelens/review/2" },
    { ...r.request, private: r.impact },
    { ...r, a: "fixed" },
    { ...r.request, plan: { ...r.request.plan, impact: "Unexpected field" } },
    { ...reply, b: null },
    { ...reply, environment: " " },
    { ...reply, a: { ...reply.a, notes: " " } },
    { ...reply, a: { ...reply.a, state: "blocked", notes: "" } },
    { ...r, reply: { ...reply, id: "0".repeat(64) } },
    { ...reply, a: { ...reply.a, sha256: "not a digest" } },
    { ...r, impact: "a".repeat(1401) },
    null,
    [],
    false
  ])
    await expect(read(item)).rejects.toThrow();
  await expect(readFile(new File(["{"], "bad.json"))).rejects.toThrow(/JSON/);
  await expect(readFile(new File([new Uint8Array([255])], "bad.json"))).rejects.toThrow(/JSON/);
  await expect(readFile(new File([" ".repeat(fileLimit + 1)], "big.json"))).rejects.toThrow(/too large/);
});

test("hash files locally, enforce limits and reject a comparison with itself", async () => {
  const hash = await hashBuild(new File(["abc"], "dummy.dat"));
  expect(hash).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  await expect(hashBuild(new File([], "empty"))).rejects.toThrow(/nonempty/);
  await expect(hashBuild({ size: buildLimit + 1 } as File)).rejects.toThrow(/128 MiB/);
  const { plan } = (await review()).request;
  const { reply } = await review();
  await expect(
    read({ ...reply, a: { ...reply!.a, sha256: hash }, b: { ...reply!.b, sha256: hash } })
  ).rejects.toThrow(/same file/);
  await expect(requestFor({ ...plan, b: { ...plan.b, label: " RELEASE a " } })).rejects.toThrow(
    /different name/
  );
  await expect(
    requestFor({ ...plan, a: { ...plan.a, sha256: hash }, b: { ...plan.b, sha256: hash } })
  ).rejects.toThrow(/identical contents/);
});

test("Markdown keeps code samples literal and separates actual evidence from the original report", async () => {
  const original = await review();
  expect(report(original)).not.toMatch(/### (?:Reported behavior|Impact as reported|Expected result)/);
  const s = report({ ...original, impact: "nested\n```\n# Heading\n```" }, true);
  expect(s).toContain("````text\nnested\n```\n# Heading\n```\n````");
  expect(s).toContain("### Expected result");
  expect(s).toContain("### Test environment");
  expect(s).toContain("File not checked");
  expect(s).not.toContain("Matching file digest");
});
