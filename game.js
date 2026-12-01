// Crystal Dash: a small 3-lane endless runner.
// Every 3D prop (racer, crate, crystal) is designed to be generated with Vi3W
// (app.vi3w.in) from one text prompt. If a GLB is missing, a procedural
// placeholder is used so the game still runs.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

// ---------- config ----------
const LANES = [-2.4, 0, 2.4];
const PLAYER_Z = 0;
const SPAWN_Z = -90;
const DESPAWN_Z = 14;
const START_SPEED = 14;
const MAX_SPEED = 36;
const SPEED_RAMP = 0.35;
const CRYSTAL_VALUE = 25;
const POWER_MIN_GAP = 8, POWER_MAX_GAP = 15;

const POWER_TYPES = {
  magnet: { color: 0x6ee7ff, dur: 7, label: 'Magnet' },
  shield: { color: 0x8aff9e, dur: 0, label: 'Shield' },
  slow:   { color: 0x9eb8ff, dur: 5, label: 'Slow-mo' },
};

// ---------- renderer / scene ----------
const canvas = document.getElementById('game-canvas');
const isTouch = matchMedia('(pointer: coarse)').matches || window.innerWidth < 700;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch, powerPreference: 'high-performance' });
// phones: cap resolution at 1.25x and adapt downward if frames run slow
let pixelRatio = Math.min(window.devicePixelRatio, isTouch ? 1.25 : 2);
const PR_MIN = 0.7;
renderer.setPixelRatio(pixelRatio);
let slowFrames = 0, fastFrames = 0;
function adaptQuality(rawDt) {
  if (rawDt > 0.03) { slowFrames++; fastFrames = 0; } else if (rawDt < 0.02) { fastFrames++; slowFrames = Math.max(0, slowFrames - 1); }
  if (slowFrames > 25 && pixelRatio > PR_MIN) { pixelRatio = Math.max(PR_MIN, pixelRatio - 0.15); renderer.setPixelRatio(pixelRatio); renderer.setSize(window.innerWidth, window.innerHeight); slowFrames = 0; }
}
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b0620);
scene.fog = new THREE.Fog(0x0b0620, 30, 110);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 5.2, 8.5);
camera.lookAt(0, 1.2, -8);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- lights ----------
const hemi = new THREE.HemisphereLight(0x8a7bff, 0x140a33, 1.15);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffd9a0, 1.6);
sun.position.set(-6, 12, 4);
scene.add(sun);
const rim = new THREE.DirectionalLight(0x6ee7ff, 0.8);
rim.position.set(6, 4, -8);
scene.add(rim);

// ---------- starfield ----------
{
  const n = 400;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = 120 + Math.random() * 120;
    const theta = Math.random() * Math.PI * 2;
    const y = Math.random() * 120 - 10;
    pos[i * 3] = Math.cos(theta) * r;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = Math.sin(theta) * r - 100;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({
    color: 0xbfd8ff, size: 0.9, sizeAttenuation: true,
    transparent: true, opacity: 0.8, fog: false,
  }));
  scene.add(stars);
}

// ---------- road ----------
function makeRoadTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#150b38';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(110, 231, 255, 0.5)';
  g.lineWidth = 3;
  for (const x of [85, 170]) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke();
  }
  g.strokeStyle = 'rgba(192, 132, 252, 0.35)';
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 30);
  return tex;
}
const roadTex = makeRoadTexture();
const road = new THREE.Mesh(
  new THREE.PlaneGeometry(9.4, 320),
  new THREE.MeshBasicMaterial({ map: roadTex, color: 0xffffff })
);
road.rotation.x = -Math.PI / 2;
road.position.z = -110;
scene.add(road);

const edgeMat = new THREE.MeshBasicMaterial({ color: 0x7c5cff });
for (const x of [-4.9, 4.9]) {
  const edge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 320), edgeMat);
  edge.position.set(x, 0.02, -110);
  scene.add(edge);
}

// ---------- side pillars ----------
const pillars = [];
const pillarMat = new THREE.MeshBasicMaterial({ color: 0x2a1a66 });
const pillarGlow = new THREE.MeshBasicMaterial({ color: 0xc084fc });
for (let i = 0; i < 24; i++) {
  const side = i % 2 === 0 ? -1 : 1;
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6 + Math.random() * 7, 0.7), pillarMat);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.28, 0.9), pillarGlow);
  cap.position.y = p.geometry.parameters.height / 2 + 0.1;
  p.add(cap);
  p.position.set(side * (7.5 + Math.random() * 4), p.geometry.parameters.height / 2, -i * 12);
  scene.add(p);
  pillars.push(p);
}

// roadside decor from GLBs is added after the models load (see below)
const decor = [];
// ---------- speed streaks ----------
const streaks = [];
const streakMat = new THREE.MeshBasicMaterial({
  color: 0xbfefff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false,
});
for (let i = 0; i < 36; i++) {
  const s = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 2.4), streakMat.clone());
  s.position.set((Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 7), 0.5 + Math.random() * 5, -Math.random() * 110);
  scene.add(s);
  streaks.push(s);
}

// ---------- particles ----------
const MAX_PARTICLES = 600;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(MAX_PARTICLES * 3);
const pCol = new Float32Array(MAX_PARTICLES * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  size: 0.22, vertexColors: true, transparent: true, opacity: 0.95,
  blending: THREE.AdditiveBlending, depthWrite: false,
}));
particles.frustumCulled = false;
scene.add(particles);
const pData = []; // {vx,vy,vz,life,maxLife}
for (let i = 0; i < MAX_PARTICLES; i++) {
  pData.push({ vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
  pPos[i * 3 + 1] = -100;
}
let pNext = 0;
const tmpColor = new THREE.Color();

function emit(x, y, z, color, n, spread, up, life) {
  tmpColor.set(color);
  for (let k = 0; k < n; k++) {
    const i = pNext;
    pNext = (pNext + 1) % MAX_PARTICLES;
    pPos[i * 3] = x + (Math.random() - 0.5) * 0.3;
    pPos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.3;
    pPos[i * 3 + 2] = z + (Math.random() - 0.5) * 0.3;
    const d = pData[i];
    d.vx = (Math.random() - 0.5) * spread;
    d.vy = Math.random() * up;
    d.vz = (Math.random() - 0.5) * spread;
    d.maxLife = life * (0.6 + Math.random() * 0.8);
    d.life = d.maxLife;
    pCol[i * 3] = tmpColor.r;
    pCol[i * 3 + 1] = tmpColor.g;
    pCol[i * 3 + 2] = tmpColor.b;
  }
}

function updateParticles(dt) {
  for (let i = 0; i < MAX_PARTICLES; i++) {
    const d = pData[i];
    if (d.life <= 0) continue;
    d.life -= dt;
    if (d.life <= 0) { pPos[i * 3 + 1] = -100; continue; }
    d.vy -= 6 * dt;
    pPos[i * 3] += d.vx * dt;
    pPos[i * 3 + 1] += d.vy * dt;
    pPos[i * 3 + 2] += d.vz * dt;
    if (pPos[i * 3 + 1] < 0.02) { pPos[i * 3 + 1] = 0.02; d.vy *= -0.4; }
  }
  pGeo.attributes.position.needsUpdate = true;
  pGeo.attributes.color.needsUpdate = true;
}

// ---------- audio (tiny synth, no assets) ----------
const AudioSys = {
  ctx: null, master: null, muted: false,
  init() {
    if (this.ctx) return;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    this.ctx = new C();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.32;
    this.master.connect(this.ctx.destination);
  },
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  beep(freq, dur, type = 'sine', vol = 0.5, slide = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },
  pickup() { this.beep(880, 0.12, 'triangle', 0.4, 660); },
  power() { this.beep(520, 0.22, 'square', 0.22, 520); setTimeout(() => this.beep(780, 0.22, 'square', 0.2, 260), 90); },
  whoosh() { this.beep(220, 0.14, 'sawtooth', 0.1, -140); },
  shieldBreak() { this.beep(340, 0.3, 'square', 0.35, -260); },
  crash() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const s = this.ctx.createBufferSource();
    s.buffer = buf;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 900;
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t);
    this.beep(90, 0.35, 'sine', 0.5, -40);
  },
};
const muteBtn = document.getElementById('mute-btn');
function setMuted(m) {
  AudioSys.muted = m;
  if (AudioSys.master) AudioSys.master.gain.value = m ? 0 : 0.32;
  muteBtn.classList.toggle('off', m);
  muteBtn.innerHTML = m ? '&#128263;' : '&#128266;';
}
muteBtn.addEventListener('click', () => { AudioSys.init(); setMuted(!AudioSys.muted); });

// ---------- music: original synth track or your own local song, with beat-reactive visuals ----------
const musicBtn = document.getElementById('music-btn');
const songInput = document.getElementById('song-input');
const trackEl = document.getElementById('track-name');
const ZONE_TRACKS = [
  { name: 'Zone 1: Neon Drift', bpm: 124, roots: [57, 53, 48, 55], arp: [0, 7, 12, 7, 15, 12, 7, 12], lead: 'triangle', lv: 0.16 },
  { name: 'Zone 2: Pulse Tunnel', bpm: 132, roots: [52, 48, 55, 50], arp: [0, 3, 7, 12, 7, 3, 12, 15], lead: 'square', lv: 0.07 },
  { name: 'Zone 3: Red Shift', bpm: 140, roots: [45, 53, 48, 52], arp: [0, 3, 7, 12, 15, 12, 7, 3], lead: 'sawtooth', lv: 0.07 },
  { name: 'Zone 4: Starlight', bpm: 148, roots: [57, 60, 55, 52], arp: [0, 12, 7, 12, 0, 15, 12, 19], lead: 'triangle', lv: 0.2 },
];
const Music = {
  zone: 0, list: [], idx: 0, urls: [],
  on: localStorage.getItem('crystal-dash-music') !== 'off',
  mode: 'synth', // synth | file
  bus: null, analyser: null, data: null, el: null, srcNode: null, url: null,
  timer: null, nextT: 0, step: 0,
  pulse: 0, energy: 0, avgBass: 0.2, lastBeat: 0, beats: 0, beatNow: false, playing: false,
  setup() {
    if (this.bus || !AudioSys.ctx) return;
    const c = AudioSys.ctx;
    this.bus = c.createGain(); this.bus.gain.value = 0.55;
    this.analyser = c.createAnalyser(); this.analyser.fftSize = 256; this.analyser.smoothingTimeConstant = 0.6;
    this.data = new Uint8Array(this.analyser.frequencyBinCount);
    this.bus.connect(this.analyser); this.analyser.connect(AudioSys.master);
  },
  start() {
    if (!this.on) return;
    AudioSys.init(); AudioSys.resume(); this.setup();
    if (!this.bus || this.playing) return;
    this.playing = true;
    if (this.mode === 'file' && this.list.length) { this.ensureEl(); if (!this.el.src || this.el.src === location.href) { this.el.src = this.list[this.idx].url; this.name = this.list[this.idx].name; } this.el.loop = this.list.length === 1; this.el.play().catch(() => {}); }
    else { this.nextT = AudioSys.ctx.currentTime + 0.1; this.step = 0; this.timer = setInterval(() => this.schedule(), 60); }
    this.label();
  },
  // new run: the song always starts from 0:00
  restart() {
    this.stop();
    if (this.mode === 'file' && this.el) { try { this.el.currentTime = 0; } catch (e) {} }
    this.fade(1); this.start();
  },
  stop() {
    this.playing = false;
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    if (this.el) this.el.pause();
  },
  toggle() {
    this.on = !this.on; localStorage.setItem('crystal-dash-music', this.on ? 'on' : 'off');
    if (this.on) { if (state === 'playing') this.start(); } else this.stop();
    this.label();
  },
  label() {
    musicBtn.classList.toggle('off', !this.on);
    trackEl.textContent = !this.on ? 'Music off' : (this.mode === 'file' ? 'Your song ' + (this.idx + 1) + '/' + this.list.length + ': ' + this.name + (this.saved ? ' (saved on this device)' : '') : ZONE_TRACKS[this.zone % 4].name);
  },
  ensureEl() {
    if (this.el) return;
    this.el = new Audio(); this.el.crossOrigin = 'anonymous';
    this.srcNode = AudioSys.ctx.createMediaElementSource(this.el);
    this.srcNode.connect(this.bus);
    this.el.addEventListener('ended', () => { if (this.list.length > 1) this.setTrack((this.idx + 1) % this.list.length, false); });
  },
  // songs you load are remembered on this device only (IndexedDB), never uploaded
  idb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('crystal-dash-music', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'i' });
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
  },
  async saveFiles(files) {
    try {
      const db = await this.idb();
      await new Promise((res, rej) => {
        const tx = db.transaction('songs', 'readwrite'), st = tx.objectStore('songs');
        st.clear(); files.forEach((f, i) => st.put({ i, name: f.name, blob: f }));
        tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error);
      });
      this.saved = true;
    } catch (e) { this.saved = false; console.warn('could not remember song on this device', e); }
    this.label();
  },
  async restore() {
    try {
      const db = await this.idb();
      const rows = await new Promise((res, rej) => { const q = db.transaction('songs').objectStore('songs').getAll(); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
      if (!rows.length) { this.useDefault(); return; }
      rows.sort((a, b) => a.i - b.i);
      this.urls = rows.map((r) => URL.createObjectURL(r.blob));
      this.list = rows.map((r, i) => ({ url: this.urls[i], name: r.name.replace(/\.[^.]+$/, '').slice(0, 40) }));
      this.mode = 'file'; this.idx = 0; this.name = this.list[0].name; this.saved = true;
      this.label();
    } catch (e) { this.useDefault(); }
  },
  // default for everyone: the bundled song "Eternal" (media/eternal.mp3)
  useDefault() {
    this.list = [{ url: 'media/eternal.mp3?v=2', name: 'Eternal' }];
    this.mode = 'file'; this.idx = 0; this.name = 'Eternal'; this.saved = false;
    if (this.el) { this.el.loop = true; if (this.playing) { this.el.src = this.list[0].url; this.el.play().catch(() => {}); } }
    this.label();
  },
  async resetToOriginal() {
    this.stop();
    try { const db = await this.idb(); await new Promise((res) => { const tx = db.transaction('songs', 'readwrite'); tx.objectStore('songs').clear(); tx.oncomplete = res; tx.onerror = res; }); } catch (e) {}
    this.urls.forEach((u) => URL.revokeObjectURL(u)); this.urls = []; this.list = []; this.saved = false;
    if (this.el) { this.el.removeAttribute('src'); this.el.load(); }
    this.useDefault(); this.on = true; this.fade(1); this.start(); this.label();
  },
  loadFiles(files) {
    AudioSys.init(); AudioSys.resume(); this.setup();
    if (!this.bus || !files.length) return;
    this.stop();
    this.urls.forEach((u) => URL.revokeObjectURL(u));
    this.urls = files.map((f) => URL.createObjectURL(f));
    this.list = files.map((f, i) => ({ url: this.urls[i], name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) }));
    this.ensureEl();
    this.mode = 'file'; this.setTrack(this.zone % this.list.length, true);
    this.saveFiles(files);
    this.on = true; localStorage.setItem('crystal-dash-music', 'on');
    this.start();
  },
  setTrack(i, instant) {
    this.idx = i; const t = this.list[i]; this.name = t.name;
    this.el.loop = this.list.length === 1;
    const go = () => { this.el.src = t.url; if (this.playing) this.el.play().catch(() => {}); this.fade(1); this.label(); };
    if (instant || !this.playing) go(); else { this.fade(0); setTimeout(go, 400); }
  },
  fade(to) { if (!this.bus) return; const g = this.bus.gain, c = AudioSys.ctx; g.cancelScheduledValues(c.currentTime); g.setTargetAtTime(to * 0.55, c.currentTime, 0.12); },
  setZone(z) {
    this.zone = z;
    if (this.mode === 'file') { if (this.list.length > 1) this.setTrack(z % this.list.length, false); return; }
    this.fade(0); setTimeout(() => { this.step = 0; if (this.playing && AudioSys.ctx) this.nextT = AudioSys.ctx.currentTime + 0.05; this.fade(1); this.label(); }, 400);
  },
  // --- tiny step sequencer (original 124 BPM loop in A minor) ---
  schedule() {
    const c = AudioSys.ctx; if (!c) return;
    const spb = 60 / ZONE_TRACKS[this.zone % 4].bpm / 4;
    while (this.nextT < c.currentTime + 0.35) { this.playStep(this.step, this.nextT); this.nextT += spb; this.step = (this.step + 1) % 64; }
  },
  playStep(s, t) {
    const c = AudioSys.ctx, bar = Math.floor(s / 16) % 4, st = s % 16;
    const T = ZONE_TRACKS[this.zone % 4], roots = T.roots;
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const env = (g, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
    const osc = (type, f, dur, v, dest, f2) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
      env(g, 0.005, dur, v); o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    };
    const noise = (dur, v, ftype, ff) => {
      if (!Music.noiseBuf) { const len = c.sampleRate, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; Music.noiseBuf = b; }
      const n = c.createBufferSource(); n.buffer = Music.noiseBuf; const f = c.createBiquadFilter(); f.type = ftype; f.frequency.value = ff;
      const g = c.createGain(); env(g, 0.003, dur, v); n.connect(f); f.connect(g); g.connect(this.bus); n.start(t, Math.random() * 0.5, dur + 0.02);
    };
    if (st % 4 === 0) osc('sine', 150, 0.18, 0.9, this.bus, 45); // kick
    if (st === 4 || st === 12) noise(0.14, 0.35, 'bandpass', 1800); // snare
    if (st % 2 === 1) noise(0.04, 0.12, 'highpass', 7000); // hat
    if (st % 2 === 0) { // bass
      const f = hz(roots[bar] - 12 + (st === 6 || st === 14 ? 7 : 0));
      const o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 380; env(g, 0.01, 0.2, 0.32);
      o.connect(lp); lp.connect(g); g.connect(this.bus); o.start(t); o.stop(t + 0.3);
    }
    const arp = T.arp;
    if (st % 2 === 0) osc(T.lead, hz(roots[bar] + 12 + arp[(st / 2) % 8]), 0.25, T.lv, this.bus);
    if (st === 0) { // pad
      for (const iv of [0, 3, 7]) osc('sawtooth', hz(roots[bar] + iv + (bar === 1 || bar === 2 ? 4 - 3 * (iv === 3 ? 1 : 0) : 0)), 1.9, 0.045, this.bus);
    }
  },
  update(dt) {
    this.beatNow = false;
    this.pulse *= Math.exp(-dt * 6);
    if (!this.analyser || !this.playing || !this.on) { this.energy *= Math.exp(-dt * 3); return; }
    this.analyser.getByteFrequencyData(this.data);
    let bass = 0; for (let i = 0; i < 4; i++) bass += this.data[i]; bass /= 4 * 255;
    let all = 0; for (let i = 0; i < 24; i++) all += this.data[i]; all /= 24 * 255;
    this.energy += (all - this.energy) * Math.min(1, dt * 4);
    const now = performance.now() / 1000;
    if (bass > this.avgBass * 1.22 + 0.04 && bass > 0.3 && now - this.lastBeat > 0.28) {
      this.lastBeat = now; this.beats += 1; this.beatNow = true; this.pulse = 1;
    }
    this.avgBass += (bass - this.avgBass) * Math.min(1, dt * 1.6);
  },
};
document.getElementById('start-overlay').querySelector('.music-row').addEventListener('touchend', (e) => e.stopPropagation());
musicBtn.addEventListener('click', () => { Music.toggle(); });
document.getElementById('song-btn').addEventListener('click', () => songInput.click());
songInput.addEventListener('change', () => { if (songInput.files.length) Music.loadFiles([...songInput.files]); songInput.value = ''; });
document.getElementById('synth-btn').addEventListener('click', () => Music.resetToOriginal());
Music.label();
Music.restore();


// ---------- asset loading (Vi3W GLBs with procedural fallback) ----------
const loader = new GLTFLoader();
const draco = new DRACOLoader();
draco.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/libs/draco/gltf/');
loader.setDRACOLoader(draco);

function normalizeGLB(gltf, targetHeight) {
  const obj = gltf.scene;
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  const scale = targetHeight / Math.max(size.x, size.y, size.z);
  obj.scale.setScalar(scale);
  const box2 = new THREE.Box3().setFromObject(obj);
  const center = box2.getCenter(new THREE.Vector3());
  obj.position.sub(center);
  obj.position.y += (box2.max.y - box2.min.y) / 2;
  const group = new THREE.Group();
  group.add(obj);
  return group;
}

function fallbackRacer() {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x18c8e8, metalness: 0.75, roughness: 0.22, emissive: 0x0a4a5a });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111133, metalness: 0.9, roughness: 0.12 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0x9ef0ff });
  hullMat.userData.skin = 'hull'; glowMat.userData.skin = 'glow';
  const pinkGlow = new THREE.MeshBasicMaterial({ color: 0xff7ad9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 2.4), hullMat);
  body.position.y = 0.55;
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.55, 1.1, 4, 1), hullMat);
  nose.rotation.x = -Math.PI / 2;
  nose.scale.z = 0.5;
  nose.position.set(0, 0.55, -1.7);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), darkMat);
  cockpit.scale.set(1, 0.55, 1.6);
  cockpit.position.set(0, 0.82, 0.15);
  const podL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.26, 1.6), darkMat);
  podL.position.set(-0.92, 0.45, 0.3);
  const podR = podL.clone();
  podR.position.x = 0.92;
  const engineL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.12), pinkGlow);
  engineL.position.set(-0.92, 0.45, 1.15);
  const engineR = engineL.clone();
  engineR.position.x = 0.92;
  const underglow = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.06, 2.0), glowMat);
  underglow.position.set(0, 0.3, 0);
  g.add(body, nose, cockpit, podL, podR, engineL, engineR, underglow);
  return g;
}

function fallbackCrate() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 1.7, 1.7),
    new THREE.MeshStandardMaterial({ color: 0x9a6226, roughness: 0.85 })
  );
  m.position.y = 0.85;
  const band = new THREE.Mesh(
    new THREE.BoxGeometry(1.78, 0.22, 1.78),
    new THREE.MeshStandardMaterial({ color: 0x3c3c46, metalness: 0.8, roughness: 0.4 })
  );
  band.position.y = 0.85;
  g.add(m, band);
  return g;
}

function fallbackCrystal() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55),
    new THREE.MeshStandardMaterial({ color: 0xb46bff, emissive: 0x7a2bd0, emissiveIntensity: 1.4, roughness: 0.15, metalness: 0.2 })
  );
  m.position.y = 0.9;
  m.name = 'spin';
  g.add(m);
  return g;
}

async function loadAsset(url, targetHeight, fallback) {
  try {
    const gltf = await loader.loadAsync(url);
    return normalizeGLB(gltf, targetHeight);
  } catch (e) {
    console.warn('GLB missing, using placeholder:', url);
    return fallback();
  }
}

// threejsassets.com free GLBs (Free Commercial License). Files are served from the live site only, not stored in the repo.
async function loadRaw(url) { try { return (await loader.loadAsync(url)).scene; } catch (e) { console.warn('GLB missing:', url); return null; } }
const [racerProto, crateProto, crystalProto, barrierRaw, lampRaw, coneRaw] = await Promise.all([
  loadAsset('./assets/hover-racer.glb', 1.5, fallbackRacer),
  loadAsset('./assets/storage-crate.glb', 1.5, fallbackCrate),
  loadAsset('./assets/crystal.glb', 1.1, fallbackCrystal),
  loadRaw('./assets/hazard-jersey-barrier.glb'),
  loadRaw('./assets/neon-lamppost.glb'),
  loadRaw('./assets/site-traffic-cone.glb'),
]);

function addDecor(raw, height, side, z, rotY, wrap) {
  const box = new THREE.Box3().setFromObject(raw), sz = box.getSize(new THREE.Vector3());
  const c = raw.clone(true); const s = height / sz.y; c.scale.setScalar(s);
  const holder = new THREE.Group(); c.position.set(-((box.max.x + box.min.x) / 2) * s, -box.min.y * s, -((box.max.z + box.min.z) / 2) * s);
  holder.add(c); holder.rotation.y = rotY; holder.position.set(side, 0, z); scene.add(holder); decor.push({ mesh: holder, wrap });
}
if (lampRaw) for (let i = 0; i < 10; i++) { const left = i % 2 === 0; addDecor(lampRaw, 4.6, left ? -5.6 : 5.6, -i * 30 - 10, left ? 0 : Math.PI, 300); }
if (coneRaw) for (let i = 0; i < 8; i++) { const left = i % 2 === 0; addDecor(coneRaw, 0.8, left ? -5.0 : 5.0, -i * 45 - 25, i * 1.3, 360); }

function spinTarget(group) {
  return group.getObjectByName('spin') || group;
}

// ---------- power-up prop ----------
function makePowerUp(type) {
  const spec = POWER_TYPES[type];
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.62, 0.1, 10, 24),
    new THREE.MeshStandardMaterial({ color: spec.color, emissive: spec.color, emissiveIntensity: 0.9, metalness: 0.4, roughness: 0.3 })
  );
  ring.position.y = 1.0;
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  core.position.y = 1.0;
  core.name = 'spin';
  g.add(ring, core);
  return g;
}

// ---------- player ----------
const player = racerProto.clone();
player.position.set(0, 0, PLAYER_Z);
player.rotation.y = Math.PI;
scene.add(player);

// shield bubble
const shieldBubble = new THREE.Mesh(
  new THREE.SphereGeometry(1.5, 20, 14),
  new THREE.MeshBasicMaterial({ color: 0x8aff9e, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
);
shieldBubble.position.y = 0.8;
shieldBubble.visible = false;
player.add(shieldBubble);

let laneIndex = 1;
let targetX = LANES[laneIndex];

// ---------- world objects ----------
const obstacles = []; // {mesh, lane}
const crystals = [];  // {mesh, lane, spin}
const powerups = [];  // {mesh, type, spin}
let spawnTimer = 0;
let crystalTimer = 1.2;
let powerTimer = 10;

// jump-over barrier and slide-under bar (stand-in shapes)
function makeBarrier(halfW) {
  const g = new THREE.Group();
  if (barrierRaw) {
    // tile the jersey-barrier model across the width (each piece ~2 m wide)
    const n = Math.max(1, Math.round(halfW)); const w = (halfW * 2) / n;
    const box = new THREE.Box3().setFromObject(barrierRaw); const sz = box.getSize(new THREE.Vector3());
    const s = w / sz.x;
    for (let i = 0; i < n; i++) {
      const c = barrierRaw.clone(true); c.scale.setScalar(s);
      c.position.set(-halfW + w * (i + 0.5) - ((box.max.x + box.min.x) / 2) * s, -box.min.y * s, -((box.max.z + box.min.z) / 2) * s);
      g.add(c);
    }
    return g;
  }
  const m = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.6, 0.5),
    new THREE.MeshStandardMaterial({ color: 0xff3d71, emissive: 0xff1f5a, emissiveIntensity: 0.9, roughness: 0.4 }));
  m.position.y = 0.3;
  g.add(m);
  return g;
}
function makeOverhead(halfW) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x3ad6ff, emissive: 0x1190d0, emissiveIntensity: 0.9, roughness: 0.4 });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.5, 0.5), mat);
  bar.position.y = 1.55;
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 0.3), mat);
  const r = l.clone();
  l.position.set(-halfW + 0.15, 0.9, 0); r.position.set(halfW - 0.15, 0.9, 0);
  g.add(bar, l, r);
  return g;
}
function addObstacle(type, lane, z, wide) {
  const halfW = wide ? 3.6 : 1.0;
  let o;
  if (type === 'low') o = makeBarrier(halfW);
  else if (type === 'high') o = makeOverhead(halfW);
  else { o = crateProto.clone(); o.rotation.y = Math.random() * Math.PI; }
  o.position.set(wide ? 0 : LANES[lane], 0, z);
  scene.add(o);
  obstacles.push({ mesh: o, lane, type, halfW: type === 'crate' ? 0.85 : halfW });
}
function obstacleHit(o) {
  const dx = Math.abs(o.mesh.position.x - player.position.x);
  const dz = Math.abs(o.mesh.position.z - player.position.z);
  if (Cues.active) return false; // cinematic moment: no crashes while the camera is doing its thing
  if (dx >= o.halfW + 0.3 || dz >= (o.type === 'crate' ? 1.35 : 0.9)) return false;
  if (o.type === 'low') return playerY < 0.75;
  if (o.type === 'high') return !(sliding > 0);
  return playerY < 1.45;
}
function spawnObstacleSet() {
  if (distance > 90 && Math.random() < 0.34) {
    const type = distance > 220 && Math.random() < 0.5 ? 'high' : 'low';
    const wide = Math.random() < 0.55;
    addObstacle(type, Math.floor(Math.random() * 3), SPAWN_Z, wide);
    return;
  }
  const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
  const count = Math.random() < 0.28 && speed > 20 ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const lane = lanes[i];
    addObstacle('crate', lane, SPAWN_Z, false);
  }
}

function spawnCrystalLine() {
  const lane = Math.floor(Math.random() * 3);
  for (let i = 0; i < 3; i++) {
    const c = crystalProto.clone();
    c.position.set(LANES[lane], 0, SPAWN_Z - i * 4);
    scene.add(c);
    crystals.push({ mesh: c, lane, spin: spinTarget(c) });
  }
}

function spawnPowerUp() {
  const types = Object.keys(POWER_TYPES);
  const type = types[Math.floor(Math.random() * types.length)];
  const lane = Math.floor(Math.random() * 3);
  const m = makePowerUp(type);
  m.position.set(LANES[lane], 0, SPAWN_Z);
  scene.add(m);
  powerups.push({ mesh: m, type, spin: spinTarget(m) });
}

// ---------- game state ----------
let state = 'start'; // start | playing | dying | dead | paused
let speed = START_SPEED;
let score = 0;
let crystalCount = 0;
let best = parseInt(localStorage.getItem('crystal-dash-best') || '0', 10) || 0;
let elapsed = 0;
let timeScale = 1;
let dieTimer = 0;
let shakeTime = 0;
let invuln = 0;
const powers = { magnet: 0, shield: false, slow: 0 };
let distance = 0;      // metres run
let zoneIdx = 0;
let lastMoveT = -9;
let playerY = 0, velY = 0, sliding = 0, jumps = 0, slides = 0;
const GRAVITY = 30, JUMP_V = 10.5;
let combo = 0, comboT = 0, nearMisses = 0, bestCombo = 0, bonusScore = 0;
const mult = () => Math.min(5, 1 + Math.floor(combo / 5));
const ZONE_LEN = 300;
// camera rigs the camera glides between as you run further
const CAM_RIGS = [
  { name: 'CHASE',    y: 5.2, z: 8.5, x: 0,    look: 1.2, fov: 62 },
  { name: 'LOW RIDE', y: 3.0, z: 6.6, x: 0,    look: 1.0, fov: 70 },
  { name: 'HIGH VIEW',y: 8.0, z: 10.5,x: 0,    look: 0.4, fov: 60 },
  { name: 'SHOULDER', y: 4.2, z: 7.6, x: 2.6,  look: 1.1, fov: 68 },
];
const ZONE_COLORS = [0x0b0620, 0x041f2b, 0x2b0a1f, 0x24180a];
const bgTarget = new THREE.Color(ZONE_COLORS[0]);
const camState = { y: 5.2, z: 8.5, x: 0, look: 1.2, fov: 62, roll: 0 };

const scoreEl = document.getElementById('score');
const crystalsEl = document.getElementById('crystals');
const bestEl = document.getElementById('best');
const startOverlay = document.getElementById('start-overlay');
const gameoverOverlay = document.getElementById('gameover-overlay');
const pauseOverlay = document.getElementById('pause-overlay');
const finalScoreEl = document.getElementById('final-score');
const newBestEl = document.getElementById('new-best');
const powerHud = document.getElementById('power-hud');
const flashEl = document.getElementById('flash');
const comboEl = document.getElementById('combo');
const popupsEl = document.getElementById('popups');
const statsEl = document.getElementById('run-stats');
const zoneEl = document.getElementById('zone');
const bannerEl = document.getElementById('banner');
bestEl.textContent = best;

function flash(color, peak) {
  flashEl.style.background = color;
  flashEl.style.transition = 'none';
  flashEl.style.opacity = String(peak);
  requestAnimationFrame(() => {
    flashEl.style.transition = 'opacity .45s ease-out';
    flashEl.style.opacity = '0';
  });
}

function popEl(el) {
  el.classList.remove('pop');
  void el.offsetWidth;
  el.classList.add('pop');
}

function updatePowerHud() {
  const chips = [];
  if (powers.magnet > 0) chips.push(`<span class="chip">Magnet <b>${powers.magnet.toFixed(0)}s</b></span>`);
  if (powers.shield) chips.push(`<span class="chip">Shield <b>on</b></span>`);
  if (powers.slow > 0) chips.push(`<span class="chip">Slow-mo <b>${powers.slow.toFixed(0)}s</b></span>`);
  powerHud.innerHTML = chips.join('');
}

function clearWorld() {
  for (const o of obstacles) scene.remove(o.mesh);
  for (const c of crystals) scene.remove(c.mesh);
  for (const p of powerups) scene.remove(p.mesh);
  obstacles.length = 0;
  crystals.length = 0;
  powerups.length = 0;
}

const songTimeEl = document.getElementById('songtime');
let practice = false;
function startGame(from) {
  practice = typeof from === 'number';
  AudioSys.init();
  AudioSys.resume();
  Music.restart();
  if (practice && Music.el) { try { Music.el.currentTime = from; } catch (e) {} }
  refillMissions(); renderMissions();
  clearWorld();
  laneIndex = 1;
  targetX = LANES[1];
  player.position.x = LANES[1];
  player.rotation.set(0, Math.PI, 0);
  player.visible = true;
  speed = START_SPEED;
  score = 0;
  distance = 0;
  playerY = 0; velY = 0; sliding = 0; jumps = 0; slides = 0;
  player.scale.y = 1;
  zoneIdx = 0;
  if (Music.zone !== 0) { Music.zone = 0; if (Music.mode === 'file' && Music.list.length > 1) Music.setTrack(0, true); Music.label(); }
  scene.background.setHex(ZONE_COLORS[0]); scene.fog.color.setHex(ZONE_COLORS[0]);
  combo = 0; comboT = 0; nearMisses = 0; bestCombo = 0;
  comboEl.textContent = 'x1';
  zoneEl.textContent = '1';
  crystalCount = 0;
  bonusScore = 0;
  elapsed = 0;
  timeScale = 1;
  invuln = 0;
  powers.magnet = 0;
  powers.shield = false;
  powers.slow = 0;
  shieldBubble.visible = false;
  spawnTimer = 0.8;
  crystalTimer = 1.4;
  powerTimer = 7;
  scoreEl.textContent = '0';
  crystalsEl.textContent = '0';
  updatePowerHud();
  state = 'playing';
  startOverlay.classList.add('hidden');
  gameoverOverlay.classList.add('hidden');
  pauseOverlay.classList.add('hidden');
  newBestEl.classList.add('hidden');
}

function endGame() {
  state = 'dead';
  Music.stop();
  const final = Math.floor(score + bonusScore + crystalCount * CRYSTAL_VALUE);
  const isBest = !practice && final > best;
  if (!practice) { best = Math.max(best, final); localStorage.setItem('crystal-dash-best', String(best)); }
  bestEl.textContent = best;
  finalScoreEl.textContent = `Score ${final}  ·  ${crystalCount} crystals  ·  ${Math.floor(distance)} m`;
  statsEl.textContent = `Jumps ${jumps}  ·  Slides ${slides}  ·  Best combo ${bestCombo}  ·  Near misses ${nearMisses}  ·  Zone ${zoneIdx + 1}`;
  newBestEl.classList.toggle('hidden', !isBest);
  refillMissionsAfterRun();
  gameoverOverlay.classList.remove('hidden');
}
function refillMissionsAfterRun() { renderMissions(); }

function startDying() {
  state = 'dying';
  Music.fade(0);
  dieTimer = 0.9;
  timeScale = 0.25;
  shakeTime = 0.6;
  AudioSys.crash();
  flash('#ff2d55', 0.55);
  emit(player.position.x, 0.9, player.position.z, 0xff7ad9, 60, 9, 7, 1.1);
  emit(player.position.x, 0.9, player.position.z, 0x9ef0ff, 40, 7, 5, 0.9);
  player.visible = false;
}

function popup(text, color) {
  const d = document.createElement('div');
  d.className = 'popup'; d.textContent = text; if (color) d.style.color = color;
  d.style.left = (40 + Math.random() * 20) + '%';
  popupsEl.appendChild(d);
  setTimeout(() => d.remove(), 1000);
}
function addCombo(n) {
  const before = mult();
  combo += n; comboT = 3.2; bestCombo = Math.max(bestCombo, combo);
  comboEl.textContent = 'x' + mult();
  popEl(comboEl);
  if (mult() > before) { popup('COMBO x' + mult(), '#ff7ad9'); AudioSys.power(); }
}
// ---------- skins (unlock with mission stars) ----------
const SKINS = [
  { id: 'cyan',    name: 'Cyan',    cost: 0,  hull: 0x18c8e8, emissive: 0x0a4a5a, glow: 0x9ef0ff },
  { id: 'magenta', name: 'Magenta', cost: 3,  hull: 0xe84fd0, emissive: 0x5a0a48, glow: 0xff9ee8 },
  { id: 'gold',    name: 'Gold',    cost: 6,  hull: 0xf2b21c, emissive: 0x5a4208, glow: 0xffe08a },
  { id: 'emerald', name: 'Emerald', cost: 10, hull: 0x2fdc7a, emissive: 0x0a5a2a, glow: 0x9effc4 },
];
const skinBox = document.getElementById('skins');
let skinId = localStorage.getItem('crystal-dash-skin') || 'cyan';
function applySkin() {
  const s = SKINS.find((x) => x.id === skinId) || SKINS[0];
  player.traverse((o) => {
    const m = o.material;
    if (!m || !m.userData) return;
    if (m.userData.skin === 'hull') { m.color.setHex(s.hull); m.emissive.setHex(s.emissive); }
    if (m.userData.skin === 'glow') m.color.setHex(s.glow);
  });
}
function renderSkins() {
  if (!SKINS.some((x) => x.id === skinId && x.cost <= stars)) skinId = 'cyan';
  skinBox.innerHTML = SKINS.map((s) => {
    const open = s.cost <= stars;
    const css = '#' + s.hull.toString(16).padStart(6, '0');
    return `<button class="skin${s.id === skinId ? ' sel' : ''}${open ? '' : ' locked'}" data-skin="${s.id}" style="--c:${css}" title="${s.name}${open ? '' : ' (needs ' + s.cost + ' stars)'}"><i></i><span>${open ? s.name : '\u2605' + s.cost}</span></button>`;
  }).join('');
  applySkin();
}
skinBox.addEventListener('click', (e) => {
  const b = e.target.closest('.skin');
  if (!b) return;
  const s = SKINS.find((x) => x.id === b.dataset.skin);
  if (s.cost > stars) return;
  skinId = s.id; localStorage.setItem('crystal-dash-skin', skinId); renderSkins();
});

// ---------- missions (saved in localStorage) ----------
const MISSION_POOL = [
  { id: 'c25',  text: 'Collect 25 crystals in one run', stat: 'crystals', target: 25 },
  { id: 'c50',  text: 'Collect 50 crystals in one run', stat: 'crystals', target: 50 },
  { id: 'd400', text: 'Run 400 m in one run', stat: 'distance', target: 400 },
  { id: 'd900', text: 'Run 900 m in one run', stat: 'distance', target: 900 },
  { id: 'j8',   text: 'Jump 8 times in one run', stat: 'jumps', target: 8 },
  { id: 's6',   text: 'Slide 6 times in one run', stat: 'slides', target: 6 },
  { id: 'n3',   text: 'Get 3 near misses in one run', stat: 'nearMisses', target: 3 },
  { id: 'cb10', text: 'Reach a 10 combo', stat: 'bestCombo', target: 10 },
  { id: 'cb20', text: 'Reach a 20 combo', stat: 'bestCombo', target: 20 },
  { id: 'z3',   text: 'Reach zone 3', stat: 'zone', target: 3 },
];
const missionsEls = [document.getElementById('missions-start'), document.getElementById('missions-over')];
const starsEls = [document.getElementById('stars-start'), document.getElementById('stars-over')];
let stars = parseInt(localStorage.getItem('crystal-dash-stars') || '0', 10) || 0;
let missions = [];
try { missions = JSON.parse(localStorage.getItem('crystal-dash-missions') || '[]'); } catch (e) { missions = []; }
function saveMissions() {
  localStorage.setItem('crystal-dash-missions', JSON.stringify(missions));
  localStorage.setItem('crystal-dash-stars', String(stars));
}
function refillMissions() {
  missions = missions.filter((m) => !m.done && MISSION_POOL.some((p) => p.id === m.id));
  while (missions.length < 3) {
    const free = MISSION_POOL.filter((p) => !missions.some((m) => m.id === p.id));
    missions.push({ id: free[Math.floor(Math.random() * free.length)].id, done: false });
  }
  saveMissions();
}
function runStat(stat) {
  return { crystals: crystalCount, distance, jumps, slides, nearMisses, bestCombo, zone: zoneIdx + 1 }[stat];
}
function renderMissions() {
  const html = missions.map((m) => {
    const p = MISSION_POOL.find((q) => q.id === m.id);
    return `<div class="mission${m.done ? ' done' : ''}">${m.done ? '&#9733;' : '&#9734;'} ${p.text}</div>`;
  }).join('');
  for (const el of missionsEls) el.innerHTML = html;
  for (const el of starsEls) el.textContent = '\u2605 ' + stars;
  if (typeof renderSkins === 'function' && skinBox) renderSkins();
}
function checkMissions() {
  for (const m of missions) {
    if (m.done) continue;
    const p = MISSION_POOL.find((q) => q.id === m.id);
    if (runStat(p.stat) >= p.target) {
      m.done = true; stars += 1; bonusScore += 100;
      saveMissions();
      popup('MISSION DONE +100', '#8aff9e'); AudioSys.power(); flash('#8aff9e', 0.2);
    }
  }
}
refillMissions(); renderMissions(); renderSkins();

function onZoneChange() {
  Music.setZone(zoneIdx);
  zoneEl.textContent = String(zoneIdx + 1);
  const rig = CAM_RIGS[zoneIdx % CAM_RIGS.length];
  showBanner('ZONE ' + (zoneIdx + 1), rig.name + ' CAM');
  AudioSys.power();
  flash('#c084fc', 0.25);
}
function showBanner(t, sub) {
  bannerEl.innerHTML = t + '<small>' + sub + '</small>';
  bannerEl.classList.remove('show'); void bannerEl.offsetWidth; bannerEl.classList.add('show');
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  Music.stop();
  pauseOverlay.classList.remove('hidden');
}
function resumeGame() {
  if (state !== 'paused') return;
  AudioSys.resume();
  Music.start();
  state = 'playing';
  pauseOverlay.classList.add('hidden');
  clock.getDelta(); // drop the paused time
}

document.getElementById('start-btn').addEventListener('click', () => startGame());
document.getElementById('restart-btn').addEventListener('click', () => startGame());
document.getElementById('prac1').addEventListener('click', () => startGame(50));
document.getElementById('prac2').addEventListener('click', () => startGame(129));
document.getElementById('resume-btn').addEventListener('click', resumeGame);
document.getElementById('pause-btn').addEventListener('click', () => {
  if (state === 'playing') pauseGame();
  else if (state === 'paused') resumeGame();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame();
});

// ---------- input ----------
function jump() {
  if (state !== 'playing' || playerY > 0.05) return;
  velY = JUMP_V; sliding = 0; jumps += 1;
  AudioSys.whoosh();
  emit(player.position.x, 0.1, player.position.z, 0x9ef0ff, 12, 3, 2, 0.4);
}
function slide() {
  if (state !== 'playing') return;
  if (playerY > 0.05) { velY = -16; }
  sliding = 0.65; slides += 1;
  AudioSys.whoosh();
}
function move(dir) {
  if (state !== 'playing') return;
  const next = Math.min(2, Math.max(0, laneIndex + dir));
  if (next !== laneIndex) {
    laneIndex = next;
    targetX = LANES[laneIndex];
    AudioSys.whoosh();
    lastMoveT = elapsed;
  }
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move(-1);
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move(1);
  if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || (e.key === ' ' && state === 'playing')) { jump(); e.preventDefault(); }
  if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { slide(); e.preventDefault(); }
  if (e.key === 'm' || e.key === 'M') { AudioSys.init(); setMuted(!AudioSys.muted); }
  if (e.key === 'p' || e.key === 'P') { if (state === 'playing') pauseGame(); else resumeGame(); }
  if ((e.key === ' ' || e.key === 'Enter') && (state === 'start' || state === 'dead')) startGame();
  else if ((e.key === ' ' || e.key === 'Enter') && state === 'paused') resumeGame();
});

// touch: swipe to move, or quick tap on left/right half
let touchX = null, touchY = null, touchT = 0;
canvas.addEventListener('touchstart', (e) => {
  touchX = e.touches[0].clientX;
  touchY = e.touches[0].clientY;
  touchT = performance.now();
}, { passive: true });
canvas.addEventListener('touchend', (e) => {
  if (touchX === null) return;
  const dx = e.changedTouches[0].clientX - touchX;
  const dy = e.changedTouches[0].clientY - touchY;
  const dt = performance.now() - touchT;
  if (Math.abs(dx) > 24 && Math.abs(dx) > Math.abs(dy)) {
    move(dx > 0 ? 1 : -1);
  } else if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx)) {
    if (dy < 0) jump(); else slide();
  } else if (dt < 250 && Math.abs(dx) < 12 && Math.abs(dy) < 12 && state === 'playing') {
    move(touchX > window.innerWidth / 2 ? 1 : -1);
  }
  touchX = null;
}, { passive: true });

startOverlay.addEventListener('touchend', (e) => { if (!e.target.closest('button, input, label, .skin, .music-row, #skins, #missions, .mission, .missions-box')) startGame(); });
gameoverOverlay.addEventListener('touchend', (e) => { if (!e.target.closest('button, input, label, .skin, .music-row, #skins, #missions, .mission, .missions-box')) startGame(); });
pauseOverlay.addEventListener('touchend', (e) => { if (!e.target.closest('button, input, label, .skin, .music-row, #skins, #missions, .mission, .missions-box')) resumeGame(); });

// ---------- collision ----------
function hit(a, b, w, d) {
  return Math.abs(a.x - b.x) < w && Math.abs(a.z - b.z) < d;
}

// ---------- main loop ----------
const WHITE = new THREE.Color(0xffffff);

// ---------- song cues: cinematic moments tied to the song's play position ----------
// EDIT HERE. t = seconds into the song, dur = seconds, fx = effect name (see CUE_FX below).
const CUES = [
  { t: 57,  dur: 6, fx: 'driftSwoop' },  // 0:57, 6 s (real time, same as the song): camera swoops sideways, ship drifts, light flash
  { t: 136, dur: 6, fx: 'slowOrbit' },   // 2:16, 6 s (real time, same as the song): slow-motion, camera orbits the ship
];
// Cues only run when a loaded/saved song's name matches this (so other songs don't get cues at random times).
// Set to /./ to run cues on any loaded song.
const CUE_SONG_MATCH = /eternal|on.?my.?way/i;
const CUE_SONG_LEN = 199.1; // Eternal's length in seconds: a saved copy of the same song with a different filename still gets the cues
const CUE_LEAD = 6.5; // seconds before a cue where no new obstacles spawn, so the track is clear during the cue
const Cues = {
  now: -1, active: null, p: 0, quiet: false, timeMul: 1, fired: 0,
  songTime() {
    if (state !== 'playing' || Music.mode !== 'file' || !Music.el || !Music.playing || !(CUE_SONG_MATCH.test(Music.name || '') || Math.abs((Music.el.duration || 0) - CUE_SONG_LEN) < 3)) return -1;
    return Music.el.currentTime;
  },
  update() {
    const t = this.songTime(); this.now = t; this.active = null; this.quiet = false; this.timeMul = 1;
    if (t < 0) return;
    for (const c of CUES) {
      if (t >= c.t - CUE_LEAD && t < c.t + c.dur) this.quiet = true;
      if (t >= c.t && t < c.t + c.dur) { this.active = c; this.p = (t - c.t) / c.dur; }
    }
    if (this.active) { if (this.active !== this.last) this.fired++; this.timeMul = CUE_FX[this.active.fx].slow || 1; }
    this.last = this.active;
  },
};
const easeIO = (x) => x * x * (3 - 2 * x);
// eases in over the first 15% of a cue, holds at full strength, eases out over the last 15%, so the whole duration is felt
const hold = (p) => easeIO(Math.min(1, p / 0.15, (1 - p) / 0.15));
const CUE_FX = {
  // camera swoops out to the side and low, ship rolls into a drift, light flash at the peak
  driftSwoop: {
    slow: 1,
    cam(p, cam, tgt) {
      const s = hold(p);
      cam.x += s * 6.5 + Math.sin(p * Math.PI * 2) * 1.5 * s; cam.y -= s * 1.6; cam.z -= s * 1.5;
      camera.fov += s * 12; camera.updateProjectionMatrix();
      return 0.35 * s; // extra camera roll
    },
    ship(p) { const s = hold(p); player.rotation.z += Math.sin(4 * Math.PI * p) * 0.5 * s; player.rotation.y += s * 0.5; emit(player.position.x, 0.2, player.position.z + 1.3, 0x9ef0ff, 3, 2, 1, 0.5); },
    light(p) { return Math.pow(Math.sin(2 * Math.PI * p), 2) * 1.2 * hold(p); },
  },
  // time slows, the camera makes a full smooth orbit around the ship
  slowOrbit: {
    slow: 0.45,
    cam(p, cam, tgt) {
      const a = easeIO(p) * Math.PI * 2, s = hold(p);
      const dx = cam.x - tgt.x, dz = cam.z - tgt.z;
      cam.x = tgt.x + dx * Math.cos(a) + dz * Math.sin(a);
      cam.z = tgt.z - dx * Math.sin(a) + dz * Math.cos(a);
      cam.y += s * 0.8;
      camera.fov += s * 8; camera.updateProjectionMatrix();
      return 0;
    },
    ship(p) { player.rotation.y += hold(p) * 0.3; },
    light(p) { return hold(p) * 0.5; },
  },
};
const clock = new THREE.Clock();

function tick() {
  requestAnimationFrame(tick);
  const rawDt = Math.min(clock.getDelta(), 0.05);
  Music.update(rawDt);
  Cues.update();
  if (state === 'playing' && Music.mode === 'file' && Music.el) { const t = Math.floor(Music.el.currentTime || 0); const txt = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); if (songTimeEl.textContent !== txt) songTimeEl.textContent = txt; }
  const dt = rawDt * timeScale * Cues.timeMul;
  adaptQuality(rawDt);
  hemi.intensity = 1.15 + Music.pulse * 0.7 + (Cues.active ? CUE_FX[Cues.active.fx].light(Cues.p) : 0);
  if (Music.pulse > 0.02 || pillarGlow.userData.hot) { pillarGlow.color.setHex(0xc084fc).lerp(WHITE, Music.pulse * 0.8); pillarGlow.userData.hot = Music.pulse > 0.02; }
  if (Music.beatNow && state === 'playing') {
    if (Music.beats % 8 === 0) spawnCrystalLine();
    emit(player.position.x, 0.4, player.position.z - 3, 0xc084fc, 6, 5, 3, 0.6);
  }

  if (state === 'playing' || state === 'dying') {
    elapsed += dt;
    if (state === 'playing') {
      speed = Math.min(MAX_SPEED, speed + SPEED_RAMP * dt);
      score += rawDt * speed;
      distance += dt * speed;
      const zi = Math.floor(distance / ZONE_LEN);
      if (zi !== zoneIdx) { zoneIdx = zi; onZoneChange(); }
      scoreEl.textContent = Math.floor(score + bonusScore + crystalCount * CRYSTAL_VALUE);

      // power-up timers tick in real time
      if (powers.magnet > 0) powers.magnet = Math.max(0, powers.magnet - rawDt);
      if (powers.slow > 0) {
        powers.slow = Math.max(0, powers.slow - rawDt);
        timeScale = powers.slow > 0 ? 0.45 : 1;
      }
      if (invuln > 0) {
        invuln = Math.max(0, invuln - rawDt);
        player.visible = Math.floor(invuln * 10) % 2 === 0;
        if (invuln === 0) player.visible = true;
      }
      updatePowerHud();
      checkMissions();
      if (combo > 0) {
        comboT -= rawDt;
        if (comboT <= 0) { combo = 0; comboEl.textContent = 'x1'; }
      }

      // player lane movement with tilt
      player.position.x += (targetX - player.position.x) * Math.min(1, dt * 10);
      player.rotation.z = (targetX - player.position.x) * -0.25;
      if (playerY > 0 || velY > 0) {
        velY -= GRAVITY * dt; playerY += velY * dt;
        if (playerY <= 0) { playerY = 0; velY = 0; emit(player.position.x, 0.1, player.position.z, 0x9ef0ff, 10, 3, 1, 0.4); }
      }
      if (sliding > 0) sliding = Math.max(0, sliding - dt);
      player.scale.y += ((sliding > 0 ? 0.5 : 1) - player.scale.y) * Math.min(1, dt * 22);
      player.position.y = playerY + (playerY === 0 ? Math.sin(elapsed * 6) * 0.05 : 0);
      player.rotation.x = playerY > 0 ? Math.max(-0.35, Math.min(0.35, -velY * 0.03)) : 0;

      // engine trail
      emit(player.position.x - 0.9, 0.45, player.position.z + 1.2, 0xff7ad9, 1, 0.6, 0.4, 0.35);
      emit(player.position.x + 0.9, 0.45, player.position.z + 1.2, 0x9ef0ff, 1, 0.6, 0.4, 0.35);

      // spawn
      spawnTimer -= dt;
      if (spawnTimer <= 0 && Cues.quiet) spawnTimer = 0.3;
      else if (spawnTimer <= 0) {
        spawnObstacleSet();
        spawnTimer = Math.max(0.55, 1.5 - (speed - START_SPEED) * 0.035) * (0.85 + Math.random() * 0.4);
      }
      crystalTimer -= dt;
      if (crystalTimer <= 0) {
        spawnCrystalLine();
        crystalTimer = 2.2 + Math.random() * 2.4;
      }
      powerTimer -= dt;
      if (powerTimer <= 0) {
        spawnPowerUp();
        powerTimer = POWER_MIN_GAP + Math.random() * (POWER_MAX_GAP - POWER_MIN_GAP);
      }
    } else {
      // dying: count down, then show the game-over screen
      dieTimer -= rawDt;
      if (dieTimer <= 0) {
        timeScale = 1;
        endGame();
      }
    }

    // move world
    const dz = speed * dt * (1 + Music.energy * 0.14);
    roadTex.offset.y -= dz * 0.0312;
    for (const p of pillars) {
      p.position.z += dz;
      if (p.position.z > DESPAWN_Z) p.position.z -= 24 * 12;
    }
    for (const d of decor) { d.mesh.position.z += dz; if (d.mesh.position.z > DESPAWN_Z) d.mesh.position.z -= d.wrap; }
    // speed streaks: visible only near top speed
    const streakAlpha = Math.max(0, (speed - 20) / (MAX_SPEED - 20)) * 0.7;
    for (const s of streaks) {
      s.material.opacity = streakAlpha;
      s.position.z += dz * 2.2;
      if (s.position.z > DESPAWN_Z) {
        s.position.z = SPAWN_Z - Math.random() * 20;
        s.position.x = (Math.random() < 0.5 ? -1 : 1) * (4.5 + Math.random() * 7);
        s.position.y = 0.5 + Math.random() * 5;
      }
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
      const o = obstacles[i];
      o.mesh.position.z += dz;
      if (state === 'playing' && !o.passed && o.mesh.position.z > -1.5) {
        o.minDx = Math.min(o.minDx ?? 9, Math.abs(o.mesh.position.x - player.position.x));
      }
      if (state === 'playing' && !o.passed && o.mesh.position.z > 1.4) {
        o.passed = true;
        if (o.type !== 'crate') {
          const lbl = o.type === 'low' ? 'CLEAN JUMP' : 'SLIDE UNDER';
          bonusScore += 15; addCombo(1); popup(lbl + ' +15', '#6ee7ff');
        } else if (o.minDx < 1.9 && elapsed - lastMoveT < 0.7) {
          nearMisses += 1; bonusScore += 20;
          addCombo(2);
          popup('NEAR MISS +20', '#ffd166'); AudioSys.pickup();
        }
      }
      if (o.mesh.position.z > DESPAWN_Z) {
        scene.remove(o.mesh);
        obstacles.splice(i, 1);
        continue;
      }
      if (state === 'playing' && invuln <= 0 && obstacleHit(o)) {
        if (powers.shield) {
          powers.shield = false;
          shieldBubble.visible = false;
          invuln = 1.5;
          AudioSys.shieldBreak();
          flash('#8aff9e', 0.35);
          shakeTime = 0.35;
          emit(o.mesh.position.x, 1, o.mesh.position.z, 0x8aff9e, 40, 8, 6, 0.9);
          emit(o.mesh.position.x, 1, o.mesh.position.z, 0x9a6226, 30, 7, 5, 0.9);
          scene.remove(o.mesh);
          obstacles.splice(i, 1);
          updatePowerHud();
        } else {
          startDying();
        }
      }
    }

    for (let i = crystals.length - 1; i >= 0; i--) {
      const c = crystals[i];
      c.mesh.position.z += dz;
      c.spin.rotation.y += dt * 3;
      // magnet pull
      if (powers.magnet > 0 && state === 'playing') {
        const dxp = player.position.x - c.mesh.position.x;
        const dzp = player.position.z - c.mesh.position.z;
        const dist = Math.hypot(dxp, dzp);
        if (dist < 15) {
          c.mesh.position.x += dxp * Math.min(1, dt * 8);
          c.mesh.position.z += dzp * Math.min(1, dt * 8);
        }
      }
      if (c.mesh.position.z > DESPAWN_Z) {
        scene.remove(c.mesh);
        crystals.splice(i, 1);
        continue;
      }
      if (state === 'playing' && hit(c.mesh.position, player.position, 1.0, 1.0)) {
        emit(c.mesh.position.x, 1, c.mesh.position.z, 0xd9a6ff, 18, 4, 4, 0.6);
        scene.remove(c.mesh);
        crystals.splice(i, 1);
        crystalCount += 1;
        bonusScore += CRYSTAL_VALUE * (mult() - 1);
        addCombo(1);
        crystalsEl.textContent = crystalCount;
        popEl(crystalsEl);
        AudioSys.pickup();
      }
    }

    for (let i = powerups.length - 1; i >= 0; i--) {
      const p = powerups[i];
      p.mesh.position.z += dz;
      p.spin.rotation.y += dt * 2.5;
      p.mesh.children[0].rotation.x = Math.PI / 2 + Math.sin(elapsed * 2 + i) * 0.2;
      if (p.mesh.position.z > DESPAWN_Z) {
        scene.remove(p.mesh);
        powerups.splice(i, 1);
        continue;
      }
      if (state === 'playing' && hit(p.mesh.position, player.position, 1.2, 1.2)) {
        const spec = POWER_TYPES[p.type];
        if (p.type === 'magnet') powers.magnet = spec.dur;
        if (p.type === 'slow') { powers.slow = spec.dur; timeScale = 0.45; }
        if (p.type === 'shield') { powers.shield = true; shieldBubble.visible = true; }
        emit(p.mesh.position.x, 1, p.mesh.position.z, spec.color, 30, 5, 5, 0.8);
        flash('#' + new THREE.Color(spec.color).getHexString(), 0.18);
        scene.remove(p.mesh);
        powerups.splice(i, 1);
        updatePowerHud();
        AudioSys.power();
      }
    }

    updateParticles(dt);

    // camera: speed shake + crash shake
    const speedShake = (speed - START_SPEED) / (MAX_SPEED - START_SPEED);
    let sx = (Math.random() - 0.5) * 0.06 * speedShake;
    let sy = 0;
    if (shakeTime > 0) {
      shakeTime -= rawDt;
      sx += (Math.random() - 0.5) * 0.5;
      sy += (Math.random() - 0.5) * 0.4;
    }
    bgTarget.setHex(ZONE_COLORS[zoneIdx % ZONE_COLORS.length]);
    scene.background.lerp(bgTarget, Math.min(1, rawDt * 1.2));
    scene.fog.color.copy(scene.background);
    const rig = CAM_RIGS[zoneIdx % CAM_RIGS.length];
    const k = Math.min(1, rawDt * 1.6);
    const sp = (speed - START_SPEED) / (MAX_SPEED - START_SPEED);
    camState.y += (rig.y - sp * 0.5 - camState.y) * k;
    camState.z += (rig.z + sp * 1.2 - camState.z) * k;
    camState.x += (rig.x - camState.x) * k;
    camState.look += (rig.look - camState.look) * k;
    camState.fov += (rig.fov + sp * 12 - camState.fov) * k;
    const lean = targetX - player.position.x;
    camState.roll += (-lean * 0.035 - camState.roll) * Math.min(1, rawDt * 6);
    const wantFov = camState.fov + Music.pulse * 2.5;
    if (Math.abs(camera.fov - wantFov) > 0.05) { camera.fov = wantFov; camera.updateProjectionMatrix(); }
    camera.position.x = sx + camState.x + player.position.x * 0.22;
    camera.position.y = camState.y + sy;
    camera.position.z = camState.z;
    camera.lookAt(camState.x * 0.3 + player.position.x * 0.4, camState.look, -8 - sp * 6);
    camera.rotateZ(camState.roll);
    player.rotation.y = Math.PI; // reset each frame so cue ship effects never leave a leftover turn
    if (Cues.active) {
      const fx = CUE_FX[Cues.active.fx], tgt = new THREE.Vector3(player.position.x, 1.0, player.position.z - 2);
      const extraRoll = fx.cam(Cues.p, camera.position, tgt);
      camera.lookAt(tgt); camera.rotateZ(extraRoll);
      fx.ship(Cues.p);
    }
  } else if (state !== 'paused') {
    roadTex.offset.y -= rawDt * 0.35;
    player.rotation.y += rawDt * 0.4;
    updateParticles(rawDt);
  }

  renderer.render(scene, camera);
}
tick();

// test hook (read-only state + zone jump for automated tests)
window.__cd = {
  get state() { return state; }, get score() { return score; }, get distance() { return distance; },
  get zone() { return zoneIdx; }, get speed() { return speed; }, get fov() { return camera.fov; },
  get camY() { return camera.position.y; }, get camX() { return camera.position.x; },
  get combo() { return combo; }, get near() { return nearMisses; }, get bonus() { return bonusScore; }, get mult() { return mult(); },
  get bg() { return scene.background.getHexString(); },
  jumpTo(d) { distance = d; },
  dropCrystals(n) { for (let i = 0; i < n; i++) { const c = crystalProto.clone(); c.position.set(player.position.x, 0, -0.3 - i * 0.05); scene.add(c); crystals.push({ mesh: c, lane: laneIndex, spin: spinTarget(c) }); } },
  dropObstacle(lane, z) { addObstacle('crate', lane, z, false); },
  clearObstacles() { for (const o of obstacles) scene.remove(o.mesh); obstacles.length = 0; spawnTimer = 99; },
  get lane() { return laneIndex; },
  get cue() { return { now: Cues.now, active: Cues.active ? Cues.active.fx : null, p: Cues.p, quiet: Cues.quiet, fired: Cues.fired }; },
  musicDbg() { const e = Music.el; return e ? { src: e.src, t: e.currentTime, d: e.duration, paused: e.paused, err: e.error && e.error.code, rs: e.readyState } : null; },
  setSongTime(t) { if (Music.el) Music.el.currentTime = t; },
  get music() { return { mode: Music.mode, on: Music.on, playing: Music.playing, beats: Music.beats, energy: Music.energy, pulse: Music.pulse, name: Music.name || '', zone: Music.zone, idx: Music.idx, tracks: Music.list.length, saved: !!Music.saved, ctx: AudioSys.ctx && AudioSys.ctx.state }; },
  obstacles() { return obstacles.map((o) => ({ type: o.type, x: o.mesh.position.x, z: o.mesh.position.z, halfW: o.halfW })); },
  crystalsAhead() { return crystals.map((c) => ({ x: c.mesh.position.x, z: c.mesh.position.z })); },
  get px() { return player.position.x; },
  get skin() { return skinId; }, giveStars(n) { stars += n; saveMissions(); renderMissions(); },
  get stars() { return stars; }, get missions() { return missions; }, forceMission() { const m = missions.find((x) => !x.done); const p = MISSION_POOL.find((q) => q.id === m.id); if (p.stat === 'distance') distance = p.target + 1; else if (p.stat === 'zone') distance = (p.target - 1) * ZONE_LEN + 1; else if (p.stat === 'crystals') crystalCount = p.target; else if (p.stat === 'jumps') jumps = p.target; else if (p.stat === 'slides') slides = p.target; else if (p.stat === 'nearMisses') nearMisses = p.target; else bestCombo = p.target; },
  get playerY() { return playerY; }, get sliding() { return sliding > 0; }, get jumps() { return jumps; }, get slides() { return slides; },
  dropType(type, lane, z, wide) { addObstacle(type, lane, z, !!wide); },
  jump() { jump(); }, slide() { slide(); },
};
