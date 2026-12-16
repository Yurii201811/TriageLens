import { example } from "./example";
import {
  evidenceLabel,
  hashBuild,
  matchReply,
  outcome,
  readFile,
  report,
  requestFor,
  reviewFrom,
  verdicts,
  type Build,
  type Reply,
  type Request,
  type Review,
  type Side,
  type Verdict
} from "./model";

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const child = <T extends HTMLElement = HTMLElement>(root: ParentNode, selector: string) =>
  root.querySelector<T>(selector)!;
const field = (root: ParentNode, name: string) =>
  child<HTMLInputElement | HTMLTextAreaElement>(root, `[name="${name}"]`);
const shown = (id: string, visible: boolean) => {
  el(id).hidden = !visible;
};
const put = (id: string, value: string) => {
  el(id).textContent = value;
};
const sides = ["a", "b"] as const;
const author = el<HTMLFormElement>("author"),
  tester = el<HTMLFormElement>("tester");
const picker = el<HTMLInputElement>("pick");
const draft = el<HTMLDialogElement>("draft");
const markdown = el<HTMLTextAreaElement>("markdown");
const includePrivate = el<HTMLInputElement>("include-private");
let current: Review | null = null,
  request: Request | null = null;
let sample = false,
  dirty = false,
  previousDirty = false,
  editingPreview = false;
let mode: "review" | "author" | "tester" = "review";
let ready = false;
let working = false;

function alertUser(message: string, bad = false, near?: string) {
  const target = bad ? "error" : "notice";
  shown("error", false);
  shown("notice", false);
  if (!bad) {
    const container = near ? el(near).closest(".actions") : null;
    (container ?? el("error")).after(el("notice"));
  }
  put(target, message);
  shown(target, true);
  if (bad) el(target).focus();
  else if (near) el(target).scrollIntoView({ block: "nearest" });
}
function header(view: typeof mode, badge: string, title: string, description: string) {
  mode = view;
  for (const id of ["review", "author", "tester"]) shown(id, id === mode);
  shown("example", !(sample && mode === "review"));
  shown("error", false);
  shown("notice", false);
  put("mode", badge);
  put("title", title);
  put("purpose", description);
  el<HTMLDetailsElement>("help").open = false;
  if (ready) {
    window.scrollTo(0, 0);
    queueMicrotask(() => {
      if (!document.body.inert) el("title").focus({ preventScroll: true });
    });
  }
  ready = true;
}
function hasUnsavedWork() {
  return dirty || (mode !== "review" && current !== null && previousDirty);
}
function canReplace() {
  return (
    !hasUnsavedWork() ||
    confirm(
      "Discard unsaved work in this tab? Save a private review or download your observations first if you need them."
    )
  );
}
function download(name: string, contents: string, mime: string) {
  const a = document.createElement("a");
  const url = URL.createObjectURL(new Blob([contents], { type: mime }));
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function writeJSON(kind: string, id: string, data: Request | Reply | Review) {
  download(
    `triagelens-${kind}-${id.slice(0, 10)}.json`,
    JSON.stringify(data, null, 2) + "\n",
    "application/json"
  );
}
function stepList(id: string, value: string) {
  el(id).replaceChildren(
    ...value
      .split("\n")
      .filter((row) => row.trim())
      .map((row) => {
        const item = document.createElement("li");
        item.textContent = row;
        return item;
      })
  );
}
function describe(parent: HTMLElement, side: Side, build: Build) {
  const label = document.createElement("strong"),
    checksum = document.createElement("code");
  label.textContent = side.toUpperCase() + " · " + build.label;
  checksum.textContent = build.sha256 || "No reference file";
  parent.append(label, checksum);
}
function message(error: unknown) {
  return error instanceof Error ? error.message : "The file could not be processed.";
}
async function safely(action: () => Promise<void>) {
  if (working) return;
  const owner = document.activeElement;
  const view = mode;
  working = true;
  document.body.inert = true;
  try {
    await action();
  } catch (error) {
    document.body.inert = false;
    alertUser(message(error), true);
  } finally {
    document.body.inert = false;
    working = false;
    if (document.activeElement === document.body && el("error").hidden) {
      const focus =
        view === mode &&
        owner instanceof HTMLElement &&
        owner.isConnected &&
        owner !== document.body &&
        owner.closest("fieldset")
          ? owner
          : el("title");
      focus.focus({ preventScroll: true });
    }
  }
}
function decisions() {
  if (!current) return;
  shown("save-edits", !!current.reply && dirty);
  put("outcome", outcome(current));
  const reply = current.reply;
  const explanation = !reply
    ? "Use Open JSON for the tester’s return, or enter your own observations."
    : sides.some((s) => reply[s].state === "blocked")
      ? "A blocked test cannot tell you whether the behavior occurred. Check the reason before drawing a conclusion."
      : sides.some((s) => current![s] === "pending")
        ? "Does each observation match the reported behavior? Record your judgement for A and B."
        : sides.some((s) => current![s] === "mixed")
          ? "The result was inconsistent. Repeat the steps and record the conditions that changed."
          : "This describes one pair of runs. It cannot establish a cause or prove a fix for every user.";
  put("explain", explanation);
}
function resultBlock(review: Review, side: Side) {
  const run = review.reply![side],
    build = review.request.plan[side],
    name = side.toUpperCase();
  const block = el<HTMLTemplateElement>("result-block").content.cloneNode(true) as DocumentFragment;
  child(block, ".letter").textContent = name;
  child(block, "h3").textContent = build.label;
  child(block, ".notes").textContent = run.notes;
  const status = child(block, ".hash-status");
  status.textContent = evidenceLabel(build, run);
  if (run.sha256) {
    const more = document.createElement("details"),
      toggle = document.createElement("summary"),
      digest = document.createElement("code");
    toggle.textContent = status.textContent;
    digest.textContent = run.sha256;
    more.className = "fine digest";
    more.append(toggle, digest);
    status.replaceWith(more);
  }
  const label = child<HTMLLabelElement>(block, "label");
  if (run.state === "blocked") {
    const blocked = document.createElement("strong");
    blocked.className = "blocked";
    blocked.textContent = "Could not run";
    label.replaceWith(blocked);
  } else {
    child(label, "span").textContent = "Reported behavior in " + name;
    const pick = child<HTMLSelectElement>(label, "select");
    for (const [key, value] of Object.entries(verdicts)) pick.add(new Option(value, key));
    pick.value = review[side];
    pick.onchange = () => {
      review[side] = pick.value as Verdict;
      dirty = true;
      shown("notice", false);
      decisions();
    };
  }
  return block;
}
function showReview(review: Review, isExample = false) {
  current = review;
  sample = isExample;
  request = null;
  const plan = review.request.plan;
  header(
    "review",
    isExample ? "Worked example · Manual retest" : "Maintainer · Private review",
    plan.title,
    isExample
      ? "Two builds, the same six items and two returned counts. Compare the results or start your own test."
      : "Compare each observation with the report. The judgement is yours."
  );
  put("request-id", review.request.id.slice(0, 10));
  put("question", plan.question);
  stepList("steps", plan.steps);
  const versions = el("versions");
  versions.replaceChildren();
  for (const side of sides) describe(versions, side, plan[side]);
  for (const name of ["reported", "impact", "expected"] as const) put(name, review[name]);
  shown("comparison", !!review.reply);
  put("record", review.reply ? "Retest both" : "Enter my own");
  el("results").replaceChildren();
  if (review.reply) {
    put("environment", review.reply.environment);
    for (const side of sides) el("results").append(resultBlock(review, side));
  }
  decisions();
}
function buildField(side: Side, context: "plan" | "run", build?: Build) {
  const fragment = el<HTMLTemplateElement>("build-field").content.cloneNode(true) as DocumentFragment;
  const section = child<HTMLFieldSetElement>(fragment, "fieldset");
  const label = "Build " + side.toUpperCase();
  child(section, "legend").textContent = label;
  section.dataset.side = side;
  const name = child<HTMLInputElement>(section, ".build-name input");
  if (context === "plan") {
    name.name = side;
    name.value = build?.label || "";
    name.placeholder = side === "a" ? "Released version" : "Comparison revision";
    child(section, ".observation").remove();
    child(section, ".build-ref").remove();
  } else {
    child(section, ".build-name").remove();
    describe(child(section, ".build-ref"), side, build!);
    const blocked = child<HTMLInputElement>(section, ".check input");
    const notes = child<HTMLTextAreaElement>(section, "textarea");
    notes.name = side;
    blocked.name = side + "-blocked";
    blocked.onchange = () => {
      child(section, ".run-label").textContent = blocked.checked
        ? "What prevented the test?"
        : "What did you observe?";
    };
  }
  const summary = child(section, "summary");
  const clear = child<HTMLButtonElement>(section, ".hash button");
  const file = child<HTMLInputElement>(section, 'input[type="file"]');
  file.setAttribute("aria-label", "File for " + label);
  const info = child(section, "output");
  function setHash(value: string) {
    section.dataset.hash = value;
    clear.hidden = !value;
    const check = context === "run" && build?.sha256;
    summary.textContent = value
      ? check
        ? "File digest matches"
        : "File digest recorded"
      : check
        ? "Check your copy"
        : "Add a file digest";
    info.textContent = value;
    file.value = "";
  }
  setHash(context === "plan" ? build?.sha256 || "" : "");
  clear.onclick = () => {
    setHash("");
    delete section.dataset.mismatch;
    shown("error", false);
    dirty = true;
    file.focus();
  };
  file.onchange = () => {
    const pick = file.files?.[0];
    if (!pick) return;
    void safely(async () => {
      let digest: string;
      try {
        digest = await hashBuild(pick);
      } catch (error) {
        setHash("");
        section.dataset.mismatch = "true";
        clear.hidden = false;
        info.textContent = "Cannot read this build. Select a different file or clear this choice.";
        throw error;
      }
      if (context === "run" && build?.sha256 && build.sha256 !== digest) {
        setHash("");
        section.dataset.mismatch = "true";
        clear.hidden = false;
        info.textContent =
          "Different file. Select the matching build, or clear this file to record why you could not run it.";
        throw Error(label + " differs from the requested file. Check your copy before continuing.");
      }
      delete section.dataset.mismatch;
      setHash(digest);
      dirty = true;
      shown("error", false);
    });
  };
  return section;
}

function createPlan(from?: Review) {
  // Keep the original review until Prepare request commits the new one.
  // A second New retest discards only the active form, never its parent.
  if (mode !== "review" && dirty && !confirm("Discard the edits in this form?")) return;
  if (mode === "review") previousDirty = dirty;
  dirty = false;
  author.reset();
  const plan = from?.request.plan;
  for (const key of ["title", "question", "steps"] as const) field(author, key).value = plan?.[key] || "";
  for (const key of ["reported", "impact", "expected"] as const)
    field(author, key).value = from?.[key] || "";
  el("builds").replaceChildren(...sides.map((s) => buildField(s, "plan", plan?.[s])));
  header(
    "author",
    "Maintainer · New request",
    "Plan a retest",
    "Use one procedure on two builds. Share a neutral question so the tester can describe the result independently."
  );
}
function enterRuns(job: Request, standalone: boolean) {
  previousDirty = dirty;
  dirty = false;
  if (standalone) {
    current = null;
    sample = false;
    previousDirty = false;
  }
  request = job;
  tester.reset();
  header(
    "tester",
    standalone ? "Tester · Returned observations" : "Maintainer · New observations",
    job.plan.title,
    "Record exactly what you saw. Keep the settings and input data the same on both runs."
  );
  put("tester-id", job.id.slice(0, 10));
  put("tester-question", job.plan.question);
  stepList("tester-steps", job.plan.steps);
  el("runs").replaceChildren(...sides.map((s) => buildField(s, "run", job.plan[s])));
  put("return", standalone ? "Download observations" : "Apply observations");
  put(
    "return-note",
    standalone
      ? "This file includes the environment, observations, optional digests and request ID. Return it to the maintainer yourself."
      : "This replaces the current pair of observations and clears both judgements."
  );
  shown("cancel-run", !standalone);
}
function accept(reply: Reply) {
  if (!current || mode === "author" || (mode === "tester" && !request)) {
    throw Error("Open the matching private review before importing observations.");
  }
  const matched = matchReply(current.request, reply);
  if (current.reply && JSON.stringify(current.reply) === JSON.stringify(matched)) {
    if (mode === "tester") {
      dirty = previousDirty;
      showReview(current, sample);
    }
    alertUser("This pair is already in the review. Your judgements are unchanged.");
    return;
  }
  if (
    current.reply &&
    !confirm(
      "Replace both observations and clear both judgements? Save your existing private review first if you need a copy."
    )
  )
    return;
  dirty = true;
  showReview({ ...current, reply: matched, a: "pending", b: "pending" });
  alertUser("Observations added. Review each build and save a new private copy.");
}
function fingerprint(form: HTMLFormElement, side: Side) {
  const row = child(form, `fieldset[data-side="${side}"]`);
  if (row.dataset.mismatch)
    throw Error("Resolve the mismatched file for build " + side.toUpperCase() + " before continuing.");
  return row.dataset.hash || "";
}
author.onsubmit = (event) => {
  event.preventDefault();
  void safely(async () => {
    const build = (s: Side) => ({ label: field(author, s).value, sha256: fingerprint(author, s) });
    const request = await requestFor({
      title: field(author, "title").value,
      steps: field(author, "steps").value,
      question: field(author, "question").value,
      a: build("a"),
      b: build("b")
    });
    const review = await reviewFrom({
      type: "triagelens/review/1",
      request,
      reported: field(author, "reported").value,
      expected: field(author, "expected").value,
      impact: field(author, "impact").value,
      reply: null,
      a: "pending",
      b: "pending"
    });
    if (
      current &&
      previousDirty &&
      !confirm(
        "Replace your unsaved review with this new request? Cancel the form to save the original review first."
      )
    )
      return;
    showReview(review);
    dirty = true;
    alertUser(
      "Save a private review before sending the request. You’ll need it to open the returned observations."
    );
  });
};
tester.onsubmit = (event) => {
  event.preventDefault();
  if (!request) return;
  try {
    const row = (s: Side) => ({
      state: (field(tester, s + "-blocked") as HTMLInputElement).checked ? "blocked" : "observed",
      notes: field(tester, s).value,
      sha256: fingerprint(tester, s)
    });
    const reply = matchReply(request, {
      type: "triagelens/observations/1",
      id: request.id,
      environment: field(tester, "environment").value,
      a: row("a"),
      b: row("b")
    });
    if (current) {
      accept(reply);
      return;
    }
    writeJSON("observations", reply.id, reply);
    dirty = false;
    alertUser("Download requested. Return the observations JSON to the maintainer.", false, "return");
  } catch (error) {
    alertUser(message(error), true);
  }
};

el("open").onclick = () => picker.click();
picker.onchange = () => {
  const f = picker.files?.[0];
  picker.value = "";
  if (!f) return;
  void safely(async () => {
    const value = await readFile(f);
    if (value.type === "triagelens/observations/1") {
      if (mode !== "review") throw Error("Open the matching private review before importing observations.");
      accept(value);
      return;
    }
    if (!canReplace()) return;
    dirty = false;
    if (value.type === "triagelens/request/1") enterRuns(value, true);
    else showReview(value);
  });
};
el("send").onclick = () => {
  if (!current) return;
  writeJSON("request", current.request.id, current.request);
  alertUser(
    "Download requested. Share only the request JSON. Save your private review separately.",
    false,
    "send"
  );
};
function saveReview(from: "save" | "save-edits") {
  if (!current) return;
  writeJSON("private", current.request.id, current);
  dirty = false;
  shown("save-edits", false);
  if (from === "save-edits") el("preview").focus({ preventScroll: true });
  alertUser(
    "Private review download requested. Keep it with your notes. Do not send this file to the tester.",
    false,
    from
  );
}
el("save").onclick = () => saveReview("save");
el("save-edits").onclick = () => saveReview("save-edits");
el("create").onclick = () => createPlan();
el("edit").onclick = () => {
  if (current) createPlan(current);
};
el("record").onclick = () => {
  if (current) enterRuns(current.request, false);
};
async function showSample() {
  dirty = false;
  showReview(await example(), true);
}
function cancel() {
  if (dirty && !confirm("Discard the edits in this form?")) return;
  if (current) {
    dirty = previousDirty;
    showReview(current, sample);
  } else void safely(showSample);
}
el("cancel-plan").onclick = cancel;
el("cancel-run").onclick = cancel;
el("example").onclick = () => {
  if (canReplace()) void safely(showSample);
};
for (const form of [author, tester]) {
  form.addEventListener("input", () => {
    dirty = true;
    shown("notice", false);
  });
}
el("preview").onclick = () => {
  if (!current) return;
  includePrivate.checked = false;
  markdown.value = report(current);
  editingPreview = false;
  draft.showModal();
};
includePrivate.onchange = () => {
  if (!current) return;
  if (editingPreview && !confirm("Regenerate the Markdown and discard your edits to this preview?")) {
    includePrivate.checked = !includePrivate.checked;
    return;
  }
  markdown.value = report(current, includePrivate.checked);
  editingPreview = false;
};
markdown.oninput = () => {
  editingPreview = true;
};
el("select-text").onclick = () => {
  markdown.focus();
  markdown.select();
};
el("download-report").onclick = () => {
  if (!current) return;
  download(
    "retest-" + current.request.id.slice(0, 10) + ".md",
    markdown.value,
    "text/markdown;charset=utf-8"
  );
  editingPreview = false;
};
function closeDraft() {
  if (editingPreview && !confirm("Discard your edits to the Markdown preview?")) return;
  editingPreview = false;
  draft.close();
  markdown.value = "";
  includePrivate.checked = false;
}
el("close").onclick = closeDraft;
draft.oncancel = (e) => {
  e.preventDefault();
  closeDraft();
};
window.addEventListener("beforeunload", (e) => {
  if (hasUnsavedWork() || editingPreview) {
    e.preventDefault();
    e.returnValue = true;
  }
});
if (location.protocol === "file:") shown("offline", false);
void safely(showSample);
