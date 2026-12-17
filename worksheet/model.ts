// A request contains only the steps a tester needs. Expectations and judgements
// belong to the reviewer's separate file and never enter the request digest.
export type Build = { label: string; sha256: string };
export type Plan = { title: string; steps: string; question: string; a: Build; b: Build };
export type Request = { type: "triagelens/request/1"; id: string; plan: Plan };
export type Observation = { state: "observed" | "blocked"; notes: string; sha256: string };
export type Reply = {
  type: "triagelens/observations/1";
  id: string;
  environment: string;
  a: Observation;
  b: Observation;
};
export type Verdict = "pending" | "seen" | "absent" | "mixed";
export type Review = {
  type: "triagelens/review/1";
  request: Request;
  reported: string;
  impact: string;
  expected: string;
  reply: Reply | null;
  a: Verdict;
  b: Verdict;
};
export type RetestFile = Request | Reply | Review;
export type Side = "a" | "b";
const hashPattern = /^[a-f0-9]{64}$/;
export const fileLimit = 192 * 1024;
export const buildLimit = 128 * 1024 * 1024;

function fields(value: unknown, keys: string[], kind: string) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== keys.length ||
    !keys.every((k) => Object.hasOwn(value, k))
  ) {
    throw Error(`Invalid ${kind}. Check that this is an unmodified TriageLens file.`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, max: number, name: string): string {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\p{Cc}]/u.test(value.replace(/[\n\r\t]/g, ""))
  ) {
    throw Error(`Check ${name}. Enter between 1 and ${max} characters.`);
  }
  return value.replace(/\r\n?/g, "\n").trim();
}
function hash(value: unknown, optional = false) {
  if (optional && value === "") return "";
  if (typeof value !== "string" || !hashPattern.test(value)) throw Error("Invalid SHA-256 digest.");
  return value;
}
function build(value: unknown): Build {
  const raw = fields(value, ["label", "sha256"], "build");
  return { label: text(raw.label, 150, "the build label"), sha256: hash(raw.sha256, true) };
}
function plan(value: unknown): Plan {
  const p = fields(value, ["title", "steps", "question", "a", "b"], "test plan");
  const a = build(p.a),
    b = build(p.b);
  if (a.label.toLowerCase() === b.label.toLowerCase()) throw Error("Give each build a different name.");
  if (a.sha256 && a.sha256 === b.sha256)
    throw Error("These two files have identical contents. Choose two different builds.");
  return {
    title: text(p.title, 140, "the title"),
    steps: text(p.steps, 4000, "the steps"),
    question: text(p.question, 500, "the question"),
    a,
    b
  };
}

async function sha256(bytes: ArrayBuffer) {
  if (!globalThis.crypto?.subtle)
    throw Error("This browser cannot calculate SHA-256 here. Open the app over HTTPS or on localhost.");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
}
export async function hashBuild(file: File) {
  if (file.size === 0 || file.size > buildLimit)
    throw Error("Choose a nonempty file up to 128 MiB. You can also use the build name alone.");
  return sha256(await file.arrayBuffer());
}
export async function requestFor(value: Plan): Promise<Request> {
  const normalized = plan(value);
  const type = "triagelens/request/1";
  const id = await sha256(new TextEncoder().encode(JSON.stringify([type, normalized])).buffer);
  return { type, id, plan: normalized };
}
async function requestFrom(raw: unknown): Promise<Request> {
  const r = fields(raw, ["type", "id", "plan"], "request");
  if (r.type !== "triagelens/request/1") throw Error("Unsupported request version.");
  const canonical = await requestFor(plan(r.plan));
  if (canonical.id !== hash(r.id)) throw Error("The request has changed. Ask for the original file.");
  return canonical;
}

function observation(value: unknown): Observation {
  const o = fields(value, ["state", "notes", "sha256"], "observation");
  if (o.state !== "observed" && o.state !== "blocked") throw Error("Choose a status for both builds.");
  return {
    state: o.state,
    notes: text(o.notes, 3000, o.state === "blocked" ? "the reason you could not test" : "the observation"),
    sha256: hash(o.sha256, true)
  };
}
function replyFrom(value: unknown): Reply {
  const r = fields(value, ["type", "id", "environment", "a", "b"], "observation file");
  if (r.type !== "triagelens/observations/1") throw Error("Unsupported observation version.");
  const a = observation(r.a),
    b = observation(r.b);
  if (a.sha256 && a.sha256 === b.sha256) {
    throw Error("Both observations point to the same file. Check which builds you tested.");
  }
  return {
    type: r.type,
    id: hash(r.id),
    environment: text(r.environment, 500, "the test environment"),
    a,
    b
  };
}
export function matchReply(request: Request, raw: unknown): Reply {
  const reply = replyFrom(raw);
  if (reply.id !== request.id)
    throw Error(
      "These observations belong to a different request. Open the matching private review first."
    );
  for (const side of ["a", "b"] as const) {
    const actual = reply[side].sha256;
    if (!actual) continue;
    const expected = request.plan[side].sha256;
    if (expected && actual !== expected) {
      throw Error(
        `The file for build ${side.toUpperCase()} differs from the request. Check which file you used.`
      );
    }
    const other = side === "a" ? "b" : "a";
    if (actual === request.plan[other].sha256) {
      throw Error(
        `The file for build ${side.toUpperCase()} matches build ${other.toUpperCase()} in the request. Choose another file or clear this choice.`
      );
    }
  }
  return reply;
}
function decision(value: unknown, run?: Observation): Verdict {
  if (value === "pending") return value;
  if (run?.state !== "observed" || (value !== "seen" && value !== "absent" && value !== "mixed")) {
    throw Error("A judgement needs a recorded observation for that build.");
  }
  return value;
}
export async function reviewFrom(value: unknown): Promise<Review> {
  const r = fields(
    value,
    ["type", "request", "reported", "impact", "expected", "reply", "a", "b"],
    "private review"
  );
  if (r.type !== "triagelens/review/1") throw Error("Unsupported review version.");
  const request = await requestFrom(r.request);
  const reply = r.reply === null ? null : matchReply(request, r.reply);
  return {
    type: r.type,
    request,
    reported: text(r.reported, 1400, "the reported behavior"),
    impact: text(r.impact, 1400, "the impact"),
    expected: text(r.expected, 1400, "the expected result"),
    reply,
    a: decision(r.a, reply?.a),
    b: decision(r.b, reply?.b)
  };
}

export async function readFile(file: File): Promise<RetestFile> {
  if (file.size > fileLimit)
    throw Error("The JSON file is too large. Choose a TriageLens export up to 192 KiB.");
  let value: unknown;
  try {
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
  } catch {
    throw Error("Cannot read this JSON file. Choose a TriageLens request, observations or private review.");
  }
  if (value && typeof value === "object" && "type" in value) {
    if (value.type === "triagelens/request/1") return requestFrom(value);
    if (value.type === "triagelens/observations/1") return replyFrom(value);
    if (value.type === "triagelens/review/1") return reviewFrom(value);
  }
  throw Error("Unknown file type or version. Choose a TriageLens export.");
}

export const verdicts: Record<Verdict, string> = {
  pending: "Awaiting judgement",
  seen: "Observed",
  absent: "Not observed",
  mixed: "Intermittent or unclear"
};
export function outcome(r: Review) {
  if (!r.reply) return "Awaiting observations";
  if (r.reply.a.state === "blocked" || r.reply.b.state === "blocked") return "Comparison incomplete";
  if (r.a === "pending" || r.b === "pending") return "Review both observations";
  if (r.a === "mixed" || r.b === "mixed") return "Inconclusive result";
  if (r.a === "seen") return r.b === "seen" ? "Observed in both builds" : "Observed only in A";
  return r.b === "seen" ? "Observed only in B" : "Not observed in either build";
}
export function evidenceLabel(build: Build, run: Observation) {
  if (!run.sha256) return "File not checked";
  return build.sha256 ? "Matching file digest" : "No reference digest";
}

// Format every user-provided line as literal text in the exported Markdown.
function literal(value: string) {
  const fence = "`".repeat(Math.max(2, ...Array.from(value.matchAll(/`+/g), (x) => x[0].length)) + 1);
  return [fence + "text", value, fence].join("\n");
}
export function report(r: Review, includePrivate = false) {
  const result = ["## Manual retest", literal(r.request.plan.title), "**" + outcome(r) + "**"];
  if (includePrivate)
    result.push(
      "### Reported behavior",
      literal(r.reported),
      "### Impact as reported",
      literal(r.impact),
      "### Expected result",
      literal(r.expected)
    );
  result.push(
    "### Steps",
    literal(r.request.plan.steps),
    "### Question",
    literal(r.request.plan.question),
    "Request SHA-256 · `" + r.request.id + "`"
  );
  if (r.reply) result.push("### Test environment", literal(r.reply.environment));
  for (const side of ["a", "b"] as const) {
    const build = r.request.plan[side],
      run = r.reply?.[side];
    result.push("### Build " + side.toUpperCase(), literal(build.label));
    if (build.sha256) result.push("Requested SHA-256 · `" + build.sha256 + "`");
    if (run) {
      result.push(
        "**" + (run.state === "blocked" ? "Could not run" : verdicts[r[side]]) + "**",
        literal(run.notes)
      );
      result.push(evidenceLabel(build, run) + (run.sha256 ? " · `" + run.sha256 + "`" : ""));
    } else result.push("No observation recorded.");
  }
  result.push(
    "These are manual observations for this setup. They cannot establish a root cause or verify a fix in every environment."
  );
  return result.join("\n\n") + "\n";
}
