const { cleanupExpiredRooms } = require('../../lib/firebase-room-api');

module.exports = async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.authorization !== `Bearer ${secret}`) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  try {
    const result = await cleanupExpiredRooms(100);
    return res.status(200).json({ ok: true, ...result });
  } catch (error) {
    console.error('SnapCap Firebase cleanup failed:', error);
    return res.status(500).json({ error: 'Room cleanup failed' });
  }
};

