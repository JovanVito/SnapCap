const { handleRoomRoute } = require('../../lib/firebase-room-api');

module.exports = async function handler(req, res) {
  try {
    const segments = req.query.segments;
    const path = Array.isArray(segments) ? segments : String(segments || '').split('/').filter(Boolean);
    const result = await handleRoomRoute(req, path);
    return res.status(result.status).json(result.body);
  } catch (error) {
    console.error('SnapCap room request failed:', error.message);
    return res.status(error.status || 500).json({ error: error.publicMessage || 'The room service is temporarily unavailable.' });
  }
};

