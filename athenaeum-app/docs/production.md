# Athenaeum production handoff

[Production](https://athenaeum-genuine-tech.vercel.app) · [Vercel project](https://vercel.com/priyanshu-s-projects-27f372ac/athenaeum-genuine-tech) · [Release checks](https://github.com/genuine-tech/Athenaeum/actions/workflows/verify-production.yml)

## Deploy

1. Use a clean checkout of the intended revision. Run commands from `athenaeum-app` with Node 22. Follow [release testing](release-testing.md) for the local build. Apply the numbered SQL migrations in [README order](../../README.md#9-quick-start--local-deployment-guide) to a new Supabase project only. For an existing project verify the applied migration history before applying pending changes.
2. Verify the Vercel target is `athenaeum-genuine-tech` with the Next.js preset. Set the public Supabase URL and anonymous key at build time. Store `SUPABASE_SERVICE_ROLE_KEY` and `GEMINI_API_KEY` as sensitive production variables. Never include those keys in the browser, test logs or GitHub workflow.
3. Run `vercel deploy --prod` from the linked app directory after the release checks. The first deployment used the CLI. Verify the active revision in Vercel before assuming a GitHub push updated production.
4. Check [readiness](https://athenaeum-genuine-tech.vercel.app/api/health). Expect HTTP 200 and `{"ready":true}`. This checks configuration presence and the subjects query. Run the separate live search check to confirm Gemini works.
5. In GitHub Actions select **Verify Athenaeum production → Run workflow → main**. Review failures individually. The browser suite uses simulated accounts for staff and email scenarios. See [release testing](release-testing.md) for details.

## Authentication handoff

In Supabase Authentication → URL Configuration set the Site URL to `https://athenaeum-genuine-tech.vercel.app`. Keep these exact redirect URLs on the allowlist.

- `https://athenaeum-genuine-tech.vercel.app/profile`
- `https://athenaeum-genuine-tech.vercel.app/auth/reset`

Save and reopen the settings. Use a controlled student inbox to check signup and recovery in the same browser profile that initiated each flow. Confirm the links stay on the production host, an expired reset link is refused, and signing in succeeds after reset. Do not share links, codes or passwords. Use an existing authorized staff account to verify moderation without approving a live submission.

## Demo

1. Open the [Vault](https://athenaeum-genuine-tech.vercel.app/browse). Search by meaning for “Which algorithm finds shortest paths from one source in a graph with nonnegative edge weights?” and open the Dijkstra lesson.
2. Inspect the lesson in Study Desk, return to the filtered Vault, then use the constellation picker with the keyboard.
3. Ask [Copilot](https://athenaeum-genuine-tech.vercel.app/chat) about that lesson and follow a source citation. Compare the ready-resource count in [Analytics](https://athenaeum-genuine-tech.vercel.app/analytics).
4. Use guest mode for campus examples. Signed-in campus screens depend on authorized records. The hosted multipart upload form accepts up to 4 MiB. Self-hosted uploads allow up to 25 MiB.

## Recovery

For a failed rollout select the last verified production deployment under Vercel → Deployments and use rollback when available. If no verified predecessor exists, fix and redeploy from a reviewed commit. Repeat the health and release checks. A code rollback does not undo a migration or restore storage. Verify hosted backup retention, restore to an isolated target and reconcile Auth, database rows and object storage before any cutover. Never run destructive recovery against the active project as a drill.
