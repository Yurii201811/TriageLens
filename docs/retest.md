# Compare two builds

A report says an inventory app still asks for six counts after two have come back. Can another person see the problem, and which build were they using?

[Open the retest worksheet](https://yurii201811.github.io/demos/triagelens/) or [build a local copy](#build-a-local-copy). The worked example uses two real builds of an open-source tool and six fictional inventory rows. Try changing the judgement for build B to **Intermittent or unclear**. The outcome changes to **Inconclusive result**.

![Review for Recount Relay. Build A lists six outstanding items above four rows. Build B shows four in both places.](images/retest.png)

## Prepare a request

1. Choose **New retest**. Give the test a neutral title. Enter one step per line and a question someone can answer by observing the result. “How many rows do you see?” leaves room for a different answer.
2. Name two builds. Use a version or commit you can find again. Optionally choose **Add a file digest** and select the exact file for either build. The tester can then check a local copy against it.
3. Separately record the reported behavior, who is affected and the expected result. Write “Unknown” for any claim you cannot yet substantiate. Choose **Prepare request**.
4. Choose **Save private review** and verify you have the file. Keep it. Choose **Download request**, check the contents, then send only the request and a link to the worksheet to your tester. Arrange access to trusted builds separately.

A request can still give the answer away through its title, question, steps or build names. Read it once as a tester before you share it. The tester sees both build labels, so this is a manual comparison with the expected answer withheld.

## Return observations

Open the worksheet, choose **Open JSON** and load the request. Work from a trusted source and read the steps before trying them. The worksheet never fetches or runs software. Use the same sample data and settings on each build.

- Record the environment. If the maintainer provided a digest, choose **Check your copy** to compare the file on your device. A mismatch blocks the export until you select a different file or clear the choice. If you cannot obtain the requested build, mark it as blocked and explain why.
- Write exactly what you see for A and B. Use **I could not run this build** and give a reason for missing data, an unavailable platform or an untestable build.
- Choose **Download observations**. Inspect the JSON before you send it back. Avoid personal details, private paths and real customer records.

For a solo test, open your private review and choose **Enter my own** or **Retest both**. Record observations in the same worksheet. If you already know the report, say so in the environment field.

## Compare and share

Use **Open JSON** for the private review first, then again for the observations. The worksheet checks the request ID and any supplied reference digests. Reopening the same observations preserves your judgements. A different pair needs confirmation and clears both judgements. Keep separate private files for separate testers.

For each build, decide whether the reported behavior occurred. A blocked run gives **Comparison incomplete**. An intermittent result stays inconclusive after both judgements. An observation on A alone is evidence from one setup. It cannot establish why the result changed.

Choose **Save judgements** to download a new private review. **Preview Markdown** starts without the report, impact or expectation. You can include them explicitly and edit the text. Check the environment, observations, identifiers and any remaining sensitive information before sharing. Editing the preview leaves the saved review unchanged. Nothing is posted to GitHub.

## What leaves the tab

| File | Contents | Intended use |
| --- | --- | --- |
| `triagelens-request-….json` | Title, steps, question, A and B labels, optional digests, request ID | Give to the tester |
| `triagelens-observations-….json` | Request ID, environment, two observations or reasons, optional digests | Return to the maintainer |
| `triagelens-private-….json` | Request, report, impact, expectation, any returned observations and judgements | Keep private and reopen later |
| `retest-….md` | The text currently in the preview | Read, edit and share manually |

The worksheet keeps work in tab memory. Closing the tab loses unsaved work. Files are plain text. Store them accordingly. This tool never updates the sample issue queue or its browser ledger. Queue exports and worksheet files are separate formats.

The request ID is a SHA-256 digest of the versioned, normalized test plan. Reusing the same plan gives the same ID. New steps, questions, digests or labels change it. A change to private notes alone leaves the ID intact. File digests identify bytes and cannot authenticate a tester, certify a download or prove it was run. The [file model](../worksheet/model.ts) accepts JSON exports up to 192 KiB and hashes nonempty build files up to 128 MiB each. A label alone works for larger builds. The app reads each selected build into memory.

## Reproduce the inventory example

Use a fresh instance of each build. Both use the bundled sample. The observations in [the example](../worksheet/example.ts) were taken with Chromium on macOS.

| Build | Where to get it | SHA-256 of `Recount-Relay.html` |
| --- | --- | --- |
| A | [Recount Relay v0.1.1](https://github.com/Yurii201811/recount-relay/releases/download/v0.1.1/Recount-Relay.html) | `890f48ac473441318e656438a37727f65d2ae54539817370d955ac9543930af6` |
| B | [Source revision 4f564e0](https://github.com/Yurii201811/recount-relay/tree/4f564e0d09f68351aecc11c7389efdf1a4b77ff5) | `9602ce8b04ed50060a8ba2de837698dcf048e90e41fdd55d651099deb3f84a80` |

For B, use Node.js 22 and a separate folder. This checks out the exact source used in the example.

```sh
git clone https://github.com/Yurii201811/recount-relay.git
cd recount-relay
git switch --detach 4f564e0d09f68351aecc11c7389efdf1a4b77ff5
npm ci
npm run build
```

Open `dist/Recount-Relay.html` for B. Repeat the following on each build using a new worksheet each time.

1. Choose **Create blind worksheet** and **Download worksheet**. Open the new HTML file.
2. Enter `42` for item `00142` in `A-01` and `0` for `00732` in `C-02`. Leave the other counts blank. Choose **Download counts**.
3. In the original comparison, choose **Import counts**, select that return and choose **To recount**.

| What to read | Build A | Build B |
| --- | --- | --- |
| Summary | 6 to check · 2 recounted | 4 to check · 2 recounted |
| Rows in To recount | 4 | 4 |

The mismatch is visible only in A. One additional repeated key stays excluded in both runs.

## Build a local copy

With Node.js 22, from the TriageLens repository root, run the following commands.

```sh
npm ci
npm run worksheet
```

Open `public/retest/TriageLens-Retest.html` in a current browser with JavaScript and Web Crypto enabled. The dashboard also offers **Open worksheet** and then **Download offline app**. Test your saved copy with fictional data while disconnected. If the browser blocks SHA-256 for local files, use the [local dashboard](../README.md#run-locally) and choose **Open worksheet**.

## Why a separate worksheet?

A [maintainer described on 15 December 2026](https://x.com/CalumRAMurray/status/2132849131475579280) how hard it was to confirm reported problems in a compiled build. [GitHub issue forms](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/syntax-for-issue-forms) help collect the initial report. [issue2repro](https://github.com/andreruizloera/issue2repro) helps run a reproduction in a local environment. TriageLens covers a manual handoff when a second person needs to run the same steps on two builds and return independent observations.
