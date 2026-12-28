# KIS Walk-in Recruitment 2.0 — review branch

This branch is intentionally isolated from main. Do not deploy over a live event without reviewing the workflow and database rules. New records use the Firestore collections walkinCandidates, walkinCounters, walkinDuplicate, walkinMail and walkinMailQuota. Existing candidates are untouched and not migrated.

## Workflow
Default: registration (confirmed entry token) → reception attendance → HR CV screening → preliminary interview (AV Hall 2) → timed written test (Octagon) → subject expert → final HR negotiation → demo invitation / close. Rejection stops the workflow. A selectable server environment setting WALKIN_SCREENING_MODE=before follows the supplied PDF instead: registration acknowledgement → CV screening → confirmed invitation → check-in → preliminary interview. Mode is stored per application. Both modes use the same token number throughout.

Each assessment uses ten draft rubric ratings (1–5, max 50). The score is not an automatic hiring decision. Professional conduct is assessed rather than appearance or demographic attributes. HR salary terms are visible only to HR/admin. Sensitive identity, family, background-check documents and reference contacts from the draft are deliberately deferred until school approves access and retention.

## Preview
From repository root:
- npm ci
- cd backend; npm ci
- Configure existing backend/.env (Firebase credentials, project ID, Supabase, FRONTEND_ORIGIN). Add values from backend/walkin.env.example. Use a separate Firebase test project/storage and verified test email recipients.
- node --test workflow.test.cjs
- npm run dev
- In another terminal at root set VITE_API_URL=http://localhost:5000 and npm run dev.

Authentication: existing round1, round2, admin accounts are retained; screening, frontdesk, testdesk, hr need creation. With authorized Firebase ADC configured, run `node provisionWalkinRoles.cjs --create` from backend. It prints credentials **only for newly created accounts**; store privately and never commit them. If an existing account has different permissions, review rather than silently change. Shared accounts are suitable for demo only; staff-specific logins and subject assignment should be implemented before a multi-school rollout.

Rules: firestore.walkin.rules permits only own user document reads; the backend accesses candidate collections via Firebase Admin. Review and deploy rules only in the test project first; replacing existing production rules may disrupt legacy dashboards. The API projects only limited fields to reception/test desk. Do not grant client access to walkin collections.

## Brevo
Set BREVO_API_KEY and BREVO_SENDER_EMAIL after verifying sender in Brevo; set PUBLIC_PORTAL_URL to the careers portal origin. Keep API key server-side. Mail records are persisted in the same transaction as application/decision. The queue uses REST, attempts up to 300 sends per UTC day by default, and pauses on provider 429; the provider's own daily limits may differ. An acknowledgement displays/downloads via opaque token link even if mail is delayed. On free Render, instances can sleep: processing resumes on incoming activity or while server is awake. Admin can process pending jobs and retry confirmed failures; sent means provider accepted, not proof of inbox delivery. Uncertain/sending items require provider reconciliation before retry. Use a paid always-on worker/provider if same-day delivery for 400+ messages is mandatory.

## Reports and limitations
Guard and admin reports are Excel-compatible CSV. Token is downloadable PDF and includes the existing KIS logo. Attendance auto-refreshes every six seconds via incremental API polling, not push. Written test is physical paper with persisted timer and manual submission; the subject expert records percentage and the written rating is derived from it. Demo scheduling itself and actual classroom demo evaluation aren't in this walk-in scope. No SMS/WhatsApp service has been connected. Confirm event date/time, approved vacancy list, retention, role allocation and official scorecards before production. 
