# Blank Spreadsheet Templates

The app needs two Google Sheets. These files hold header rows only.

| File | Environment Variable |
|---|---|
| `company-database.xlsx` | `SPREADSHEET_ID_1` |
| `outreach-tracker.xlsx` | `SPREADSHEET_ID_2` |

## Setup

These steps start from the blank templates. To reuse spreadsheets that already hold data, see [Taking Over Existing Spreadsheets](#taking-over-existing-spreadsheets).

1. Upload each file to Google Drive, open it, and choose **File**, then **Save as Google Sheets**.
2. In the company database, **rename the tab `AUTOMATION ONLY` to `[AUTOMATION ONLY] Compiled Company List`**. Excel files cannot hold square brackets in a tab name, or a name this long. The app cannot read the database until you do this.
3. Share both Google Sheets with the service account email (`GOOGLE_SERVICE_ACCOUNT_EMAIL`) as an **Editor**.
4. Copy each spreadsheet ID from its URL into the matching environment variable.
5. Add the first admin (below).

Keep every column in its place. The app reads and writes most columns by position. Keep `Outreach_Tracker` as the **first tab**, because the app treats the first tab as the tracker.

## Taking Over Existing Spreadsheets

If you are handed spreadsheets that already hold the company list, use them instead of the blank templates. They contain personal contact details, so keep sharing limited to people who need it.

1. The current owner shares both spreadsheets with the new owner through Google Drive, and transfers ownership where their account allows it.
2. Share both with the new deployment's service account (`GOOGLE_SERVICE_ACCOUNT_EMAIL`) as an **Editor**.
3. Set `SPREADSHEET_ID_1` to the company database and `SPREADSHEET_ID_2` to the outreach tracker, using the ID in each URL.
4. Compare the tab names and header rows with this guide. Do not move or insert columns. The tracker must still be the first tab of its spreadsheet.
5. Replace the rows in `Committee_Members` with the new committee, with at least one `superadmin` (see [First Admin](#first-admin)).
6. Check the other places that hold old committee names or emails:

| Tab | Columns | What to Do |
|---|---|---|
| `Outreach_Tracker` or the first tab | H (Assigned PIC) | Reassign to new members, or set `Unassigned` |
| `Email_Schedule` | C (PIC), H (Created By) | Clear or reassign entries not yet completed |
| `Thread_History` | C (User), D (Remark) | History. Keep it unless the owners want it removed |
| `Logs_DoNotEdit` | B (User), D (Details), E (Data) | Audit log. Keep it unless the owners want it removed |

7. Remarks columns in both spreadsheets may also mention people by name. Check any extra tabs that this guide does not list.
8. Once the new deployment works, remove the previous committee's and the old service account's access to both spreadsheets.

## First Admin

In the **outreach tracker**, open `Committee_Members` and fill row 2:

| Column | Header | Value |
|---|---|---|
| A | Name | Your name, such as `Jane Tan` |
| B | Email | The exact address you sign in to Google with |
| C | Role | `superadmin` |

`superadmin` is needed for database sync, ID gap repair and viewing the app as another member. Only people listed in this tab can read data, so signing in with Google is not enough. A tab with only the header row makes the app answer "Could not verify committee membership". The app caches this list for 30 seconds.

Later members take one of these roles, in any letter case: `superadmin`, `admin`, `member` or `committee member`. A blank role is read as `Committee Member`. Any other role can view but not edit. Name is required, and rows without one are ignored. Use the same name wherever a person is assigned to a company.

## Company Database (`SPREADSHEET_ID_1`)

### `[AUTOMATION ONLY] Compiled Company List`

One row per contact. A company with several contacts has several rows with the same Company ID. Add companies through the app, which assigns IDs in the form `ME-0001`.

| Column | Header | Contents |
|---|---|---|
| A | Company ID | Links the row to the tracker |
| B | Company Name | Company name |
| C | Discipline | Abbreviations such as `MEC` or `CS`, comma-separated (see `lib/discipline-mapping.ts`) |
| D | Target Sponsorship Tier | Tier the committee aims for |
| E | Previous Response | Past participation or response |
| F | Company PIC | Contact person's name |
| G | Role | Contact's job title |
| H | Email | Contact's email |
| I | Phone Number | Mobile number |
| J | Landline Number | Office number |
| K | LinkedIn | Profile link |
| L | Reference | Lecturer or referrer |
| M | Remarks | Notes about the contact |
| N | Is_Active | `TRUE` or `FALSE`, whether this is an active contact |
| O | Active Methods | Comma-separated `email` and `phone` |
| P | Archived | `Y` for an archived (soft-deleted) company, otherwise blank |
| Q | isEmailInvalid | `TRUE` or `FALSE` |
| R | isPhoneInvalid | `TRUE` or `FALSE` |
| S | Batch Label | Label applied to a batch of companies |
| T | Created At | ISO timestamp |

### `Compiled Company List`

Optional source for the "import previous responses" action in Settings. The app finds these two columns by header name. Importing clears column E of the database tab and refills it from this list, matched by company name, so **leave the action unused while this tab is empty**.

| Column | Header | Contents |
|---|---|---|
| A | Company Name | Must match the database name |
| B | Previous Response | Response to copy into the database |

## Outreach Tracker (`SPREADSHEET_ID_2`)

### `Outreach_Tracker`

One row per company.

| Column | Header | Contents |
|---|---|---|
| A | Company ID | Same ID as in the database |
| B | Company Name | Company name |
| C | Contact Status | `To Contact`, `Contacted`, `To Follow Up` or `No Reply` |
| D | Relationship Status | Blank, `Interested`, `Registered` or `Rejected` |
| E | Channel | Contact channel |
| F | Urgency Score | Number |
| G | Previous Response | Latest response date or text from the company |
| H | Assigned PIC | Committee member's name, or `Unassigned` |
| I | Last Company Contact | Date the company last made contact |
| J | Last Committee Contact | Date the committee last made contact |
| K | Follow Ups Completed | Number of follow-ups |
| L | Target Sponsorship Tier | Unused. The app takes the target tier from the database |
| M | Registered Sponsorship Tier | Tier the company registered for |
| N | Days Attending | Days a registered company attends |
| O | Remarks | Latest company note |
| P | Last Update | ISO timestamp |

### `Committee_Members`

| Column | Header | Contents |
|---|---|---|
| A | Name | Member's name |
| B | Email | Google sign-in address |
| C | Role | See [First Admin](#first-admin) |

### `Thread_History`

Activity shown on each company's page. The app writes it.

| Column | Header | Contents |
|---|---|---|
| A | Date | Timestamp |
| B | Company ID | Company concerned |
| C | User | Who acted |
| D | Remark | What happened |

### `Logs_DoNotEdit`

Audit log written by the app.

| Column | Header | Contents |
|---|---|---|
| A | Timestamp | When |
| B | User | Who |
| C | Action | Action code, such as `COMPANY_UPDATE` |
| D | Details | Readable summary |
| E | Data | JSON of the change |

### `Email_Schedule`

| Column | Header | Contents |
|---|---|---|
| A | Company ID | Company to email |
| B | Company Name | Company name |
| C | PIC | Member sending it |
| D | Date | `YYYY-MM-DD` |
| E | Time | `HH:mm` |
| F | Order | Position within the slot |
| G | Created At | Timestamp |
| H | Created By | Who scheduled it |
| I | Note | Optional purpose |
| J | Completed | `Y` once sent, otherwise blank |

### `Email_Schedule_Settings`

Leave it blank to use the defaults. The app writes it when settings are saved.

| Column | Header | Contents |
|---|---|---|
| A | Key | `emailsPerBatch`, `batchIntervalMinutes`, `defaultStartTime` or `allowedPeriods` |
| B | Value | A number, an `HH:mm` time, or JSON such as `[{"label":"Morning","start":"09:00","end":"11:00"}]` |

### `Daily_Stats`

One row per day, written by the app.

| Column | Header | Contents |
|---|---|---|
| A | Date | `YYYY-MM-DD`, Singapore time |
| B | Total | Companies counted |
| C | To Contact | Contact status count |
| D | Contacted | Contact status count |
| E | To Follow Up | Contact status count |
| F | Interested | Relationship status count |
| G | Registered | Relationship status count |
| H | No Reply | Contact status count |
| I | Rejected | Relationship status count |

### `Limits`

Sponsor slots per tier. The app writes it when limits are saved.

| Column | Header | Contents |
|---|---|---|
| A | Tier | `Official Partner`, `Gold`, `Silver` or `Bronze` |
| B | Total Limit | Number |
| C | Daily Limit | Number |

## Known Code Issues

The column faults listed here earlier are fixed in the code, checked with a fake in-memory Sheets client and not yet against real spreadsheets. Rows written before the fix may still be damaged.

### Finding Damaged Rows

Get the spreadsheet owner's permission first. Make a copy of each spreadsheet and check the copy, or only read the originals. Version history (**File**, then **Version history**) shows what a row held before.

| Earlier Fault | How to Spot It |
|---|---|
| **Add Company** shifted the tracker row | N holds text that is not a number of days, or O holds only an ISO timestamp. P is blank until the next edit |
| Insert company wrote an 11-column row | E reads `Unassigned`, F reads `0` and I holds an ISO timestamp, with C to H otherwise blank apart from later edits |
| Duplicate merge wrote remarks to N | For companies with `DUPLICATE_MERGE` in `Logs_DoNotEdit`, compare N and O with the earlier version. N may hold a remark, a day count copied from the other company, or nothing |
| Bulk status update skipped Last Update | `BULK_UPDATE_STATUS` in `Logs_DoNotEdit` is newer than P for a listed company |
| **Reorder Rows** moved only A to N | `REORDER_ROWS` in `Logs_DoNotEdit`. Compare with the version before that time, matching rows by Company ID and contact. Check O to T, and whether I and J lost leading zeros or formulas became fixed values |
| Deleting a last contact cleared Archived | `CONTACT_DELETED` in `Logs_DoNotEdit` for a company that was archived at the time, and database column P now blank without a `RESTORE_COMPANY` entry |

`Daily_Stats` rows written before the fix count archived companies. They are totals, so they cannot be corrected row by row.
