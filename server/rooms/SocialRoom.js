const { Room } = require('colyseus');
const { RoomState } = require('../state/RoomState');
const crypto = require('crypto');

const COLORS = ['#ff6b9d', '#6bc5ff', '#7cff6b', '#ffd96b', '#b36bff', '#ff8c6b', '#6bffe0', '#ff6bd6', '#c0c0c0', '#ffffff'];

class SocialRoom extends Room {
  onCreate(options) {
    this.maxClients = 10;
    this.patchRate = 1000 / 20; // 20fps
    this.autoDispose = true;
    this.setState(new RoomState());
    this.state.roomId = this.roomId;
    this.state.createdAt = Date.now();
    this.state.maxPlayers = 10;
    this.state.players = new (require('@colyseus/schema').MapSchema)();

    const token = options && options.token ? options.token : crypto.randomBytes(16).toString('hex');
    this.inviteToken = token;
    this.setMetadata({ token, ownerSessionId: null, createdAt: Date.now() });

    this.onMessage('move', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      if (typeof data !== 'object' || !data) return;
      const x = Number(data.x); const y = Number(data.y); const z = Number(data.z); const r = Number(data.rotation);
      if (Number.isFinite(x)) p.x = x;
      if (Number.isFinite(y)) p.y = y;
      if (Number.isFinite(z)) p.z = z;
      if (Number.isFinite(r)) p.rotation = r;
      if (typeof data.anim === 'string') p.anim = data.anim.slice(0, 24);
      if (typeof data.facing === 'number' && Number.isFinite(data.facing)) p.facing = Math.max(0, Math.min(3, data.facing | 0));
    });

    this.onMessage('customize', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p || typeof data !== 'object' || !data) return;
      if (typeof data.color === 'string') p.color = data.color.slice(0, 20);
      if (typeof data.hairColor === 'string') p.hairColor = data.hairColor.slice(0, 20);
      if (typeof data.skinColor === 'string') p.skinColor = data.skinColor.slice(0, 20);
      if (typeof data.gender === 'string') p.gender = data.gender.slice(0, 12);
      if (typeof data.outfit === 'string') p.outfit = data.outfit.slice(0, 24);
      if (typeof data.accessory === 'string') p.accessory = data.accessory.slice(0, 24);
    });

    this.onMessage('emote', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const name = String(data && data.name ? data.name : '').slice(0, 24);
      if (name) { p.anim = name; }
      this.broadcast('emote', { sessionId: client.sessionId, name });
    });

    this.onMessage('chat', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const text = String(data && data.text ? data.text : '').slice(0, 500);
      if (!text.trim()) return;
      this.broadcast('chat', { sessionId: client.sessionId, name: p.name, text, ts: Date.now() });
    });

    this.onMessage('color', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const color = String(data && data.color ? data.color : '').slice(0, 20);
      if (/^#[0-9a-fA-F]{3,8}$/.test(color)) p.color = color;
    });

    this.onMessage('kick', (client, data) => {
      const meta = this.metadata || {};
      if (meta.ownerSessionId !== client.sessionId) return;
      const target = String(data && data.sessionId ? data.sessionId : '');
      if (!target || target === client.sessionId) return;
      const targetClient = this.clients.find(c => c.sessionId === target);
      if (targetClient) targetClient.leave(4001);
    });

    this.onMessage('rename', (client, data) => {
      const p = this.state.players.get(client.sessionId);
      if (!p) return;
      const name = String(data && data.name ? data.name : '').trim().slice(0, 24);
      if (name) p.name = name;
    });
  }

  onAuth(client, options) {
    const token = options && options.token;
    if (token !== this.inviteToken) {
      throw new Error('invalid token');
    }
    return true;
  }

  onJoin(client, options) {
    const name = String((options && options.name) || `Guest_${client.sessionId.slice(0, 4)}`).trim().slice(0, 24) || `Guest_${client.sessionId.slice(0, 4)}`;
    const color = COLORS[this.clients.length % COLORS.length];
    const player = new (require('../state/PlayerState').PlayerState)();
    player.sessionId = client.sessionId;
    player.name = name;
    player.color = (options && options.color) || color;
    player.x = 0; player.y = 0; player.z = 0; player.rotation = 0;
    player.anim = 'idle';
    player.facing = 0;
    player.hairColor = (options && options.hairColor) || '#5a3825';
    player.skinColor = (options && options.skinColor) || '#ffd9b3';
    player.gender = (options && options.gender) || 'female';
    player.outfit = (options && options.outfit) || 'hoodie';
    player.accessory = (options && options.accessory) || 'none';
    player.joinedAt = Date.now();
    this.state.players.set(client.sessionId, player);

    // set owner if none
    if (!this.metadata || !this.metadata.ownerSessionId) {
      this.setMetadata(Object.assign({}, this.metadata, { ownerSessionId: client.sessionId }));
      player.isHost = true;
    } else {
      player.isHost = this.metadata.ownerSessionId === client.sessionId;
    }
  }

  onLeave(client, consented) {
    const p = this.state.players.get(client.sessionId);
    if (p) this.state.players.delete(client.sessionId);
    // reassign host if owner left
    const meta = this.metadata || {};
    if (meta.ownerSessionId === client.sessionId) {
      const remaining = Array.from(this.state.players.keys());
      const newOwner = remaining.length ? remaining[0] : null;
      this.setMetadata(Object.assign({}, meta, { ownerSessionId: newOwner }));
      if (newOwner) {
        const np = this.state.players.get(newOwner);
        if (np) np.isHost = true;
      }
    }
  }

  onDispose() {}
}

module.exports = { SocialRoom };
