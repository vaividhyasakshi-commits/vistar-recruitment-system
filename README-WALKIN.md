# KIS Walk-in Recruitment 2.0 — review branch

This branch is intentionally isolated from main. Do not deploy over a live event without reviewing the workflow and database rules. New records use the Firestore collections walkinCandidates, walkinCounters, walkinDuplicate, walkinMail and walkinMailQuota. Existing candidates are untouched and not migrated.

## Workflow
Default: registration (confirmed entry token) → reception attendance → HR CV screening → preliminary interview (AV Hall 2) → subject expert (40-minute manual written test and assessment) → final HR negotiation → demo invitation / close. Rejection stops the workflow. A selectable server environment setting WALKIN_SCREENING_MODE=before follows the supplied PDF instead: registration acknowledgement → CV screening → confirmed invitation → check-in → preliminary interview. Mode is stored per application. Both modes use the same token number throughout.

CV screening requires only an accept/reject decision after reviewing the basic profile and CV; no ratings or mandatory remarks. Remaining assessments use ten draft rubric ratings (1–5, max 50). The score is not an automatic hiring decision. Professional conduct is assessed rather than appearance or demographic attributes. HR salary terms are visible only to HR/admin. Sensitive identity, family, background-check documents and reference contacts from the draft are deliberately deferred until school approves access and retention.

## Preview
From repository root:
- npm ci
- cd backend; npm ci
- Configure existing backend/.env (Firebase credentials, project ID, Supabase, FRONTEND_ORIGIN). Add values from backend/walkin.env.example. Use a separate Firebase test project/storage and verified test email recipients.
- node --test workflow.test.cjs
- npm run dev
- In another terminal at root set VITE_API_URL=http://localhost:5000 and npm run dev.

Authentication: existing round1, round2, admin accounts are retained; screening, frontdesk, hr need creation. With authorized Firebase ADC configured, run `node provisionWalkinRoles.cjs --create` from backend. It prints credentials **only for newly created accounts**; store privately and never commit them. If an existing account has different permissions, review rather than silently change. Shared accounts are suitable for demo only; staff-specific logins and subject assignment should be implemented before a multi-school rollout.

Rules: firestore.walkin.rules permits only own user document reads; the backend accesses candidate collections via Firebase Admin. Review and deploy rules only in the test project first; replacing existing production rules may disrupt legacy dashboards. The API projects only limited fields to reception/test desk. Do not grant client access to walkin collections.

## Gmail API (replaces Brevo)
1. In the school's approved Cloud project enable Gmail API, use Internal OAuth audience and add the gmail.send and openid/email scopes. Create a Web application client with authorised redirect URI http://localhost:53682/oauth2callback. Download the OAuth JSON outside the repository.
2. Run from backend: node authorizeGmail.cjs "C:\path\to\client_secret.json" "official-sender@example.com". Select only the authorised mailbox. The script checks the email address, saves credentials to gitignored .env.gmail.local, and sends no messages.
3. Set PUBLIC_PORTAL_URL to the public careers origin (or localhost for local testing), MAIL_TEST_RECIPIENT to a verified test mailbox and MAIL_SEND_ENABLED=true in backend/.env. Test only dummy applications addressed to that test mailbox. If the existing .env contains blank GMAIL_* entries, remove them for local .env.gmail.local fallback to work.
4. On Render set the four GMAIL_* secrets, PUBLIC_PORTAL_URL and MAIL_SEND_ENABLED manually. Old Brevo credentials are ignored. Set MAIL_TEST_RECIPIENT for testing first, then review all pending candidate notifications before removing it for live sending. Never commit credentials.
5. Rolling 24-hour cap defaults to 1500 attempted messages (provider quotas and manual mailbox activity still apply). Quota/rate/auth failures pause the queue. If a backend restart interrupts a claimed job, it is marked uncertain after 10 minutes (recovery runs while enabled and awake). Uncertain delivery must be reconciled with Gmail Sent before retrying; no automatic resend. Mail accepted by Gmail is not a delivery/read receipt. Render free can sleep; queued messages resume when the backend is awake.

## Capacity safeguards
For 400 registrations use MAX_RESUME_MB=1.5 (frontend VITE_MAX_RESUME_MB=1.5) to cap worst-case new file storage at 600 MiB. Inspect actual Supabase usage and egress first; existing files also count. Both frontend and backend enforce a maximum of 1.5 MiB; settings may lower it. Three active uploads maximum per instance; excess requests receive a retry-friendly 503. Only one bounded resume extraction runs at once, with a 20-second timeout and a bounded queue; timed-out or failed extraction falls back to candidate-provided summary and original CV. Duplicate applications are checked before processing and again transactionally. Master Admin Email shows one row per candidate record; messages load only on opening that candidate, with email status, body, and round history. The legacy global queue endpoint remains paginated (100 per page). No hard cap of 400 applicants is imposed by default; 400 is the planning estimate. Dashboard polling is now every 20 seconds to reduce Firestore reads; manual Refresh is immediate. Free-tier quotas are shared with other usage and do not guarantee 400 simultaneous requests. Render Free sleeps after inactivity and is not production-grade; open the dashboard before the event and verify the API health endpoint. Monitor RAM, latency, Firestore usage and Supabase storage on the actual deployed instance. Confirm sufficient remaining quota before beginning recruitment. Test end-to-end and verify hosting capacity before live event.

## Reports and limitations
Guard and admin reports are native Excel XLSX. Token is downloadable PDF and includes the existing KIS logo. Attendance auto-refreshes every 20 seconds via incremental API polling, not push. Written test is a physical 40-minute paper supervised by the subject expert; no separate test desk or software timer is required. The Round 2 expert enters marks obtained and maximum marks; percentage and existing 1–5 written score rating are derived. Legacy testdesk candidates appear in Round 2 automatically without deleting records; the old login is no longer authorized by this app. Demo scheduling itself and actual classroom demo evaluation aren't in this walk-in scope. No SMS/WhatsApp service has been connected. Confirm event date/time, approved vacancy list, retention, role allocation and official scorecards before production. 


## CV extraction
PDF/DOCX text is read automatically during registration, then job-related verbatim excerpts are categorized as education, professional experience, subjects/curriculum, skills, certifications/training and achievements/projects. The form data is separate. A text-only PDF.js fallback is used on primary PDF parser failure. Screening/admin can re-read a stored original CV on demand; older registrations with no extraction result metadata get one auto attempt when opened. Scanned/image-only or encrypted PDFs are not guaranteed to contain extractable text; this version does not use OCR. Extraction is not a hiring score, and reviewers must verify details in the original CV.
