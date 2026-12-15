# Put this project on Azure, step by step

This guide assumes you have never used Azure before. Follow the numbers in order and do not skip ahead. Every step tells you what you should see when it worked.

There are two separate things:

1. **GitHub** stores a copy of the code. It is your backup and the place Azure reads from.
2. **Azure App Service** runs the website on a small Linux computer that Microsoft manages.

The scanner and the website live in one repository. Azure only deploys the `web` folder. The file `.github/workflows/deploy-azure.yml` already tells Azure how to do that.

---

## Part 1: Put the code on GitHub

### Step 1.1 Open GitHub

1. Open your browser.
2. Go to `https://github.com`.
3. Sign in, or create a free account if you do not have one.

### Step 1.2 Create an empty repository

1. Click the **+** button in the top right corner.
2. Click **New repository**.
3. Repository name: type `bumpspan`.
   - If you chose a different product name, use that lowercase name instead. You can rename the GitHub repository later in Settings.
4. Description: `Multi language upgrade scanner.`
5. Choose **Private**. This keeps your code and notes out of public search while you work.
6. Do **not** tick "Add a README file", "Add .gitignore", or "Choose a license". The project already has these files.
7. Click **Create repository**.

**What success looks like:** GitHub shows a page titled "Quick setup" with a URL like `https://github.com/YOURNAME/bumpspan.git`.

### Step 1.3 Copy the repository URL

On that page, click the green **Code** button, make sure **HTTPS** is selected, and copy the URL. It ends with `.git`.

### Step 1.4 Push the code from this computer

Open PowerShell in `D:\upgraderadar`. Run these commands one at a time.

```powershell
cd D:\upgraderadar
git remote add origin https://github.com/YOURNAME/bumpspan.git
git push -u origin main
```

Replace `YOURNAME` with your GitHub username. If you already added a remote, run `git remote set-url origin ...` instead of `git remote add origin ...`.

**A browser window may open and ask you to sign in to GitHub.** That is Git Credential Manager doing its job. Sign in and approve. It remembers you afterwards.

**What success looks like:** the last lines say `branch 'main' set up to track 'origin/main'` and `Everything up-to-date`, or show objects being written. Refresh the GitHub page and you see your files.

> Never upload `web/.env`. It is already blocked by `.gitignore` because it holds local secrets. Azure gets secrets in Part 2 instead.

---

## Part 2: Create the Azure Web App

### Step 2.1 Open the Azure portal

1. Go to `https://portal.azure.com`.
2. Sign in with the Microsoft account that has your Azure subscription.

If you do not have a subscription, create a free Azure account first. A card may be required for identity checks. The website address is free, but the machine that runs it can cost money after credits run out. Read Part 7 before you pick a plan.

### Step 2.2 Start creating the app

1. In the search box at the top, type `App Services`.
2. Click **App Services**.
3. Click **Create** then **Web App**.

### Step 2.3 Fill the Basics tab

Use these values:

| Field | What to choose |
| --- | --- |
| Subscription | Your subscription |
| Resource group | Click **Create new** and type `bumpspan-rg` |
| Name | `bumpspan` |
| Publish | **Code** |
| Runtime stack | **Node 22 LTS** |
| Operating system | **Linux** |
| Region | The one closest to you |
| Pricing plan | **Basic B1** for a demo, or **Free F1** if you accept the limits |
| Zone redundancy | **Disabled** |

The **Name** becomes your free address: `https://bumpspan.azurewebsites.net`.

If Azure says the name is not available, try `bumpspan-app`, `bumpspan-dev`, or add your initials. The name must be unique across all of Azure. Write down the final name, because you need it in the next steps.

### Step 2.4 Create it

1. Click **Review + create**.
2. Check the name and the plan.
3. Click **Create**.
4. Wait. Azure shows a notification when it is done. This can take a few minutes.

**What success looks like:** the notification says "Your deployment is complete". Click **Go to resource**.

---

## Part 3: Give Azure the settings before the first build

Do this **before** the first deploy. The website bakes `NEXT_PUBLIC_SITE_URL` into the build, so it must exist before the build runs.

### Step 3.1 Open Configuration

1. In your Web App, look at the left menu.
2. Under **Settings**, click **Environment variables** (older portals call it **Configuration**).
3. Stay on the **App settings** tab.

### Step 3.2 Add these settings

Click **+ Add** for each row. Type the name and value exactly.

| Name | Value |
| --- | --- |
| `DATABASE_URL` | `file:/home/data/upgraderadar.db` |
| `SESSION_SECRET` | A long random string, see below |
| `NEXT_PUBLIC_SITE_URL` | `https://YOUR-APP-NAME.azurewebsites.net` |
| `SCM_DO_BUILD_DURING_DEPLOYMENT` | `true` |
| `PORT` | `8080` |

Do **not** add `NODE_ENV`. It can break the build.

To make a random `SESSION_SECRET`, open PowerShell and run:

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Maximum 256 }))
```

Copy the output. Treat it like a password. Do not paste it into GitHub.

Optional, only if you want GitHub login later:

| Name | Value |
| --- | --- |
| `GITHUB_CLIENT_ID` | From your GitHub OAuth app |
| `GITHUB_CLIENT_SECRET` | From your GitHub OAuth app |
| `GITHUB_TOKEN` | A GitHub token, raises the hosted scan rate limit |

### Step 3.3 Save

1. Click **Apply** or **Save** at the top.
2. Confirm the restart warning.

**What success looks like:** all five settings are listed, and Azure says it saved them.

### Step 3.4 Download the publish profile

1. Go back to the Web App **Overview** page.
2. In the top bar, click **Get publish profile**.
3. A file downloads. Its name ends in `.PublishSettings`.

Open that file with Notepad. Press `Ctrl+A` then `Ctrl+C`. This XML is a password for your app. Never commit it and never paste it into chat.

---

## Part 4: Tell GitHub how to deploy

### Step 4.1 Add the publish profile as a secret

1. Open your repository on GitHub.
2. Click **Settings**.
3. In the left menu, click **Secrets and variables**, then **Actions**.
4. Click **New repository secret**.
5. Name: `AZURE_WEBAPP_PUBLISH_PROFILE`
6. Secret: paste the whole XML you copied.
7. Click **Add secret**.

### Step 4.2 Add the app name as a variable

1. On the same page, click the **Variables** tab.
2. Click **New repository variable**.
3. Name: `AZURE_WEBAPP_NAME`
4. Value: your Azure app name, for example `bumpspan`.
5. Click **Add variable**.

The workflow file already reads these two values, so you never edit YAML.

### Step 4.3 Run the deployment

1. Open the **Actions** tab of your repository.
2. Click **Deploy to Azure App Service** on the left.
3. Click **Run workflow**, choose the `main` branch, then click the green **Run workflow** button.
4. Open the new run and watch the steps.

**What success looks like:** every step has a green tick, including "Deploy the web folder". This can take 5 to 15 minutes because Azure installs packages and builds Next.js.

If it fails, open the red step and read the last 30 lines. The troubleshooting table is in Part 8.

---

## Part 5: Create the database tables once

The app stores its SQLite database at `/home/data/upgraderadar.db`. That folder survives restarts and redeploys. The tables do not create themselves, so run this once.

### Step 5.1 Open SSH

1. In the Azure Web App, scroll the left menu to **Development Tools**.
2. Click **SSH**.
3. Click **Go**.

A black terminal opens in your browser.

### Step 5.2 Create the folder and tables

Type these commands, one line at a time, and press Enter after each:

```bash
mkdir -p /home/data
cd /home/site/wwwroot
DATABASE_URL="file:/home/data/upgraderadar.db" npx prisma db push
```

**What success looks like:** the last line says `Your database is now in sync with your Prisma schema.`

Type `exit` to close the terminal.

### Step 5.3 Restart the app

1. Go back to the Web App **Overview**.
2. Click **Restart** in the top bar.
3. Wait about one minute.

---

## Part 6: Check the site

Open these in your browser, replacing the name:

1. `https://YOUR-APP-NAME.azurewebsites.net/api/health`
   - You should see JSON with `"status":"ok"`.
2. `https://YOUR-APP-NAME.azurewebsites.net`
   - You should see the landing page.
3. `https://YOUR-APP-NAME.azurewebsites.net/rules`
   - You should see the rule library.
4. Scan a small public repository from the dashboard.
   - Wait for the report. It should redirect to a `/r/...` page.

If the page loads but the scan fails, the app may be missing the `git` program. Open **Log stream** under Monitoring and look at the error. The hosted demo clones public repositories, so it needs git on the server.

---

## Part 7: Money, free tiers, and the domain

- The `*.azurewebsites.net` address costs nothing.
- The **Free F1** plan has a daily CPU limit, no Always On, and the app falls asleep. The first visit can take a long time.
- The **Basic B1** plan stays awake and is suitable for a demo, but it is a paid plan. Azure free credits or a student subscription can cover it.
- You do **not** need to buy a domain now.
- When you buy `bumpspan.tech` later:
  1. In Azure, open **Custom domains**.
  2. Add your domain.
  3. Azure shows DNS records. Add them at your domain seller.
  4. Change `NEXT_PUBLIC_SITE_URL` to `https://bumpspan.tech` and redeploy so the build uses the new address.

---

## Part 8: If something goes wrong

| What you see | What it means | What to do |
| --- | --- | --- |
| Workflow fails at "Deploy the web folder" | Missing or wrong secret or app name | Recheck `AZURE_WEBAPP_PUBLISH_PROFILE` and `AZURE_WEBAPP_NAME` |
| Build fails on `next build` | Node version or missing packages | Confirm runtime is Node 22 LTS, then rerun the workflow |
| `503 Service Unavailable` | App crashed or still starting | Wait two minutes, then open **Log stream** |
| Page says it cannot reach the database | Tables were never created | Repeat Part 5 |
| Scan says "failed to clone" | Git is missing or GitHub is blocked | Check Log stream; try a small repository |
| Login redirect fails | OAuth callback is wrong | Callback must be `https://YOUR-APP-NAME.azurewebsites.net/api/auth/github/callback` |
| Site metadata shows `localhost` | `NEXT_PUBLIC_SITE_URL` was missing during build | Set it, then rerun the workflow |
| Azure name is taken | App names are global | Pick another name and update the GitHub variable |

---

## What to send me when you get stuck

Copy the exact red error text, and say which Part and Step you were on. Do not send the publish profile or `SESSION_SECRET`. Those are passwords.
