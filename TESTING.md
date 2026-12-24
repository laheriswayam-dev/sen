# EDU-INSIGHT Testing and Evidence

## Evidence rules

Never mark a check as passed without its actual command output. Separate current execution from takeover-audit evidence and historical reports.

## Project commands

The available scripts are defined in `package.json`.

| Command | Purpose | Current evidence status |
|---|---|---|
| `npm run lint` | Next.js lint | Run during final documentation verification. |
| `npm run build` | Production build/type compilation | Run during final documentation verification. |
| `npm run test:auth-guard` | Auth guard checks | Previously recorded 40/40 in takeover audit; rerun status will be recorded below. |
| `npm run test:indian-grading` | CBCS grading checks | Previously recorded 64/64; rerun status will be recorded below. |
| `npm run test:course-grading` | Course-grading checks | Previously recorded 37/37; rerun status will be recorded below. |
| `node scripts/test-critical-sprint.mjs` | Critical stabilization checks | Previously recorded 4/4; direct script exists. |
| `npm run test:critical-sprint` | Named critical sprint script | Not available in `package.json` at audit time. |
| `npm run test:phase2` through `npm run test:phase9` | Historical phase suites | Availability is confirmed by `package.json`; execution requires the relevant environment and must not be assumed. |
| `npm run test:gemini-smoke` | Gemini provider smoke test | May use an external provider and requires explicit environment approval. |

## Governance-document checks

The final verification for this phase must:

1. Confirm every required document exists.
2. Search for prohibited secret patterns and unexpected application-file changes.
3. Read the complete created/modified documentation set after writing.
4. Run `npm run lint` and `npm run build` without changing source/configuration.
5. Attempt `git status --short --branch` and report repository absence accurately.

## Current verification record — 2026-10-27

| Command | Exit status | Observed result |
|---|---:|---|
| `npm run lint` | 0 | `✔ No ESLint warnings or errors` |
| `npm run build` | 0 | Next.js 14.2.15 production build completed; TypeScript validity, page generation, and route compilation completed. |
| `npm run test:auth-guard` | 0 | `Auth Guard Test Summary: 40 Passed, 0 Failed` |
| `npm run test:indian-grading` | 0 | `ALL 64 / 64 ASSERTIONS PASSED SUCCESSFULLY` |
| `npm run test:course-grading` | 0 | `RESULTS: 37 / 37 assertions passed successfully!` |
| `node -e ...` documentation check | 0 | `DOC_CHECK_PASS 26 required files present; no detected secret values in governance documents.` |
| `git status --short --branch` | 128 | `fatal: not a git repository`; no Git metadata exists at the workspace root, so Git diff/status cannot verify repository changes. |

The three Node test commands emitted existing `MODULE_TYPELESS_PACKAGE_JSON` warnings; they still exited successfully with the pass counts shown above. No networked Gemini or ERP test was run in this documentation phase.

## Readback result

The complete created documentation set was read after writing, including root governance files, `.gsd` artifacts, subsystem defense notes, and the dated audit record. Required files and cross-references were present. The documentation check searched for common secret-value patterns without reading or exposing private environment values.
