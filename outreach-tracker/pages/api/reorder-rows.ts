import type { NextApiRequest, NextApiResponse } from 'next';
import { getGoogleSheetsClient } from '../../lib/google-sheets';
import { getCompanyDatabaseSheet } from '../../lib/spreadsheet-utils';
import { cache } from '../../lib/cache';
import { requireEffectiveCanEditCompanies, formatActorLabel } from '../../lib/authz';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'POST') {
        return res.status(405).json({ message: 'Method not allowed' });
    }

    const ctx = await requireEffectiveCanEditCompanies(req, res);
    if (!ctx) return;

    try {
        const sheets = await getGoogleSheetsClient();
        const databaseSpreadsheetId = process.env.SPREADSHEET_ID_1;

        if (!databaseSpreadsheetId) {
            throw new Error('SPREADSHEET_ID_1 is not configured');
        }

        // 1. Get metadata to find the correct sheet
        const dbMetadata = await sheets.spreadsheets.get({ spreadsheetId: databaseSpreadsheetId });
        const { title: sheetName, sheetId } = getCompanyDatabaseSheet(dbMetadata.data.sheets);

        if (sheetId === undefined) {
            throw new Error('Database sheet ID not available for sorting');
        }

        // 2. Read the Company IDs (excluding header) for the row count and log entry
        const dbResponse = await sheets.spreadsheets.values.get({
            spreadsheetId: databaseSpreadsheetId,
            range: `${sheetName}!A2:A`,
        });
        const ids = (dbResponse.data.values || []).map(row => String(row[0] || '').trim());

        if (ids.length === 0) {
            return res.status(200).json({ success: true, message: 'No rows to sort' });
        }

        // 3. Let Sheets sort by Company ID. With no column bounds it moves whole rows,
        // including formulas and formatting, instead of rewriting their displayed values.
        await sheets.spreadsheets.batchUpdate({
            spreadsheetId: databaseSpreadsheetId,
            requestBody: {
                requests: [{
                    sortRange: {
                        range: { sheetId, startRowIndex: 1 },
                        sortSpecs: [{ dimensionIndex: 0, sortOrder: 'ASCENDING' }],
                    },
                }],
            },
        });

        // Log to Thread_History and Logs_DoNotEdit
        const trackerSpreadsheetId = process.env.SPREADSHEET_ID_2;
        if (trackerSpreadsheetId) {
            const now = new Date().toISOString();
            const actorName = formatActorLabel(ctx);
            const firstId = ids.filter(Boolean).sort()[0] || 'ME-0001';
            await sheets.spreadsheets.values.append({
                spreadsheetId: trackerSpreadsheetId,
                range: 'Thread_History!A:D',
                valueInputOption: 'RAW',
                requestBody: {
                    values: [[now, firstId, actorName, `Reorder rows: sorted ${ids.length} rows in Database by Company ID`]],
                },
            });
            await sheets.spreadsheets.values.append({
                spreadsheetId: trackerSpreadsheetId,
                range: 'Logs_DoNotEdit!A:E',
                valueInputOption: 'RAW',
                requestBody: {
                    values: [[now, actorName, 'REORDER_ROWS', `Sorted ${ids.length} rows in Database by Company ID`, JSON.stringify({ rowCount: ids.length })]],
                },
            });
        }

        // Clear cache so frontend fetches new order
        cache.delete('sheet_data');
        cache.delete('company_database');

        res.status(200).json({
            success: true,
            message: `Successfully reordered ${ids.length} rows.`
        });

    } catch (error: any) {
        console.error('Reorder Rows API Error:', error);
        res.status(500).json({ message: error.message || 'Internal Server Error' });
    }
}
