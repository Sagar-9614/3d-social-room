import * as THREE from './vendor/three.module.js';

const FRAME_W = 128;
const FRAME_H = 128;

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

export class ChibiCharacter {
  constructor(colors) {
    this.colors = Object.assign({ clothing: '#6bc5ff', hair: '#5a3825', skin: '#ffd9b3', shoe: '#333344' }, colors || {});
    this.canvas = document.createElement('canvas');
    this.canvas.width = FRAME_W;
    this.canvas.height = FRAME_H;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.material = new THREE.SpriteMaterial({ map: this.texture, transparent: true, depthTest: true });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.scale.set(1.6, 1.6, 1);
    this.anim = 'idle';
    this.facing = 0; // 0 down,1 up,2 right,3 left
    this.time = Math.random() * 10;
    this.blinkTimer = Math.random() * 2;
    this.draw();
  }

  setAnim(a) { if (a && a !== this.anim) this.anim = a; }
  setFacing(f) { if (typeof f === 'number' && f !== this.facing) this.facing = f; }
  setColors(c) { this.colors = Object.assign(this.colors, c || {}); }

  update(dt) {
    this.time += dt;
    this.draw();
    this.texture.needsUpdate = true;
  }

  draw() {
    const ctx = this.ctx;
    const W = FRAME_W, H = FRAME_H;
    ctx.clearRect(0, 0, W, H);

    const facing = this.facing;
    // mirror for left
    const mirror = (facing === 3);
    ctx.save();
    if (mirror) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    const f = (facing === 3) ? 2 : facing; // draw as right for left

    const t = this.time;
    const colors = this.colors;
    const anim = this.anim;

    // animation parameters
    let bob = 0;
    let legSwing = 0;
    let armSwing = 0;
    let bodyTilt = 0;
    let jumpOffset = 0;
    let wave = 0;
    let sleeping = anim === 'sleeping';
    let sad = anim === 'sad';
    let happy = anim === 'happy' || anim === 'laughing';
    let dancing = anim === 'dancing';

    const speedMul = (anim === 'run') ? 12 : (anim === 'walk') ? 7 : 2.5;
    const phase = t * speedMul;

    if (anim === 'idle') {
      bob = Math.sin(phase) * 1.2;
      armSwing = Math.sin(phase) * 0.15;
    } else if (anim === 'walk') {
      bob = Math.abs(Math.sin(phase)) * 2;
      legSwing = Math.sin(phase) * 14;
      armSwing = Math.sin(phase + Math.PI) * 10;
    } else if (anim === 'run') {
      bob = Math.abs(Math.sin(phase)) * 3;
      legSwing = Math.sin(phase) * 20;
      armSwing = Math.sin(phase + Math.PI) * 16;
      bodyTilt = 0.15;
    } else if (anim === 'jump') {
      jumpOffset = -18;
      legSwing = -10;
      armSwing = -30;
    } else if (anim === 'wave') {
      wave = Math.sin(phase * 2) * 20;
      bob = Math.sin(phase) * 1;
    } else if (anim === 'sit') {
      jumpOffset = 6;
    } else if (anim === 'dance') {
      bob = Math.sin(phase * 2) * 4;
      bodyTilt = Math.sin(phase) * 0.25;
      armSwing = Math.sin(phase * 2) * 30;
      legSwing = Math.sin(phase * 2) * 12;
    } else if (anim === 'happy') {
      bob = Math.abs(Math.sin(phase * 3)) * 3;
    } else if (anim === 'sad') {
      bob = 0;
    } else if (anim === 'laughing') {
      bob = Math.sin(phase * 6) * 2;
    } else if (anim === 'sleeping') {
      bob = Math.sin(phase * 0.8) * 0.8;
    }

    // ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(64, 118, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const cx = 64;
    const cy = 70 + bob + jumpOffset;

    // legs
    const legColor = colors.shoe;
    const pantsColor = '#4a4a6a';
    ctx.fillStyle = pantsColor;
    // left leg
    ctx.save();
    ctx.translate(cx - 6, cy + 18);
    ctx.rotate((legSwing * Math.PI) / 180);
    ctx.fillRect(-4, 0, 8, 16);
    ctx.restore();
    // right leg
    ctx.save();
    ctx.translate(cx + 6, cy + 18);
    ctx.rotate((-legSwing * Math.PI) / 180);
    ctx.fillRect(-4, 0, 8, 16);
    ctx.restore();
    // shoes
    ctx.fillStyle = legColor;
    ctx.fillRect(cx - 12, cy + 32, 10, 6);
    ctx.fillRect(cx + 2, cy + 32, 10, 6);

    // body
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bodyTilt);
    // torso
    const grd = ctx.createLinearGradient(0, -12, 0, 14);
    grd.addColorStop(0, colors.clothing);
    grd.addColorStop(1, shade(colors.clothing, -20));
    ctx.fillStyle = grd;
    roundRect(ctx, -13, -12, 26, 26, 6);
    ctx.fill();
    // outline
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 2;
    roundRect(ctx, -13, -12, 26, 26, 6);
    ctx.stroke();
    // arms
    ctx.fillStyle = colors.skin;
    // left arm
    ctx.save();
    ctx.translate(-13, -6);
    ctx.rotate((armSwing * Math.PI) / 180);
    ctx.fillRect(-4, 0, 8, 18);
    ctx.restore();
    // right arm
    ctx.save();
    ctx.translate(13, -6);
    ctx.rotate((-armSwing * Math.PI) / 180 + (wave * Math.PI) / 180);
    ctx.fillRect(-4, 0, 8, 18);
    ctx.restore();
    ctx.restore();

    // head
    const headY = cy - 28 + (anim === 'sad' ? 2 : 0);
    // hair back
    ctx.fillStyle = colors.hair;
    ctx.beginPath();
    ctx.arc(cx, headY, 30, Math.PI, Math.PI * 2);
    ctx.fill();
    if (f === 1) {
      // back view: hair covers all
      ctx.beginPath();
      ctx.arc(cx, headY, 30, 0, Math.PI * 2);
      ctx.fill();
    }
    // face
    if (f !== 1) {
      ctx.fillStyle = colors.skin;
      ctx.beginPath();
      ctx.arc(cx, headY, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // facial features (front-ish)
    if (f === 0 || f === 2) {
      // eyes
      const blink = this.blinkTimer;
      this.blinkTimer -= 0.016;
      if (this.blinkTimer < 0) this.blinkTimer = 2.5 + Math.random() * 2;
      const isBlink = this.blinkTimer < 0.12;
      const eyeX1 = (f === 2) ? cx - 4 : cx - 9;
      const eyeX2 = (f === 2) ? cx + 8 : cx + 9;
      if (isBlink || sleeping) {
        ctx.strokeStyle = '#222';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(eyeX1 - 6, headY); ctx.lineTo(eyeX1 + 6, headY);
        ctx.moveTo(eyeX2 - 6, headY); ctx.lineTo(eyeX2 + 6, headY);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.ellipse(eyeX1, headY, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(eyeX2, headY, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2a3b5f';
        const px = (f === 2) ? 2 : 0;
        ctx.beginPath(); ctx.arc(eyeX1 + px, headY + 1, 4, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(eyeX2 + px, headY + 1, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(eyeX1 + px - 1, headY - 2, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(eyeX2 + px - 1, headY - 2, 1.5, 0, Math.PI * 2); ctx.fill();
      }
      // mouth
      ctx.strokeStyle = '#c45a6a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (sad) {
        ctx.arc(cx, headY + 10, 6, Math.PI, Math.PI * 2, true);
      } else if (happy || anim === 'laughing') {
        ctx.arc(cx, headY + 8, 8, 0, Math.PI);
      } else if (sleeping) {
        ctx.arc(cx, headY + 10, 4, 0, Math.PI);
      } else {
        ctx.arc(cx, headY + 9, 5, 0, Math.PI);
      }
      ctx.stroke();
      // blush
      if (!sad) {
        ctx.fillStyle = 'rgba(255,120,140,0.35)';
        ctx.beginPath(); ctx.ellipse(cx - 16, headY + 6, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx + 16, headY + 6, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
      }
    }

    // sleeping zzz
    if (sleeping) {
      ctx.fillStyle = '#88aaff';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('z', cx + 26, headY - 20 + Math.sin(t * 2) * 3);
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText('z', cx + 36, headY - 30 + Math.sin(t * 2 + 1) * 3);
    }

    // hair front
    if (f !== 1) {
      ctx.fillStyle = colors.hair;
      ctx.beginPath();
      ctx.arc(cx, headY - 6, 26, Math.PI, Math.PI * 2);
      ctx.fill();
      // bangs
      ctx.beginPath();
      ctx.moveTo(cx - 24, headY - 6);
      ctx.quadraticCurveTo(cx - 12, headY - 18, cx, headY - 12);
      ctx.quadraticCurveTo(cx + 12, headY - 18, cx + 24, headY - 6);
      ctx.fill();
    }

    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function shade(hex, amt) {
  let c = hex.replace('#', '');
  if (c.length === 3) c = c.split('').map(x => x + x).join('');
  const num = parseInt(c, 16);
  let r = (num >> 16) + amt;
  let g = ((num >> 8) & 0xff) + amt;
  let b = (num & 0xff) + amt;
  r = clamp(r, 0, 255); g = clamp(g, 0, 255); b = clamp(b, 0, 255);
  return '#' + ((r << 16) | (g << 8) | b).toString(16).padStart(6, '0');
}

export class SceneController {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 50, 150);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const aspect = w / h;
    const d = 12;
    this.camera = new THREE.OrthographicCamera(-d * aspect, d * aspect, d, -d, 0.1, 200);
    this.camera.position.set(22, 22, 22);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x445566, 0.9);
    this.scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 1.0);
    dir.position.set(15, 25, 10);
    dir.castShadow = true;
    this.scene.add(dir);

    this.buildRoom();

    this.players = new Map();
    this.localSessionId = null;
    this.zoom = 1;
    this.baseD = d;

    window.addEventListener('resize', () => this.onResize());
    this.setupOrbit();
  }

  buildRoom() {
    const floorGeo = new THREE.PlaneGeometry(24, 24);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xe8f0e0, roughness: 0.9 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(24, 24, 0xb8d0a8, 0xd8e8d0);
    grid.position.y = 0.01;
    this.scene.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0xfff7ec, roughness: 0.8 });
    const h = 2.2; const t = 0.2;
    const mk = (w, height, depth, x, z) => {
      const g = new THREE.BoxGeometry(w, height, depth);
      const m = new THREE.Mesh(g, wallMat);
      m.position.set(x, height / 2, z);
      m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    };
    mk(24, h, t, 0, -12);
    mk(24, h, t, 0, 12);
    mk(t, h, 24, -12, 0);
    mk(t, h, 24, 12, 0);

    // rug
    const rug = new THREE.Mesh(new THREE.CircleGeometry(4, 32), new THREE.MeshStandardMaterial({ color: 0xffb3c6 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.02;
    this.scene.add(rug);

    // props
    const sofa = new THREE.Mesh(new THREE.BoxGeometry(4, 1.2, 1.6), new THREE.MeshStandardMaterial({ color: 0x8b5a2b }));
    sofa.position.set(-6, 0.6, -6); sofa.castShadow = true; this.scene.add(sofa);
    const table = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.8, 8), new THREE.MeshStandardMaterial({ color: 0x5a3825 }));
    table.position.set(6, 0.4, 5); table.castShadow = true; this.scene.add(table);
  }

  addOrUpdatePlayer(sessionId, state, isLocal) {
    let entry = this.players.get(sessionId);
    if (!entry) {
      const colors = { clothing: state.color || '#6bc5ff', hair: state.hairColor || '#5a3825', skin: state.skinColor || '#ffd9b3' };
      const ch = new ChibiCharacter(colors);
      this.scene.add(ch.sprite);
      ch.sprite.position.set(state.x || 0, (state.y || 0) + 0.8, state.z || 0);
      // name label sprite
      const label = this.createLabel(state.name || sessionId);
      ch.sprite.add(label);
      label.position.set(0, 1.1, 0);
      entry = { ch, target: { x: state.x || 0, y: state.y || 0, z: state.z || 0 }, label, name: state.name || sessionId };
      this.players.set(sessionId, entry);
    }
    entry.target.x = state.x || 0;
    entry.target.y = state.y || 0;
    entry.target.z = state.z || 0;
    if (state.color || state.hairColor || state.skinColor) {
      entry.ch.setColors({ clothing: state.color, hair: state.hairColor, skin: state.skinColor });
    }
    if (state.anim) entry.ch.setAnim(state.anim);
    if (typeof state.facing === 'number') entry.ch.setFacing(state.facing);
    // update label
    this.updateLabel(entry.label, state.name || entry.name);
    if (isLocal) this.localSessionId = sessionId;
  }

  createLabel(text) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2, 0.5, 1);
    sprite.userData = { canvas, ctx, tex, text };
    this.drawLabel(sprite, text);
    return sprite;
  }

  drawLabel(sprite, text) {
    const { canvas, ctx, tex } = sprite.userData;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 26px system-ui';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(40, 18, 176, 34);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 128, 42);
    tex.needsUpdate = true;
  }

  updateLabel(sprite, text) {
    if (sprite.userData.text !== text) {
      sprite.userData.text = text;
      this.drawLabel(sprite, text);
    }
  }

  removePlayer(sessionId) {
    const entry = this.players.get(sessionId);
    if (entry) {
      this.scene.remove(entry.ch.sprite);
      this.players.delete(sessionId);
    }
  }

  updatePlayerPosition(sessionId, x, y, z, rotation) {
    const entry = this.players.get(sessionId);
    if (!entry) return;
    entry.target.x = x;
    entry.target.y = y || 0;
    entry.target.z = z;
  }

  setPlayerAnim(sessionId, anim, facing) {
    const entry = this.players.get(sessionId);
    if (!entry) return;
    if (anim) entry.ch.setAnim(anim);
    if (typeof facing === 'number') entry.ch.setFacing(facing);
  }

  tick(dt) {
    for (const [sid, entry] of this.players) {
      const sp = entry.ch.sprite;
      const t = entry.target;
      sp.position.x += (t.x - sp.position.x) * Math.min(1, dt * 12);
      sp.position.z += (t.z - sp.position.z) * Math.min(1, dt * 12);
      sp.position.y += ((t.y || 0) + 0.8 - sp.position.y) * Math.min(1, dt * 12);
      entry.ch.update(dt);
    }

    if (this.localSessionId) {
      const entry = this.players.get(this.localSessionId);
      if (entry) {
        const sp = entry.ch.sprite;
        const camTarget = new THREE.Vector3(sp.position.x, sp.position.y, sp.position.z);
        const offset = new THREE.Vector3(22, 22, 22).multiplyScalar(this.zoom);
        this.camera.position.lerp(camTarget.clone().add(offset), 0.1);
        this.camera.lookAt(camTarget);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / h;
    const d = this.baseD * this.zoom;
    this.camera.left = -d * aspect;
    this.camera.right = d * aspect;
    this.camera.top = d;
    this.camera.bottom = -d;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  setZoom(factor) {
    this.zoom = Math.max(0.5, Math.min(2.5, factor));
    this.onResize();
  }

  setupOrbit() {
    const el = this.renderer.domElement;
    el.addEventListener('wheel', e => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? 1.1 : 0.9;
      this.setZoom(this.zoom * delta);
    }, { passive: false });

    let lastDist = 0;
    el.addEventListener('touchstart', e => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        lastDist = Math.hypot(dx, dy);
      }
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        if (lastDist > 0) this.setZoom(this.zoom * (lastDist / dist));
        lastDist = dist;
      }
    }, { passive: true });
  }
}
