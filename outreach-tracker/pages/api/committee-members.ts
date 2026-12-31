import type { NextApiRequest, NextApiResponse } from 'next';
import { requireCommitteeMember } from '../../lib/authz';

export default async function handler(
    req: NextApiRequest,
    res: NextApiResponse
) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const ctx = await requireCommitteeMember(req, res);
        if (!ctx) return;
        return res.status(200).json({ members: ctx.members });
    } catch (error) {
        console.error('Error fetching committee members:', error);
        return res.status(500).json({ error: 'Failed to fetch members' });
    }
}
