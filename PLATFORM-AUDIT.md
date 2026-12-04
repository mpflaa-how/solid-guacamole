# GFII platform audit
For current deployment and backend setup, see [Netlify rollout](NETLIFY-ROLLOUT.md). The Supabase rollout section below describes the original audit patch.

The live Netlify project `gfii` was serving `solid-guacamole` commit `465b85c` on `main`. This PR starts from the newer GitHub main commit `955447c`, which adds the forum. Production returned HTTP 200 for the homepage, application and login. The production deploy reported seven legacy functions and zero custom header rules. The sitemap and robots file returned 404.

| Priority | Finding | Change |
| --- | --- | --- |
| Critical | A privileged Supabase service-role credential was present in committed source. | Removed the affected source from the current tree and removed all legacy functions from the deploy. Rotate or revoke the credential in Supabase and review project logs. Git history still contains the value. |
| High | The admin page mixed a frontend email allowlist with broken privileged functions, and the profile function defaulted to approved. | Moved application decisions to the Supabase operator workflow. Member pages now require an authenticated user and an explicit approval flag. |
| High | User-controlled profile and forum content was inserted as HTML. Finance OS used dynamic expression evaluation. | Render data as text, evaluate calculator operations without dynamic code, and restrict browser scripts to the site origin. |
| High | Repository contents and copied vendor packages were in the publish tree. | Publish a generated allowlist, install from the lockfile, bundle the browser client locally, and remove vendored and unused dependencies. |
| Medium | Password recovery sent email without a reset screen. Workspace routing, directory search, and forum interactions were incomplete. | Added recovery and invitation callbacks, wired directory search and forum controls, and improved error and loading states. |
| Medium | The portal linked to a missing settings page and showed placeholder news and events. | Removed unconfigured widgets and made the event state explicit. |
| Medium | The landing page relied on scroll animation to reveal text, and public discovery metadata was incomplete. | Reworked the landing page, added robots and sitemap files, noindex metadata for internal pages, and a branded 404. |

## Production rollout requirements

1. Rotate or revoke the exposed credential in Supabase. Review database and Auth logs and replace the key in any server integration that requires it.
2. Back up the affected tables and review the current Supabase schema, grants and row-level security policies. Restrict reading and writing member tables to approved users, restrict profile writes to the account owner, restrict forum writes to the authenticated author, and prevent applicants from reading applications or submitting a status other than pending. The client approval screen controls navigation. Supabase policies must enforce access to data independently.
3. Backfill boolean `gfii_approved: true` in Auth **app metadata** for verified existing members through trusted administrative access before deploying. Users cannot edit this field themselves. Make sure invite and reset redirects include the production `/login.html` URL. Review whether public self-signup should be disabled.
4. In Supabase, review only pending applications. For an accepted applicant, invite or locate the Auth user, set the approval flag, then update the application status. For a rejected applicant, update the application status without granting access. Keep these operations restricted to project operators.
5. On a test project or with approved test accounts, verify application receipt, invitation, reset email, both approved and unapproved accounts, profile writes, directory reads and forum writes before merging. The existing two-write forum flow keeps a failed opening post available for retry. A database transaction would require a schema-aware RPC and migration.
