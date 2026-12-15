# Internal completion certificates

FLAMES provides one internal college e-certificate for FortiGate and one for Palo Alto. These are practice completion records, not professional qualifications, vendor certifications, accredited assessment evidence, or placement credentials.

Every preview, download page, and downloaded certificate contains the fixed note:

> Not an approved certificate. Valid only for internal college use; not for placements.

## Student flow

Open **View completion certificate** inside a completed course. Sign in, complete every required course task, and ensure your student profile has a roll number. Eligibility is checked without issuing a record. Select **Issue FortiGate certificate** or **Issue Palo Alto certificate** when eligible, then download a PDF or self-contained SVG. PDF generation runs locally in the browser and retains the fixed note; the PDF library loads only when requested. This release does not send email or automatically award a professional credential.

Required tasks are all built-in vendor completion IDs (28 FortiGate, 20 Palo Alto), plus currently published authored lessons for that vendor. Alternate knowledge-check completion still counts: this is the platform's existing practice-progress meaning. Retired/unpublished lessons are not new requirements. An existing certificate remains a historical record of its issuance requirements when content changes.

The backend reads saved completion from the owning account service. Guest/browser caches, a supplied user ID, and a client-reported percentage do not grant a certificate. New issuance additionally requires a server-recorded successful configuration grade, correct knowledge-check answer, or authored reading acknowledgment for every required task. Account/task/vendor-bound question checks cannot be claimed by another student. Importing progress alone does not create this evidence. Existing practice progress APIs remain compatible, but older completed tasks must be rechecked for new certificates. Built-in evidence uses the `builtin-v1` contract (bump it when changing native requirements); authored evidence hashes the complete published lesson, including private grading requirements, so changed requirements invalidate previous evidence. Native definitions remain browser-visible and knowledge/reading alternatives still count: the certificate is **not** a secure examination result. Certification would require a separate assessment design.

## Staff flow

Open **Admin → Completion certificates**. Choose the vendor, edit organization/title/colors, choose the default FLAMES formal design, a classic frame or side accent, and inspect the live preview. Save explicitly. FortiGate and Palo Alto templates are independent. The default uses a navy and brass double frame, a FLAMES learning emblem, and serif display typography. **Reset design** selects this default; save to apply it to an already customized vendor template. Existing issued records retain their original layout.

For your own layout, upload a PNG, JPEG, or WebP background up to 90 KB and adjust text positions/sizes under **Text positions and sizes**. The 1000 × 700 canvas reserves the bottom 100 pixels for the mandatory note. Text centers can be placed within the validated bounds. Layouts are declarative; arbitrary HTML, SVG uploads, remote image URLs and scripts are not accepted. Long identity text fits within the canvas. Backgrounds are embedded in the SVG download, so no image host is required.

For standalone accounts, staff enter the existing student email and roll number in this section. Students cannot edit roll numbers through this API. For Academy accounts, the authoritative `/auth/me` user must provide `rollNumber` or `roll_number` as a string of up to 64 characters. Update that field in Academy; the local assignment endpoint refuses integrated accounts. No roll number is guessed from a name, email or username. Verify this profile field on the actual Academy deployment.

## Storage and permissions

Certificate templates, staff-assigned roll numbers and immutable issuance snapshots live in the FLAMES content database, under checksummed `certificates/1–2` and `completion_evidence/1` migrations. Student identity keys include the standalone/Academy origin scope. Issued records capture name, roll number, vendor, date, UUID, template and required task IDs. Subsequent design/profile changes do not silently rewrite an issued record. Back up the content database alongside authored materials; treat these records as student information and apply the college's retention policy.

`GET /api/certificates/:vendor` reads eligibility or the existing record without mutating storage. `POST /api/certificates/:vendor` explicitly and idempotently issues an eligible record. Existing issued certificates remain historical records and are not retroactively revoked when evidence requirements change. `GET /api/certificates/admin/templates`, `PUT /api/certificates/admin/templates/:vendor` and `PUT /api/certificates/admin/roll-number` require a content administrator. Downloads are returned only to the signed-in owner. There is no public certificate lookup exposing student identities, and no promise that an exported SVG cannot be edited by its recipient.

No Academy credentials/progress are copied into a competing FLAMES account database. Certificates require the reachable authenticated parent progress/profile APIs in integrated mode. Live AWS/Academy acceptance remains pending deployment.

## Staff corrections and reissue

In **Admin → Completion certificates → Correct an issued certificate**, search by student name, roll number or certificate ID. Enter the corrected name/roll number and a reason, then issue a replacement using the current vendor template. The server generates a new ID and atomically preserves the previous snapshot, staff ID and reason in private audit history. Update the authoritative student profile separately if needed. Previously downloaded files cannot be recalled.

`GET /api/certificates/admin/issued?search=...` returns at most 100 matching records for the active identity scope. `POST /api/certificates/admin/issued/:id/reissue` requires content-administrator permission and refuses missing/stale IDs or empty correction reasons. Neither endpoint is available to students or guests.
