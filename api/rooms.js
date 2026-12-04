const { createRoom } = require('../lib/firebase-room-api');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const room = await createRoom();
    return res.status(201).json(room);
  } catch (error) {
    console.error('SnapCap room creation failed:', error.message);
    return res.status(error.status || 500).json({ error: error.publicMessage || 'Could not create a room. Check the server configuration.' });
  }
};

