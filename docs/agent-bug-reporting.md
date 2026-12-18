# Agent bug reporting — copy into any project's AGENTS.md

Report a bug to Beacon only after you have **confirmed** it (reproduced it, or saw a concrete error in logs/tests/build). Do not report guesses or unverified suspicions.

```powershell
node D:\Beacon\frontend\scripts\report-bug.mjs `
  --project "<Project name>" `
  --title "<short specific title>" `
  --description "Steps: ... Expected: ... Actual: ... Error: <exact error>"
```

Rules:
- `--project` is the project you are working on (e.g. `Gawe`, `TryoutSim`, or a custom name). Beacon creates it if it is new.
- `--title`: 3–100 characters, what is broken.
- `--description`: steps to reproduce, expected, actual, exact error text (optional but strongly preferred).
- One call per bug. Do not report the same bug twice.
- The report is queued in `D:\Beacon\frontend\.beacon\inbox\`. It appears in Beacon automatically within ~5 seconds while the Beacon dev server is running (`npm run dev` in `D:\Beacon\frontend`). If Beacon is closed, the report waits in the inbox until it opens.
- The script exits non-zero with field errors when the payload is invalid.
