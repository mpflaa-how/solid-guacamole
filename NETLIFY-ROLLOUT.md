# GFII clean backend rollout

GFII now uses Netlify Database and invite-only Netlify Identity. This rebuild starts with empty application, member and forum tables. It does not import any Supabase data or accounts. Platform audit findings remain in PLATFORM-AUDIT.md. Use this file for current deployment steps.

1. Confirm the GFII Netlify team is on a credit-based plan. The GitHub deploy provisions the database and applies the tracked SQL migration. Verify the Deploy Preview reports a database branch and successful migration.
2. In the GFII Netlify dashboard, enable Identity if needed and set registration to Invite only. Keep email confirmation enabled. Invite the initial operator through the dashboard and assign the `admin` role in that user's app metadata. Use a controlled email address for the initial operator.
3. Test a new application through the Deploy Preview. Verify the signed-out API returns 401 for member and admin routes. Sign in as the operator, approve the test application, and send its invite from Netlify Identity. Open the invite on the preview origin for the test, if the template uses the production URL. Verify password setup, profile saving, thread creation and reply, and password reset. An Identity account without approval cannot access member data.
4. Merge only after the preview checks pass. Confirm the same migration applied to production and repeat a production smoke test with controlled accounts.
5. Retire the old Supabase key and remove the old project once the production cutover is verified. Project deletion is irreversible and is a separate operation.

## Operator workflow

Review pending applications in the portal's Applications page. Approval records the decision and enables access for the matching invite-only Identity account. Send the invite separately in Netlify Identity after approval. Duplicate applications for the same email return a generic receipt and preserve the original decision. For a returning applicant whose decision needs reconsideration, review the existing row explicitly through authorized database administration.

All member API reads and writes are authorized by the server. On first approved sign-in the membership is linked to the verified Identity account ID. Administrative writes require the Netlify Identity admin role and a same-origin request. Creating a thread and opening post is atomic. The browser holds no database credential.
