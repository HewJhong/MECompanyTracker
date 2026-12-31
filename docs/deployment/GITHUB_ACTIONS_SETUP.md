# GitHub Actions: safe Outreach Tracker releases

The repository has four separate CI and release workflows:

| Workflow | Trigger | Effect |
|---|---|---|
| `Outreach Tracker CI` | Pull requests and pushes to `main` | Runs `npm ci`, reports the current lint baseline, and requires a successful build. Never deploys. |
| `Deploy Outreach Tracker Staging Candidate` | Manual only | Builds a named revision on the isolated staging service with zero service traffic. |
| `Deploy Outreach Tracker Candidate` | Manual only | Builds a named Cloud Run revision with zero service traffic. |
| `Promote Outreach Tracker Revision` | Manual only | Routes 100% traffic to one explicitly named, already-deployed revision. |

Pushing or merging application code does not deploy it and cannot promote a revision.

## Values the new owner sets

The previous deployment no longer exists. Set up your own Google Cloud project, then set each value once.

| Value | Where to set it | Used by |
|---|---|---|
| `GCP_PROJECT_ID` (required) | GitHub **Settings → Secrets and variables → Actions → Variables**. A variable on the `production` or `staging` environment overrides the repository variable. | All three deploy and promote workflows |
| `GCP_REGION` (optional, default `us-central1`) | Same place | All three deploy and promote workflows |
| `GCP_SA_KEY` | Secret on the `production` environment | Production candidate and promotion |
| `GCP_STAGING_SA_KEY` | Secret on the `staging` environment | Staging candidate |
| `GCLOUD_PROJECT` (required), `GCLOUD_REGION`, `CLOUD_RUN_SERVICE` | Shell environment | `outreach-tracker/deploy.sh` |
| `GCLOUD_PROJECT`, `PROD_NEXTAUTH_URL` (both required), `GCLOUD_REGION` | Shell environment | `outreach-tracker/scripts/sync-cloud-env.js` |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` and other app settings | `outreach-tracker/.env.local`, then synced to Cloud Run | The running app |
| `NEXTAUTH_URL` and the OAuth redirect URI `<service URL>/api/auth/callback/google` | Cloud Run service and Google Cloud Console → Credentials | Google sign-in |

The service names `outreach-tracker` and `outreach-tracker-staging` are fixed in the workflows.

### Create the service once

`--no-traffic` cannot create a new Cloud Run service, so the first candidate deployment fails until the service exists. Create it once with Google's sample image, then let the workflows deploy to it:

```bash
gcloud run deploy outreach-tracker \
  --image us-docker.pkg.dev/cloudrun/container/hello \
  --project YOUR_PROJECT_ID \
  --region us-central1
```

Decide at this step whether the service allows unauthenticated access. The app's users need it to be reachable in a browser. Add the app's environment variables and secrets to the service before promoting a real revision.

## 1. Protect the GitHub `production` environment

Both production workflows reference a GitHub environment named `production`. Configure it before using either workflow:

1. Open the repository's **Settings → Environments**.
2. Create or open `production`.
3. Add the appropriate required reviewer or deployment protection rule for the repository's GitHub plan.
4. Enable **Prevent self-review** where available.
5. Restrict deployment branches/tags to the approved release policy.
6. Confirm a test run waits for approval before receiving production credentials.

An `environment: production` entry in YAML does not create an approval requirement by itself; the protection rule must be configured in GitHub. See [GitHub deployment environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments).

If the repository plan does not support required reviewers for its visibility, keep both workflows manual and treat the missing two-person gate as an unresolved production control. Do not treat releases as approval-gated until an equivalent protection rule is available.

## 2. Configure Google Cloud authentication

The workflows currently read `GCP_SA_KEY`. Prefer storing it as a secret on the protected `production` environment so it is unavailable until the protection rules pass.

The deploy identity needs only the permissions required to build from source and manage the `outreach-tracker` Cloud Run service. Follow Google's current [Cloud Run source deployment role guidance](https://cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration#required-roles) and avoid unrelated project-wide roles.

Workload Identity Federation should replace the long-lived JSON key in a later credential-hardening change. Until then, rotate the key according to the release policy and never place it in repository files or workflow inputs.

The staging workflow reads `GCP_STAGING_SA_KEY` from a separate GitHub environment named `staging` and targets only `outreach-tracker-staging`. Before anyone runs the workflow, create that environment, a staging-only service account, service, secrets, OAuth callback, and non-production spreadsheets. After you have checked that staging cannot reach production data or credentials, set the staging environment variable `STAGING_BOUNDARIES_VERIFIED` to the exact value `true`; the workflow refuses to deploy without it. The workflow also verifies that the staging service already exists and always deploys with `--no-traffic`; it does not provision infrastructure or promote a revision.

An optional staging tag provides a directly reachable smoke-test URL even though the revision receives zero percentage-based service traffic. Remove the tag as soon as testing finishes:

```bash
gcloud run services update-traffic outreach-tracker-staging \
  --project YOUR_PROJECT_ID \
  --region us-central1 \
  --remove-tags TEMPORARY_TAG
```

## 3. Run CI

Open a pull request and confirm `Outreach Tracker CI` installs dependencies and builds successfully:

```text
npm ci
npm run lint
npm run build
```

The repository currently has a pre-existing lint backlog, so the workflow runs lint as a visible non-blocking check. Do not interpret that warning as a clean lint baseline. There are no automated tests.

## 4. Deploy a zero-traffic candidate

From **Actions → Deploy Outreach Tracker Candidate → Run workflow**:

1. Choose the exact reviewed branch or commit.
2. Enter a stable revision suffix, such as `reviewed-candidate`.
3. Leave `maintenance_mode` enabled for a frozen (maintenance) candidate, or disable it for a revision that will serve users.
4. Supply a temporary revision tag only when an operator needs a smoke-test URL.
5. Approve the protected `production` environment request.

The workflow uses `gcloud run deploy --no-traffic`. A tag provides a direct test URL but can expose the tagged revision according to the service's ingress and IAM configuration. Remove the tag as soon as smoke testing finishes:

```bash
gcloud run services update-traffic outreach-tracker \
  --project YOUR_PROJECT_ID \
  --region us-central1 \
  --remove-tags TEMPORARY_TAG
```

Before promotion, verify the candidate's revision name, image digest, environment configuration, maintenance behavior, and current traffic table.

## 5. Promote an approved revision

Promotion is a separate manual workflow:

1. Open **Actions → Promote Outreach Tracker Revision → Run workflow**.
2. Enter the exact immutable Cloud Run revision name reported by the candidate workflow.
3. Set `expected_maintenance_mode` to the state that revision must have: disabled for a live revision, or enabled only when intentionally routing to a frozen maintenance revision.
4. Enter `PROMOTE` in the confirmation field.
5. Review and approve the protected `production` environment request.
6. Verify the post-promotion traffic table names the intended revision at 100%.

Before changing traffic, the workflow reads the immutable revision configuration and requires `MAINTENANCE_MODE` to be explicitly set to `0` or `1` and to match the operator's expected state. A missing value or mismatch stops promotion.

Never promote a revision suffix, `latest`, or an unverified image. Do not use `--to-latest` for a production release.

## 6. Verify a maintenance candidate

For a candidate with maintenance mode enabled, check that its temporary tag URL returns `503` with `Cache-Control: no-store` and `Retry-After: 600` for every non-auth API request:

```bash
curl -i https://TAGGED-REVISION-URL/api/data
curl -i https://TAGGED-REVISION-URL/api/limits
curl -i https://TAGGED-REVISION-URL/api/email-schedule
curl -i -X POST https://TAGGED-REVISION-URL/api/clear-cache
```

`/api/auth/*`, the maintenance page, and static assets remain available. Remove the temporary tag after recording the results.

Do not toggle `MAINTENANCE_MODE` on the live service. Changing a Cloud Run environment variable creates a new revision and can move traffic unexpectedly. Deploy a separate revision at zero traffic, then promote it by its exact name.

## 7. Deploy from your own machine

The workflows are preferred. An authorised operator can create the same zero-traffic candidate from the repository root:

```bash
GCLOUD_PROJECT=YOUR_PROJECT_ID \
REVISION_SUFFIX=reviewed-candidate \
MAINTENANCE_MODE=0 \
./outreach-tracker/deploy.sh
```

The script builds locally, deploys with `--no-traffic`, and prints the service traffic table. It requires `REVISION_SUFFIX`, and `MAINTENANCE_MODE` defaults to `1`. Add `REVISION_TAG=TEMPORARY_TAG` for a smoke-test URL, and override `GCLOUD_REGION` or `CLOUD_RUN_SERVICE` to target another environment.

To promote by hand, route traffic only by exact revision name, then check the traffic table:

```bash
gcloud run services update-traffic outreach-tracker \
  --project YOUR_PROJECT_ID \
  --region us-central1 \
  --to-revisions outreach-tracker-EXACT-REVISION=100

gcloud run services describe outreach-tracker \
  --project YOUR_PROJECT_ID \
  --region us-central1 \
  --format='table(status.traffic.revisionName,status.traffic.percent,status.traffic.tag,status.traffic.url)'
```

Change environment variables and secrets with `--update-env-vars` and `--update-secrets`. The `--set-*` forms replace the whole set.

## Minimum instances

The deploy script and workflows do not pass `--min-instances`. If new revisions scale to zero or requests fail with `429`, check the minimum and maximum instances on the revision serving traffic (Cloud Run → service → Revisions), and the region's Cloud Run quotas.

## Troubleshooting

| Problem | Check |
|---|---|
| Workflow starts without waiting | Configure required reviewers or another protection rule on the GitHub `production` environment. |
| Candidate receives normal service traffic | Stop and inspect the workflow; candidate deployment must include `--no-traffic`. |
| Tagged URL is unreachable | Check the tag, Cloud Run ingress, IAM, and whether unauthenticated access is intended. |
| Source build is denied | Re-check the current Cloud Run source deployment roles and service-account impersonation. |
| CI fails | Reproduce from `outreach-tracker/` with `npm ci` and `npm run build`; inspect the separate non-blocking lint output as tracked baseline debt. |
| Promotion targets the wrong revision | Do not retry with `latest`; copy the exact immutable revision name from the verified candidate output. |
