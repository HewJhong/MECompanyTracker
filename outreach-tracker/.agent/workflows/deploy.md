---
description: How to deploy the Outreach Tracker to Google Cloud Run
---

# Outreach Tracker Deployment Workflow

This workflow describes how to push updates to the Outreach Tracker on Google Cloud Run.

## Quick Update

To deploy your latest local changes:

```bash
GCLOUD_PROJECT=YOUR_PROJECT_ID \
REVISION_SUFFIX=reviewed-candidate \
MAINTENANCE_MODE=0 \
./outreach-tracker/deploy.sh
```

This creates a revision with no traffic. Promote it separately. See `docs/deployment/GITHUB_ACTIONS_SETUP.md` for setup.

## Detailed Documentation

For a full breakdown of the deployment architecture, security, and configuration, refer to these guides:

- [Cloud Run Deployment Guide](file:///Users/jinhong/Documents/My Projects/ME Company Tracker/docs/deployment/CLOUD_RUN_DEPLOYMENT.md)
- [Outreach Tracker Deployment Plan](file:///Users/jinhong/Documents/My Projects/ME Company Tracker/docs/deployment/outreach_tracker_deployment_plan.md)
- [Security Best Practices](file:///Users/jinhong/Documents/My Projects/ME Company Tracker/docs/deployment/SECURITY_BEST_PRACTICES.md)
