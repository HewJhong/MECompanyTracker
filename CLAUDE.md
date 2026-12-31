# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Outreach Tracker** is a Next.js web application for managing company outreach efforts and contact tracking. The app integrates with Google Sheets as the primary data store and Google OAuth for authentication. It's deployed on Google Cloud Run.

## Technology Stack

- **Framework**: Next.js 16.1.6 (pages router, not app router)
- **Language**: TypeScript
- **UI**: React 19, Tailwind CSS 4, Headless UI
- **Data**: Google Sheets API (googleapis), LRU cache for local caching
- **Auth**: NextAuth 4.24.13 with Google OAuth
- **State Management**: React Context (SheetDataContext, BackgroundTasksContext, CurrentUserContext)
- **DnD**: @dnd-kit, used by the email schedule board
- **Linting**: ESLint

## Development Commands

Run these inside `outreach-tracker/`:

```bash
npm ci               # Install dependencies
npm run dev          # Start dev server (http://localhost:3000)
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint (has an existing backlog)
```

## Project Structure

```
outreach-tracker/
├── pages/                      # Thin route wrappers that load a board component
│   ├── api/                    # API routes
│   │   ├── data.ts             # Main read endpoint
│   │   ├── update.ts           # Company updates
│   │   ├── email-schedule/     # Email scheduling
│   │   ├── v1/companies/       # External companies API (API key)
│   │   └── auth/               # NextAuth routes
│   ├── index.tsx               # Dashboard (or landing page when signed out)
│   ├── committee.tsx           # Committee workspace
│   ├── companies.tsx           # All companies table
│   ├── companies/[id].tsx      # Company detail
│   ├── email-schedule.tsx      # Email schedule
│   ├── analytics.tsx           # Analytics
│   ├── settings.tsx            # Settings (admins)
│   └── maintenance.tsx         # Shown in maintenance mode
├── components/                 # Page bodies (*Board.tsx) and shared UI
├── contexts/                   # SheetData, BackgroundTasks and CurrentUser providers
├── lib/                        # Sheets access, auth, caching, scheduling
├── middleware.ts               # Maintenance mode
├── scripts/                    # One-off data and setup scripts
└── deploy.sh                   # Cloud Run candidate deployment
sheet-templates/                # Blank spreadsheets and column descriptions
.github/workflows/              # CI, candidate deployment, staging and promotion
```

## Architecture Notes

### Data Flow

1. **Source of Truth**: two Google Sheets, the company database (`SPREADSHEET_ID_1`, one row per contact) and the outreach tracker (`SPREADSHEET_ID_2`, one row per company). They are joined in memory by Company ID (`ME-0001`). Columns are described in [sheet-templates/README.md](sheet-templates/README.md).
2. **Reads**: `pages/api/data.ts` only reads. It calls `loadSheetData()` in `lib/sheet-data.ts`. On a temporary Sheets error it serves the cached copy instead of failing.
3. **Writes**: `pages/api/update.ts` and the other routes check authorization, write to Sheets and clear the server cache.
4. **Browser**: pages fetch on the client. `SheetDataContext` shares one `/api/data` result between pages for 25 seconds, and `lib/*-local-cache.ts` keeps copies in `localStorage` so pages paint before refreshing.
5. **Server cache**: an LRU cache with a 30 second TTL (`lib/cache.ts`). It is per process, so Cloud Run instances can briefly disagree.

### Sign-In and Authorization

- Google sign-in through NextAuth only admits accounts whose email is in the `Committee_Members` tab. Others return to the landing page with a message, and sign-in is also refused when the list cannot be read.
- Access is also decided per request, so a removed member's existing session cannot read data. People must be listed in the `Committee_Members` tab to read data, and their role decides what they can change. Most routes use the `require*` guards in `lib/authz.ts`; a few maintenance routes check for superadmin themselves.
- Superadmins can view the app as another member. Edits are blocked while doing so unless `ALLOW_IMPERSONATION_EDITS` is set.
- `/api/v1/companies` uses the `x-api-key` header checked against `COMPANIES_API_KEY`, not a sign-in session.
- `MAINTENANCE_MODE` blocks every non-auth API route and shows the maintenance page (`middleware.ts`).

### Key Patterns

- **Sheets calls**: get the client from `lib/google-sheets.ts` and wrap calls in `withSheetsRetry()` from `lib/sheets-retry.ts`.
- **Columns**: most are read and written by position. Tracker mappings are in `lib/tracker-sheet-columns.ts`.
- **Background tasks**: use `BackgroundTasksContext` for async operations (see `BackgroundTaskIndicator.tsx`).

### Large Components

- **CompanyDetailBoard.tsx** (~190KB): company detail and editing
- **EmailScheduleBoard.tsx** (~90KB): email schedule with drag-and-drop
- **AllCompaniesTable.tsx** (~70KB): companies table with sorting, filtering and search
- **committee-workspace.tsx** (~57KB): committee member workspace (no drag-and-drop)

`CommitteeLeaderboard.tsx`, `DashboardStats.tsx` and `FlaggedItems.tsx` are not imported anywhere.

### Known Issues

- `invalidate()` in `contexts/SheetDataContext.tsx` only resets the time held in memory, so a reload within 25 seconds of an edit can show old data from browser storage. Found by reading the code, not reproduced.
- Rows written before the column faults were fixed may still be damaged. See "Known Code Issues" in [sheet-templates/README.md](sheet-templates/README.md#known-code-issues).

## Environment Setup

Create `outreach-tracker/.env.local`:

```
# NextAuth (Google sign-in)
NEXTAUTH_SECRET=[random string]
NEXTAUTH_URL=http://localhost:3000
GOOGLE_OAUTH_CLIENT_ID=[from Google Cloud Console]
GOOGLE_OAUTH_CLIENT_SECRET=[from Google Cloud Console]

# Google Sheets (service account)
GOOGLE_SERVICE_ACCOUNT_EMAIL=[service account email]
GOOGLE_PRIVATE_KEY=[service account private key, escaped newlines as \\n]

# Spreadsheets
SPREADSHEET_ID_1=[company database sheet ID]
SPREADSHEET_ID_2=[outreach tracker sheet ID]

# Optional
COMPANIES_API_KEY=[key for /api/v1/companies; the API is off without it]
MAINTENANCE_MODE=0
ALLOW_IMPERSONATION_EDITS=false
```

Service account credentials are obtained from a Google Cloud project with Sheets API enabled. Share both spreadsheets with the service account as an Editor.

## Common Development Tasks

### Adding a New API Endpoint

1. Create file in `pages/api/` (e.g., `pages/api/new-feature.ts`)
2. Use `getGoogleSheetsClient()` from lib/google-sheets.ts
3. Add a `require*` guard from lib/authz.ts before reading or writing
4. Return JSON response

### Adding a New Page

1. Create file in `pages/` (e.g., `pages/new-page.tsx`)
2. Wrap content in `<Layout>` component from components/Layout.tsx
3. Fetch data on the client from API endpoints or `useSheetData()`
4. Use Tailwind classes for styling

### Modifying Company or Contact Data Schema

1. Update column mappings in lib/tracker-sheet-columns.ts and sheet-templates/
2. Update API endpoints that read/write that column
3. Update UI components that display/edit that field
4. Test with live Google Sheet to ensure data integrity

## Deployment

Pushing or merging does not deploy. A release creates a Cloud Run revision with no traffic, then promotes that exact revision. Use the GitHub Actions workflows, or from the repository root:

```bash
GCLOUD_PROJECT=YOUR_PROJECT_ID REVISION_SUFFIX=reviewed-candidate MAINTENANCE_MODE=0 ./outreach-tracker/deploy.sh
```

`MAINTENANCE_MODE` defaults to `1`. Environment variables and secrets are set on the Cloud Run service. See [docs/deployment/GITHUB_ACTIONS_SETUP.md](docs/deployment/GITHUB_ACTIONS_SETUP.md).

## Code Quality

- **Linting**: ESLint config in eslint.config.mjs
- **TypeScript**: Strict mode enabled
- **No tests**: This project doesn't have automated tests; verify changes manually in the browser

## Debugging Tips

- **Google Sheets API errors**: Check .env.local credentials and Sheet permissions
- **Auth issues**: Verify NEXTAUTH_SECRET and GOOGLE_OAUTH_* in .env.local
- **Data not loading**: Check browser network tab and API response; verify column mappings in tracker-sheet-columns.ts
- **Background tasks not showing**: Check BackgroundTasksContext provider is wrapping the component
- **Drag-and-drop not working**: Check `components/EmailScheduleBoard.tsx`

## Performance Notes

- Large tables (AllCompaniesTable) render many rows; consider virtualization if adding thousands of companies
- Google Sheets API has rate limits; caching is essential for acceptable performance
- The 30 second cache TTL balances freshness against API quota
