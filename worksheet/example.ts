import { requestFor, reviewFrom, type Review } from "./model";

// See docs/retest.md for the released file, candidate commit and reproducible steps.
export async function example(): Promise<Review> {
  const request = await requestFor({
    title: "Recount Relay after a partial return",
    question: "How many items remain in the summary and the “To recount” filter?",
    steps: [
      "Open the sample inventory and download a blind worksheet.",
      "Enter 42 for item 00142 in A-01 and 0 for 00732 in C-02. Leave the rest blank.",
      "Download the counts, import them into the original comparison and select “To recount”."
    ].join("\n"),
    a: {
      label: "Recount Relay v0.1.1",
      sha256: "890f48ac473441318e656438a37727f65d2ae54539817370d955ac9543930af6"
    },
    b: {
      label: "Recount Relay · 4f564e0",
      sha256: "9602ce8b04ed50060a8ba2de837698dcf048e90e41fdd55d651099deb3f84a80"
    }
  });
  return reviewFrom({
    type: "triagelens/review/1",
    request,
    reported:
      "After two counts come back, the summary still lists six items to check. The filter lists four.",
    impact: "A warehouse coordinator could assign a second recount for items already counted.",
    expected: "The summary and the filter should both show four remaining items.",
    a: "seen",
    b: "absent",
    reply: {
      type: "triagelens/observations/1",
      id: request.id,
      environment: "Chromium on macOS · Offline sample inventory",
      a: {
        state: "observed",
        notes: "6 to check · 2 recounted\n4 rows in “To recount”",
        sha256: request.plan.a.sha256
      },
      b: {
        state: "observed",
        notes: "4 to check · 2 recounted\n4 rows in “To recount”",
        sha256: request.plan.b.sha256
      }
    }
  });
}
