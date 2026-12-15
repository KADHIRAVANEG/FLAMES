# Non-AWS acceptance and remaining human checks

Updated 2026-10-26. Automated checks and implementation are not substitutes for actual user/device acceptance. Record reviewer, date, exact commit, device/browser, result and evidence for each real run; do not replace pending entries with fabricated approvals.

| Area | Delivered local capability | Remaining evidence | Status |
| --- | --- | --- | --- |
| Exercise authoring | FortiGate physical ports, PAN physical ports/interfaces, private grading and versioned publication | Teacher reviews an authored exercise | Implementation verified; teacher review pending |
| Student tools | Draft comparisons and atomic allowlisted interface CLI | Student usability feedback | Implementation verified; pilot pending |
| Topology editor | Forms, node/link validation, preview, publication and text alternative | Teacher validates its network meaning | Implementation verified; review pending |
| Accessibility | Automated light/dark WCAG and browser keyboard coverage | NVDA/Firefox or VoiceOver/Safari, actual touch and 200%/400% zoom sign-off | Manual acceptance pending |
| Hardware | Shared real PA-220 model, socket picking, interface editor, fallback and idle rotation | Actual GPU/mobile/socket alignment and prolonged interaction | Device acceptance pending |
| Learning material | 48 task plans, examples, deterministic grading, handbook generation | Instructor checks each task and at least two students complete a pilot | Human review pending |
| Certificates | Per-vendor eligibility, templates, live preview, custom backgrounds, internal-use note | College accepts wording/retention and deployed Academy roll-number mapping | Institutional/integration acceptance pending |
| Identity ownership | Academy owns login/progress/recovery; staff assigns local roll numbers | Deployed Academy profile/progress contract | Depends on deployment |
| Operations | Checksummed schema, diagnostics, isolated backup/restore tools | Production identity rotation, target backups, restore, rollback and monitoring | Depends on deployment |
| AI | Labelled offline fallback and provider-independent grading | Target provider/model quota and failure acceptance | Depends on deployment |

## Human review record

For accessibility: navigate without a mouse, open/close overlays, check focus restoration and error announcements, inspect both themes at 100%/200%/400%, and use the topology text alternative. Record at least one supported assistive-technology/device combination rather than inferring it from an automated scanner.

For each native task, record vendor/task ID, guide/instruction review, correct solution result, common incorrect solution result, knowledge-check clarity, topology correctness and teacher initials. Start from the canonical task IDs in `packages/engine/src/progress/completion.ts`; the built-in totals are 28 FortiGate and 20 Palo Alto. Use two real student accounts and include one unfinished draft/reload and one denied-packet explanation in the pilot.

For hardware, record model orientation, zoom, front/rear socket mapping, touch drag, ten-second idle resume, reduced-motion behavior, WebGL failure/retry and mobile framing. Browser software WebGL evidence is separate from this actual-device sign-off.

Issues [8](https://github.com/KADHIRAVANEG/FLAMES/issues/8), [9](https://github.com/KADHIRAVANEG/FLAMES/issues/9) and [14](https://github.com/KADHIRAVANEG/FLAMES/issues/14) need the deployed services. Issues [11](https://github.com/KADHIRAVANEG/FLAMES/issues/11), [12](https://github.com/KADHIRAVANEG/FLAMES/issues/12) and [13](https://github.com/KADHIRAVANEG/FLAMES/issues/13) retain human/device/pilot acceptance. Excluding AWS deployment does not make these checks complete.

## Automated evidence, 2026-10-26

`npm run verify`: 66 engine, 104 backend and 37 frontend tests pass, with successful TypeScript/production frontend builds. Active documentation link checking passes. Focused browser checks passed for new builder publication, topology, CLI/diff, certificate editing/downloads and both ten-second model idle timers. The broader Chromium run passed 83 of 84 checks; its catalog test selected a progress-dependent course action while account progress was hydrating. Its selector now explicitly chooses **View syllabus**; that test change has not been rerun, because the user requested no further Playwright runs and will review the UI. Do not report the complete browser suite as green.

Local live question requests returned HTTP 200 with `source: ai` for both vendor endpoints on 2026-10-26. Browser fixtures intentionally omit provider keys and verify labelled fallback. These local requests do not establish deployed provider quota, monitoring or Academy acceptance.

## 2026-12-15 update review

Implementation updates include server-observed evidence, explicit certificate issuance, PDF/SVG exports, staff replacement audits and persistent API/proxy deployment files. The user chose **prepare files; deploy later**. No cloud resources or Vercel settings were changed, and no Playwright run was performed.

User review steps:

1. In Admin, enter an invalid certificate text position, save, and check that a readable error appears without leaving the page. Correct it, save, and verify the live preview.
2. Sign in as a student with older practice progress. Verify that certificate eligibility explains which completions need a new server check and that merely opening the certificate page creates no issued record.
3. Complete/recheck configuration, knowledge and reading tasks. When eligible, explicitly issue each vendor certificate and inspect both PDF and SVG downloads, including the mandatory note.
4. In Admin, search the issued record, correct a name/roll number with a reason, issue a replacement, and confirm the student sees the new ID. Check that student accounts cannot access staff controls.
5. Check native FortiGate routing and PAN interface/port grading, including an API outage and the MGT boundary. Confirm errors are visible and completion is not claimed after a failed check.
6. Perform keyboard, zoom, touch and screen-reader review on actual devices. Record reviewer/date/commit/result; these human checks remain pending.

Verification for the maintenance update: `npm run verify` passes 66 engine, 110 backend and 40 frontend tests (216 total), including backend entry-point type checking and the production frontend build. `npm audit` reports zero findings. Documentation links and prepared Compose configuration validate. PDF tests check rendering calls, output naming, cleanup and failure handling; actual browser PDF appearance and user acceptance remain pending. The browser certificate regression was updated to reject progress-only issuance but was not executed.
