# Deploy Bumpspan on Vercel + Neon (free tier)

This replaces the Azure deployment. Vercel hosts the Next.js app, Neon hosts
the PostgreSQL database, and `bumpspan.me` (Namecheap) points at Vercel.

Honest limits of the free setup:

- Vercel Hobby functions run at most **300 seconds**. Hosted scans of small
  and medium repositories finish well inside that. A repository whose scan
  would take longer fails with a "run the CLI locally" message instead of a
  partial report. The CLI has no such limit.
- The database syncs from `prisma/schema.prisma` on every deploy
  (`prisma db push` in the build command). Fine for this project; it is not
  a migrations workflow.

Status: migration completed. `main` is the production branch,
`bumpspan.me` is live on Vercel, the Azure resource group has been
deleted, and the Azure GitHub secret, variable, and workflow have
been removed. The parts below are kept as the record of how the
setup was done, in order. Azure deletion was done last, in Part 6.

## Part 1: Create the Neon database

1. Go to https://neon.tech and sign up with GitHub.
2. Create a project named `bumpspan`. Pick the region closest to you
   (Asia Pacific options such as Singapore or Mumbai).
3. On the project dashboard, find the connection string. Neon shows a
   **pooled** connection string for applications and a **direct** one for
   migrations. Use the pooled one for the app.
4. Treat the connection string like a password: paste it only into the
   Vercel environment settings (and your local `.env` if you run commands
   yourself). Never paste it in chat, screenshots, or GitHub.

You need it in Part 3. Do not screenshot the page with the string visible.

## Part 2: Create the Vercel project

1. Go to https://vercel.com and sign up with GitHub.
2. Click **Add New... -> Project** and import `Rakshithg6/bumpspan`. If the
   private repo is not listed, authorize the Vercel GitHub app for it.
3. Set **Root Directory** to `web`.
4. Before the first deploy, set these (Part 3), then deploy.
5. The **Production Branch** must be `main`, the branch Vercel
   deploys to production. Do not deploy production from a feature
   branch. (In this migration the Vercel Git settings were not
   available before the first production deployment, so the
   migration branch was merged into `main` first and `main`
   became production.)

## Part 3: Settings to set before deploying

Build settings (Project Settings -> General):

- Build Command: `npx prisma db push && npm run build`
- Install Command: leave the default (`npm install`)
- Output Directory: leave default

Environment variables (Project Settings -> Environment Variables,
Production environment):

| Name | Value |
| --- | --- |
| `DATABASE_URL` | Your Neon **pooled** connection string, with `&pgbouncer=true` added at the end |
| `SESSION_SECRET` | A new long random string (40+ characters from a password generator). Do not reuse the Azure one; paste it only here. |
| `NEXT_PUBLIC_SITE_URL` | `https://bumpspan.me` (no trailing slash) |

Do not copy the Azure variables `PORT`, `SCM_DO_BUILD_DURING_DEPLOYMENT`,
or `NODE_ENV`. Vercel manages those itself.

`NEXT_PUBLIC_SITE_URL` is baked into the site at build time. Changing it
later requires a redeploy to take effect.

## Part 4: Deploy and test on the vercel.app URL

1. Deploy. The build log should show the Prisma schema syncing to Neon
   ("Your database is now in sync...") before the Next.js build.
2. Open the deployment URL and check, in order:
   - `/` landing page loads, scan form visible
   - `/rules` shows the rule library
   - `/api/health` returns `{"status":"ok","service":"bumpspan-web",...}`
3. Run one hosted scan with the sample repository
   (`anyfile-org/Anyfile-Converter`). It should finish and land on a
   `/r/...` report page. Screenshot the report page as proof.

If something fails, screenshot the Vercel build/runtime log lines around
the error (logs never contain your env values) and debug from there.

## Part 5: Connect bumpspan.me

1. In Vercel: Project Settings -> **Domains** -> add `bumpspan.me`, then
   add `www.bumpspan.me`. Vercel SSL certificates are free and automatic;
   no Namecheap SSL purchase is needed.
2. Vercel shows the exact DNS records to create (an `A` record for the root
   and a `CNAME` for `www`). Copy the values from that screen; do not type
   them from this guide.
3. In Namecheap: open `bumpspan.me` -> **Advanced DNS**. Screenshot the
   current rows first. Delete any existing rows whose Host is `@` or `www`
   (Namecheap's default parking/redirect rows conflict with the new ones).
   Then add the rows Vercel showed, exactly as displayed.
4. Wait for Vercel to verify the domain (its Domains screen turns green).
   DNS propagation can take minutes.
5. Verify in the browser: `https://bumpspan.me/api/health`, the landing
   page, `/rules`, and one small hosted scan ending on a `/r/...` report.

## Part 6: Retire Azure

Only after Part 5 passes:

1. Merge the migration branch into `main` on GitHub (`main` becomes the
   canonical code). Azure will briefly deploy code it cannot run; that is
   expected and harmless now that the domain points at Vercel. After the
   merge is verified in production, delete the migration branch.
2. In the Azure portal: **Resource groups -> `bumpspan-rg` -> Delete**,
   type the name, confirm. This deletes the web app, the App Service plan
   (`ASP-bumpspanrg-a70e`), and Application Insights together, so billing
   stops. Deleting only the web app would leave the plan billing.
3. In GitHub Settings -> Secrets and variables -> Actions: delete the
   `AZURE_WEBAPP_PUBLISH_PROFILE` secret and the `AZURE_WEBAPP_NAME`
   variable, and remove `.github/workflows/deploy-azure.yml` in a cleanup
   commit.
4. Confirm the Vercel Production Branch is `main`.
5. The GitHub repository and the Namecheap domain are unaffected by the
   Azure deletion.

## Troubleshooting

- `FUNCTION_INVOCATION_TIMEOUT` on a scan: the scan passed 300s. Expected
  for very large repositories on the free tier; scan those with the CLI.
- Can't reach database / `P1001`: `DATABASE_URL` in Vercel is wrong or the
  Neon project is suspended. Check the pooled string and add
  `&pgbouncer=true`.
- `relation "Report" does not exist`: the build command override is not
  set, so tables were never created. Set it exactly as in Part 3 and
  redeploy.
- Links/canonical URLs still show `vercel.app`: `NEXT_PUBLIC_SITE_URL`
  was set after the deploy or is missing. Set it and redeploy.
