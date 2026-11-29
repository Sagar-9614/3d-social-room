export class FirebaseNet {
  constructor() {
    this.app = null;
    this.db = null;
    this.auth = null;
    this.user = null;
    this.roomId = null;
    this.roomRef = null;
    this.playersRef = null;
    this.chatRef = null;
    this.handlers = {
      onStateChange: null,
      onPlayerAdd: null,
      onPlayerChange: null,
      onPlayerRemove: null,
      onChat: null,
      onLeave: null,
      onError: null,
    };
    this._playerListeners = [];
  }

  _init() {
    if (this.app) return;
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.apiKey || cfg.apiKey.startsWith('YOUR')) {
      throw new Error('Firebase config not set (see README)');
    }
    this.app = firebase.initializeApp(cfg);
    this.db = firebase.database();
    this.auth = firebase.auth();
  }

  async _signIn() {
    this._init();
    if (this.user) return this.user;
    const cred = await this.auth.signInAnonymously();
    this.user = cred.user;
    return this.user;
  }

  async createRoom(name, hostName) {
    await this._signIn();
    const roomId = 'rm_' + Math.random().toString(36).slice(2, 8);
    const ref = this.db.ref('rooms/' + roomId);
    await ref.set({
      meta: { name: name || 'Social Room', hostName: hostName || 'Host', createdAt: Date.now(), hostUid: this.user.uid },
      players: {},
      chat: {},
    });
    const origin = location.origin + location.pathname.replace(/[^/]*$/, '');
    const inviteUrl = location.origin + location.pathname + '?room=' + encodeURIComponent(roomId);
    return { ok: true, roomId, token: '', inviteUrl, name };
  }

  async joinById(roomId, options) {
    await this._signIn();
    this.roomId = roomId;
    const metaSnap = await this.db.ref('rooms/' + roomId + '/meta').once('value');
    if (!metaSnap.exists()) throw new Error('room not found');
    const uid = this.user.uid;
    const name = (options && options.name) || 'Guest';
    const color = (options && options.color) || '#6bc5ff';
    this.roomRef = this.db.ref('rooms/' + roomId);
    this.playersRef = this.db.ref('rooms/' + roomId + '/players');
    this.chatRef = this.db.ref('rooms/' + roomId + '/chat');

    const playerData = {
      sessionId: uid,
      name, color,
      hairColor: (options && options.hairColor) || '#5a3825',
      skinColor: (options && options.skinColor) || '#ffd9b3',
      gender: (options && options.gender) || 'female',
      outfit: (options && options.outfit) || 'hoodie',
      accessory: (options && options.accessory) || 'none',
      x: 0, y: 0, z: 0, rotation: 0,
      anim: 'idle', facing: 0,
      isHost: false,
      joinedAt: Date.now(),
    };
    // determine host
    const hostSnap = await this.db.ref('rooms/' + roomId + '/meta/hostUid').once('value');
    if (hostSnap.val() === uid) playerData.isHost = true;

    await this.playersRef.child(uid).set(playerData);

    // listeners
    const onAdd = this.playersRef.on('child_added', (snap) => {
      const val = snap.val();
      if (this.handlers.onPlayerAdd) this.handlers.onPlayerAdd(val, snap.key);
      // onChange via child_changed
    });
    const onChange = this.playersRef.on('child_changed', (snap) => {
      const val = snap.val();
      if (this.handlers.onPlayerChange) this.handlers.onPlayerChange(val, snap.key);
    });
    const onRemove = this.playersRef.on('child_removed', (snap) => {
      if (this.handlers.onPlayerRemove) this.handlers.onPlayerRemove(snap.key);
    });
    const onChat = this.chatRef.on('child_added', (snap) => {
      const val = snap.val();
      if (val && this.handlers.onChat) this.handlers.onChat(val);
    });
    this._playerListeners.push({ ref: this.playersRef, event: 'child_added', cb: onAdd });
    this._playerListeners.push({ ref: this.playersRef, event: 'child_changed', cb: onChange });
    this._playerListeners.push({ ref: this.playersRef, event: 'child_removed', cb: onRemove });
    this._playerListeners.push({ ref: this.chatRef, event: 'child_added', cb: onChat });

    // mark host in meta if first
    const playersSnap = await this.playersRef.once('value');
    const count = playersSnap.numChildren();
    if (count === 1) {
      await this.roomRef.child('meta/hostUid').set(uid);
      playerData.isHost = true;
      await this.playersRef.child(uid).child('isHost').set(true);
    }

    this.room = { sessionId: uid };
    if (this.handlers.onStateChange) this.handlers.onStateChange({ players: {} });
    return this.room;
  }

  sendMove(x, y, z, rotation, anim, facing) {
    if (!this.playersRef || !this.user) return;
    this.playersRef.child(this.user.uid).update({ x, y, z, rotation, anim, facing });
  }
  sendChat(text) {
    if (!this.chatRef || !this.user) return;
    this.chatRef.push({ sessionId: this.user.uid, name: '', text, ts: Date.now() });
    // fix name
    // (name will be filled by reader? We'll update after)
  }
  sendColor(color) { if (this.playersRef && this.user) this.playersRef.child(this.user.uid).update({ color }); }
  sendCustomize(data) {
    if (!this.playersRef || !this.user) return;
    const u = {};
    if (data.color) u.color = data.color;
    if (data.hairColor) u.hairColor = data.hairColor;
    if (data.skinColor) u.skinColor = data.skinColor;
    if (data.gender) u.gender = data.gender;
    if (data.outfit) u.outfit = data.outfit;
    if (data.accessory) u.accessory = data.accessory;
    this.playersRef.child(this.user.uid).update(u);
  }
  sendRename(name) { if (this.playersRef && this.user) this.playersRef.child(this.user.uid).update({ name }); }
  sendEmote(name) { if (this.playersRef && this.user) this.playersRef.child(this.user.uid).update({ anim: name }); }
  sendKick(sessionId) {
    if (!this.playersRef || !this.user) return;
    // only host can kick; remove player node
    this.playersRef.child(sessionId).remove();
  }

  leave() {
    if (this.playersRef && this.user) {
      this.playersRef.child(this.user.uid).remove();
    }
    // remove listeners
    if (this.playersRef) {
      this.playersRef.off();
    }
    if (this.chatRef) this.chatRef.off();
    this.room = null;
    if (this.handlers.onLeave) this.handlers.onLeave(1000);
  }
}
