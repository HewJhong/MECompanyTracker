This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deployment

### Quick Update (Cloud Run)

To deploy the latest changes to Google Cloud Run, run the following command from the repository root:

```bash
GCLOUD_PROJECT=YOUR_PROJECT_ID \
REVISION_SUFFIX=reviewed-candidate \
MAINTENANCE_MODE=0 \
./outreach-tracker/deploy.sh
```

This creates a revision with no traffic. Promote it separately. See `docs/deployment/GITHUB_ACTIONS_SETUP.md` for setup.

### Deployment Guides

For detailed information on the deployment process, configuration, and security, refer to:

- [Cloud Run Deployment Guide](file:///Users/jinhong/Documents/My Projects/ME Company Tracker/docs/deployment/CLOUD_RUN_DEPLOYMENT.md)
- [Outreach Tracker Deployment Plan](file:///Users/jinhong/Documents/My Projects/ME Company Tracker/docs/deployment/outreach_tracker_deployment_plan.md)
- [Security Best Practices](file:///Users/jinhong/Documents/My Projects/ME Company Tracker/docs/deployment/SECURITY_BEST_PRACTICES.md)

## Learn More
