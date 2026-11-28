export class NetClient {
  constructor(serverUrl) {
    this.serverUrl = serverUrl;
    this.client = new window.Colyseus.Client(serverUrl);
    this.room = null;
    this.handlers = {
      onStateChange: null,
      onPlayerAdd: null,
      onPlayerChange: null,
      onPlayerRemove: null,
      onChat: null,
      onLeave: null,
      onError: null,
    };
  }

  async createRoom(name, hostName) {
    const res = await fetch('/api/rooms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, hostName }),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'create failed');
    return data;
  }

  async joinById(roomId, options) {
    this.room = await this.client.joinById(roomId, options);
    this.bind();
    return this.room;
  }

  bind() {
    const room = this.room;
    room.onStateChange((state) => {
      if (this.handlers.onStateChange) this.handlers.onStateChange(state);
    });
    const attachPlayers = (state) => {
      if (!state || !state.players) return false;
      state.players.onAdd((player, key) => {
        if (this.handlers.onPlayerAdd) this.handlers.onPlayerAdd(player, key);
        player.onChange(() => {
          if (this.handlers.onPlayerChange) this.handlers.onPlayerChange(player, key);
        });
      });
      state.players.onRemove((player, key) => {
        if (this.handlers.onPlayerRemove) this.handlers.onPlayerRemove(key);
      });
      return true;
    };
    if (!attachPlayers(room.state)) {
      room.onStateChange((state) => {
        if (attachPlayers(state)) {
          // initial sync
          if (state.players && this.handlers.onStateChange) {}
        }
      });
    }
    room.onMessage('chat', (msg) => {
      if (this.handlers.onChat) this.handlers.onChat(msg);
    });
    room.onMessage('emote', (msg) => {
      if (this.handlers.onEmote) this.handlers.onEmote(msg);
    });
    room.onLeave((code) => {
      if (this.handlers.onLeave) this.handlers.onLeave(code);
    });
    room.onError((code, message) => {
      if (this.handlers.onError) this.handlers.onError(code, message);
    });
  }

  sendMove(x, y, z, rotation, anim, facing) {
    if (!this.room) return;
    this.room.send('move', { x, y, z, rotation, anim, facing });
  }
  sendCustomize(data) {
    if (!this.room) return;
    this.room.send('customize', data || {});
  }
  sendEmote(name) {
    if (!this.room) return;
    this.room.send('emote', { name });
  }
  sendChat(text) {
    if (!this.room) return;
    this.room.send('chat', { text });
  }
  sendColor(color) {
    if (!this.room) return;
    this.room.send('color', { color });
  }
  sendRename(name) {
    if (!this.room) return;
    this.room.send('rename', { name });
  }
  sendKick(sessionId) {
    if (!this.room) return;
    this.room.send('kick', { sessionId });
  }

  leave() {
    if (this.room) { this.room.leave(); this.room = null; }
  }
}
