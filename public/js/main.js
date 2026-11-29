import { SceneController } from './scene.js';
import { Controls } from './controls.js';
import { NetClient } from './net.js';

let NetImpl = NetClient;
if (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.apiKey && !String(window.FIREBASE_CONFIG.apiKey).startsWith('YOUR')) {
  const m = await import('./net_firebase.js');
  NetImpl = m.FirebaseNet;
}

const container = document.getElementById('canvas-container');
const scene = new SceneController(container);
const controls = new Controls(document.getElementById('joystick'));

const params = new URLSearchParams(location.search);
const initialRoom = params.get('room');
const initialToken = params.get('token');

const net = new NetImpl();

let localSessionId = null;
let localName = '';
let localColor = '#6bc5ff';
let localPos = { x: 0, y: 0, z: 0, rot: 0 };
let localVel = { x: 0, y: 0, z: 0 };
let localAnim = 'idle';
let emoteUntil = 0;
let localFacing = 0;
let onGround = true;
let lastSend = 0;
let isHost = false;
const MOVE = { accel: 24, friction: 14, maxSpeed: 5, runMult: 1.8, gravity: 22, jumpSpeed: 8, rotSpeed: 10 };

const lobby = document.getElementById('lobby');
const loading = document.getElementById('loading');
const hud = document.getElementById('hud');
const toastEl = document.getElementById('toast');

function toast(msg, ms = 2500) {
  toastEl.textContent = msg;
  toastEl.style.display = 'block';
  clearTimeout(toastEl._t);
  toastEl._t = setTimeout(() => toastEl.style.display = 'none', ms);
}

function showLoading(show) { loading.classList.toggle('hidden', !show); }
function showHud(show) { hud.classList.toggle('hidden', !show); }
function showLobby(show) { lobby.classList.toggle('hidden', !show); }

// Lobby UI
const nameInput = document.getElementById('name-input');
const createBtn = document.getElementById('create-btn');
const toggleJoin = document.getElementById('toggle-join');
const joinSection = document.getElementById('join-section');
const joinBtn = document.getElementById('join-btn');
const roomInput = document.getElementById('room-input');
const tokenInput = document.getElementById('token-input');

toggleJoin.addEventListener('click', () => joinSection.classList.toggle('hidden'));
createBtn.addEventListener('click', async () => {
  const name = nameInput.value.trim() || 'Player';
  localName = name;
  showLoading(true);
  try {
    const data = await net.createRoom('Social Room', name);
    // join
    await joinRoom(data.roomId, data.token, name);
    // update URL
    const url = new URL(location.href);
    url.searchParams.set('room', data.roomId);
    url.searchParams.set('token', data.token);
    history.replaceState({}, '', url.toString());
    toast('Room created! Share the invite link.');
  } catch (e) {
    toast('Failed to create room: ' + e.message);
    showLoading(false);
  }
});

joinBtn.addEventListener('click', async () => {
  const name = nameInput.value.trim() || 'Player';
  localName = name;
  const rid = roomInput.value.trim();
  const tok = tokenInput.value.trim();
  if (!rid) { toast('Enter room ID'); return; }
  showLoading(true);
  try {
    await joinRoom(rid, tok, name);
  } catch (e) {
    toast('Join failed: ' + e.message);
    showLoading(false);
  }
});

if (initialRoom) {
  // auto-show join
  joinSection.classList.remove('hidden');
  roomInput.value = initialRoom;
  if (initialToken) tokenInput.value = initialToken;
}

async function joinRoom(roomId, token, name) {
  localName = name;
  const room = await net.joinById(roomId, { token, name, color: localColor });
  // wait for initial state
  if (!room.state) {
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 2000);
      room.onStateChange(() => { clearTimeout(t); resolve(); });
    });
  }
  localSessionId = room.sessionId;
  scene.localSessionId = localSessionId;
  // handlers
  net.handlers.onPlayerAdd = (player, key) => {
    scene.addOrUpdatePlayer(key, player, key === localSessionId);
    updatePlayerList();
  };
  net.handlers.onPlayerChange = (player, key) => {
    if (key !== localSessionId) {
      scene.addOrUpdatePlayer(key, player, false);
      scene.setPlayerAnim(key, player.anim, player.facing);
    } else {
      scene.addOrUpdatePlayer(key, { ...player, x: localPos.x, y: localPos.y, z: localPos.z, rotation: localPos.rot, anim: localAnim, facing: localFacing }, true);
      scene.setPlayerAnim(key, localAnim, localFacing);
      isHost = !!player.isHost;
      updateHostUI();
    }
    updatePlayerList();
  };
  net.handlers.onPlayerRemove = (key) => {
    scene.removePlayer(key);
    updatePlayerList();
  };
  net.handlers.onChat = (msg) => appendChat(msg);
  net.handlers.onEmote = (msg) => { scene.setPlayerAnim(msg.sessionId, msg.name, undefined); };
  net.handlers.onLeave = (code) => {
    toast('Left room (' + code + ')');
    showHud(false);
    showLobby(true);
  };
  net.handlers.onError = (code, msg) => toast('Error: ' + msg);

  // initial state
  const state = room.state;
  if (state && state.players) {
    state.players.forEach((p, key) => {
      scene.addOrUpdatePlayer(key, p, key === localSessionId);
      scene.setPlayerAnim(key, p.anim, p.facing);
    });
  }
  if (state && state.players && state.players.get(localSessionId)) {
    const p = state.players.get(localSessionId);
    localPos.x = p.x || 0; localPos.y = p.y || 0; localPos.z = p.z || 0; localPos.rot = p.rotation || 0;
    localAnim = p.anim || 'idle';
    localFacing = (typeof p.facing === 'number') ? p.facing : 0;
    isHost = !!p.isHost;
  }
  if (state.players.get(localSessionId)) {
    const p = state.players.get(localSessionId);
    localPos.x = p.x || 0; localPos.z = p.z || 0; localPos.rot = p.rotation || 0;
    isHost = !!p.isHost;
  }

  document.getElementById('room-title').textContent = 'Social Room';
  document.getElementById('room-sub').textContent = `ID: ${roomId}`;
  showLoading(false);
  showLobby(false);
  showHud(true);
  updatePlayerList();
  updateHostUI();
  startLoop();
}

function updatePlayerList() {
  const ul = document.getElementById('player-ul');
  ul.innerHTML = '';
  if (!net.room || !net.room.state || !net.room.state.players) return;
  const players = net.room.state.players;
  let count = 0;
  players.forEach((p, key) => {
    count++;
    const li = document.createElement('li');
    const dot = document.createElement('span');
    dot.className = 'dot';
    dot.style.background = p.color || '#fff';
    li.appendChild(dot);
    const name = document.createElement('span');
    name.textContent = p.name + (key === localSessionId ? ' (you)' : '') + (p.isHost ? ' 👑' : '');
    li.appendChild(name);
    // host controls: kick
    if (isHost && key !== localSessionId) {
      const kb = document.createElement('button');
      kb.textContent = 'Kick';
      kb.style.cssText = 'margin-left:auto;font-size:11px;padding:2px 6px;border-radius:6px;border:none;background:#ff6b6b;color:#fff;cursor:pointer;';
      kb.addEventListener('click', () => net.sendKick(key));
      li.appendChild(kb);
    }
    ul.appendChild(li);
  });
  document.getElementById('player-count').textContent = count;
}

function appendChat(msg) {
  const box = document.getElementById('chat-messages');
  const div = document.createElement('div');
  div.className = 'msg';
  const name = document.createElement('span');
  name.className = 'name';
  name.style.color = '#6bc5ff';
  name.textContent = msg.name + ': ';
  const text = document.createElement('span');
  text.textContent = msg.text;
  div.appendChild(name);
  div.appendChild(text);
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function updateHostUI() {}

// Chat input
const chatInput = document.getElementById('chat-input');
const chatSend = document.getElementById('chat-send');
function sendChat() {
  const text = chatInput.value.trim();
  if (!text) return;
  net.sendChat(text);
  chatInput.value = '';
}
chatSend.addEventListener('click', sendChat);
chatInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') { e.preventDefault(); sendChat(); }
});

// Emotes
const emoteMap = { '1': 'wave', '2': 'dance', '3': 'sit', '4': 'happy', '5': 'sleeping' };
function triggerEmote(name) {
  localAnim = name;
  emoteUntil = performance.now() + 2000;
  net.sendEmote(name);
}
document.querySelectorAll('.emote-btn').forEach(btn => {
  btn.addEventListener('click', () => triggerEmote(btn.dataset.emote));
});
window.addEventListener('keydown', e => {
  if (emoteMap[e.key]) { e.preventDefault(); triggerEmote(emoteMap[e.key]); }
});

// Movement send loop
let loopStarted = false;
function startLoop() {
  if (loopStarted) return;
  loopStarted = true;
  let last = performance.now();
  function frame() {
    const now = performance.now();

    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    // movement
    const mv = controls.getMovement();
    const running = !!(controls.keys && controls.keys['shift']);
    const targetSpeed = MOVE.maxSpeed * (running ? MOVE.runMult : 1);
    // horizontal acceleration
    const ax = mv.x * targetSpeed;
    const az = mv.z * targetSpeed;
    const hAccel = (mv.x !== 0 || mv.z !== 0) ? MOVE.accel : MOVE.friction;
    localVel.x += (ax - localVel.x) * Math.min(1, hAccel * dt);
    localVel.z += (az - localVel.z) * Math.min(1, hAccel * dt);
    localPos.x += localVel.x * dt;
    localPos.z += localVel.z * dt;
    // clamp
    localPos.x = Math.max(-11, Math.min(11, localPos.x));
    localPos.z = Math.max(-11, Math.min(11, localPos.z));
    if (localPos.x === 11 || localPos.x === -11) localVel.x = 0;
    if (localPos.z === 11 || localPos.z === -11) localVel.z = 0;

    // facing
    if (mv.x !== 0 || mv.z !== 0) {
      localPos.rot = Math.atan2(mv.x, mv.z);
      if (Math.abs(mv.x) > Math.abs(mv.z)) localFacing = mv.x > 0 ? 2 : 3;
      else localFacing = mv.z > 0 ? 0 : 1;
    }
    // jump
    if (controls.keys && controls.keys[' '] && onGround) {
      localVel.y = MOVE.jumpSpeed;
      onGround = false;
      controls.keys[' '] = false;
    }
    localVel.y -= MOVE.gravity * dt;
    localPos.y += localVel.y * dt;
    if (localPos.y <= 0) { localPos.y = 0; localVel.y = 0; onGround = true; }

    // anim state
    if (performance.now() < emoteUntil) {
      // keep emote
    } else if (!onGround) localAnim = 'jump';
    else if (mv.x !== 0 || mv.z !== 0) localAnim = running ? 'run' : 'walk';
    else localAnim = 'idle';

    scene.updatePlayerPosition(localSessionId, localPos.x, localPos.y, localPos.z, localPos.rot);
    scene.setPlayerAnim(localSessionId, localAnim, localFacing);
    // send
    if (now - lastSend > 50) {
      net.sendMove(localPos.x, localPos.y, localPos.z, localPos.rot, localAnim, localFacing);
      lastSend = now;
    }
    scene.tick(dt);
  }
  setInterval(frame, 16);
}

// color picker? simple: change on key? skip
// Customize panel
const custToggle = document.getElementById('cust-toggle');
const custPanel = document.getElementById('customize-panel');
if (custToggle && custPanel) {
  custToggle.addEventListener('click', () => {
    custPanel.style.display = custPanel.style.display === 'flex' ? 'none' : 'flex';
  });
  document.getElementById('cust-apply').addEventListener('click', () => {
    const color = document.getElementById('cust-color').value;
    const hair = document.getElementById('cust-hair').value;
    const skin = document.getElementById('cust-skin').value;
    localColor = color;
    net.sendCustomize({ color, hairColor: hair, skinColor: skin });
    // update local sprite immediately
    if (scene.players.has(localSessionId)) {
      scene.players.get(localSessionId).ch.setColors({ clothing: color, hair, skin });
    }
  });
}

window.addEventListener('beforeunload', () => net.leave());
