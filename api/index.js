import { getAppDatabase } from '../backend/db.js';
import { handleApiRequest } from '../backend/routes.js';

export default async function handler(req, res) {
  try {
    const db = await getAppDatabase();
    const handled = await handleApiRequest(req, res, db);
    if (!handled) {
      res.statusCode = 404;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({ error: 'API endpoint not found' }));
    }
  } catch (err) {
    console.error('Serverless API error:', err);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: 'Internal server error' }));
  }
}
