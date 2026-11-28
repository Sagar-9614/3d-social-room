const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { Server } = require('colyseus');
const { WebSocketTransport } = require('@colyseus/ws-transport');
const { SocialRoom } = require('./rooms/SocialRoom');

const PORT = process.env.PORT || 2567;
const HOST = process.env.HOST || '0.0.0.0';

const app = express();
app.use(cors());
app.use(express.json());

// Serve frontend
app.use(express.static(path.join(__dirname, '..', 'public')));

// Room creation endpoint (secure server-side)
app.post('/api/rooms', async (req, res) => {
  try {
    const name = String((req.body && req.body.name) || 'My Room').slice(0, 40);
    const hostName = String((req.body && req.body.hostName) || 'Host').slice(0, 24);
    const token = require('crypto').randomBytes(16).toString('hex');
    // create room via matchmaker
    const matchMaker = require('@colyseus/core').matchMaker || require('colyseus').matchMaker;
    const roomListing = await matchMaker.createRoom('social_room', { name, hostName, token });
    const roomId = roomListing.roomId;
    const origin = req.headers.origin || `http://${req.headers.host}`;
    const inviteUrl = `${origin}/?room=${encodeURIComponent(roomId)}&token=${encodeURIComponent(token)}`;
    res.json({ ok: true, roomId, token, inviteUrl, name });
  } catch (err) {
    console.error('create room error', err);
    res.status(500).json({ ok: false, error: err && err.message ? err.message : 'failed' });
  }
});

// health
app.get('/api/health', (req, res) => res.json({ ok: true, ts: Date.now() }));


const httpServer = http.createServer(app);

const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define('social_room', SocialRoom);

// expose matchmaker on global? colyseus sets up internally during listen
gameServer.listen(PORT, HOST).then(() => {
  console.log(`Social Room server listening on http://${HOST}:${PORT}`);
}).catch(err => {
  console.error('listen error', err);
  process.exit(1);
});

// Graceful shutdown
process.on('SIGINT', async () => {
  await gameServer.gracefullyShutdown(true);
  process.exit(0);
});
