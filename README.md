# Outreach Tracker

A web app for the company committee of the Monash MIND ENGINE Expo. It keeps track of which companies to contact, who is contacting them, how they replied and which sponsorship tier they registered for.

- The data lives in **two Google Sheets**. There is no separate database.
- People sign in with Google. **Only emails listed in the committee tab can sign in.**
- The app is written in Next.js and runs on your computer or on Google Cloud Run.

This guide takes a new committee from nothing to a running deployment. Follow it in order.

The Google Cloud steps (sections 2 to 7 and 9) were written from the code and Google's documentation and **have not been run** against a real Google Cloud project. Google also renames console menus from time to time.

## 1. What You Need

- A Google account that will own the project and the spreadsheets. Prefer a shared committee account, so the next handover is easier.
- Node.js 20.9 or newer (CI and the container use Node 20).
- Git.
- For deployment, a billing account for Google Cloud, the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) (`gcloud`) and a GitHub account.

The commands assume a macOS or Linux terminal.

Get the code and install it:

```bash
git clone YOUR_REPOSITORY_URL outreach
cd outreach/outreach-tracker
npm ci
cp .env.example .env.local
```

You fill in `.env.local` as you go through the next sections. **Never commit it, a key file or any spreadsheet data.**

## 2. Create the Google Cloud Project

1. Open the [Google Cloud Console](https://console.cloud.google.com/), create a project and note its **project ID**.
2. To deploy later, link a billing account to the project.

## 3. Enable the APIs

For local use you only need the **Google Sheets API**. For deployment you also need the other four. Enable them under **APIs & Services → Library**, or with `gcloud`:

```bash
gcloud auth login
gcloud services enable sheets.googleapis.com \
  run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com secretmanager.googleapis.com \
  --project YOUR_PROJECT_ID
```

## 4. Set Up Google Sign-In

In the console, open **Google Auth Platform** (also reachable as **APIs & Services → OAuth consent screen**).

1. Fill in the app name and support email.
2. Under **Audience**, choose **External** and then **Publish app**. Choose **Internal** only if the project belongs to a Google Workspace organisation that every committee member signs in with. The app asks only for name, email and profile.
3. Under **Clients**, create an OAuth client of type **Web application**.
4. Add the authorised redirect URI `http://localhost:3000/api/auth/callback/google`. You add the deployed address in section 9.
5. Put the client ID and secret in `.env.local`:

```
GOOGLE_OAUTH_CLIENT_ID=
GOOGLE_OAUTH_CLIENT_SECRET=
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=
```

For `NEXTAUTH_SECRET`, run `openssl rand -base64 32` and paste the output.

## 5. Create the Service Account and Key

The app reads and writes the sheets as a **service account**, which is a Google account for programs.

1. Open **IAM & Admin → Service Accounts** and create one, such as `outreach-sheets`. It needs no project role to use the sheets.
2. Open it, then choose **Keys → Add Key → Create New Key → JSON**. A file downloads. Keep it outside the repository.
3. Copy two values from that file into `.env.local`. `client_email` goes in `GOOGLE_SERVICE_ACCOUNT_EMAIL`. `private_key` goes in `GOOGLE_PRIVATE_KEY`, on one line, in double quotes, keeping the `\n` characters as they appear in the file.

```
GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

If Google refuses to create the key, an organisation policy is blocking it. Create the project under an account outside that organisation, or ask its administrator.

## 6. Set Up the Spreadsheets

The app needs a **company database** (one row per contact) and an **outreach tracker** (one row per company). Tabs and columns are described in [sheet-templates/README.md](sheet-templates/README.md). The app reads most columns by position, so do not move or insert columns.

### Take Over the Existing Spreadsheets (Usual Case)

Ask the previous committee to share both spreadsheets with you through Google Drive, then follow [Taking Over Existing Spreadsheets](sheet-templates/README.md#taking-over-existing-spreadsheets). It covers sharing, replacing the old member list and removing old access. These sheets hold personal contact details, so share them only with people who need them.

The company database also has a `Contacts to Review` tab. It holds contacts collected by the previous committee that are **not yet in the company list**. The app does not read it, so check each one and add the ones you want through the app.

### Start From the Blank Templates (Alternative)

Follow [Setup](sheet-templates/README.md#setup). One step is easy to miss. In the company database, rename the tab `AUTOMATION ONLY` to `[AUTOMATION ONLY] Compiled Company List`.

### In Both Cases

1. Share **both** sheets with the service account email as **Editor**.
2. Put the IDs in `.env.local`. An ID is the part of the sheet's address after `/d/`, up to the next `/`.

```
SPREADSHEET_ID_1=
SPREADSHEET_ID_2=
```

`SPREADSHEET_ID_1` is the company database and `SPREADSHEET_ID_2` is the outreach tracker.

## 7. Add the First Superadmin

In the outreach tracker, open the `Committee_Members` tab and fill row 2:

| Name (A) | Email (B) | Role (C) |
|---|---|---|
| Your name | The exact address you sign in to Google with | `superadmin` |

**Nobody can sign in until their email is in this tab.** Add other members as more rows, with the role `admin`, `member` or `committee member`. A name is required. See [First Admin](sheet-templates/README.md#first-admin) for what each role can do. Changes take effect within about 30 seconds.

## 8. Run It on Your Computer

From `outreach-tracker/`:

```bash
node scripts/verify-setup.js
npm run dev
```

The first command only reads. It checks that the service account can open the outreach tracker and finds its main, log and history tabs. It does not check the company database.

Open [http://localhost:3000](http://localhost:3000) and sign in with the superadmin email. Check that companies load (the list is empty with blank templates) and that adding a test company writes a row to both sheets. Delete test data afterwards.

## 9. Deploy to Cloud Run

A release has two steps. First you deploy a **candidate**, a new version that receives no visitors. Then you **promote** it, which sends all visitors to it. Pushing or merging code deploys nothing.

Run the commands in this section from `outreach-tracker/`. Replace `YOUR_PROJECT_ID` and `YOUR_SERVICE_ACCOUNT_EMAIL`. The region is `us-central1` unless you choose another and use it everywhere.

### Create the Service (Once)

1. Create three empty secrets:

```bash
for name in google-sheets-private-key google-oauth-client-secret nextauth-secret; do
  gcloud secrets create "$name" --replication-policy=automatic --project YOUR_PROJECT_ID
done
```

2. Let the service account read them:

```bash
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member=serviceAccount:YOUR_SERVICE_ACCOUNT_EMAIL \
  --role=roles/secretmanager.secretAccessor
```

3. Give Google's build account permission to build the app. The project number is shown on the console's dashboard.

```bash
gcloud projects add-iam-policy-binding YOUR_PROJECT_ID \
  --member=serviceAccount:YOUR_PROJECT_NUMBER-compute@developer.gserviceaccount.com \
  --role=roles/run.builder
```

4. Create the service with Google's sample page. A candidate cannot be the first version of a service.

```bash
gcloud run deploy outreach-tracker \
  --image us-docker.pkg.dev/cloudrun/container/hello \
  --service-account YOUR_SERVICE_ACCOUNT_EMAIL \
  --allow-unauthenticated \
  --project YOUR_PROJECT_ID \
  --region us-central1
```

The command prints the **service URL**. `--allow-unauthenticated` lets browsers reach the app, and the app's own sign-in protects the data.

5. In the OAuth client from section 4, add the redirect URI `YOUR_SERVICE_URL/api/auth/callback/google`.

6. Copy your settings from `.env.local` to Google Cloud. Run the first command to preview, then the second without `--dry-run`:

```bash
GCLOUD_PROJECT=YOUR_PROJECT_ID PROD_NEXTAUTH_URL=YOUR_SERVICE_URL \
  node scripts/sync-cloud-env.js --dry-run
GCLOUD_PROJECT=YOUR_PROJECT_ID PROD_NEXTAUTH_URL=YOUR_SERVICE_URL \
  node scripts/sync-cloud-env.js
```

7. Connect the secrets to the service:

```bash
gcloud run services update outreach-tracker \
  --update-secrets GOOGLE_PRIVATE_KEY=google-sheets-private-key:latest,GOOGLE_OAUTH_CLIENT_SECRET=google-oauth-client-secret:latest,NEXTAUTH_SECRET=nextauth-secret:latest \
  --project YOUR_PROJECT_ID \
  --region us-central1
```

After your first promotion, a settings change creates a version that gets no visitors until you deploy and promote a new candidate.

### Set Up GitHub

In the repository's **Settings → Secrets and variables → Actions** and **Settings → Environments**:

| Name | Kind | Where | Value |
|---|---|---|---|
| `GCP_PROJECT_ID` | Variable | Repository | Your project ID |
| `GCP_REGION` | Variable (optional) | Repository | Your region, if not `us-central1` |
| `GCP_SA_KEY` | Secret | `production` environment | JSON key of a deploying service account |

Create a **second** service account for deploying, such as `github-deployer`, with a JSON key. Grant it **Cloud Run Source Developer** and **Service Usage Consumer** on the project, and **Service Account User** on the app's service account. See Google's [source deployment roles](https://cloud.google.com/run/docs/deploying-source-code#required-roles) if a deployment is denied.

Protect the `production` environment as described in [GitHub Actions setup](docs/deployment/GITHUB_ACTIONS_SETUP.md#1-protect-the-github-production-environment). The same page covers the optional staging service. The workflows appear in the **Actions** tab once they are on the repository's default branch.

### Deploy and Promote

1. **Actions → Deploy Outreach Tracker Candidate → Run workflow.** Enter a revision suffix you have not used before, such as `release-1`. **Untick `maintenance_mode`** for a version people will use. It is ticked by default.
2. **Actions → Promote Outreach Tracker Revision → Run workflow.** Enter the revision name (`outreach-tracker-release-1`), leave the maintenance box unticked and type `PROMOTE`.
3. Open the service URL, sign in and check that the data loads.

Sign-in is expected to work only at the address in `NEXTAUTH_URL`, so it will not work on a temporary test (tagged) address.

To deploy from your computer instead, or to roll back to an earlier revision, see [GitHub Actions setup](docs/deployment/GITHUB_ACTIONS_SETUP.md#7-deploy-from-your-own-machine). The candidate command, run from the repository root, is:

```bash
GCLOUD_PROJECT=YOUR_PROJECT_ID \
REVISION_SUFFIX=release-1 \
MAINTENANCE_MODE=0 \
./outreach-tracker/deploy.sh
```

## Optional Settings

| Variable | Effect |
|---|---|
| `COMPANIES_API_KEY` | Opens the external companies API at `/api/v1/companies`. Callers send it in the `x-api-key` header. Unset keeps the API closed. |
| `MAINTENANCE_MODE` | `1` or `true` pauses the app. Set it through a new candidate, not on the live service. |
| `ALLOW_IMPERSONATION_EDITS` | Testing only. Lets a superadmin edit while viewing as another member. Leave unset. |

The sync script does not copy these to Cloud Run.

## Common Problems

| What You See | What to Check |
|---|---|
| "Your account isn't on the committee list" | The email in `Committee_Members` column B must match the Google account. Column A must not be blank. |
| "We couldn't check the committee list" | The service account can open the outreach tracker as Editor, the Sheets API is enabled, `SPREADSHEET_ID_2` is right and the tab is named `Committee_Members` with at least one person. |
| `redirect_uri_mismatch` from Google | The redirect URI in the OAuth client must be exactly `NEXTAUTH_URL` followed by `/api/auth/callback/google`. |
| Sign-in loops or fails after deployment | `NEXTAUTH_URL` and `NEXTAUTH_SECRET` are set on Cloud Run, and you opened the app at the `NEXTAUTH_URL` address. |
| Key errors such as "DECODER routines" or "Invalid JWT" | `GOOGLE_PRIVATE_KEY` is on one line, in quotes, with every `\n` kept, and matches the service account email. |
| "Company Database sheet not found" | The database tab is renamed to `[AUTOMATION ONLY] Compiled Company List`. |
| Every page says the service is disabled for maintenance | The live revision has `MAINTENANCE_MODE` set to `1`. Deploy and promote a candidate with it unticked. |
| An edit made directly in the sheet does not show | Wait about a minute and reload. |

For server errors on a deployment, open **Cloud Run → outreach-tracker → Logs**.

## Known Limits

Read these before trusting the data.

**Old data can show after a reload.** A reload within 25 seconds of an edit can show the earlier value saved in the browser. Found by reading the code and not yet reproduced or fixed. Wait a moment and reload again.

**Three suspected faults are not fixed.** They were seen by reading the code and have not been reproduced:

1. Inserting a company probably adds the row at the bottom. It also renumbers Company IDs without updating `Thread_History` or `Email_Schedule`, and leaves Created At blank.
2. Merging duplicates does not update the IDs in `Email_Schedule`.
3. Editing a contact uses the row number held by the browser, so a page left open while rows were reordered could edit the wrong contact. Reload after reordering.

**Only `Y` counts as archived.** In the database's archived column (P), `TRUE`, `FALSE` and blank all mean the company is still active. Some existing rows hold `TRUE` or `FALSE`.

**Some older rows are damaged.** Earlier column faults are fixed, but rows written before the fix were not repaired. See [Finding Damaged Rows](sheet-templates/README.md#finding-damaged-rows). The fixes were tested with a fake spreadsheet, not a real one.

**Other limits:**

1. There are no automated tests, and `npm run lint` reports existing problems.
2. Removing someone from `Committee_Members` blocks their access to data, but copies already saved in their browser stay there.
3. Each Cloud Run instance keeps its own 30 second cache, so two users can briefly see different values.
4. The scripts in `outreach-tracker/scripts/` and the loose `.js` and `.ts` files beside them are old helpers. Read one before running it, because some can change the spreadsheets. This guide uses only `verify-setup.js` and `sync-cloud-env.js`.

## Where to Look Next

- [Spreadsheet tabs and columns](sheet-templates/README.md)
- [Releases and GitHub Actions](docs/deployment/GITHUB_ACTIONS_SETUP.md)
- [Code layout and architecture](CLAUDE.md)
