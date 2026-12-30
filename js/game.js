// =====================================================================
//  THROTTLE TO PRODUCT: an interactive résumé platformer.
//  Plain canvas + vanilla JS. No dependencies. Content in data.js.
// =====================================================================
(() => {
"use strict";

// ---------------------------------------------------------------- setup
const canvas = document.getElementById("game");
// no `desynchronized` here: it skips vsync and tears the picture on Android
let ctx = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
let W = 0, H = 0, VW = 0, VH = 0, ZOOM = 1, DPR = 1, DPR_CAP = 2, HQ = true, HS = 1, SMALL = false;
const FX = { rays: 1, mtn: 1, mid: 1, bg: 1, ground: 1, things: 1, hud: 1, grade: 1, grain: 1, shadows: 1, strata: 1, grass: 1, outline: 1, haze: 1, clouds: 1, vignette: 1 };
const store = { get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
let CALM = store.get("ttp-calm", null); if (CALM === null) CALM = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.floor(W * DPR); canvas.height = Math.floor(H * DPR);
  // size the element from the pixels it really has, so nothing is resampled on 2.6x-style screens
  canvas.style.width = canvas.width / DPR + "px"; canvas.style.height = canvas.height / DPR + "px";
  SMALL = H < 520;   // phone held sideways: world text is drawn larger
  ZOOM = Math.max(H < 520 ? 0.58 : 0.7, Math.min(1.35, H / 780));
  HS = Math.max(0.8, Math.min(1, H / 700, W / 1000));   // HUD scale for small screens
  VW = W / ZOOM; VH = H / ZOOM;
}
window.addEventListener("resize", resize);
resize();

const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const D = GAME_DATA;
const ERAS = ["biker", "student", "dev", "pm"];
const INK = "#0b0b14";

// offscreen canvases: sprite gets drawn once, then stamped with an ink outline (comic look)
const SPR = 300, SPR_OX = 150, SPR_OY = 250;
let SPR_RES = 2;
function mkCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
const sprC = mkCanvas(SPR * SPR_RES, SPR * SPR_RES), sprX = sprC.getContext("2d");
const silC = mkCanvas(SPR * SPR_RES, SPR * SPR_RES), silX = silC.getContext("2d");
function setSpriteRes(r) { if (SPR_RES === r) return; SPR_RES = r; sprC.width = sprC.height = silC.width = silC.height = SPR * r; }
// ---------------------------------------------------------------- quality tiers
// 3: retina + every effect · 2: 1x, everything but grain · 1: 1x, lean · 0: 1x, minimal.
// Never below 1x: a stretched canvas blurs every word on the signboards.
// Picked by measuring real frame times (title screen included), remembered per browser.
let TIER = 2, OUTLINE8 = true;
function applyTier(t) {
  TIER = Math.max(0, Math.min(3, t)); store.set("ttp-tier2", TIER);
  // phones and tablets have dense screens: 1x there is visibly blocky, so never go that low
  const coarse = !!(window.matchMedia && window.matchMedia("(pointer: coarse)").matches);
  DPR_CAP = coarse ? [1.5, 2, 3, 3][TIER] : TIER >= 3 ? 2 : 1; HQ = TIER >= 2; OUTLINE8 = TIER >= 2;
  Object.assign(FX, { grade: +(TIER >= 2), grain: +(TIER >= 3), shadows: +(TIER >= 2), strata: +(TIER >= 2), vignette: +(TIER >= 2), haze: +(TIER >= 2), grass: 1, outline: 1, clouds: 1 });
  setSpriteRes(TIER >= 3 || (coarse && TIER >= 1) ? 2 : 1);
  resize();
}
function drawOutlined(x, y, angle, alpha, fn, ink = 3) {
  sprX.setTransform(1, 0, 0, 1, 0, 0); sprX.clearRect(0, 0, sprC.width, sprC.height);
  sprX.setTransform(SPR_RES, 0, 0, SPR_RES, 0, 0); sprX.translate(SPR_OX, SPR_OY); sprX.rotate(angle);
  const main = ctx; ctx = sprX; try { fn(); } finally { ctx = main; }
  silX.setTransform(1, 0, 0, 1, 0, 0); silX.globalCompositeOperation = "source-over";
  silX.clearRect(0, 0, silC.width, silC.height); silX.drawImage(sprC, 0, 0);
  silX.globalCompositeOperation = "source-in"; silX.fillStyle = INK; silX.fillRect(0, 0, silC.width, silC.height);
  silX.globalCompositeOperation = "source-over";
  ctx.save(); ctx.globalAlpha = alpha;
  const ox = x - SPR_OX, oy = y - SPR_OY;
  if (FX.outline) for (const [dx, dy] of OUTLINE8 ? [[-ink, 0], [ink, 0], [0, -ink], [0, ink], [-ink * .7, -ink * .7], [ink * .7, ink * .7], [-ink * .7, ink * .7], [ink * .7, -ink * .7]] : [[-ink, 0], [ink, 0], [0, -ink], [0, ink]])
    ctx.drawImage(silC, ox + dx, oy + dy, SPR, SPR);
  ctx.drawImage(sprC, ox, oy, SPR, SPR);
  ctx.restore();
}
const PIT = Infinity;

// physics
const GRAV = 2300, JUMP_V = 980, ACCEL = 850, BRAKE = 1500, MAXV = 350, MAXV_CAF = 520;

// ---------------------------------------------------------------- helpers
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

function hexToRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function toRGB(c) { return c[0] === "#" ? hexToRgb(c) : c.match(/\d+/g).slice(0, 3).map(Number); }
function mix2(a, b, t, alpha = 1) { const A = toRGB(a), B = toRGB(b); return `rgba(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))},${alpha})`; }
function mixColor(a, b, t) {
  const A = hexToRgb(a), B = hexToRgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
}
function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function wrapText(text, maxW) {
  const words = text.split(" "); const out = []; let line = "";
  for (const w of words) {
    const t = line ? line + " " + w : w;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

// ---------------------------------------------------------------- world build
const W_ = {
  chapters: [], terrain: [], boards: [], blocks: [], plats: [], enemies: [], props: [],
  pickups: [], parcels: [], parts: [], npcs: [], signs: [], checkpoints: [], dogsZone: null, autopilot: null, boss: null, endX: 0, flagX: 0,
};

function groundY(x) {
  const T = W_.terrain;
  for (let i = 0; i < T.length; i++) {
    const f = T[i];
    if (x >= f.x0 && x < f.x1) {
      const t = (x - f.x0) / (f.x1 - f.x0);
      if (f.t === "pit") return PIT;
      if (f.t === "hill") return -f.h * Math.sin(Math.PI * t);
      if (f.t === "ramp") return -f.h * t * t;
    }
  }
  return 0;
}
function slopeAt(x) {
  const a = groundY(x - 3), b = groundY(x + 3);
  if (a === PIT || b === PIT) return 0;
  return (b - a) / 6;
}

function buildWorld() {
  let cx = 0;
  D.chapters.forEach((c, idx) => {
    const ch = Object.assign({}, c, { x: cx, idx });
    W_.chapters.push(ch);
    (c.terrain || []).forEach(f => W_.terrain.push({ t: f.t, x0: cx + f.dx, x1: cx + f.dx + f.w, h: f.h || 0, skin: f.skin }));
    cx += c.len;
  });
  W_.endX = cx;

  W_.chapters.forEach(ch => {
    const X = (dx) => ch.x + dx;
    W_.checkpoints.push(ch.x + 80);
    W_.signs.push({ x: X(130), ch });
    (ch.boards || []).forEach(b => W_.boards.push({ x: X(b.dx), title: b.title, lines: b.lines, touch: b.touch, pin: !!b.pin, pop: 0, ch }));
    (ch.blocks || []).forEach(b => {
      const x = X(b.dx), top = groundY(x + 24) - b.up - 48;
      W_.blocks.push({ ch: ch.key, x, y: top, w: 48, h: 48, title: b.title, lines: b.lines, hit: false, bump: 0, cardT: 0 });
    });
    (ch.plats || []).forEach(p => {
      const x = X(p.dx), top = groundY(x + p.w / 2) - p.up;
      W_.plats.push({ x, y: top, w: p.w, h: 22, baseX: x, range: p.move || 0, phase: rnd(x) * 6 });
      for (let k = 0; k < 3; k++) W_.pickups.push(makePickup(x + p.w * (0.2 + 0.3 * k), top - 40, "coin", ch.era));
    });
    (ch.enemies || []).forEach((e, k) => {
      const x = X(e.dx);
      if (e.t === "bug") W_.enemies.push({ t: "bug", x, base: x, range: e.range || 100, dir: k % 2 ? 1 : -1, dead: 0, y: 0 });
      if (e.t === "cone") W_.enemies.push({ t: "cone", x, y: groundY(x), dead: 0, vx: 0, vy: 0, rot: 0 });
      if (e.t === "meeting") W_.enemies.push({ t: "meeting", x, y: groundY(x) - 800, vy: 0, state: "idle", dead: 0, label: D.meetings[k % D.meetings.length] });
    });
    (ch.props || []).forEach(p => {
      const prop = Object.assign({}, p, { x: X(p.dx) });
      W_.props.push(prop);
      if (p.t === "flag") W_.flagX = prop.x;
    });
    (ch.parcels || []).forEach(p => {
      const x = X(p.dx);
      W_.parcels.push({ x, y: groundY(x) - p.up, got: false });
    });
    (D.parts || []).filter(pt => pt.ch === ch.key).forEach(pt => {
      const x = X(pt.dx);
      const gy = groundY(x) === PIT ? 0 : groundY(x);
      W_.parts.push({ ch: ch.key, x, y: gy - pt.up, id: pt.id, color: pt.color, got: false });
    });
    (D.npcs || []).filter(n => n.ch === ch.key).forEach(n => W_.npcs.push(Object.assign({}, n, { x: X(n.dx), say: "", sayT: 0, idx: 0, met: false })));
    if (ch.dogs) W_.dogsZone = { from: X(ch.dogs.from), to: X(ch.dogs.to) };
    if (ch.autopilot) W_.autopilot = { from: X(ch.autopilot.from), to: X(ch.autopilot.to), announced: false };
    if (ch.boss) {
      W_.boss = {
        arena: X(ch.boss.arena), gate: X(ch.boss.gate), spawn: X(ch.boss.spawn),
        x: X(ch.boss.spawn), y: 0, vx: 0, vy: 0, hp: 3, active: false, dead: false, deadT: 0,
        inv: 0, hopT: 1.5, throwT: 2, say: "Quick question…", sayT: 3, grounded: true,
      };
      W_.checkpoints.push(X(ch.boss.arena) - 60);
    }
  });
  W_.checkpoints.sort((a, b) => a - b);

  // scattered pickups
  let i = 0;
  for (let x = 480; x < W_.endX - 1200; x += 390, i++) {
    if (nearHazard(x)) continue;
    if (W_.boss && x > W_.boss.arena - 100 && x < W_.boss.gate + 50) continue;
    const ch = chapterAt(x);
    const type = i % 11 === 6 ? "magnet" : i % 5 === 2 ? "coffee" : (ch.era === "pm" || (ch.era !== "biker" && i % 2 === 0) ? "word" : "coin");
    const underBoard = W_.boards.some(b => x > b.x - 40 && x < b.x + 400);
    const up = i % 3 === 1 && !underBoard ? 195 : 48;
    const gy = groundY(x);
    W_.pickups.push(makePickup(x, gy - up, type, ch.era));
  }
  W_.blocksTotal = W_.blocks.length;
}
function nearHazard(x) {
  return W_.terrain.some(f => (f.t === "pit" && x > f.x0 - 120 && x < f.x1 + 80) || (f.t === "ramp" && x > f.x1 - 60 && x < f.x1 + 30));
}
function makePickup(x, y, type, era) {
  const words = D.words[era] || D.words.dev;
  return { x, y, type, text: type === "word" ? pick(words) : "", got: false, t: Math.random() * 6 };
}
function chapterAt(x) {
  let c = W_.chapters[0];
  for (const ch of W_.chapters) if (x >= ch.x) c = ch;
  return c;
}
buildWorld();

// ---------------------------------------------------------------- state
const S = {
  mode: "title", t: 0, camX: 0, camY: -VH * 0.66, flash: 0, shake: 0,
  banners: [], toast: null, floats: [], particles: [], projectiles: [], pows: [], confetti: [], ach: {}, achQueue: [], typed: "", honks: 0, flips: 0, hitstop: 0, playT: 0, rec: [], ghost: null, showGhost: true, talked: 0, pad: false,
  stats: { xp: 0, blocks: 0, bugs: 0, meetings: 0, coffee: 0, busted: 0, start: 0 },
  bustedT: 0, endT: 0, hintT: 12, era: "biker", chapterKey: "garage", muted: store.get("ttp-sound", false) !== true,
  checkpoint: 80, lastSafeX: 80,
};
const P = {
  x: 120, y: 0, vx: 0, vy: 0, grounded: true, surf: null, angle: 0, wheel: 0,
  cover: 100, inv: 0, caf: 0, jumpBuf: 0, jumpHeld: false, cut: false, honkT: 0, prevY: 0, flip: 0, flipping: false, combo: 0, coyote: 0, airJumps: 1, mag: 0,
};

// ---------------------------------------------------------------- input
const keys = {};
window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (e.target && e.target.tagName === "INPUT") { if (k === "enter" && S.mode === "title") { e.preventDefault(); startGame(); } return; }
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "tab"].includes(k)) e.preventDefault();
  if (k === "s" && S.mode !== "play") return;
  if (keys[k]) return;
  keys[k] = true;
  if (S.mode === "title" && (k === "enter" || k === " ")) { startGame(); return; }
  if (S.mode === "play") {
    if (k === " " || k === "arrowup" || k === "w") jumpPress();
    if (k === "h") honk();
    if (k === "e") talk();
    if (k === "g" && S.ghost) { S.showGhost = !S.showGhost; toast(S.showGhost ? "Ghost on" : "Ghost off"); }
    if (k === "arrowdown" || k === "s") flipPress();
    S.konami = ((S.konami || "") + "|" + k).split("|").slice(-10).join("|");
    if (S.konami === "arrowup|arrowup|arrowdown|arrowdown|arrowleft|arrowright|arrowleft|arrowright|b|a") {
      S.rgb = true; banner("RGB mode", "+10 FPS. Scientifically proven.", "#ff9ecb"); sfx.fanfare(); unlock("konami");
    }
    if (k.length === 1 && /[a-z]/.test(k)) {
      S.typed = (S.typed + k).slice(-10);
      if (S.typed.endsWith("vroom")) { P.caf = 8; banner("Nitro", "Cheat accepted. We won't tell anyone.", "#ffb35c"); sfx.fanfare(); unlock("cheat"); S.typed = ""; }
      if (S.typed.endsWith("coffee")) { P.cover = 100; S.stats.coffee++; banner("Free refill", "Disguise fully restored. Shh.", "#ffb35c"); sfx.coffee(); unlock("cheat"); S.typed = ""; }
    }
    if (k === "p" || k === "escape") setPause(true);
    if (k === "tab" || k === "j") setPause(true, true);
    if (k === "m") toggleMute();
    if (k === "`" || k === "~") { S.debug = !S.debug; if (S.debug) unlock("devtools"); toast(S.debug ? "Debug view on. ` to close." : "Debug view off"); }
  } else if (S.mode === "paused" && ["p", "escape", "enter", "tab", "j"].includes(k)) setPause(false);
});
window.addEventListener("keyup", (e) => {
  const k = e.key.toLowerCase(); keys[k] = false;
  if (k === " " || k === "arrowup" || k === "w") P.jumpHeld = false;
});
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; if (S.mode === "play") setPause(true); });
const PAD = { left: false, right: false, jump: false, flip: false, honk: false, talk: false, start: false, select: false };
const throttle = () => keys["arrowright"] || keys["d"] || PAD.right;
const brake = () => keys["arrowleft"] || keys["a"] || PAD.left;
function jumpPress() { P.jumpBuf = 0.14; P.jumpHeld = true; P.cut = false; }
function flipPress() { if (!P.grounded && !P.flipping) { P.flipping = true; P.flip = 0; tone(500, 0.2, "triangle", 0.04, 900); } }
// ---------------------------------------------------------------- player name (from the link or the title screen)
const cleanName = (v) => String(v || "").replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16)
  .replace(/^\p{Ll}/u, c => c.toUpperCase());
const PLAYER = { name: "" };
(function initName() {
  let n = "";
  try { n = cleanName(new URLSearchParams(location.search).get("name") || decodeURIComponent((location.hash || "").slice(1)).replace(/[-_+]/g, " ")); } catch (e) {}
  PLAYER.name = n || cleanName(store.get("ttp-name", ""));
  const input = document.getElementById("player-name"), hello = document.getElementById("hello");
  if (input) input.value = PLAYER.name;
  if (hello && PLAYER.name) { hello.textContent = `Hey ${PLAYER.name}. Glad you clicked.`; hello.classList.remove("hidden"); }
})();
function fillLine(text, st) {
  // "{name,} rest" becomes "Priya, rest" or just "Rest" when nobody told us their name
  const lead = /^\{name,\}/.test(text);
  const t = text.replace(/\{name,\}\s*/g, PLAYER.name ? PLAYER.name + ", " : "").replace(/\{(\w+)\}/g, (_, k) => st[k] ?? "");
  return lead ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}
// live numbers NPCs can bring up in conversation
function npcStats() {
  const secs = Math.floor(S.playT);
  return { coffee: S.stats.coffee, busted: S.stats.busted, bugs: S.stats.bugs, meetings: S.stats.meetings, flips: S.flips, honks: S.honks,
    parcels: W_.parcels.filter(p => p.got).length, parts: W_.parts.filter(p => p.got).length, ghost: S.ghost ? 1 : 0, dogs: S.ach.dogs ? 1 : 0,
    mins: secs / 60, named: PLAYER.name ? 1 : 0, name: PLAYER.name, time: `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}` };
}
function npcSay(n, text) { n.say = text; n.sayT = n.sayDur = Math.max(4, 2 + text.length * 0.06); }
function talk() {
  let best = null, bd = 120;
  for (const n of W_.npcs) { const d = Math.abs(n.x - P.x); if (d < bd) { bd = d; best = n; } }
  if (!best) return;
  const st = npcStats(), ops = { ">=": (a, b) => a >= b, "<=": (a, b) => a <= b, "==": (a, b) => a === b };
  best.used = best.used || [];
  const r = (best.react || []).find(r => !best.used.includes(r) && ops[r.when[1]](Number(st[r.when[0]]) || 0, r.when[2]));
  if (r) { best.used.push(r); npcSay(best, fillLine(r.line, st)); }
  else { npcSay(best, fillLine(best.lines[best.idx % best.lines.length], st)); best.idx++; }
  P.readT = readTime(best.say);
  tone(660, 0.06, "square", 0.04); setTimeout(() => tone(880, 0.08, "square", 0.04), 60);
  if (!best.met) { best.met = true; S.talked++; addXP(50, P.x - 40, P.y - 150); if (S.talked === W_.npcs.length) unlock("networker"); }
}
// ---------------------------------------------------------------- gamepad (standard mapping)
window.addEventListener("gamepadconnected", () => { S.pad = true; toast("Controller connected · A jump · B flip · X honk · Y talk · Select quest log"); });
function pollPad() {
  const gp = (navigator.getGamepads ? Array.from(navigator.getGamepads()) : []).find(g => g && g.connected);
  if (!gp) return;
  const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed), ax = gp.axes[0] || 0;
  const now = { left: ax < -0.4 || b(14), right: ax > 0.4 || b(15), jump: b(0) || b(12), flip: b(1) || b(13), honk: b(2), talk: b(3), start: b(9), select: b(8) };
  const edge = (k) => now[k] && !PAD[k];
  if (S.mode === "title" && (edge("start") || edge("jump"))) startGame();
  else if (S.mode === "play") {
    if (edge("jump")) jumpPress();
    if (!now.jump && PAD.jump) P.jumpHeld = false;
    if (edge("flip")) flipPress();
    if (edge("honk")) honk();
    if (edge("talk")) talk();
    if (edge("start")) setPause(true);
    if (edge("select")) setPause(true, true);
  } else if (S.mode === "paused" && (edge("start") || edge("select") || edge("flip"))) setPause(false);
  else if (S.mode === "end" && edge("start")) location.reload();
  Object.assign(PAD, now);
}

// ---------------------------------------------------------------- audio
const AU = { ctx: null, eng: null, engGain: null, filt: null };
function initAudio() {
  if (AU.ctx) return;
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    const o = A.createOscillator(); o.type = "sawtooth"; o.frequency.value = 50;
    const f = A.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500;
    const g = A.createGain(); g.gain.value = 0;
    o.connect(f); f.connect(g); g.connect(A.destination); o.start();
    Object.assign(AU, { ctx: A, eng: o, engGain: g, filt: f });
  } catch (e) { /* no audio */ }
}
function tone(freq, dur, type = "square", vol = 0.06, slideTo = null) {
  if (!AU.ctx || S.muted) return;
  const A = AU.ctx, o = A.createOscillator(), g = A.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, A.currentTime);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, A.currentTime + dur);
  g.gain.setValueAtTime(vol, A.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + dur);
  o.connect(g); g.connect(A.destination); o.start(); o.stop(A.currentTime + dur + 0.02);
}
const sfx = {
  coin: () => { tone(988, 0.07, "square", 0.05); setTimeout(() => tone(1318, 0.12, "square", 0.05), 60); },
  word: () => tone(660, 0.15, "triangle", 0.07, 990),
  coffee: () => { tone(523, 0.1, "triangle", 0.07); setTimeout(() => tone(659, 0.1, "triangle", 0.07), 90); setTimeout(() => tone(784, 0.18, "triangle", 0.07), 180); },
  jump: () => tone(300, 0.16, "square", 0.04, 600),
  stomp: () => tone(260, 0.14, "square", 0.07, 90),
  block: () => { tone(520, 0.08, "square", 0.06); setTimeout(() => tone(780, 0.16, "square", 0.06), 70); },
  hurt: () => tone(200, 0.3, "sawtooth", 0.08, 60),
  horn: () => { tone(370, 0.35, "square", 0.05); tone(466, 0.35, "square", 0.04); },
  fanfare: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, "square", 0.06), i * 130)),
  busted: () => [400, 300, 200].forEach((f, i) => setTimeout(() => tone(f, 0.25, "sawtooth", 0.07), i * 180)),
};
function updateEngine() {
  if (!AU.ctx) return;
  const on = S.mode === "play" && !S.muted;
  const sp = Math.abs(P.vx);
  AU.eng.frequency.setTargetAtTime(42 + sp * 0.14 + (throttle() ? 18 : 0), AU.ctx.currentTime, 0.08);
  AU.filt.frequency.setTargetAtTime(300 + sp * 1.2, AU.ctx.currentTime, 0.1);
  AU.engGain.gain.setTargetAtTime(on ? 0.025 + Math.min(sp, 800) / 800 * 0.03 : 0, AU.ctx.currentTime, 0.1);
}
function toggleMute() {
  S.muted = !S.muted; store.set("ttp-sound", !S.muted);
  if (!S.muted) { initAudio(); if (AU.ctx && AU.ctx.state === "suspended") AU.ctx.resume(); }
  syncSoundBtn();
}
function syncSoundBtn() { document.getElementById("btn-sound").textContent = S.muted ? "🔇 Sound off" : "🔊 Sound on"; }
function toggleCalm() { CALM = !CALM; store.set("ttp-calm", CALM); syncCalmBtn(); }
function syncCalmBtn() { const b = document.getElementById("btn-calm"); if (b) b.textContent = CALM ? "Screen shake: off" : "Screen shake: on"; }

// ---------------------------------------------------------------- feedback
function banner(title, sub, color = "#ffd23f") {
  if (S.banners.length > 1) S.banners.splice(1);           // never lag behind: drop anything still waiting
  if (S.banners.length && S.banners[0].t > 2.2) S.banners[0].t = Math.max(S.banners[0].t, S.banners[0].dur - 0.35);
  S.banners.push({ title, sub, color, t: 0, dur: clamp(1.8 + (title + (sub || "")).length * 0.045, 3.4, 6) });
}
function toast(text, bad = false) { S.toast = { text, bad, t: 0, dur: clamp(1.6 + text.length * 0.05, 3.2, 6) }; }
function float(x, y, text, color = "#fff", size = 18) { if (S.floats.length >= 3) S.floats.shift(); S.floats.push({ x, y, text, color, size, t: 0, dur: 2 }); }
function burst(x, y, color, n = 12, speed = 260) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.4 + Math.random() * 0.8);
    S.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 120, life: 0.5 + Math.random() * 0.5, t: 0, color, size: 3 + Math.random() * 4 });
  }
}
const ACH = {
  first_bug:   ["🐞", "Bug Squasher", "Squashed your first bug"],
  pothole:     ["🕳️", "Pothole Survivor", "Fell in. Climbed out. Classic Delhi."],
  coffee3:     ["☕", "Caffeine Addict", "3 coffees. Hands slightly shaking."],
  meetings3:   ["📅", "Calendar Ninja", "Declined three meetings in a row"],
  flip:        ["🤸", "Sick Flip", "Backflipped a motorcycle. Mid-career."],
  flip3:       ["🌀", "Flip Master", "3 backflips. Show-off."],
  honk5:       ["📯", "Horn OK Please", "Honked 5 times. Very Delhi."],
  combo3:      ["🔥", "Combo Breaker", "3 stomps without touching the ground"],
  busted:      ["🕵️", "Identity Crisis", "Got busted. Everyone knows now."],
  delivery:    ["📦", "Delivery Hero", "Multi-Pickup complete"],
  dogs:        ["🐕", "Good Boys", "Got chased by the campus dogs"],
  allblocks:   ["💯", "Completionist", "Opened every single ? block"],
  boss:        ["👔", "Roadmap Approved", "Beat The Stakeholder"],
  founder:     ["🚀", "Founder Mode", "Rode down Founder Street"],
  cheat:       ["⌨️", "Hacker Voice", "Found a secret code"],
  pcbuild:     ["🖥️", "PC Master Builder", "Assembled the battlestation"],
  konami:      ["🌈", "Old-School Gamer", "↑↑↓↓←→←→BA. You know your classics."],
  speedrun:    ["⏱️", "Speedrunner", "Finished in under 4 minutes"],
  networker:   ["🤝", "Networker", "Talked to everyone on the road"],
  double:      ["🪂", "Ctrl+Z", "Pulled off a double jump"],
  ghost:       ["👻", "Beat Your Ghost", "Finished faster than your best run"],
  journal:     ["📓", "Reads the Manual", "Opened the quest log"],
  devtools:    ["🛠️", "View Source", "Found the debug view"],
};
function unlock(id) {
  if (!ACH[id] || S.ach[id]) return;
  S.ach[id] = true; S.achQueue.push({ id, t: 0 });
  setTimeout(() => { tone(880, 0.1, "triangle", 0.06); setTimeout(() => tone(1320, 0.2, "triangle", 0.06), 90); }, 0);
}
function pow(x, y, text, color = "#ffd23f") { S.pows.push({ x, y, text, color, t: 0, dur: 0.8, rot: (Math.random() - 0.5) * 0.4 }); }
function addXP(n, x, y) { S.stats.xp += n; if (x !== undefined && n >= 150) float(x, y, "+" + n + " XP", "#ffd23f", 16); }

function honk() {
  if (P.honkT > 0) return;
  P.honkT = 0.7; sfx.horn(); if (++S.honks >= 5) unlock("honk5");
  float(P.x + 10, P.y - 120, D.eras[S.era].honk, "#ffffff", 18);
  // whoever is standing nearby has an opinion about that
  const n = W_.npcs.find(n => n.honk && Math.abs(n.x - P.x) < 260 && n.sayT <= 0);
  if (n) setTimeout(() => npcSay(n, n.honk), 350);
  // honking scares nearby bugs away
  W_.enemies.forEach(e => { if (e.t === "bug" && !e.dead && Math.abs(e.x - P.x) < 300) e.scared = 1.5; });
}

function hurt(quip) {
  if (P.inv > 0 || S.bustedT > 0) return;
  P.cover -= 14; P.inv = 1.8; P.vx *= 0.25; P.vy = -380; P.grounded = false; P.surf = null;
  S.shake = 0.35; sfx.hurt();
  toast(quip || pick(D.quips[S.era]), true);
  burst(P.x, P.y - 40, "#ff6b6b", 10);
  if (P.cover <= 0) bust();
}
function bust() {
  P.cover = 0; S.bustedT = 2.4; S.stats.busted++; sfx.busted(); unlock("busted");
  S.bustedLine = pick(D.busted);
}
function respawn(x) {
  P.x = x; P.y = groundY(x) === PIT ? 0 : groundY(x); P.vx = 0; P.vy = 0; P.grounded = true; P.surf = null; P.inv = 1.5;
  S.camX = P.x - VW * 0.32;
}

// ---------------------------------------------------------------- game flow
function startGame() {
  const input = document.getElementById("player-name");
  if (input) { PLAYER.name = cleanName(input.value); store.set("ttp-name", PLAYER.name); if (input.blur) input.blur(); }
  initAudio();
  if (AU.ctx && AU.ctx.state === "suspended") AU.ctx.resume();
  document.getElementById("title").classList.add("hidden");
  S.mode = "play"; S.stats.start = performance.now();
  document.body.classList.add("playing");
  try { const g = JSON.parse(localStorage.getItem("ttp-ghost2") || "null"); if (g && g.frames && g.frames.length) S.ghost = g; } catch (e) {}
  // the office champion's run (from office.js) wins if it's faster than yours
  const og = S.officeGhost;
  if (og && og.frames && og.frames.length && (!S.ghost || og.time < S.ghost.time)) S.ghost = og;
  const mmss = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const hide = document.body.classList.contains("touch") ? "" : " G to hide.";
  if (S.ghost) setTimeout(() => toast(S.ghost.label ? `Racing ${S.ghost.label}'s office record (${mmss(S.ghost.time)}).${hide}` : `Racing your best run (${mmss(S.ghost.time)}).${hide}`), 2800);
  respawn(120);
}
function setPause(on, log = false) {
  if (S.mode !== "play" && S.mode !== "paused") return;
  if (on && S.mode === "paused") return;
  if (on) S.pauseAt = performance.now(); else if (S.pauseAt) S.pausedMs = (S.pausedMs || 0) + performance.now() - S.pauseAt;
  S.mode = on ? "paused" : "play";
  if (on && log) { buildLog(); unlock("journal"); }
  document.getElementById("pause").classList.toggle("hidden", !on || log);
  const L = document.getElementById("log"); if (L) L.classList.toggle("hidden", !on || !log);
}
// ---------------------------------------------------------------- quest log
const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function buildLog() {
  const far = Math.max(S.farX || 0, P.x);
  const found = W_.blocks.filter(b => b.hit).length;
  let html = "";
  for (const ch of W_.chapters) {
    const reached = ch.x <= far + 1;
    const here = chapterAt(P.x) === ch;
    const blocks = W_.blocks.filter(b => b.ch === ch.key);
    const part = W_.parts.find(q => q.ch === ch.key);
    const boards = W_.boards.filter(b => b.ch === ch && b.x <= far + 200 && b.title !== "How to play");
    html += `<div class="q${reached ? "" : " locked"}${here ? " here" : ""}">`;
    html += `<div class="qh"><b>${ch.level ? "L" + ch.level + " · " : ""}${esc(reached ? ch.title : "Not there yet")}</b>`;
    html += `<span>${here ? "you are here" : reached ? esc(ch.sub) : ""}</span></div>`;
    if (reached) {
      for (const b of boards) html += `<div class="qb sign"><i>${esc(b.title)}</i>${boardLines(b).map(l => esc(fillLine(l, {}))).join(" ")}</div>`;
      for (const b of blocks) html += b.hit
        ? `<div class="qb"><i>${esc(b.title)}</i>${b.lines.map(esc).join(" · ")}</div>`
        : `<div class="qb miss"><i>?</i>A block you skipped. Hit it from below.</div>`;
      if (part) html += `<div class="qp${part.got ? " got" : ""}" style="--c:${part.color}">${part.got ? "Found the " + part.id : "There's a PC part somewhere up high"}</div>`;
    }
    html += `</div>`;
  }
  document.getElementById("log-chapters").innerHTML = html;
  document.getElementById("log-npcs").innerHTML = W_.npcs.map(n =>
    `<li class="${n.met ? "met" : ""}"><b>${esc(n.met ? n.name : "Someone you haven't met")}</b>${n.met ? `<span>"${esc(n.lines[0])}"</span>` : ""}</li>`).join("");
  document.getElementById("log-parts").innerHTML = W_.parts.map(q =>
    `<span class="${q.got ? "got" : ""}" style="--c:${q.color}">${q.id}</span>`).join("");
  const achN = Object.keys(S.ach).length, achT = Object.keys(ACH).length;
  document.getElementById("log-sum").textContent = `${found}/${W_.blocks.length} blocks · ${S.talked}/${W_.npcs.length} people · ${achN}/${achT} achievements`;
}
function finish() {
  S.mode = "ending"; S.endT = 0; sfx.fanfare();
  const cols = ["#ffd23f", "#ff4d6d", "#7cf29c", "#9be7ff", "#ff9ecb", "#ffb35c"];
  for (let i = 0; i < (CALM ? 60 : 260); i++) S.confetti.push({ x: Math.random() * W, y: -Math.random() * H, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 220, r: Math.random() * 6, vr: (Math.random() - 0.5) * 10, c: cols[i % cols.length], w: 6 + Math.random() * 6 });
  setTimeout(showEnd, 1800);
}
function showEnd() {
  S.mode = "end"; document.body.classList.remove("playing");
  const s = S.stats, secs = Math.round((performance.now() - s.start - (S.pausedMs || 0)) / 1000);
  let best = {}; try { best = JSON.parse(localStorage.getItem("ttp-best2") || "{}"); } catch (e) {}
  const newXP = !best.xp || s.xp > best.xp, newTime = !best.time || secs < best.time;
  if (secs < 240) unlock("speedrun");
  if (newTime) { if (S.ghost) unlock("ghost"); try { localStorage.setItem("ttp-ghost2", JSON.stringify({ time: secs, frames: S.rec })); } catch (e) {} }
  try { localStorage.setItem("ttp-best2", JSON.stringify({ xp: Math.max(s.xp, best.xp || 0), time: Math.min(secs, best.time || 1e9) })); } catch (e) {}
  document.getElementById("end-best").textContent = (newXP || newTime) ? `New personal best${newXP && newTime ? " (score and time)" : newXP ? " score" : " time"}.` : `Your best: ${best.xp.toLocaleString()} XP in ${Math.floor(best.time / 60)}:${String(best.time % 60).padStart(2, "0")}`;
  document.getElementById("end-stats").innerHTML = [
    [s.xp.toLocaleString(), "XP"],
    [`${s.blocks}/${W_.blocksTotal}`, "? blocks"],
    [`${W_.parts.filter(q => q.got).length}/${W_.parts.length}`, "PC parts"],
    [`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`, "ride time"],
    [s.bugs, "bugs squashed"],
    [s.meetings, "meetings declined"],
    [S.flips, "backflips"],
    [s.busted, "times busted"],
  ].map(([v, k]) => `<div><b>${v}</b><span>${k}</span></div>`).join("");
  document.getElementById("end-ach-label").textContent = `Achievements · ${Object.keys(S.ach).length} of ${Object.keys(ACH).length} (hover for details)`;
  document.getElementById("end-ach").innerHTML = Object.entries(ACH).map(([id, [ic, name, desc]]) =>
    `<span class="${S.ach[id] ? "got" : ""}" title="${S.ach[id] ? name + ": " + desc : "Locked: " + name}">${ic}</span>`).join("");
  document.getElementById("end-kicker").textContent = PLAYER.name ? `GG, ${PLAYER.name.toUpperCase()} · WELL PLAYED` : "GG · WELL PLAYED";
  const link = String(location.href || "").split("#")[0].split("?")[0];
  S.shareText = `I finished Throttle to Product in ${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")} with ${s.blocks}/${W_.blocksTotal} blocks and ${W_.parts.filter(q => q.got).length}/6 PC parts. Your move: ${link}`;
  document.getElementById("end").classList.remove("hidden");
  window.dispatchEvent(new CustomEvent("ttp-finish", { detail: { time: secs, xp: s.xp, blocks: s.blocks, parts: W_.parts.filter(q => q.got).length, ach: Object.keys(S.ach).length } }));
}

// ---------------------------------------------------------------- update
function update(dt) {
  S.t += dt;
  pollPad();
  for (const b of S.banners.slice(0, 1)) b.t += dt;
  if (S.banners.length && S.banners[0].t > S.banners[0].dur) S.banners.shift();
  // one thing to read at a time: banner, then achievement, then tip
  S.busy = S.banners.length > 0;
  if (S.toast && (S.toast.bad || (!S.busy && !S.achQueue.length))) { S.toast.t += dt; if (S.toast.t > S.toast.dur) S.toast = null; }
  else if (S.toast && (S.toast.wait = (S.toast.wait || 0) + dt) > 20) S.toast = null;
  S.flash = Math.max(0, S.flash - dt * 3);
  S.shake = Math.max(0, S.shake - dt);
  S.hintT -= dt;

  updateParticles(dt);
  for (const c of S.confetti) { c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; c.vx += Math.sin(S.t * 3 + c.w) * 20 * dt; }
  S.confetti = S.confetti.filter(c => c.y < H + 20);
  if (S.achQueue.length && !S.busy) { S.achQueue[0].t += dt; if (S.achQueue[0].t > 4.2) S.achQueue.shift(); }
  W_.boards.forEach(b => { if (P.x > b.x - 700) b.pop = Math.min(1, b.pop + dt * 2.2); });
  W_.blocks.forEach(b => { b.bump = Math.max(0, b.bump - dt * 4); if (b.hit) b.cardT = Math.min(1, b.cardT + dt * 3); });
  W_.pickups.forEach(p => p.t += dt);

  if (S.mode === "ending") { S.endT += dt; P.vx *= 0.95; P.x += P.vx * dt; P.wheel += P.vx * dt / 18; return; }
  if (S.mode !== "play") return;
  W_.npcs.forEach(n => n.sayT = Math.max(0, n.sayT - dt));
  if (S.hitstop > 0) { S.hitstop -= dt; return; }

  S.farX = Math.max(S.farX || 0, P.x);
  // one-time nudge the first time a ? block is just ahead
  if (!S.blockHint) {
    const nb = W_.blocks.find(b => !b.hit && b.x - P.x > 60 && b.x - P.x < 360);
    if (nb) { S.blockHint = true; toast("? blocks open from below. Jump into one."); }
  }
  // ghost recording (20 samples / sec)
  S.playT += dt;
  while (S.rec.length <= Math.floor(S.playT / 0.05)) S.rec.push([Math.round(P.x), Math.round(P.y), Math.round((P.angle - P.flip) * 100), ERAS.indexOf(S.era)]);

  if (S.bustedT > 0) {
    S.bustedT -= dt;
    if (S.bustedT <= 0) {
      P.cover = 70;
      const inBoss = W_.boss && !W_.boss.dead && P.x > W_.boss.arena - 100 && P.x < W_.boss.gate;
      respawn(inBoss ? S.checkpoint : Math.max(80, S.lastSafeX - 150));
      if (W_.boss && !W_.boss.dead && S.checkpoint >= W_.boss.arena - 100) { W_.boss.x = W_.boss.spawn; S.projectiles = []; }
    }
    return;
  }

  updatePlayer(dt);
  updateEnemies(dt);
  updateBoss(dt);
  updatePickups(dt);
  updateTriggers(dt);
  updateCamera(dt);
}

// Ease off next to something worth reading. Only on the ground, only once per sign,
// and never in front of a pothole, so jumps keep their reach (and speedrunners can hop past).
function readingCap() {
  if (W_.terrain.some(f => (f.t === "pit" || f.t === "ramp") && P.x > f.x0 - 130 && P.x < f.x1)) return Infinity;
  if (P.readT > 0) return 140;
  for (const b of W_.boards) {
    if (b.read) continue;
    if (P.x > b.x + 120) { b.read = true; continue; }
    if (P.x > b.x - 560) return clamp(12000 / boardLines(b).join(" ").length, 150, 220);
  }
  return Infinity;
}
const boardLines = (b) => b.touch && document.body.classList.contains("touch") ? b.touch : b.lines;
const readTime = (text) => clamp(1.2 + text.length * 0.04, 2, 5);

function updatePlayer(dt) {
  P.readT = Math.max(0, (P.readT || 0) - dt);
  const top = P.caf > 0 ? MAXV_CAF : MAXV, maxV = P.grounded ? Math.min(top, readingCap()) : top;
  const auto = W_.autopilot && P.x > W_.autopilot.from && P.x < W_.autopilot.to;
  const thr = throttle() || auto, brk = brake() && !auto;
  P.inv = Math.max(0, P.inv - dt); P.caf = Math.max(0, P.caf - dt); P.honkT = Math.max(0, P.honkT - dt);
  P.jumpBuf = Math.max(0, P.jumpBuf - dt); P.mag = Math.max(0, P.mag - dt);
  P.prevY = P.y;
  for (const pl of W_.plats) {
    if (!pl.range) continue;
    const nx = pl.baseX + Math.sin(S.t * 1.3 + pl.phase) * pl.range, d = nx - pl.x;
    pl.x = nx; if (P.grounded && P.surf === pl) P.x += d;
  }
  P.coyote = P.grounded ? 0.11 : P.coyote - dt;

  const s = P.grounded && !P.surf ? slopeAt(P.x) : 0;
  const ctl = P.grounded ? 1 : 0.45;
  if (thr) P.vx += ACCEL * ctl * dt * (P.vx < 0 ? 2 : 1);
  else if (brk) P.vx -= (P.vx > 0 ? BRAKE : ACCEL * 0.6) * ctl * dt;
  else if (P.grounded) P.vx -= P.vx * 1.6 * dt;
  if (P.grounded) P.vx += GRAV * 0.33 * s / Math.sqrt(1 + s * s) * dt;
  if (P.vx > maxV) P.vx = Math.max(maxV, P.vx - (ACCEL + 900) * dt);   // slow down smoothly, never snap
  P.vx = Math.max(-260, P.vx);

  P.x += P.vx * dt;
  // potholes have walls: without them a fast bike skims in and pops out on the far side
  if (P.y > 26) for (const f of W_.terrain) {
    if (f.t !== "pit" || P.x < f.x0 || P.x > f.x1 + 20) continue;
    if (P.x > f.x1 - 42) { P.x = f.x1 - 42; P.vx = Math.min(0, P.vx); }
    else if (P.x < f.x0 + 42) { P.x = f.x0 + 42; P.vx = Math.max(0, P.vx); }
  }
  if (P.x < 60) { P.x = 60; P.vx = Math.max(0, P.vx); }
  const B = W_.boss;
  if (B && !B.dead && P.x > B.gate - 50) { P.x = B.gate - 50; P.vx = Math.min(P.vx, 0); }

  // disguise decays while you are moving (pretending only matters when people watch)
  if (Math.abs(P.vx) > 60) {
    P.cover -= D.eras[S.era].decay * dt;
    if (P.cover <= 0) bust();
  }

  // jump
  if (P.jumpBuf > 0 && (P.grounded || P.coyote > 0)) {
    P.vy = -JUMP_V + Math.min(0, s * P.vx * 0.4);
    P.grounded = false; P.surf = null; P.jumpBuf = 0; P.coyote = 0; sfx.jump();
  } else if (P.jumpBuf > 0 && !P.grounded && P.airJumps > 0 && P.vy > -650) {
    const gyb = groundY(P.x);
    if (gyb === PIT || gyb - P.y > 50) {   // not about to land: a real double jump, not a buffered ground jump
      P.vy = -860; P.airJumps--; P.jumpBuf = 0; P.cut = false;
      tone(420, 0.14, "square", 0.04, 840);
      for (let i = 0; i < 10; i++) S.particles.push({ x: P.x + (Math.random() - 0.5) * 50, y: P.y + 4, vx: (Math.random() - 0.5) * 200, vy: 80 + Math.random() * 80, life: 0.4, t: 0, color: "rgba(255,255,255,0.8)", size: 4, smoke: true });
      if (Math.random() < 0.35) float(P.x, P.y - 120, pick(["Ctrl+Z", "Undo", "Take two"]), "#ffffff", 16);
      unlock("double");
    }
  }
  if (!P.jumpHeld && !P.grounded && P.vy < -350 && !P.cut) { P.vy *= 0.5; P.cut = true; }

  if (P.grounded) {
    if (P.surf) {
      const sf = P.surf;
      if (P.x < sf.x - 22 || P.x > sf.x + sf.w + 22) { P.grounded = false; P.surf = null; P.vy = 0; }
      else { P.y = sf.y; P.vy = 0; }
    } else {
      const gy = groundY(P.x);
      if (gy === PIT || gy > P.y + 14) { P.grounded = false; }
      else { P.y = gy; P.vy = slopeAt(P.x) * P.vx; S.lastSafeX = P.x; }
    }
  } else {
    P.vy += GRAV * dt;
    P.y += P.vy * dt;
    // head bump on blocks
    if (P.vy < 0) {
      for (const b of W_.blocks) {
        const bottom = b.y + b.h, head = P.y - 92, prevHead = P.prevY - 92;
        if (P.x > b.x - 40 && P.x < b.x + b.w + 30 && prevHead >= bottom - 2 && head < bottom) {
          P.y = bottom + 92; P.vy = 80; hitBlock(b); break;
        }
      }
    }
    // landing on platforms / blocks
    if (P.vy >= 0) {
      for (const sf of W_.plats.concat(W_.blocks)) {
        if (P.x > sf.x - 20 && P.x < sf.x + sf.w + 20 && P.prevY <= sf.y + 2 && P.y >= sf.y) {
          P.y = sf.y; P.vy = 0; P.grounded = true; P.surf = sf; land(); break;
        }
      }
    }
    if (!P.grounded) {
      const gy = groundY(P.x);
      if (gy !== PIT && P.y >= gy) { P.y = gy; P.grounded = true; P.surf = null; land(); }
    }
    if (P.y > 420) { // fell in a pothole
      unlock("pothole"); P.cover -= 8; toast(S.era === "pm" ? "Fell into a pothole. Filed a Jira ticket about it." : "Pothole. Classic Delhi.", true);
      sfx.hurt();
      if (P.cover <= 0) bust(); else respawn(Math.max(80, S.lastSafeX - 300));
    }
  }

  // backflip
  if (P.flipping) {
    P.flip += dt * 11;
    if (P.flip >= Math.PI * 2) {
      P.flipping = false; P.flip = 0; S.flips++; S.stats.flips = S.flips;
      addXP(150, P.x, P.y - 130); float(P.x, P.y - 150, pick(["Clean flip", "Stuck it", "Nailed it"]), "#9be7ff", 20); sfx.coin();
      unlock("flip"); if (S.flips >= 3) unlock("flip3");
    }
    if (P.grounded) { P.flipping = false; P.flip = 0; }
  }
  // bike tilt
  const target = P.grounded ? Math.atan(P.surf ? 0 : slopeAt(P.x)) : clamp(Math.atan2(P.vy, Math.max(Math.abs(P.vx), 200)) * 0.55, -0.55, 0.55);
  P.angle = lerp(P.angle, target, Math.min(1, dt * (P.grounded ? 14 : 5)));
  P.wheel += P.vx * dt / 18;

  // exhaust
  if (thr && P.grounded && Math.random() < 0.5) S.particles.push({ x: P.x - 52, y: P.y - 26, vx: -60 - Math.random() * 60, vy: -30 - Math.random() * 40, life: 0.6, t: 0, color: "rgba(200,200,200,0.6)", size: 4 + Math.random() * 4, smoke: true });
  if (S.rgb && Math.abs(P.vx) > 100) S.particles.push({ x: P.x - 50, y: P.y - 30 - Math.random() * 30, vx: -80, vy: 0, life: 0.5, t: 0, color: `hsl(${(S.t * 300) % 360},90%,60%)`, size: 5 });
  if (P.caf > 0 && Math.random() < 0.6) S.particles.push({ x: P.x - 40 + Math.random() * 30, y: P.y - 60 + Math.random() * 40, vx: -200, vy: -20, life: 0.4, t: 0, color: "#ffd23f", size: 3 });

  // era from chapter
  const ch = chapterAt(P.x);
  if (ch.era !== S.era) {
    const forward = ["biker", "student", "dev", "pm"].indexOf(ch.era) > ["biker", "student", "dev", "pm"].indexOf(S.era);
    S.era = ch.era;
    if (forward && ch.era !== "student") { banner("Costume change", D.eras[ch.era].label, "#7cf29c"); sfx.fanfare(); burst(P.x, P.y - 60, "#7cf29c", 24); }
  }
  if (ch.key !== S.chapterKey) {
    const fwd = ch.idx > W_.chapters.findIndex(c => c.key === S.chapterKey);
    S.chapterKey = ch.key;
    if (fwd && ch.key === "finale") { banner("Bonus · Founder Street", "PM by day. Founder by night.", "#ff9ecb"); unlock("founder"); }
  }
  for (const c of W_.checkpoints) if (P.x > c && c > S.checkpoint) S.checkpoint = c;
}
function land() {
  P.cut = false; P.airJumps = 1;
  if (P.combo >= 2) float(P.x, P.y - 140, `Combo ×${P.combo}`, "#ff9f1c", 22);
  P.combo = 0;
  if (P.prevY < P.y - 2 || P.vy === 0) for (let i = 0; i < 5; i++) S.particles.push({ x: P.x + (Math.random() - 0.5) * 70, y: P.y - 2, vx: (Math.random() - 0.5) * 120, vy: -60 - Math.random() * 60, life: 0.4, t: 0, color: "rgba(180,160,130,0.7)", size: 4 });
}
function hitBlock(b) {
  b.bump = 1;
  if (b.hit) { tone(150, 0.06, "square", 0.04); return; }
  P.readT = readTime(b.title + b.lines.join(" "));
  b.hit = true; S.stats.blocks++; sfx.block();
  addXP(100, b.x + 24, b.y - 10);
  burst(b.x + 24, b.y, "#ffd23f", 14);
  if (S.stats.blocks === W_.blocksTotal) unlock("allblocks");
  if (S.stats.blocks === W_.blocksTotal) banner("Every block found", "Completionist. Noted.", "#7cf29c");
}

function enemyBox(e) {
  if (e.t === "bug") return { l: e.x - 20, r: e.x + 20, t: e.y - 26, b: e.y };
  if (e.t === "cone") return { l: e.x - 15, r: e.x + 15, t: e.y - 42, b: e.y };
  return { l: e.x - 50, r: e.x + 50, t: e.y - 62, b: e.y };
}
function updateEnemies(dt) {
  const pl = P.x - 34, pr = P.x + 38, pt = P.y - 86, pb = P.y - 4;
  for (const e of W_.enemies) {
    if (e.dead) { e.dead += dt; if (e.t === "cone") { e.vy += GRAV * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.rot += dt * 12; } continue; }
    if (e.t === "bug") {
      const sp = e.scared > 0 ? 260 : 70;
      if (e.scared > 0) { e.scared -= dt; e.dir = Math.sign(e.x - P.x) || 1; }
      e.x += e.dir * sp * dt;
      if (e.x > e.base + e.range) { e.x = e.base + e.range; e.dir = -1; }
      if (e.x < e.base - e.range) { e.x = e.base - e.range; e.dir = 1; }
      const gy = groundY(e.x); e.y = gy === PIT ? e.y : gy;
    } else if (e.t === "meeting") {
      if (e.state === "idle" && P.x > e.x - 430) { e.state = "fall"; e.vy = 0; }
      if (e.state === "fall") {
        e.vy += GRAV * 0.6 * dt; e.y += e.vy * dt;
        const gy = groundY(e.x);
        if (e.y >= gy) { e.y = gy; e.state = "rest"; S.shake = 0.15; burst(e.x, e.y, "#ddd", 8, 160); }
      }
      if (e.state === "idle") continue;
    }
    const bx = enemyBox(e);
    if (pr > bx.l && pl < bx.r && pb > bx.t && pt < bx.b) {
      const stomp = P.vy > 0 && P.prevY <= bx.t + 16;
      if (stomp || P.caf > 0) killEnemy(e, stomp);
      else if (e.t === "meeting" && e.state === "fall" && P.y > e.y) hurt("A meeting landed on you. Classic.");
      else hurt();
    }
  }
}
function killEnemy(e, stomp) {
  if (stomp) {
    P.vy = keys[" "] || keys["arrowup"] || keys["w"] ? -900 : -560; P.grounded = false; P.surf = null; P.cut = true;
    P.combo++; P.airJumps = 1; S.hitstop = 0.05; if (P.combo >= 2) { addXP(50 * (P.combo - 1)); pow(e.x + 40, e.y - 110, `×${P.combo}`, "#ff9f1c"); }
    if (P.combo >= 3) unlock("combo3");
  }
  sfx.stomp();
  if (e.t === "bug") { e.dead = 0.001; S.stats.bugs++; unlock("first_bug"); addXP(50, e.x, e.y - 40); float(e.x, e.y - 70, pick(["Squashed", "Fixed in prod", "Won't fix", "Closed: works now"]), "#7cf29c", 16); }
  else if (e.t === "meeting") { e.dead = 0.001; S.stats.meetings++; if (S.stats.meetings >= 3) unlock("meetings3"); addXP(50, e.x, e.y - 70); float(e.x, e.y - 100, pick(["Declined", "Could've been an email", "Left early"]), "#7cf29c", 18); burst(e.x, e.y - 30, "#ffffff", 14); }
  else if (e.t === "cone") {
    if (P.caf > 0 && !stomp) { e.dead = 0.001; e.vx = 500; e.vy = -500; addXP(20, e.x, e.y - 50); }
    else float(e.x, e.y - 60, "boing", "#fff", 14);
  }
}

function updateBoss(dt) {
  const B = W_.boss; if (!B) return;
  if (B.dead) { B.deadT += dt; return; }
  if (!B.active) {
    if (P.x > B.arena + 120) { B.active = true; banner("Boss · The Stakeholder", "Has \"just one more thing\"", "#ff6b6b"); sfx.busted(); }
    B.y = groundY(B.x); return;
  }
  B.inv = Math.max(0, B.inv - dt);
  B.sayT -= dt;
  if (B.sayT <= 0) { B.say = pick(["Quick question…", "Can it also do blockchain?", "Make the logo bigger.", "I need it by EOD.", "Just one more feature.", "Can we pivot?", "Per my last email…"]); B.sayT = 2.6; }
  const dir = Math.sign(P.x - B.x) || 1;
  B.vx = lerp(B.vx, dir * (B.hp === 1 ? 170 : 110), dt * 2);
  B.x = clamp(B.x + B.vx * dt, B.arena + 140, B.gate - 90);
  B.hopT -= dt;
  if (B.grounded && B.hopT <= 0) { B.vy = -(650 + (3 - B.hp) * 120); B.grounded = false; B.hopT = 2.4 - (3 - B.hp) * 0.4; }
  if (!B.grounded) { B.vy += GRAV * dt; B.y += B.vy * dt; if (B.y >= 0) { B.y = 0; B.vy = 0; B.grounded = true; S.shake = 0.2; } }
  B.throwT -= dt;
  if (B.throwT <= 0) {
    B.throwT = 2.1 - (3 - B.hp) * 0.45;
    S.projectiles.push({ x: B.x + dir * 50, y: B.y - 90, vx: dir * (240 + (3 - B.hp) * 50), vy: -420, life: 6, label: pick(["+1 feature", "scope++", "urgent!!", "v2 idea", "quick ask"]) });
  }
  // projectiles
  for (const pr of S.projectiles) {
    pr.life -= dt; pr.vy += GRAV * 0.7 * dt; pr.x += pr.vx * dt; pr.y += pr.vy * dt;
    if (pr.y >= -12) { pr.y = -12; pr.vy = Math.abs(pr.vy) > 120 ? -Math.abs(pr.vy) * 0.55 : 0; }
    if (Math.abs(pr.x - P.x) < 34 && pr.y > P.y - 90 && pr.y < P.y) {
      if (P.vy > 0 && P.prevY < pr.y - 6) { pr.life = 0; P.vy = -520; addXP(10, pr.x, pr.y - 20); float(pr.x, pr.y - 40, "Deprioritised", "#7cf29c", 14); sfx.stomp(); }
      else if (P.caf > 0) { pr.life = 0; }
      else { pr.life = 0; hurt(pick(["Scope creep! +1 feature.", "Took an 'urgent' request to the face.", "Roadmap just got longer."])); }
    }
  }
  S.projectiles = S.projectiles.filter(p => p.life > 0 && p.x > B.arena - 200 && p.x < B.gate + 100);
  // body contact
  const l = B.x - 62, r = B.x + 62, t = B.y - 118, b = B.y;
  if (P.x + 38 > l && P.x - 34 < r && P.y - 4 > t && P.y - 86 < b) {
    if (P.vy > 0 && P.prevY <= t + 22 && B.inv <= 0) {
      B.hp--; B.inv = 1; P.vy = -880; S.hitstop = 0.1; P.airJumps = 1; P.grounded = false; P.surf = null; P.cut = true;
      sfx.stomp(); S.shake = 0.4; burst(B.x, B.y - 120, "#ffd23f", 18); addXP(200, B.x, B.y - 150); float(B.x, B.y - 170, pick(["Noted", "Let's park that", "Pushed to Q3"]), "#ff6b6b", 20);
      B.say = ["", "OK OK… ship it.", "Fine… but phase 2?", "Hmm, what if we…"][B.hp]; B.sayT = 2.2;
      if (B.hp <= 0) {
        B.dead = true; S.projectiles = []; addXP(1000, B.x, B.y - 180); unlock("boss");
        banner("Roadmap approved", "The Stakeholder is aligned. Gate's open →", "#7cf29c"); sfx.fanfare();
        burst(B.x, B.y - 60, "#7cf29c", 40, 400);
      }
    } else if (P.caf <= 0) { hurt(pick(["The Stakeholder wants a word.", "Pulled into a 2-hour 'quick sync'."])); P.vx = -dir * 380; }
  }
}

function updatePickups(dt) {
  if (P.mag > 0) for (const p of W_.pickups) {
    if (p.got || p.type === "magnet") continue;
    const dx = P.x - p.x, dy = (P.y - 50) - p.y, d = Math.hypot(dx, dy);
    if (d < 320) { const k = Math.min(1, dt * (5 + (320 - d) / 40)); p.x += dx * k; p.y += dy * k; }
  }
  for (const p of W_.pickups) {
    if (p.got) continue;
    if (Math.abs(p.x - P.x) < 44 && p.y > P.y - 115 && p.y < P.y + 10) {
      p.got = true;
      if (p.type === "coin") { addXP(10); P.cover = Math.min(100, P.cover + 4); sfx.coin(); burst(p.x, p.y, "#ffd23f", 6, 140); }
      else if (p.type === "word") { addXP(25); P.cover = Math.min(100, P.cover + 8); sfx.word(); burst(p.x, p.y, "#9be7ff", 6, 140); }
      else if (p.type === "magnet") { P.mag = 9; sfx.coffee(); float(p.x, p.y - 30, "Auto-collect", "#9be7ff", 18); banner("Auto-collect · 9s", "Full Wi-Fi bars. Coins, words and coffee nearby fly to you.", "#9be7ff"); }
      else if (p.type === "coffee") {
        S.stats.coffee++; P.cover = Math.min(100, P.cover + 20); P.caf = 6; sfx.coffee(); if (S.stats.coffee >= 3) unlock("coffee3");
        float(p.x, p.y - 30, "Caffeinated", "#ffb35c", 20); burst(p.x, p.y, "#ffb35c", 14);
      }
    }
  }
  for (const p of W_.parts) {
    if (p.got) continue;
    if (Math.abs(p.x - P.x) < 50 && p.y > P.y - 130 && p.y < P.y + 10) {
      p.got = true; addXP(200, p.x, p.y - 20); sfx.coffee();
      const n = W_.parts.filter(q => q.got).length;
      pow(p.x, p.y - 50, p.id, p.color);
      float(p.x, p.y - 90, `PC part ${n}/${W_.parts.length}`, p.color, 18);
      if (n === 1) banner("Side quest · Build the rig", "Six PC parts, one per level. Assemble at Founder Street.", "#9be7ff");
    }
  }
  for (const p of W_.parcels) {
    if (p.got) continue;
    if (Math.abs(p.x - P.x) < 46 && p.y > P.y - 120 && p.y < P.y + 10) {
      p.got = true; addXP(75, p.x, p.y - 20); sfx.word();
      const n = W_.parcels.filter(q => q.got).length;
      float(p.x, p.y - 50, `Parcel ${n}/3`, "#ffcf8a", 18);
      if (n === W_.parcels.length) { unlock("delivery"); banner("Multi-pickup shipped", "Faster delivery for sellers · +300 XP", "#7cf29c"); addXP(300); sfx.fanfare(); }
    }
  }
}

function updateTriggers(dt) {
  for (const pr of W_.props) {
    if (pr.t === "speedcam" && !pr.fired && P.x > pr.x) {
      pr.fired = true; S.flash = 1; tone(1800, 0.08, "square", 0.05);
      banner("Speed camera", "JEE Mains, 99.98 percentile. Fined for speeding through exams.", "#ffffff");
    }
    if (pr.t === "flag" && P.x > pr.x - 40 && S.mode === "play") finish();
    if (pr.t === "rig" && !pr.fired && P.x > pr.x + 60) {
      pr.fired = true;
      const missing = W_.parts.filter(q => !q.got).map(q => q.id);
      if (!missing.length) { pr.on = true; banner("Rig assembled", "All six parts. 240 FPS, ray tracing on. GG.", "#7cf29c"); addXP(1000); sfx.fanfare(); unlock("pcbuild"); burst(pr.x + 90, -120, "#9be7ff", 40, 400); }
      else banner("Rig incomplete", `Missing: ${missing.join(", ")}${missing.includes("GPU") ? " (GPU prices, honestly)" : ""}`, "#ff4d6d");
    }
  }
  const A = W_.autopilot;
  if (A && !A.announced && P.x > A.from) { A.announced = true; banner("Autopilot", "The chatbot handles 58% of this road. Sit back.", "#9be7ff"); }
}

function updateCamera(dt) {
  const tx = P.x - VW * 0.3 + clamp(P.vx, 0, 900) * 0.3;
  S.camX = lerp(S.camX, tx, Math.min(1, dt * 6));
  const ty = clamp(P.y, -900, 120) - VH * (SMALL ? 0.74 : 0.66);
  S.camY = lerp(S.camY, ty, Math.min(1, dt * 3));
}

function updateParticles(dt) {
  for (const p of S.particles) { p.t += dt; p.vy += (p.smoke ? -40 : 900) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
  S.particles = S.particles.filter(p => p.t < p.life);
  for (const f of S.floats) { f.t += dt; f.y -= 50 * dt; }
  for (const p of S.pows) p.t += dt;
  S.pows = S.pows.filter(p => p.t < p.dur);
  S.floats = S.floats.filter(f => f.t < f.dur);
}

// =====================================================================
//  RENDER
// =====================================================================
function skyFor(x) {
  const ch = chapterAt(x), i = ch.idx, next = W_.chapters[i + 1];
  const blendStart = ch.x + ch.len - 700;
  let t = next ? clamp((x - blendStart) / 700, 0, 1) : 0;
  const n = next || ch;
  return {
    top: mixColor(ch.sky[0], n.sky[0], t), bot: mixColor(ch.sky[1], n.sky[1], t), far: mixColor(ch.far, n.far, t),
    night: lerp(ch.night ? 1 : 0, n.night ? 1 : 0, t), scene: ch.scene, nextScene: n.scene, t,
  };
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.scale(ZOOM, ZOOM);
  const shx = S.shake > 0 && !CALM ? (Math.random() - 0.5) * 12 * S.shake / 0.35 : 0;
  const shy = S.shake > 0 && !CALM ? (Math.random() - 0.5) * 12 * S.shake / 0.35 : 0;
  const camX = S.camX + shx, camY = S.camY + shy;
  const sky = skyFor(camX + VW * 0.4);

  drawSky(sky, camX, camY);
  drawMid(sky, camX, camY);

  ctx.save();
  // snap the camera to whole device pixels so text stays crisp while scrolling
  const px = DPR * ZOOM;
  ctx.translate(-Math.round(camX * px) / px, -Math.round(camY * px) / px);
  if (FX.things) { drawProps(camX);
  drawSigns(camX);
  drawBoards(camX); }
  if (FX.ground) drawGround(camX, camY);
  drawPlatforms(camX);
  drawBlocks(camX);
  drawPickups(camX);
  drawEnemies(camX);
  drawDogs();
  drawNPCs();
  drawGhost();
  drawBoss();
  drawPlayer();
  drawAiCamBox();
  drawParticles();
  drawCards(camX);
  drawFloats();
  drawPows();
  if (S.debug) drawDebugWorld(camX);
  ctx.restore();
  drawSpeedLines();

  ctx.restore();
  drawVignette();
  if (FX.hud) drawHUD(sky);
  if (S.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${S.flash * (CALM ? 0.15 : 0.8)})`; ctx.fillRect(0, 0, W, H); }
  if (S.bustedT > 0) drawBusted();
  if (S.debug) drawDebugHUD();
  drawAchAndConfetti();
}

// ---------------------------------------------------------------- background
const skyC = document.createElement("canvas"), skyX = skyC.getContext("2d", { alpha: false });
let skyKey = "";
function drawSky(sky, camX, camY) {
  if (TIER <= 1) {
    // the sky barely changes: draw it once per colour change, then copy it in (cheapest op canvas has)
    const key = [sky.top, sky.bot, Math.round(sky.night * 20), canvas.width, canvas.height, ZOOM].join();
    if (key !== skyKey) {
      skyKey = key; skyC.width = canvas.width; skyC.height = canvas.height;
      const main = ctx; ctx = skyX;
      try { ctx.setTransform(DPR * ZOOM, 0, 0, DPR * ZOOM, 0, 0); drawSkyLayer(sky, 0, true); } finally { ctx = main; }
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(skyC, 0, 0); ctx.restore();
  } else drawSkyLayer(sky, camX, false);
  drawFar(sky, camX, camY);
}
function drawSkyLayer(sky, camX, still) {
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, sky.top); g.addColorStop(1, sky.bot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  // stars
  if (sky.night > 0.05) {
    ctx.fillStyle = `rgba(255,255,255,${0.8 * sky.night})`;
    for (let i = 0; i < 90; i++) {
      const x = (rnd(i) * VW * 1.5 - camX * 0.02) % VW, y = rnd(i + 99) * VH * 0.55;
      const tw = still ? 0.5 : 0.5 + 0.5 * Math.sin(S.t * 2 + i);
      ctx.fillRect((x + VW) % VW, y, 1.5 + tw, 1.5 + tw);
    }
    ctx.beginPath(); ctx.arc(VW * 0.8, VH * 0.16, 34, 0, Math.PI * 2); ctx.fillStyle = `rgba(250,245,220,${sky.night})`; ctx.fill();
  }
  if (sky.night < 0.95) {
    ctx.save(); ctx.globalAlpha = 1 - sky.night;
    const sx = VW * 0.78, sy = VH * 0.18;
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, 120);
    sg.addColorStop(0, "rgba(255,250,220,0.9)"); sg.addColorStop(1, "rgba(255,250,220,0)");
    ctx.fillStyle = sg; ctx.fillRect(sx - 120, sy - 120, 240, 240);
    // god rays
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(still ? 0.3 : S.t * 0.05);
    for (let k = 0; k < 12 * FX.rays; k++) {
      ctx.rotate(Math.PI / 6);
      ctx.fillStyle = `rgba(255,248,214,${0.07 + 0.03 * Math.sin((still ? 0 : S.t) + k)})`;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -Math.max(VW, VH)); ctx.lineTo(40, -Math.max(VW, VH)); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.beginPath(); ctx.arc(sx, sy, 40, 0, Math.PI * 2); ctx.fillStyle = "#fff6d0"; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(255,200,120,0.8)"; ctx.stroke();
    ctx.restore();
  }
}
function drawFar(sky, camX, camY) {
  // far mountains: a pale distant range, then the nearer one lit from above, then haze
  const base = (0 - camY) - 30;
  if (FX.mtn) {
  ctx.fillStyle = mix2(sky.far, sky.bot, 0.55);
  ctx.beginPath(); ctx.moveTo(0, VH);
  for (let sx = 0; sx <= VW + 20; sx += 20) {
    const wx = sx + camX * 0.06 + 900;
    const h = 210 + 80 * Math.sin(wx * 0.0028) + 40 * Math.sin(wx * 0.011 + 0.7) + 12 * Math.sin(wx * 0.04);
    ctx.lineTo(sx, base * 0.5 + VH * 0.2 - h + 30);
  }
  ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();
  const mt = base * 0.55 + VH * 0.2 - 260;
  const mg = ctx.createLinearGradient(0, mt, 0, mt + 300);
  mg.addColorStop(0, mix2(sky.far, "#fff3dc", 0.18 * (1 - sky.night))); mg.addColorStop(1, mix2(sky.far, "#000", 0.18));
  ctx.fillStyle = TIER === 0 ? sky.far : mg;
  ctx.beginPath(); ctx.moveTo(0, VH);
  for (let sx = 0; sx <= VW + 20; sx += 16) {
    const wx = sx + camX * 0.12;
    const h = 150 + 70 * Math.sin(wx * 0.0035) + 45 * Math.sin(wx * 0.009 + 1.3) + 18 * Math.sin(wx * 0.027);
    ctx.lineTo(sx, base * 0.55 + VH * 0.2 - h + 40);
  }
  ctx.lineTo(VW, VH); ctx.closePath(); ctx.fill();
  }
  if (FX.haze) {
  const hz = ctx.createLinearGradient(0, base * 0.55 + VH * 0.05, 0, base + 40);
  hz.addColorStop(0, mix2(sky.bot, sky.bot, 0, 0)); hz.addColorStop(1, mix2(sky.bot, sky.bot, 0, 0.5));
  ctx.fillStyle = hz; ctx.fillRect(0, base * 0.55 + VH * 0.05, VW, base + 40 - (base * 0.55 + VH * 0.05));
  }
  // clouds
  if (!FX.clouds) return;
  const ca = 0.85 - sky.night * 0.6, shade = mix2("#ffffff", sky.top, 0.4, ca), lit = `rgba(255,255,255,${ca})`;
  for (let i = 0; i < 8; i++) {
    const span = VW + 400;
    const x = ((rnd(i * 3) * span * 3 - camX * 0.22 - S.t * 8) % span + span) % span - 200;
    const y = 60 + rnd(i * 5) * VH * 0.28, s = 0.7 + rnd(i * 7) * 0.7;
    if (TIER > 0) { ctx.fillStyle = shade; cloud(x, y + 7 * s, s); }
    ctx.fillStyle = lit; cloud(x - 3 * s, y, s * 0.94);
    if (HQ) { ctx.fillStyle = `rgba(255,255,255,${ca * 0.6})`; cloud(x - 12 * s, y - 6 * s, s * 0.55); }
  }
}
function cloud(x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x, y, 60 * s, 22 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 35 * s, y - 14 * s, 38 * s, 26 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 30 * s, y - 8 * s, 30 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawMid(sky, camX, camY) {
  if (!FX.mid) return;
  const base = (0 - camY) + 8;
  ctx.save();
  if (sky.scene !== sky.nextScene && sky.t > 0) {
    ctx.globalAlpha = 1 - sky.t; scene(sky.scene, camX, base, sky);
    ctx.globalAlpha = sky.t; scene(sky.nextScene, camX, base, sky);
  } else scene(sky.scene, camX, base, sky);
  ctx.restore();
  if (FX.haze) {
  const g = ctx.createLinearGradient(0, base - 320, 0, base);
  g.addColorStop(0, mix2(sky.bot, sky.bot, 0, 0)); g.addColorStop(1, mix2(sky.bot, sky.bot, 0, sky.night > 0.5 ? 0.12 : 0.28));
  ctx.fillStyle = g; ctx.fillRect(0, base - 320, VW, 320);
  }
}
function scene(type, camX, base, sky) {
  const par = 0.45, tile = 230;
  const dpx = DPR * ZOOM, off = Math.round(camX * par * dpx) / dpx;   // whole device pixels: windows and walls don't shimmer
  base = Math.round(base * dpx) / dpx;
  const i0 = Math.floor(off / tile) - 1, i1 = i0 + Math.ceil(VW / tile) + 2;
  for (let i = i0; i <= i1; i++) {
    const x = i * tile - off, r = rnd(i * 13 + type.length), r2 = rnd(i * 7 + 3);
    if (type === "hills") {
      ctx.fillStyle = "#6fa35a"; ctx.beginPath(); ctx.ellipse(x + 110, base, 160, 70 + r * 60, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = "#5b8f48"; if (r2 > 0.5) { tree(x + 60, base, 0.9); tree(x + 160, base, 0.7); }
    } else if (type === "campus") {
      const h = 90 + r * 90, w = 150 + r2 * 50;
      ctx.fillStyle = "#b65a43"; ctx.fillRect(x, base - h, w, h);
      ctx.fillStyle = "#8f4232"; ctx.fillRect(x - 6, base - h - 10, w + 12, 12);
      ctx.fillStyle = "#ffe6a8";
      for (let wy = base - h + 18; wy < base - 24; wy += 26) for (let wx = x + 12; wx < x + w - 16; wx += 24) ctx.fillRect(wx, wy, 12, 14);
      if (i % 5 === 0) { ctx.fillStyle = "#a44f3a"; ctx.fillRect(x + w / 2 - 16, base - h - 70, 32, 70); ctx.beginPath(); ctx.arc(x + w / 2, base - h - 46, 11, 0, Math.PI * 2); ctx.fillStyle = "#fff"; ctx.fill(); }
      tree(x + w + 30, base, 0.8);
    } else if (type === "desert") {
      ctx.fillStyle = "#e6b56a"; ctx.beginPath(); ctx.ellipse(x + 110, base, 170, 50 + r * 50, 0, Math.PI, 0); ctx.fill();
      if (r2 > 0.7) { const h = 180 + r * 120; ctx.fillStyle = "#d4995a"; ctx.fillRect(x + 60, base - h, 60, h); ctx.fillStyle = "#fff1c9"; for (let wy = base - h + 10; wy < base - 10; wy += 18) ctx.fillRect(x + 68, wy, 44, 6); ctx.beginPath(); ctx.moveTo(x + 60, base - h); ctx.lineTo(x + 90, base - h - 40); ctx.lineTo(x + 120, base - h); ctx.fillStyle = "#c78a4d"; ctx.fill(); }
      else if (r2 > 0.3) palm(x + 150, base, 0.9 + r * 0.3);
    } else if (type === "warehouse") {
      const w = 210, h = 80 + r * 30;
      ctx.fillStyle = "#8aa0b8"; ctx.fillRect(x, base - h, w, h);
      ctx.fillStyle = "#6e849c"; ctx.beginPath(); ctx.moveTo(x - 6, base - h); ctx.lineTo(x + w / 2, base - h - 30); ctx.lineTo(x + w + 6, base - h); ctx.fill();
      ctx.fillStyle = "#5b6f86"; for (let k = 0; k < 3; k++) { ctx.fillRect(x + 20 + k * 64, base - 52, 44, 52); }
      ctx.fillStyle = "#c79a5b"; if (r2 > 0.4) { ctx.fillRect(x + w - 10, base - 26, 26, 26); ctx.fillRect(x + w + 4, base - 50, 26, 24); }
    } else if (type === "office" || type === "towers") {
      const h = (type === "towers" ? 220 : 150) + r * 150, w = 80 + r2 * 60;
      ctx.fillStyle = type === "towers" ? "#7fa7cf" : "#c9a7a2"; ctx.fillRect(x + 30, base - h, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      for (let wy = base - h + 10; wy < base - 10; wy += 16) ctx.fillRect(x + 36, wy, w - 12, 6);
      ctx.fillStyle = "rgba(255,255,255,0.18)"; ctx.fillRect(x + 30, base - h, w * 0.3, h);
    } else if (type === "city") {
      const h = 120 + r * 200, w = 90 + r2 * 70;
      ctx.fillStyle = "#1f1b44"; ctx.fillRect(x + 20, base - h, w, h);
      for (let wy = base - h + 12; wy < base - 12; wy += 20) for (let wx = x + 30; wx < x + 10 + w; wx += 18) {
        if (rnd(wx * 3.1 + wy) > 0.55) { ctx.fillStyle = rnd(wx + wy) > 0.8 ? "#9be7ff" : "#ffd98a"; ctx.fillRect(wx, wy, 9, 11); }
      }
      if (i % 4 === 0) { ctx.fillStyle = "#ff4d6d"; ctx.beginPath(); ctx.arc(x + 20 + w / 2, base - h - 8, 4 + Math.sin(S.t * 4) * 1.5, 0, Math.PI * 2); ctx.fill(); }
    }
  }
}
function tree(x, base, s) {
  ctx.fillStyle = "rgba(0,0,0,0.12)"; ctx.beginPath(); ctx.ellipse(x + 6 * s, base, 26 * s, 5 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#5e4128"; ctx.fillRect(x - 4 * s, base - 40 * s, 8 * s, 40 * s);
  ctx.fillStyle = "#3f7432"; ctx.beginPath(); ctx.arc(x + 6 * s, base - 50 * s, 24 * s, 0, Math.PI * 2); ctx.arc(x - 12 * s, base - 46 * s, 18 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4f8a3c"; ctx.beginPath(); ctx.arc(x, base - 58 * s, 24 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#6aaa50"; ctx.beginPath(); ctx.arc(x - 9 * s, base - 66 * s, 13 * s, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,220,0.25)"; ctx.beginPath(); ctx.arc(x - 12 * s, base - 70 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
}
function palm(x, base, s) {
  ctx.strokeStyle = "#8a6a3e"; ctx.lineWidth = 7 * s; ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + 14 * s, base - 60 * s, x + 6 * s, base - 110 * s); ctx.stroke();
  ctx.strokeStyle = "#3f8a3a"; ctx.lineWidth = 6 * s;
  for (let k = 0; k < 5; k++) { const a = -Math.PI / 2 + (k - 2) * 0.6; ctx.beginPath(); ctx.moveTo(x + 6 * s, base - 110 * s); ctx.quadraticCurveTo(x + 6 * s + Math.cos(a) * 30 * s, base - 130 * s + Math.sin(a) * 10 * s, x + 6 * s + Math.cos(a) * 55 * s, base - 100 * s + Math.sin(a) * 20 * s); ctx.stroke(); }
}

// ---------------------------------------------------------------- ground
function visible(x, camX, margin = 400) { return x > camX - margin && x < camX + VW + margin; }
function drawGround(camX, camY) {
  const x0 = Math.floor(camX / 6) * 6 - 12, x1 = camX + VW + 12, bottom = camY + VH + 10;
  const ch = chapterAt(camX + VW / 2);
  const dirt = ch.scene === "desert" ? "#c9935a" : ch.night ? "#3b2f4f" : "#7a5a3a";
  const verge = ch.scene === "desert" ? "#e3b26c" : ch.night ? "#2f6b4a" : "#58a04a";
  // collect segments without pits
  const segs = []; let cur = null;
  for (let x = x0; x <= x1; x += 6) {
    const y = groundY(x);
    if (y === PIT) { if (cur) { segs.push(cur); cur = null; } continue; }
    if (!cur) cur = [];
    cur.push([x, y]);
  }
  if (cur) segs.push(cur);
  // pits
  ctx.fillStyle = "#1a1420";
  W_.terrain.forEach(f => { if (f.t === "pit" && f.x1 > x0 && f.x0 < x1) { ctx.fillRect(f.x0, 10, f.x1 - f.x0, bottom); } });
  for (const seg of segs) {
    // dirt
    ctx.beginPath(); ctx.moveTo(seg[0][0], bottom);
    seg.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.lineTo(seg[seg.length - 1][0], bottom); ctx.closePath();
    const dg = ctx.createLinearGradient(0, seg[0][1], 0, seg[0][1] + 420);
    dg.addColorStop(0, mix2(dirt, "#ffffff", 0.08)); dg.addColorStop(0.35, dirt); dg.addColorStop(1, mix2(dirt, "#000000", 0.35));
    ctx.fillStyle = dg; ctx.fill();
    // soil strata that follow the road's shape
    if (HQ && FX.strata) for (const [off, a] of [[70, 0.1], [150, 0.08], [250, 0.07]]) {
      ctx.beginPath(); seg.forEach(([x, y], k) => { const yy = y + off + Math.sin(x * 0.01 + off) * 8; k ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); });
      ctx.strokeStyle = `rgba(0,0,0,${a})`; ctx.lineWidth = 10; ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${a * 0.4})`; ctx.lineWidth = 2; ctx.stroke();
    }
    // roadside grass behind the road
    if (FX.grass && ch.scene !== "desert") {
      ctx.strokeStyle = ch.night ? "#2a5c40" : "#4f9a40"; ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.beginPath();
      for (let k = 0; k < seg.length; k += 2) { const [x, y] = seg[k], r = rnd(x * 0.71); if (r < 0.35) continue; const h = 4 + r * 9; ctx.moveTo(x, y); ctx.lineTo(x - 2 + r * 4, y - h); ctx.moveTo(x + 3, y); ctx.lineTo(x + 5, y - h * 0.6); }
      ctx.stroke(); ctx.lineCap = "butt";
    }
    // verge + road
    ctx.lineJoin = "round";
    ctx.beginPath(); seg.forEach(([x, y], k) => k ? ctx.lineTo(x, y + 14) : ctx.moveTo(x, y + 14));
    ctx.strokeStyle = "#34343c"; ctx.lineWidth = 28; ctx.stroke();
    ctx.beginPath(); seg.forEach(([x, y], k) => k ? ctx.lineTo(x, y + 6) : ctx.moveTo(x, y + 6));
    ctx.strokeStyle = "rgba(255,255,255,0.07)"; ctx.lineWidth = 4; ctx.stroke();
    ctx.beginPath(); seg.forEach(([x, y], k) => k ? ctx.lineTo(x, y + 24) : ctx.moveTo(x, y + 24));
    ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 6; ctx.stroke();
    ctx.beginPath(); seg.forEach(([x, y], k) => k ? ctx.lineTo(x, y + 29) : ctx.moveTo(x, y + 29));
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); seg.forEach(([x, y], k) => k ? ctx.lineTo(x, y + 1) : ctx.moveTo(x, y + 1));
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = verge; ctx.lineWidth = 4; ctx.stroke();
    ctx.setLineDash([22, 22]); ctx.lineDashOffset = 0;
    ctx.beginPath(); seg.forEach(([x, y], k) => k ? ctx.lineTo(x, y + 15) : ctx.moveTo(x, y + 15));
    ctx.strokeStyle = "#f3d35b"; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]);
  }
  // pebbles in the dirt
  for (let x = Math.floor(x0 / 90) * 90; x < x1; x += 90) {
    const gy = groundY(x); if (gy === PIT) continue;
    const r = rnd(x * 0.37);
    ctx.fillStyle = ch.night ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.12)";
    ctx.beginPath(); ctx.ellipse(x + r * 60, gy + 60 + r * 90, 6 + r * 10, 3 + r * 5, 0, 0, Math.PI * 2); ctx.fill();
    if (r > 0.6) { ctx.beginPath(); ctx.ellipse(x + 30, gy + 140 + r * 60, 10, 5, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  // PDF skin on ramps
  W_.terrain.forEach(f => {
    if (f.t !== "ramp" || f.skin !== "pdf" || !visible(f.x0, camX)) return;
    ctx.beginPath(); ctx.moveTo(f.x0, 0);
    for (let x = f.x0; x <= f.x1; x += 6) ctx.lineTo(x, groundY(Math.min(x, f.x1 - 0.1)));
    ctx.lineTo(f.x1, 0); ctx.closePath(); ctx.fillStyle = "#fbfbfb"; ctx.fill();
    ctx.strokeStyle = "#ddd"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#e2342b"; roundRect(f.x1 - 72, -f.h * 0.55, 56, 26, 4); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("PDF", f.x1 - 44, -f.h * 0.55 + 18);
    ctx.fillStyle = "#ccc"; for (let k = 0; k < 3; k++) ctx.fillRect(f.x1 - 150 + k * 6, -14 - k * 10, 60, 3);
  });
}

function drawPlatforms(camX) {
  for (const p of W_.plats) {
    if (!visible(p.x, camX)) continue;
    const bw = 30;
    for (let x = p.x; x < p.x + p.w; x += bw) {
      const w = Math.min(bw, p.x + p.w - x);
      ctx.fillStyle = "#c46a3a"; ctx.fillRect(x, p.y, w, p.h);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(x, p.y, w, p.h);
      ctx.strokeStyle = "#8f4626"; ctx.lineWidth = 2; ctx.strokeRect(x + 1, p.y + 1, w - 2, p.h - 2);
    }
    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(p.x, p.y, p.w, 4);
  }
}
function drawBlocks(camX) {
  for (const b of W_.blocks) {
    if (!visible(b.x, camX)) continue;
    const y = b.y - Math.sin(b.bump * Math.PI) * 10;
    ctx.save();
    if (!b.hit) {
      ctx.shadowColor = "rgba(255,210,63,0.8)"; ctx.shadowBlur = FX.shadows ? (12 + Math.sin(S.t * 4) * 6) : 0;
      ctx.fillStyle = "#f5b82e"; roundRect(b.x, y, b.w, b.h, 6); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke();
      ctx.fillStyle = "#a8701a"; [[6, 6], [36, 6], [6, 36], [36, 36]].forEach(([dx, dy]) => ctx.fillRect(b.x + dx, y + dy, 5, 5));
      ctx.font = `900 30px ${FONT}`; ctx.textAlign = "center";
      ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.strokeText("?", b.x + 24, y + 35 + Math.sin(S.t * 5) * 1.5);
      ctx.fillStyle = "#fff"; ctx.fillText("?", b.x + 24, y + 35 + Math.sin(S.t * 5) * 1.5);
    } else {
      ctx.fillStyle = "#9a7b55"; roundRect(b.x, y, b.w, b.h, 6); ctx.fill();
      ctx.strokeStyle = "#6e5537"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#7cf29c"; ctx.font = `bold 22px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("✓", b.x + 24, y + 32);
    }
    ctx.restore();
  }
}
function drawCards(camX) {
  // lay out every open card left-to-right so neighbours never overlap
  const lh = SMALL ? 26 : 22;
  let prevRight = -Infinity, prevTop = 0, prevBottom = 0;
  const open = W_.blocks.filter(b => b.hit && visible(b.x, camX, 700)).sort((a, b) => a.x - b.x);
  for (const b of open) {
    const a = easeOutBack(b.cardT);
    ctx.font = `bold ${SMALL ? 21 : 17}px ${FONT}`;
    const titleW = ctx.measureText(b.title).width;
    ctx.font = `${SMALL ? 19 : 15}px ${FONT}`;
    let lines = []; b.lines.forEach(l => lines = lines.concat(wrapText(l, SMALL ? 400 : 310)));
    const w = Math.max(titleW, ...lines.map(l => ctx.measureText(l).width)) + 34;
    const h = 42 + lines.length * lh;
    const cx = b.x + 24, top = b.y - 22 - h;
    let left = cx - w / 2;
    const overlapsV = top < prevBottom && top + h > prevTop;
    if (overlapsV && left < prevRight + 12) left = prevRight + 12;
    prevRight = left + w; prevTop = top; prevBottom = top + h;
    const px = clamp(cx, left + 18, left + w - 18);   // pointer still aims at its own block
    ctx.save();
    ctx.translate(cx, b.y - 14); ctx.scale(a, a); ctx.translate(-cx, -(b.y - 14));
    ctx.shadowColor = "rgba(0,0,0,0.35)"; ctx.shadowBlur = FX.shadows ? (18) : 0; ctx.shadowOffsetY = 6;
    ctx.fillStyle = "rgba(12,15,34,0.84)"; roundRect(left, top, w, h, 12); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255,210,63,0.55)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(px - 7, top + h); ctx.lineTo(cx, top + h + 8); ctx.lineTo(px + 7, top + h); ctx.fillStyle = "rgba(12,15,34,0.84)"; ctx.fill();
    ctx.textAlign = "left"; ctx.fillStyle = "#ffd23f"; ctx.font = `bold ${SMALL ? 21 : 17}px ${FONT}`; ctx.fillText(b.title, left + 16, top + 26);
    ctx.fillStyle = "#eef2ff"; ctx.font = `${SMALL ? 19 : 15}px ${FONT}`;
    lines.forEach((l, k) => ctx.fillText(l, left + 17, top + 50 + k * lh));
    ctx.restore();
  }
}
function drawBoards(camX) {
  for (const b of W_.boards) {
    if (!visible(b.x, camX, 500) || b.pop <= 0) continue;
    const gy = groundY(b.x + 170) === PIT ? 0 : groundY(b.x + 170);
    const body = `${SMALL ? 20 : 15}px ${FONT}`; ctx.font = body;
    let lines = []; boardLines(b).forEach(l => lines = lines.concat(wrapText(fillLine(l, {}), SMALL ? 400 : 344)));
    const lh = SMALL ? 26 : 23, w = SMALL ? Math.max(384, ...lines.map(l => ctx.measureText(l).width + 36)) : 384, h = 56 + lines.length * lh;
    const bottom = gy - 215, top = bottom - h;
    // posts
    ctx.fillStyle = "#5b4636"; ctx.fillRect(b.x + 40, bottom, 10, gy - bottom); ctx.fillRect(b.x + w - 50, bottom, 10, gy - bottom);
    const a = easeOutBack(b.pop);
    ctx.save();
    ctx.translate(b.x + w / 2, bottom); ctx.scale(1, a); ctx.translate(-(b.x + w / 2), -bottom);
    ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = FX.shadows ? (22) : 0; ctx.shadowOffsetY = 8;
    ctx.fillStyle = "rgba(12,15,34,0.9)"; roundRect(b.x, top, w, h, 14); ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = "#ffd23f"; ctx.fillRect(b.x + 16, top + 14, 22, 3);
    ctx.textAlign = "left"; ctx.fillStyle = "#ffffff"; ctx.font = `bold ${SMALL ? 23 : 19}px ${FONT}`; ctx.fillText(b.title, b.x + 18, top + (SMALL ? 39 : 37));
    ctx.fillStyle = "#e3e8ff"; ctx.font = body;
    lines.forEach((l, k) => ctx.fillText(l, b.x + 18, top + (SMALL ? 66 : 62) + k * lh));
    if (b.pin) { // a map pin bobbing over the board
      const px = b.x + w - 34, py = top - 18 + Math.sin(S.t * 3) * 4;
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(px, top - 2, 9, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ff4d6d"; ctx.beginPath(); ctx.arc(px, py - 22, 13, Math.PI, 0); ctx.quadraticCurveTo(px + 13, py - 12, px, py); ctx.quadraticCurveTo(px - 13, py - 12, px - 13, py - 22); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(px, py - 22, 5, 0, Math.PI * 2); ctx.fill();
      ctx.font = `800 11px ${FONT}`; ctx.textAlign = "right"; ctx.fillStyle = "#ff8fa3"; ctx.fillText("YOU ARE HERE", px - 20, py - 18);
    }
    ctx.restore();
  }
}
function drawSigns(camX) {
  for (const s of W_.signs) {
    if (!visible(s.x, camX)) continue;
    const ch = s.ch, gy = groundY(s.x + 60) === PIT ? 0 : groundY(s.x + 60);
    ctx.fillStyle = "#6b4a2b"; ctx.fillRect(s.x + 55, gy - 120, 12, 120);
    ctx.save(); ctx.translate(s.x + 60, gy - 150);
    ctx.rotate(Math.sin(S.t * 1.5 + s.x) * 0.02); if (SMALL) ctx.scale(1.3, 1.3);
    ctx.fillStyle = "#c98a4b"; roundRect(-90, -50, 180, 90, 8); ctx.fill();
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 4; ctx.stroke();
    ctx.textAlign = "center"; ctx.fillStyle = "#3a2410";
    ctx.font = `900 20px ${FONT}`; ctx.fillText(ch.level ? `LEVEL ${ch.level}` : ch.title.toUpperCase(), 0, -20);
    ctx.font = `bold 15px ${FONT}`; ctx.fillText(ch.level ? ch.title : ch.sub, 0, 2);
    ctx.font = `11px ${FONT}`;
    const sub = ch.level ? ch.sub.split(" · ").slice(-1)[0] : "";
    ctx.fillText(sub, 0, 22);
    ctx.restore();
  }
}

function drawProps(camX) {
  for (const p of W_.props) {
    if (!visible(p.x, camX, 500)) continue;
    const gy = groundY(p.x) === PIT ? 0 : groundY(p.x);
    ctx.save();
    if (p.t === "garage") {
      ctx.fillStyle = "#4a5568"; ctx.fillRect(p.x, gy - 170, 230, 170);
      ctx.fillStyle = "#2d3748"; ctx.beginPath(); ctx.moveTo(p.x - 14, gy - 170); ctx.lineTo(p.x + 115, gy - 220); ctx.lineTo(p.x + 244, gy - 170); ctx.fill();
      ctx.fillStyle = "#a0aec0"; ctx.fillRect(p.x + 40, gy - 110, 150, 110);
      ctx.strokeStyle = "#718096"; ctx.lineWidth = 2; for (let y = gy - 104; y < gy; y += 12) { ctx.beginPath(); ctx.moveTo(p.x + 40, y); ctx.lineTo(p.x + 190, y); ctx.stroke(); }
      ctx.fillStyle = "#ff8c42"; roundRect(p.x + 30, gy - 160, 170, 34, 6); ctx.fill();
      ctx.fillStyle = "#1a202c"; ctx.font = `900 16px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("VG MOTO GARAGE", p.x + 115, gy - 137);
    } else if (p.t === "speedcam") {
      ctx.fillStyle = "#555"; ctx.fillRect(p.x - 4, gy - 190, 8, 190);
      ctx.fillStyle = "#f2f2f2"; roundRect(p.x - 26, gy - 220, 52, 34, 5); ctx.fill();
      ctx.fillStyle = "#222"; ctx.beginPath(); ctx.arc(p.x - 26, gy - 203, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#e53e3e"; ctx.beginPath(); ctx.arc(p.x + 14, gy - 211, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("SPEED CHECK", p.x, gy - 228);
    } else if (p.t === "booth") {
      ctx.fillStyle = "#7b2cbf"; ctx.fillRect(p.x, gy - 150, 140, 150);
      for (let k = 0; k < 7; k++) { ctx.fillStyle = k % 2 ? "#ffd23f" : "#ff6b6b"; ctx.fillRect(p.x + 20 + k * 14.3, gy - 120, 14.3, 120); }
      ctx.fillStyle = "#5a189a"; ctx.beginPath(); ctx.moveTo(p.x - 12, gy - 150); ctx.lineTo(p.x + 70, gy - 190); ctx.lineTo(p.x + 152, gy - 150); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `900 14px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(p.label, p.x + 70, gy - 160);
      ctx.fillStyle = "#1a1a2e"; roundRect(p.x - 10, gy - 238, 160, 30, 6); ctx.fill();
      ctx.fillStyle = "#ffd23f"; ctx.font = `bold 12px ${FONT}`; ctx.fillText(p.sub, p.x + 70, gy - 218);
    } else if (p.t === "warn") {
      ctx.fillStyle = "#555"; ctx.fillRect(p.x - 3, gy - 120, 6, 120);
      ctx.translate(p.x, gy - 140); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#ffd23f"; ctx.fillRect(-26, -26, 52, 52); ctx.strokeStyle = "#222"; ctx.lineWidth = 3; ctx.strokeRect(-22, -22, 44, 44);
      ctx.rotate(-Math.PI / 4); ctx.fillStyle = "#222"; ctx.font = `900 22px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("📅", 0, 8);
      ctx.fillStyle = "#fff"; ctx.font = `bold 14px ${FONT}`; ctx.fillText(p.text, 0, 64);
    } else if (p.t === "aicam") {
      ctx.fillStyle = "#666"; ctx.fillRect(p.x - 4, gy - 230, 8, 230); ctx.fillRect(p.x - 4, gy - 230, 50, 8);
      ctx.fillStyle = "#f0f0f0"; ctx.beginPath(); ctx.arc(p.x + 46, gy - 212, 18, 0, Math.PI); ctx.fill();
      ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(p.x + 46, gy - 204, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Math.sin(S.t * 6) > 0 ? "#ff4d6d" : "#661020"; ctx.beginPath(); ctx.arc(p.x + 58, gy - 208, 3, 0, Math.PI * 2); ctx.fill();
      const sweep = Math.sin(S.t * 1.2) * 0.4;
      ctx.translate(p.x + 46, gy - 200); ctx.rotate(sweep);
      const g = ctx.createLinearGradient(0, 0, 0, 200); g.addColorStop(0, "rgba(155,231,255,0.35)"); g.addColorStop(1, "rgba(155,231,255,0)");
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-90, 200); ctx.lineTo(90, 200); ctx.lineTo(6, 0); ctx.fill();
    } else if (p.t === "cafe") {
      ctx.fillStyle = "#6b4226"; ctx.fillRect(p.x, gy - 180, 280, 180);
      ctx.fillStyle = "#3e2414"; ctx.fillRect(p.x - 10, gy - 192, 300, 16);
      for (let k = 0; k < 10; k++) { ctx.fillStyle = k % 2 ? "#fff" : "#2f855a"; ctx.beginPath(); ctx.moveTo(p.x + k * 28, gy - 140); ctx.lineTo(p.x + k * 28 + 28, gy - 140); ctx.lineTo(p.x + k * 28 + 14, gy - 122); ctx.fill(); ctx.fillRect(p.x + k * 28, gy - 150, 28, 10); }
      ctx.fillStyle = "#ffe8b0"; ctx.fillRect(p.x + 30, gy - 110, 90, 70); ctx.fillRect(p.x + 170, gy - 100, 60, 100);
      ctx.fillStyle = "#fff"; ctx.font = `900 18px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("☕ " + (p.name || "CAFÉ"), p.x + 140, gy - 160);
      if (p.tag) { ctx.font = `bold 11px ${FONT}`; ctx.fillText(p.tag, p.x + 140, gy - 6); }
      // parked bikes
      miniBike(p.x + 320, gy, "#2b6cb0");
    } else if (p.t === "rig") {
      // gamer battlestation: desk + monitor + tower
      ctx.fillStyle = "#3a2a1a"; ctx.fillRect(p.x, gy - 70, 200, 12); ctx.fillRect(p.x + 10, gy - 58, 10, 58); ctx.fillRect(p.x + 180, gy - 58, 10, 58);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(p.x, gy - 70, 200, 12);
      ctx.fillStyle = "#111"; ctx.fillRect(p.x + 30, gy - 160, 110, 70); ctx.strokeRect(p.x + 30, gy - 160, 110, 70); ctx.fillRect(p.x + 78, gy - 90, 14, 20);
      const on = p.on;
      if (on) { const g = ctx.createLinearGradient(p.x + 34, 0, p.x + 136, 0); for (let k = 0; k <= 6; k++) g.addColorStop(k / 6, `hsl(${(S.t * 120 + k * 60) % 360},90%,60%)`); ctx.fillStyle = g; ctx.fillRect(p.x + 34, gy - 156, 102, 62); ctx.fillStyle = "#fff"; ctx.font = `900 18px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("GG", p.x + 85, gy - 118); }
      else { ctx.fillStyle = "#1b2a3a"; ctx.fillRect(p.x + 34, gy - 156, 102, 62); ctx.fillStyle = "#9aa3c7"; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("NO SIGNAL", p.x + 85, gy - 120); }
      ctx.fillStyle = "#222"; ctx.fillRect(p.x + 150, gy - 150, 44, 80); ctx.strokeRect(p.x + 150, gy - 150, 44, 80);
      for (let k = 0; k < 3; k++) { ctx.strokeStyle = on ? `hsl(${(S.t * 200 + k * 120) % 360},90%,60%)` : "#444"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(p.x + 172, gy - 132 + k * 22, 7, 0, Math.PI * 2); ctx.stroke(); }
      ctx.fillStyle = INK; roundRect(p.x + 10, gy - 200, 180, 28, 8); ctx.fill();
      ctx.fillStyle = "#9be7ff"; ctx.font = `900 13px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(`BATTLESTATION ${W_.parts.filter(q => q.got).length}/${W_.parts.length}`, p.x + 100, gy - 181);
    } else if (p.t === "shop") {
      // storefront (side ventures)
      ctx.fillStyle = INK; ctx.fillRect(p.x + 6, gy - 194, 240, 194);
      ctx.fillStyle = p.color; ctx.fillRect(p.x, gy - 200, 240, 200);
      ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeRect(p.x, gy - 200, 240, 200);
      for (let k = 0; k < 8; k++) { ctx.fillStyle = k % 2 ? "#fff" : p.awning; ctx.beginPath(); ctx.moveTo(p.x - 8 + k * 32, gy - 128); ctx.lineTo(p.x + 24 + k * 32, gy - 128); ctx.lineTo(p.x + 8 + k * 32, gy - 108); ctx.fill(); ctx.fillRect(p.x - 8 + k * 32, gy - 142, 32, 14); }
      ctx.fillStyle = "#fff8e1"; ctx.fillRect(p.x + 20, gy - 96, 110, 70); ctx.fillStyle = "#3a2a1a"; ctx.fillRect(p.x + 155, gy - 92, 60, 92);
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.strokeRect(p.x + 20, gy - 96, 110, 70); ctx.strokeRect(p.x + 155, gy - 92, 60, 92);
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(p.x + 205, gy - 46, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK; roundRect(p.x + 14, gy - 190, 212, 40, 8); ctx.fill();
      ctx.font = `italic 900 22px ${FONT}`; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.fillText(p.name, p.x + 120, gy - 162);
      ctx.fillStyle = "#ffd23f"; roundRect(p.x + 150, gy - 214, 84, 22, 6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = INK; ctx.font = `900 11px ${FONT}`; ctx.fillText("★ FOUNDER", p.x + 192, gy - 199);
      if (p.tag) { ctx.fillStyle = INK; ctx.font = `bold 12px ${FONT}`; ctx.fillText(p.tag, p.x + 75, gy - 56); }
      else { ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.font = `bold 13px ${FONT}`; ctx.fillText("OPEN ✦", p.x + 75, gy - 56); }
    } else if (p.t === "flag") {
      ctx.fillStyle = "#ddd"; ctx.fillRect(p.x - 3, gy - 260, 6, 260);
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(p.x, gy - 264, 8, 0, Math.PI * 2); ctx.fill();
      const raise = S.mode === "ending" || S.mode === "end" ? Math.min(1, S.endT / 1.2) : 0;
      const fy = gy - 40 - raise * 200;
      ctx.fillStyle = "#e53e3e"; ctx.beginPath(); ctx.moveTo(p.x + 3, fy - 40); ctx.lineTo(p.x + 70 + Math.sin(S.t * 6) * 4, fy - 26); ctx.lineTo(p.x + 3, fy - 10); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = "left"; ctx.fillText("GG!", p.x + 8, fy - 22);
      // chequered base
      for (let k = 0; k < 6; k++) { ctx.fillStyle = k % 2 ? "#111" : "#fff"; ctx.fillRect(p.x - 30 + k * 10, gy - 8, 10, 8); }
    }
    ctx.restore();
  }
}
function miniBike(x, gy, color) {
  ctx.save(); ctx.translate(x, gy); ctx.scale(0.7, 0.7);
  ctx.strokeStyle = "#111"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(-34, -18, 16, 0, Math.PI * 2); ctx.stroke(); ctx.beginPath(); ctx.arc(36, -18, 16, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(-40, -42); ctx.lineTo(4, -46); ctx.lineTo(26, -56); ctx.lineTo(30, -44); ctx.lineTo(0, -30); ctx.lineTo(-34, -34); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------- pickups / enemies
function drawPickups(camX) {
  for (const p of W_.pickups) {
    if (p.got || !visible(p.x, camX, 100)) continue;
    const bob = Math.sin(p.t * 3) * 4, y = p.y + bob;
    if (p.type === "coin") {
      const sx = Math.abs(Math.cos(p.t * 3));
      ctx.save(); ctx.translate(p.x, y); ctx.scale(Math.max(0.15, sx), 1);
      ctx.fillStyle = "#ffd23f"; ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#c79100"; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#a87700"; ctx.font = `900 10px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("XP", 0, 4);
      ctx.restore();
    } else if (p.type === "word") {
      ctx.font = `bold 13px ${FONT}`; const w = ctx.measureText(p.text).width + 18;
      ctx.fillStyle = "rgba(12,15,34,0.7)"; roundRect(p.x - w / 2, y - 13, w, 26, 13); ctx.fill();
      ctx.strokeStyle = "rgba(155,231,255,0.7)"; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = "#cdf3ff"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x, y + 5);
    } else if (p.type === "magnet") {
      ctx.save(); ctx.translate(p.x, y);
      ctx.shadowColor = "#9be7ff"; ctx.shadowBlur = FX.shadows ? (16) : 0;
      ctx.fillStyle = "#14182e"; ctx.beginPath(); ctx.arc(0, 0, 18, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
      ctx.strokeStyle = "#9be7ff"; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.lineWidth = 3; ctx.lineCap = "round";
      for (let k = 1; k <= 3; k++) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(S.t * 6 - k); ctx.beginPath(); ctx.arc(0, 7, k * 5, Math.PI * 1.25, Math.PI * 1.75); ctx.stroke(); }
      ctx.globalAlpha = 1; ctx.fillStyle = "#9be7ff"; ctx.beginPath(); ctx.arc(0, 7, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else if (p.type === "coffee") {
      ctx.save(); ctx.translate(p.x, y);
      ctx.shadowColor = "#ffb35c"; ctx.shadowBlur = FX.shadows ? (14) : 0;
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-12, -14); ctx.lineTo(12, -14); ctx.lineTo(9, 14); ctx.lineTo(-9, 14); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#8b5a2b"; ctx.fillRect(-12, -4, 24, 9);
      ctx.fillStyle = "#3a2414"; ctx.fillRect(-13, -18, 26, 5);
      ctx.strokeStyle = "rgba(255,255,255,0.7)"; ctx.lineWidth = 2;
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 6, -22); ctx.quadraticCurveTo(k * 6 + 5, -30 - Math.sin(p.t * 4 + k) * 3, k * 6, -38); ctx.stroke(); }
      ctx.restore();
    }
  }
  for (const p of W_.parts) {
    if (p.got || !visible(p.x, camX, 100)) continue;
    const y = p.y + Math.sin(S.t * 3 + p.x) * 5;
    ctx.save(); ctx.translate(p.x, y); ctx.rotate(Math.sin(S.t * 2 + p.x) * 0.15);
    ctx.shadowColor = p.color; ctx.shadowBlur = FX.shadows ? (18 + Math.sin(S.t * 6) * 6) : 0;
    ctx.fillStyle = "#151a3a"; roundRect(-24, -20, 48, 40, 8); ctx.fill(); ctx.shadowBlur = 0;
    ctx.strokeStyle = p.color; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = p.color; ctx.lineWidth = 2;
    for (let k = -2; k <= 2; k++) { ctx.beginPath(); ctx.moveTo(k * 7, -20); ctx.lineTo(k * 7, -26); ctx.moveTo(k * 7, 20); ctx.lineTo(k * 7, 26); ctx.stroke(); }
    ctx.fillStyle = "#fff"; ctx.font = `900 14px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(p.id, 0, 5);
    ctx.restore();
  }
  for (const p of W_.parcels) {
    if (p.got || !visible(p.x, camX, 100)) continue;
    const y = p.y + Math.sin(S.t * 3 + p.x) * 4;
    ctx.fillStyle = "#c68642"; ctx.fillRect(p.x - 16, y - 16, 32, 30);
    ctx.fillStyle = "#e9c46a"; ctx.fillRect(p.x - 4, y - 16, 8, 30);
    ctx.strokeStyle = "#8a5a2b"; ctx.lineWidth = 2; ctx.strokeRect(p.x - 16, y - 16, 32, 30);
    ctx.fillStyle = "#fff"; ctx.font = `bold 10px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("📦", p.x, y - 22);
  }
}
function drawEnemies(camX) {
  for (const e of W_.enemies) {
    if (!visible(e.x, camX, 200)) continue;
    if (e.t === "bug") {
      if (e.dead) { if (e.dead > 1) continue; ctx.globalAlpha = 1 - e.dead; ctx.fillStyle = "#b83227"; ctx.beginPath(); ctx.ellipse(e.x, e.y - 3, 24, 5, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; continue; }
      ctx.save(); ctx.translate(e.x, e.y); ctx.scale(e.dir, 1);
      const leg = Math.sin(S.t * 18) * 4;
      ctx.strokeStyle = "#111"; ctx.lineWidth = 2.5;
      for (let k = -1; k <= 1; k++) { ctx.beginPath(); ctx.moveTo(k * 8, -8); ctx.lineTo(k * 10 + (k % 2 ? leg : -leg), 0); ctx.stroke(); }
      ctx.fillStyle = "#d63031"; ctx.beginPath(); ctx.ellipse(0, -14, 19, 13, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-19, -14, 38, 4);
      ctx.fillStyle = "#111"; ctx.fillRect(-1, -27, 2, 15);
      [[-9, -18], [8, -20], [-4, -10], [10, -11]].forEach(([x, y]) => { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); });
      ctx.beginPath(); ctx.arc(20, -12, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(22, -14, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#111"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(22, -18); ctx.lineTo(28, -26); ctx.moveTo(19, -18); ctx.lineTo(21, -27); ctx.stroke();
      ctx.restore();
      if (e.scared > 0) { ctx.fillStyle = "#fff"; ctx.font = `bold 14px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("!!", e.x, e.y - 34); }
    } else if (e.t === "cone") {
      if (e.dead > 2) continue;
      ctx.save(); ctx.translate(e.x, e.y); ctx.rotate(e.rot || 0);
      ctx.fillStyle = "#ff7a1a"; ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-4, -42); ctx.lineTo(4, -42); ctx.lineTo(14, 0); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.fillRect(-9, -26, 18, 6); ctx.fillRect(-6, -38, 12, 4);
      ctx.fillStyle = "#333"; ctx.fillRect(-18, -4, 36, 5);
      ctx.restore();
    } else if (e.t === "meeting") {
      if (e.state === "idle") continue;
      if (e.dead) { if (e.dead > 0.8) continue; ctx.globalAlpha = 1 - e.dead / 0.8; }
      const x = e.x - 48, y = e.y - 60;
      ctx.fillStyle = "#fff"; roundRect(x, y, 96, 60, 6); ctx.fill();
      ctx.fillStyle = "#e53e3e"; roundRect(x, y, 96, 18, 6); ctx.fill(); ctx.fillRect(x, y + 10, 96, 8);
      ctx.fillStyle = "#555"; ctx.fillRect(x + 22, y - 6, 5, 12); ctx.fillRect(x + 69, y - 6, 5, 12);
      ctx.fillStyle = "#fff"; ctx.font = `bold 10px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("INVITE", e.x, y + 13);
      ctx.fillStyle = "#222"; ctx.font = `bold 11px ${FONT}`; ctx.fillText(e.label, e.x, y + 36);
      ctx.fillStyle = "#888"; ctx.font = `9px ${FONT}`; ctx.fillText(e.dead ? "Declined" : "Accept? ▸ jump on it", e.x, y + 51);
      ctx.globalAlpha = 1;
    }
  }
}

function drawDogs() {
  const Z = W_.dogsZone; if (!Z) return;
  if (P.x < Z.from - 200 || P.x > Z.to + 600) return;
  for (let k = 0; k < 3; k++) {
    const key = "dog" + k;
    if (S[key] === undefined) S[key] = Z.from + k * 40;
    const target = clamp(P.x - 90 - k * 55, Z.from, Z.to);
    S[key] = lerp(S[key], target, 0.04 + k * 0.01);
    const x = S[key], gy = groundY(x) === PIT ? 0 : groundY(x);
    const run = Math.abs(target - x) > 4, legs = run ? Math.sin(S.t * 16 + k) * 5 : 0;
    const col = ["#c8a27a", "#2d2d2d", "#f2e6d0"][k];
    ctx.save(); ctx.translate(x, gy);
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-12 + legs, 0); ctx.moveTo(10, -12); ctx.lineTo(12 - legs, 0); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -16, 16, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(16, -24, 7, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-15, -18); ctx.lineTo(-24, -26 + Math.sin(S.t * 14) * 3); ctx.stroke();
    ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(19, -26, 1.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (run && Math.abs(x - P.x) < 300) unlock("dogs");
    if (run && Math.sin(S.t * 2 + k * 2) > 0.97) float(x + 10, gy - 40, "woof!", "#fff", 13);
  }
}

function drawBoss() {
  const B = W_.boss; if (!B) return;
  // gate
  const gy = 0;
  if (!B.dead || B.deadT < 1.5) {
    const lift = B.dead ? Math.min(1, B.deadT / 1.2) * 260 : 0;
    ctx.fillStyle = "#4a5568"; ctx.fillRect(B.gate - 20, gy - 280 - lift, 26, 280);
    ctx.fillStyle = "#e53e3e"; for (let y = gy - 270 - lift; y < gy - lift; y += 40) ctx.fillRect(B.gate - 20, y, 26, 18);
  }
  if (B.dead && B.deadT > 2) return;
  if (!visible(B.x, S.camX, 300)) return;
  const dir = Math.sign(P.x - B.x) || 1;
  let alpha = 1;
  if (B.dead) alpha = Math.max(0, 1 - B.deadT / 2);
  if (B.inv > 0 && Math.floor(B.inv * 20) % 2) alpha = 0.4;
  ctx.fillStyle = "rgba(0,0,0,0.3)"; ctx.beginPath(); ctx.ellipse(B.x, 2, 70, 9, 0, 0, Math.PI * 2); ctx.fill();
  drawOutlined(B.x, B.y, 0, alpha, () => {
  if (B.dead) ctx.scale(1 + B.deadT * 0.3, 1 - B.deadT * 0.4);
  const squish = B.grounded ? 1 + Math.sin(S.t * 6) * 0.03 : 0.95;
  ctx.scale(1, squish);
  // body (suit)
  ctx.fillStyle = "#2d3748"; roundRect(-62, -118, 124, 118, 40); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.moveTo(-18, -118); ctx.lineTo(0, -70); ctx.lineTo(18, -118); ctx.fill();
  ctx.fillStyle = "#e53e3e"; ctx.beginPath(); ctx.moveTo(-6, -112); ctx.lineTo(6, -112); ctx.lineTo(9, -70); ctx.lineTo(0, -60); ctx.lineTo(-9, -70); ctx.fill();
  // head
  ctx.fillStyle = "#f1c27d"; ctx.beginPath(); ctx.arc(0, -138, 30, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#4a3426"; ctx.beginPath(); ctx.arc(0, -150, 28, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(dir * 8 - 8, -138, 4, 0, Math.PI * 2); ctx.arc(dir * 8 + 8, -138, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#111"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(dir * 8 - 16, -150); ctx.lineTo(dir * 8 - 3, -145); ctx.moveTo(dir * 8 + 16, -150); ctx.lineTo(dir * 8 + 3, -145); ctx.stroke();
  ctx.beginPath(); ctx.arc(dir * 6, -122, 7, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
  // phone in hand
  ctx.fillStyle = "#111"; ctx.fillRect(dir * 58 - 7, -80, 14, 24); ctx.fillStyle = "#9be7ff"; ctx.fillRect(dir * 58 - 5, -77, 10, 16);
  // legs
  ctx.fillStyle = "#1a202c"; ctx.fillRect(-36, -6, 26, 8); ctx.fillRect(10, -6, 26, 8);
  }, 4);
  // name + hp + speech
  if (B.active && !B.dead) {
    ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.font = `900 13px ${FONT}`; ctx.fillText("THE STAKEHOLDER", B.x, B.y - 190);
    for (let k = 0; k < 3; k++) { ctx.fillStyle = k < B.hp ? "#ff4d6d" : "rgba(255,255,255,0.25)"; ctx.fillRect(B.x - 36 + k * 26, B.y - 184, 22, 7); }
    if (B.say) {
      ctx.font = `bold 13px ${FONT}`; const w = ctx.measureText(B.say).width + 20;
      ctx.fillStyle = "#fff"; roundRect(B.x - w / 2, B.y - 230, w, 28, 12); ctx.fill();
      ctx.beginPath(); ctx.moveTo(B.x - 6, B.y - 202); ctx.lineTo(B.x, B.y - 194); ctx.lineTo(B.x + 6, B.y - 202); ctx.fill();
      ctx.fillStyle = "#222"; ctx.fillText(B.say, B.x, B.y - 211);
    }
  }
  for (const pr of S.projectiles) {
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.x * 0.05);
    ctx.fillStyle = "#f7f7f7"; ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#bbb"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(7, 4); ctx.moveTo(-4, 7); ctx.lineTo(6, -6); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "#ffd23f"; ctx.font = `bold 11px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(pr.label, pr.x, pr.y - 18);
  }
}

// ---------------------------------------------------------------- ghost + NPCs
function drawGhost() {
  if (!S.ghost || !S.showGhost || S.mode === "title") return;
  const f = S.ghost.frames[Math.min(S.ghost.frames.length - 1, Math.floor(S.playT / 0.05))];
  if (!f || !visible(f[0], S.camX, 200)) return;
  drawOutlined(f[0], f[1], f[2] / 100, 0.32, () => { drawBike(ctx, f[0] / 18, "#9be7ff"); drawRider(ERAS[f[3]] || "pm"); }, 2);
  ctx.font = `900 11px ${FONT}`; ctx.textAlign = "center"; ctx.fillStyle = "rgba(155,231,255,0.8)"; ctx.fillText(S.ghost.label ? S.ghost.label.toUpperCase() : "YOUR BEST", f[0], f[1] - 122);
}
function drawNPCs() {
  const lh = SMALL ? 24 : 18, touch = document.body.classList.contains("touch");
  for (const n of W_.npcs) {
    if (!visible(n.x, S.camX, 200)) continue;
    const gy = groundY(n.x) === PIT ? 0 : groundY(n.x), face = P.x < n.x ? -1 : 1, bob = Math.sin(S.t * 2 + n.x) * 1.5;
    ctx.save(); ctx.translate(n.x, gy);
    ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.beginPath(); ctx.ellipse(0, 2, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
    if (n.bot) { // smart doorbell on a post
      ctx.fillStyle = "#555"; ctx.fillRect(-3, -60, 6, 60);
      ctx.fillStyle = "#f4f4f4"; roundRect(-14, -100, 28, 44, 8); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#111"; ctx.beginPath(); ctx.arc(0, -86, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = Math.sin(S.t * 5) > 0 ? "#9be7ff" : "#2b6cb0"; ctx.beginPath(); ctx.arc(0, -66, 4, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.translate(0, bob); ctx.scale(face, 1);
      ctx.strokeStyle = "#2d3748"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-5, -30); ctx.lineTo(-6, -2); ctx.moveTo(5, -30); ctx.lineTo(6, -2); ctx.stroke();
      ctx.fillStyle = n.shirt; roundRect(-13, -66, 26, 40, 9); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = "#e0ac69"; ctx.beginPath(); ctx.arc(2, -78, 12, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#2b1d14"; ctx.beginPath(); ctx.arc(2, -82, 12, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(7, -78, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = n.sayT > 0 ? n.shirt : "#e0ac69"; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(8, -58); ctx.lineTo(n.sayT > 0 ? 22 : 14, n.sayT > 0 ? -72 + Math.sin(S.t * 10) * 3 : -36); ctx.stroke(); // waves when talking
    }
    ctx.restore();
    const top = gy - 104;
    if (n.sayT > 0) {
      const a = Math.min(1, n.sayT * 3, ((n.sayDur || 3.4) - n.sayT) * 6);
      ctx.globalAlpha = a; ctx.font = `bold ${SMALL ? 19 : 13}px ${FONT}`;
      const lines = wrapText(n.say, SMALL ? 330 : 230), w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 24, h = 16 + lines.length * lh + 14;
      ctx.fillStyle = "#fff"; roundRect(n.x - w / 2, top - h - 10, w, h, 10); ctx.fill();
      ctx.beginPath(); ctx.moveTo(n.x - 7, top - 10); ctx.lineTo(n.x, top - 2); ctx.lineTo(n.x + 7, top - 10); ctx.fill();
      ctx.fillStyle = "#6b7299"; ctx.font = `900 ${SMALL ? 13 : 10}px ${FONT}`; ctx.textAlign = "left"; ctx.fillText(n.name.toUpperCase(), n.x - w / 2 + 12, top - h + 4);
      ctx.fillStyle = "#14182e"; ctx.font = `bold ${SMALL ? 19 : 13}px ${FONT}`;
      lines.forEach((l, k) => ctx.fillText(l, n.x - w / 2 + 12, top - h + (SMALL ? 26 : 22) + k * lh));
      ctx.globalAlpha = 1;
    } else if (Math.abs(P.x - n.x) < 120 && S.mode === "play") {
      const y = top - 14 + Math.sin(S.t * 5) * 3;
      ctx.fillStyle = "rgba(10,13,30,0.8)"; roundRect(n.x - 44, y - 18, 88, 24, 12); ctx.fill();
      if (touch) { ctx.fillStyle = "#fff"; ctx.font = `bold 15px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("Tap Talk", n.x, y); continue; }
      ctx.fillStyle = "#fff"; roundRect(n.x - 38, y - 14, 18, 16, 4); ctx.fill();
      ctx.fillStyle = "#14182e"; ctx.font = `900 11px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(S.pad ? "Y" : "E", n.x - 29, y - 2);
      ctx.fillStyle = "#fff"; ctx.font = `bold 12px ${FONT}`; ctx.textAlign = "left"; ctx.fillText("Talk", n.x - 14, y - 1);
    } else if (!n.met) {
      ctx.fillStyle = "#ffd23f"; ctx.font = `900 16px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("…", n.x, top - 4 + Math.sin(S.t * 4) * 2);
    }
  }
}

// ---------------------------------------------------------------- player
function drawMagnetField() {
  if (P.mag <= 0) return;
  const cx = P.x, cy = P.y - 50, fade = Math.min(1, P.mag / 1.5);
  ctx.save();
  // the pull radius, with a ripple travelling inwards
  ctx.strokeStyle = `rgba(155,231,255,${0.28 * fade})`; ctx.lineWidth = 1.5; ctx.setLineDash([6, 10]); ctx.lineDashOffset = -S.t * 30;
  ctx.beginPath(); ctx.arc(cx, cy, 320, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
  const rip = 320 * (1 - ((S.t * 0.8) % 1));
  ctx.strokeStyle = `rgba(155,231,255,${0.35 * fade * (rip / 320)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, rip, 0, Math.PI * 2); ctx.stroke();
  // tethers to whatever is being pulled in
  ctx.strokeStyle = `rgba(155,231,255,${0.45 * fade})`; ctx.lineWidth = 1.5;
  for (const p of W_.pickups) { if (p.got || p.type === "magnet") continue; const d = Math.hypot(cx - p.x, cy - p.y); if (d < 320) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(p.x, p.y); ctx.stroke(); } }
  ctx.restore();
}
function drawPlayer() {
  drawMagnetField();
  if (P.inv > 0 && Math.floor(P.inv * 16) % 2 && S.bustedT <= 0) return;
  // ground shadow
  const gy = groundY(P.x);
  if (gy !== PIT) {
    const hgt = clamp((gy - P.y) / 300, 0, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.28 * (1 - hgt)})`; ctx.beginPath(); ctx.ellipse(P.x, gy + 2, 60 * (1 - hgt * 0.5), 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (P.caf > 0) { // caffeine aura
    const r = 80 + Math.sin(S.t * 12) * 6, g = ctx.createRadialGradient(P.x, P.y - 50, 10, P.x, P.y - 50, r);
    g.addColorStop(0, "rgba(255,179,92,0.55)"); g.addColorStop(1, "rgba(255,179,92,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(P.x, P.y - 50, r, 0, Math.PI * 2); ctx.fill();
  }
  drawOutlined(P.x, P.y, P.angle - P.flip, 1, () => { drawBike(ctx, P.wheel, S.rgb ? `hsl(${(S.t * 240) % 360},90%,55%)` : P.caf > 0 ? "#ff9f1c" : "#e8532f"); drawRider(S.era); });
}
function drawBike(c, wheel, color) {
  // wheels
  for (const wx of [-36, 38]) {
    c.save(); c.translate(wx, -18);
    c.fillStyle = "#151515"; c.beginPath(); c.arc(0, 0, 18, 0, Math.PI * 2); c.fill();
    c.fillStyle = "#777"; c.beginPath(); c.arc(0, 0, 11, 0, Math.PI * 2); c.fill();
    c.rotate(wheel); c.strokeStyle = "#ccc"; c.lineWidth = 2;
    for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-10, 0); c.lineTo(10, 0); c.stroke(); }
    c.fillStyle = "#333"; c.beginPath(); c.arc(0, 0, 3, 0, Math.PI * 2); c.fill();
    c.restore();
  }
  c.strokeStyle = "#999"; c.lineWidth = 5; c.lineCap = "round";
  c.beginPath(); c.moveTo(-36, -18); c.lineTo(-6, -30); c.stroke(); // swingarm
  c.beginPath(); c.moveTo(38, -18); c.lineTo(26, -58); c.stroke();  // fork
  c.fillStyle = "#3a3a3a"; c.fillRect(-8, -40, 26, 18);             // engine
  c.strokeStyle = "#b8b8b8"; c.lineWidth = 5; c.beginPath(); c.moveTo(-4, -24); c.lineTo(-50, -30); c.stroke(); // exhaust
  c.fillStyle = color; // body + tank
  c.beginPath(); c.moveTo(-46, -46); c.lineTo(-6, -48); c.lineTo(6, -58); c.lineTo(28, -60); c.lineTo(32, -50); c.lineTo(14, -40); c.lineTo(-4, -36); c.lineTo(-40, -38); c.closePath(); c.fill();
  c.fillStyle = "#222"; c.beginPath(); c.moveTo(-44, -47); c.lineTo(-8, -49); c.lineTo(-10, -52); c.lineTo(-40, -51); c.fill(); // seat
  c.fillStyle = "#fff6c2"; c.beginPath(); c.arc(34, -56, 5, 0, Math.PI * 2); c.fill();  // headlight
  c.strokeStyle = "#222"; c.lineWidth = 3; c.beginPath(); c.moveTo(22, -64); c.lineTo(30, -68); c.stroke(); // bars
}
function drawRider(era) {
  const c = ctx;
  // scarf flapping in the wind (personal touch: always riding)
  const sp = Math.min(1, Math.abs(P.vx) / 500);
  c.strokeStyle = "#ff4d6d"; c.lineWidth = 4; c.lineCap = "round";
  c.beginPath(); c.moveTo(2, -84);
  c.quadraticCurveTo(-14, -86 + Math.sin(S.t * 18) * 3 * sp, -30 * (0.4 + sp), -80 + Math.sin(S.t * 22) * 5 * sp);
  c.stroke();
  const torso = { biker: "#232428", student: "#232428", dev: "#6b7280", pm: "#1e3a8a" }[era];
  c.lineCap = "round"; c.lineJoin = "round";
  // backpack / laptop
  if (era === "student" || era === "dev") {
    c.save(); c.translate(-16, -70); c.rotate(-0.35);
    if (era === "dev") { c.fillStyle = "#cfd6de"; c.fillRect(-6, -26, 22, 16); c.fillStyle = "#9be7ff"; c.fillRect(-4, -24, 18, 11); }
    c.fillStyle = era === "dev" ? "#2d3748" : "#3f8f4a"; roundRect(-10, -14, 20, 30, 5); c.fill();
    c.restore();
  }
  // leg
  c.strokeStyle = "#2b4c7e"; c.lineWidth = 10;
  c.beginPath(); c.moveTo(-14, -50); c.lineTo(6, -46); c.lineTo(-1, -30); c.stroke();
  c.fillStyle = "#3a2a1a"; c.fillRect(-8, -32, 14, 7); // boot
  // torso
  c.strokeStyle = torso; c.lineWidth = 17;
  c.beginPath(); c.moveTo(-14, -52); c.lineTo(2, -80); c.stroke();
  if (era === "biker" || era === "student") { c.strokeStyle = "#ff8c42"; c.lineWidth = 3; c.beginPath(); c.moveTo(-10, -56); c.lineTo(4, -80); c.stroke(); }
  if (era === "pm") {
    c.fillStyle = "#fff"; c.beginPath(); c.moveTo(0, -84); c.lineTo(8, -80); c.lineTo(4, -70); c.fill();       // collar
    c.strokeStyle = "#e53e3e"; c.lineWidth = 2; c.beginPath(); c.moveTo(4, -82); c.lineTo(-2, -62); c.stroke(); // lanyard
    c.fillStyle = "#fff"; c.fillRect(-8, -64, 12, 9); c.fillStyle = "#1e3a8a"; c.font = `bold 6px ${FONT}`; c.textAlign = "center"; c.fillText("PM", -2, -57);
  }
  if (era === "dev") { c.fillStyle = "#5a606b"; c.beginPath(); c.arc(-2, -86, 9, Math.PI * 0.6, Math.PI * 1.6); c.fill(); } // hood
  // arm
  c.strokeStyle = torso; c.lineWidth = 8;
  c.beginPath(); c.moveTo(2, -78); c.lineTo(15, -66); c.lineTo(26, -64); c.stroke();
  c.fillStyle = "#222"; c.beginPath(); c.arc(27, -64, 4, 0, Math.PI * 2); c.fill(); // glove
  // helmet
  c.fillStyle = "#f4f4f4"; c.beginPath(); c.arc(9, -94, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = "#e8532f"; c.fillRect(-3, -97, 24, 3);
  c.fillStyle = "#1b2a3a"; c.beginPath(); c.moveTo(12, -98); c.quadraticCurveTo(24, -96, 22, -86); c.lineTo(12, -88); c.closePath(); c.fill();
  if (era === "pm") { // sticky notes on helmet
    c.fillStyle = "#ffe066"; c.save(); c.translate(1, -103); c.rotate(-0.3); c.fillRect(-5, -5, 10, 10); c.restore();
    c.fillStyle = "#ff9ecb"; c.save(); c.translate(-4, -94); c.rotate(0.2); c.fillRect(-4, -4, 9, 9); c.restore();
  }
  c.shadowBlur = 0;
}
function drawAiCamBox() {
  const cam = W_.props.find(p => p.t === "aicam"); if (!cam) return;
  if (Math.abs(P.x - (cam.x + 60)) > 380) return;
  const x = P.x - 58, y = P.y - 118, w = 120, h = 122;
  ctx.strokeStyle = "#ff4d6d"; ctx.lineWidth = 2.5; ctx.setLineDash([8, 5]); ctx.strokeRect(x, y, w, h); ctx.setLineDash([]);
  ctx.font = `bold 12px ${FONT}`; const label = "PERSON DETECTED · definitely not a real PM · 99%";
  const lw = ctx.measureText(label).width + 12;
  ctx.fillStyle = "#ff4d6d"; ctx.fillRect(x, y - 22, lw, 20);
  ctx.fillStyle = "#fff"; ctx.textAlign = "left"; ctx.fillText(label, x + 6, y - 8);
}
function drawParticles() {
  for (const p of S.particles) {
    ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (p.smoke ? 1 + p.t * 2 : 1), 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawFloats() {
  for (const f of S.floats) {
    ctx.globalAlpha = 1 - Math.pow(f.t / f.dur, 2);
    ctx.font = `900 ${f.size}px ${FONT}`; ctx.textAlign = "center";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}

function drawPows() {
  for (const p of S.pows) {
    const k = p.t / p.dur, sc = k < 0.18 ? 0.6 + 0.4 * easeOutBack(k / 0.18) : 1, a = k > 0.65 ? 1 - (k - 0.65) / 0.35 : 1;
    ctx.save(); ctx.translate(p.x, p.y - k * 26); ctx.scale(sc, sc); ctx.globalAlpha = a;
    ctx.font = `900 20px ${FONT}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(8,10,24,0.85)"; ctx.strokeText(p.text, 0, 0);
    ctx.fillStyle = p.color; ctx.fillText(p.text, 0, 0);
    ctx.textBaseline = "alphabetic";
    ctx.restore();
  }
}
function drawSpeedLines() {
  const sp = Math.abs(P.vx); if (CALM || S.mode !== "play" || (sp < 480 && P.caf <= 0)) return;
  const a = P.caf > 0 ? 0.5 : (sp - 480) / 400 * 0.4;
  ctx.save(); ctx.strokeStyle = P.caf > 0 ? `rgba(255,214,130,${a})` : `rgba(255,255,255,${a})`; ctx.lineCap = "round";
  for (let i = 0; i < 16; i++) {
    const y = rnd(i * 9.1) * VH, len = 80 + rnd(i * 4.2) * 160;
    const x = VW - ((S.t * (1400 + rnd(i) * 900) + rnd(i * 2.7) * VW * 2) % (VW + len * 2));
    ctx.lineWidth = 1.5 + rnd(i * 6) * 2.5; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
  }
  ctx.restore();
}
function buildOverlay(night) {
  // vignette + colour grade, drawn once at quarter size and stretched: gradients are smooth, so nobody can tell
  const w = Math.max(64, Math.ceil(W / 4)), h = Math.max(36, Math.ceil(H / 4));
  const c = mkCanvas(w, h), x = c.getContext("2d");
  if (FX.grade) {
    const lg = x.createLinearGradient(w, 0, 0, h);
    lg.addColorStop(0, night ? "rgba(140,110,255,0.10)" : "rgba(255,170,90,0.13)"); lg.addColorStop(0.5, "rgba(0,0,0,0)"); lg.addColorStop(1, "rgba(30,40,120,0.16)");
    x.fillStyle = lg; x.fillRect(0, 0, w, h);
  }
  if (FX.vignette) {
    const g = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.42)");
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  ov = { c, W, H, night, key: FX.grade + "" + FX.vignette };
}
let ov = null;
function drawVignette() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (FX.grade || FX.vignette) {
    const night = skyFor(S.camX + VW * 0.4).night > 0.5;
    if (!ov || ov.W !== W || ov.H !== H || ov.night !== night || ov.key !== FX.grade + "" + FX.vignette) buildOverlay(night);
    ctx.drawImage(ov.c, 0, 0, W, H);
  }
  if (!FX.grain) return;
  if (grain === null) try { const c = document.createElement("canvas"); c.width = c.height = 160; const g2 = c.getContext("2d"), im = g2.createImageData(160, 160);
    for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
    g2.putImageData(im, 0, 0); grain = ctx.createPattern(c, "repeat"); } catch (e) { grain = false; }
  if (grain) { ctx.save(); ctx.globalAlpha = 0.03; ctx.translate((Math.random() * 160) | 0, (Math.random() * 160) | 0); ctx.fillStyle = grain; ctx.fillRect(-160, -160, W + 160, H + 160); ctx.restore(); }
}
let grain = null;

// ---------------------------------------------------------------- HUD (screen space)
function drawHUD(sky) {
  if (S.mode === "title") return;
  const W0 = W, H0 = H; W = W / HS; H = H / HS;   // draw the HUD in a scaled space on small screens
  try { drawHUDInner(sky); } finally { W = W0; H = H0; }
}
function drawHUDInner(sky) {
  ctx.setTransform(DPR * HS, 0, 0, DPR * HS, 0, 0);
  const ch = chapterAt(P.x);
  // panel (one slim row on phones, so it never sits on top of the signs)
  const ph = SMALL ? 46 : 92, barY = SMALL ? 44 : 70, barH = SMALL ? 9 : 14;
  ctx.fillStyle = "rgba(10,14,30,0.72)"; roundRect(14, 14, 330, ph, 12); ctx.fill();
  ctx.textAlign = "left"; ctx.fillStyle = "#ffd23f"; ctx.font = `900 14px ${FONT}`;
  ctx.fillText(ch.level ? `LVL ${ch.level} · ${ch.title}` : ch.title, 28, SMALL ? 35 : 38);
  ctx.fillStyle = "#fff"; ctx.textAlign = "right"; ctx.fillText(`${S.stats.xp.toLocaleString()} XP`, 330, SMALL ? 35 : 38);
  if (!SMALL) {
    ctx.textAlign = "left"; ctx.fillStyle = "#b8c0e0"; ctx.font = `12px ${FONT}`;
    ctx.fillText(D.eras[S.era].label, 28, 58);
    ctx.textAlign = "right"; ctx.fillText(`? ${S.stats.blocks}/${W_.blocksTotal}`, 330, 58);
  }
  // disguise meter
  const pct = clamp(P.cover / 100, 0, 1);
  ctx.fillStyle = "rgba(255,255,255,0.12)"; roundRect(28, barY, 302, barH, barH / 2); ctx.fill();
  ctx.fillStyle = pct > 0.5 ? "#7cf29c" : pct > 0.25 ? "#ffd23f" : "#ff4d6d";
  if (pct > 0) { roundRect(28, barY, Math.max(barH, 302 * pct), barH, barH / 2); ctx.fill(); }
  ctx.textAlign = "left";
  if (!SMALL) { ctx.fillStyle = "#0b1020"; ctx.font = `bold 10px ${FONT}`; ctx.fillText(S.era === "biker" ? "Disguise: not needed yet" : "Disguise", 36, 81); }
  if (pct < 0.25 && S.era !== "biker" && Math.sin(S.t * 10) > 0) { ctx.fillStyle = "#ff4d6d"; ctx.font = `bold ${SMALL ? 14 : 11}px ${FONT}`; ctx.fillText("Grab buzzwords or ☕!", 28, SMALL ? 78 : 104); }

  // PC part slots
  if (W_.parts.some(q => q.got)) {
    W_.parts.forEach((q, k) => {
      const x = 360 + k * 34, y = SMALL ? 44 : 66;
      ctx.fillStyle = q.got ? q.color : "rgba(10,14,30,0.6)"; roundRect(x, y, 30, 22, 5); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = q.got ? INK : "rgba(255,255,255,0.35)"; ctx.font = `900 10px ${FONT}`; ctx.textAlign = "center"; ctx.fillText(q.id, x + 15, y + 15);
    });
  }
  // speedrun timer
  if (S.stats.start && (S.mode === "play" || S.mode === "paused")) {
    const secs = (performance.now() - S.stats.start - (S.pausedMs || 0)) / 1000;
    ctx.font = `900 14px ui-monospace, Menlo, Consolas, monospace`; ctx.textAlign = "center"; ctx.fillStyle = "#fff";
    ctx.fillText(`⏱ ${Math.floor(secs / 60)}:${String(Math.floor(secs % 60)).padStart(2, "0")}.${String(Math.floor(secs * 10) % 10)}`, SMALL ? 612 : W / 2, SMALL ? 60 : 56);
  }
  // progress bar
  const free = document.body.classList.contains("touch") ? (document.getElementById("topbar").offsetLeft / HS - 380) : 0;   // gap between panel and buttons
  const bw = free ? Math.min(420, free) : Math.min(420, W - 520), bx = free ? 368 : (W - bw) / 2;
  if (bw > 160) {
    ctx.fillStyle = "rgba(10,14,30,0.6)"; roundRect(bx - 10, 16, bw + 20, 22, 11); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.2)"; ctx.fillRect(bx, 26, bw, 3);
    W_.chapters.forEach(c => { const tx = bx + bw * c.x / W_.endX; ctx.fillStyle = "rgba(255,255,255,0.6)"; ctx.fillRect(tx - 1, 21, 2, 12); });
    const px = bx + bw * clamp(P.x / W_.endX, 0, 1);
    ctx.font = `14px ${FONT}`; ctx.textAlign = "center"; ctx.fillText("🏍️", px, 33);
  }
  // badges
  let by = SMALL ? 88 : 120;
  if (P.caf > 0) { badge(`☕ Caffeinated ${P.caf.toFixed(1)}s`, "#ffb35c", by); by += 30; }
  if (P.mag > 0) { badge(`📶 Auto-collect ${P.mag.toFixed(1)}s`, "#9be7ff", by); by += 30; }
  if (W_.autopilot && P.x > W_.autopilot.from && P.x < W_.autopilot.to) { badge("🤖 CHATBOT AUTOPILOT", "#9be7ff", by); by += 30; }

  // banner
  const b = S.banners[0];
  if (b) {
    const a = clamp(b.t < 0.25 ? b.t / 0.25 : b.t > b.dur - 0.35 ? (b.dur - b.t) / 0.35 : 1, 0, 1);
    // phones: down between the thumb buttons, so it doesn't cover the signs
    const low = SMALL && document.body.classList.contains("touch"), cx = low ? W / 2 - 22 / HS : W / 2, room = low ? W - 380 / HS - 56 : W;
    const yy = (low ? H - 54 : H * 0.17) + (1 - a) * 10;
    let subPx = Math.min(15, W / 60);
    ctx.globalAlpha = a;
    ctx.font = `900 ${Math.min(30, W / 28)}px ${FONT}`;
    const tw1 = ctx.measureText(b.title).width;
    ctx.font = `600 ${subPx}px ${FONT}`;
    let tw2 = b.sub ? ctx.measureText(b.sub).width : 0;
    if (tw2 > room) { subPx *= room / tw2; tw2 = room; }
    const pw = Math.max(tw1, tw2) + 56, ph = b.sub ? 78 : 54;
    ctx.fillStyle = "rgba(10,13,30,0.96)"; roundRect(cx - pw / 2, yy - 38, pw, ph, 14); ctx.fill();   // opaque: never mixes with a sign behind it
    ctx.fillStyle = b.color; roundRect(cx - 18, yy - 38, 36, 3, 2); ctx.fill();
    ctx.textAlign = "center"; ctx.fillStyle = b.color; ctx.font = `900 ${Math.min(30, W / 28)}px ${FONT}`;
    ctx.fillText(b.title, cx, yy);
    if (b.sub) { ctx.fillStyle = "#dfe4ff"; ctx.font = `600 ${subPx}px ${FONT}`; ctx.fillText(b.sub, cx, yy + 26); }
    ctx.globalAlpha = 1;
  }
  // toast
  if (S.toast && (S.toast.bad || (!S.busy && !S.achQueue.length))) {
    const t = S.toast, a = t.t > t.dur - 0.3 ? (t.dur - t.t) / 0.3 : 1;
    ctx.globalAlpha = a; ctx.font = `bold 16px ${FONT}`;
    // on phones, stay between the thumb buttons
    const touch = document.body.classList.contains("touch"), cx = touch ? W / 2 - 22 / HS : W / 2;
    const lines = wrapText(t.text, touch ? Math.max(200, W - 390 / HS) : W - 80);
    const w = Math.max(...lines.map(l => ctx.measureText(l).width)) + 36, h = 18 + lines.length * 20, y = H - (touch ? 14 : 54) - h;
    ctx.fillStyle = t.bad ? "rgba(229,62,62,0.92)" : "rgba(10,13,30,0.85)"; roundRect(cx - w / 2, y, w, h, 18); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.textAlign = "center"; lines.forEach((l, k) => ctx.fillText(l, cx, y + 25 + k * 20));
    ctx.globalAlpha = 1;
  }
  // hint
  if (S.hintT > 0 && S.mode === "play" && !document.body.classList.contains("touch")) {
    ctx.globalAlpha = Math.min(1, S.hintT / 2);
    ctx.font = `bold 14px ${FONT}`; ctx.textAlign = "center"; ctx.fillStyle = "rgba(10,14,30,0.7)";
    const txt = S.pad ? "Stick move   A jump ×2   B flip   Y talk   Select quest log   Start pause" : "→ move   Space jump ×2   ↓ flip in the air   E talk   H honk   Tab quest log   P pause";
    const w = ctx.measureText(txt).width + 30; roundRect(W / 2 - w / 2, H - 46, w, 30, 15); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.fillText(txt, W / 2, H - 26); ctx.globalAlpha = 1;
  }
}
function drawAchAndConfetti() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const a = S.busy ? null : S.achQueue[0];
  if (a) {
    const [ic, name, desc] = ACH[a.id];
    const slide = a.t < 0.3 ? 1 - a.t / 0.3 : a.t > 3.9 ? (a.t - 3.9) / 0.3 : 0;
    const w = 300, h = 62, x = W - w - 16 + slide * (w + 30), y = 64;
    ctx.fillStyle = INK; roundRect(x + 5, y + 5, w, h, 12); ctx.fill();
    ctx.fillStyle = "#1b2150"; roundRect(x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = "#7cf29c"; ctx.lineWidth = 3; ctx.stroke();
    ctx.font = `28px ${FONT}`; ctx.textAlign = "center"; ctx.fillStyle = "#fff"; ctx.fillText(ic, x + 34, y + 42);
    ctx.textAlign = "left"; ctx.fillStyle = "#7cf29c"; ctx.font = `900 11px ${FONT}`; ctx.fillText("ACHIEVEMENT UNLOCKED", x + 62, y + 20);
    ctx.fillStyle = "#fff"; ctx.font = `bold 16px ${FONT}`; ctx.fillText(name, x + 62, y + 39);
    ctx.fillStyle = "#b8c0e0"; ctx.font = `12px ${FONT}`; ctx.fillText(desc, x + 62, y + 55);
  }
  for (const c of S.confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -3, c.w, 6); ctx.restore();
  }
}
function badge(text, color, y) {
  ctx.font = `bold 13px ${FONT}`; const w = ctx.measureText(text).width + 24;
  ctx.fillStyle = "rgba(10,14,30,0.75)"; roundRect(14, y, w, 24, 12); ctx.fill();
  ctx.fillStyle = color; ctx.textAlign = "left"; ctx.fillText(text, 26, y + 17);
}
function drawBusted() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const a = Math.min(1, (2.4 - S.bustedT) * 4);
  ctx.fillStyle = `rgba(120,10,30,${0.55 * a})`; ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = a; ctx.textAlign = "center";
  ctx.font = `900 ${Math.min(72, W / 10)}px ${FONT}`; ctx.fillStyle = "#fff"; ctx.fillText("BUSTED!", W / 2, H / 2 - 20);
  ctx.font = `bold ${Math.min(22, W / 36)}px ${FONT}`; ctx.fillText(S.bustedLine || "", W / 2, H / 2 + 24);
  ctx.font = `14px ${FONT}`; ctx.fillStyle = "#ffd6dc"; ctx.fillText("Cover blown. Respawning…", W / 2, H / 2 + 56);
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- loop
let last = performance.now();
const perf = { n: 0, sum: 0, lock: false, pausedDrawn: false };
// ---------------------------------------------------------------- debug view (press `)
const dbg = { ft: [], last: 0 };
function drawDebugWorld(camX) {
  ctx.save(); ctx.lineWidth = 1.5; ctx.font = `11px ui-monospace, Menlo, monospace`; ctx.textAlign = "left";
  // the terrain function, sampled every 8 px
  ctx.strokeStyle = "rgba(124,242,156,0.9)"; ctx.beginPath();
  let pen = false;
  for (let x = camX - 40; x < camX + VW + 40; x += 8) { const y = groundY(x); if (y === PIT) { pen = false; continue; } pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y); pen = true; }
  ctx.stroke();
  for (const f of W_.terrain) if (f.x1 > camX && f.x0 < camX + VW) { ctx.fillStyle = "rgba(124,242,156,0.9)"; ctx.fillText(`${f.t} [${Math.round(f.x0)}–${Math.round(f.x1)}]`, f.x0 + 4, groundY(f.x0 + 1) === PIT ? 0 : groundY(f.x0 + 1) + 16); }
  // hitboxes
  const box = (x, y, w, h, c) => { ctx.strokeStyle = c; ctx.strokeRect(x, y, w, h); };
  box(P.x - 45, P.y - 110, 90, 110, "#ff4d6d");
  for (const e of W_.enemies) if (!e.dead && Math.abs(e.x - camX - VW / 2) < VW) box(e.x - 25, e.y - 50, 50, 50, "#ffb35c");
  for (const b of W_.blocks) if (Math.abs(b.x - camX - VW / 2) < VW) { box(b.x, b.y, b.w, b.h, "#9be7ff"); box(b.x - 40, b.y + b.h, b.w + 70, 6, "rgba(155,231,255,0.5)"); }
  for (const p of W_.plats) if (Math.abs(p.x - camX - VW / 2) < VW) box(p.x, p.y, p.w, 8, "#ff9ecb");
  // velocity vector + slope normal
  ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(P.x, P.y - 55); ctx.lineTo(P.x + P.vx * 0.15, P.y - 55 + P.vy * 0.15); ctx.stroke();
  ctx.fillStyle = "#ffd23f"; ctx.fillText(`v = (${Math.round(P.vx)}, ${Math.round(P.vy)})`, P.x + P.vx * 0.15 + 6, P.y - 58 + P.vy * 0.15);
  const gy = groundY(P.x);
  if (gy !== PIT) { const m = slopeAt(P.x), n = Math.hypot(1, m); ctx.strokeStyle = "rgba(124,242,156,0.9)"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(P.x, gy); ctx.lineTo(P.x + (m / n) * 40, gy - 40 / n); ctx.stroke(); }
  // ghost trail
  if (S.ghost && S.ghost.frames) { ctx.strokeStyle = "rgba(155,231,255,0.35)"; ctx.setLineDash([4, 6]); ctx.beginPath(); let on = false; for (const f of S.ghost.frames) { if (f[0] < camX - 50 || f[0] > camX + VW + 50) { on = false; continue; } on ? ctx.lineTo(f[0], f[1] - 50) : ctx.moveTo(f[0], f[1] - 50); on = true; } ctx.stroke(); ctx.setLineDash([]); }
  ctx.restore();
}
function drawDebugHUD() {
  const now = performance.now(); dbg.ft.push(now - (dbg.last || now)); dbg.last = now; if (dbg.ft.length > 120) dbg.ft.shift();
  const avg = dbg.ft.reduce((a, b) => a + b, 0) / Math.max(1, dbg.ft.length);
  const live = W_.pickups.filter(p => !p.got).length + W_.enemies.filter(e => !e.dead).length + S.particles.length;
  const rows = [
    `${(1000 / Math.max(1, avg)).toFixed(0)} fps · ${avg.toFixed(1)} ms/frame`,
    `x ${P.x.toFixed(0)}  y ${P.y.toFixed(0)}  ${P.grounded ? "grounded" : "airborne"}${P.surf ? " (platform)" : ""}`,
    `coyote ${Math.max(0, P.coyote).toFixed(2)}s · jump buffer ${Math.max(0, P.jumpBuf).toFixed(2)}s · air jumps ${P.airJumps}`,
    `cover ${P.cover.toFixed(1)} · decay ${D.eras[S.era].decay}/s · era ${S.era}`,
    `${live} live entities · ${S.particles.length} particles`,
    `canvas ${canvas.width}×${canvas.height} @${DPR}x · zoom ${ZOOM.toFixed(2)} · quality tier ${TIER}/3`,
    `ghost ${S.ghost ? S.ghost.frames.length + " frames @20Hz" : "none"} · recorded ${S.rec.length}`,
    `no engine, no libraries: ~2,500 lines of canvas + Web Audio`,
  ];
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const w = 480, h = 18 * rows.length + 40, x = 16, y = 160;
  ctx.fillStyle = "rgba(6,8,20,0.82)"; roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = "rgba(124,242,156,0.4)"; ctx.lineWidth = 1; ctx.stroke();
  ctx.font = `bold 11px ui-monospace, Menlo, monospace`; ctx.fillStyle = "#7cf29c"; ctx.textAlign = "left"; ctx.fillText("DEBUG", x + 14, y + 20);
  ctx.font = `12px ui-monospace, Menlo, monospace`; ctx.fillStyle = "#dfe4ff";
  rows.forEach((r, i) => ctx.fillText(r, x + 14, y + 40 + i * 18));
  // frame-time graph
  ctx.strokeStyle = "#7cf29c"; ctx.beginPath();
  dbg.ft.forEach((t, i) => { const gx = x + w - 130 + i, gy = y + 26 - Math.min(20, t / 2); i ? ctx.lineTo(gx, gy) : ctx.moveTo(gx, gy); }); ctx.stroke();
}
function frame(now) {
  const raw = (now - last) / 1000, dt = Math.min(0.033, raw); last = now;
  // auto quality: step down when frames run long, try one step up on a fast machine
  if (!perf.fixed && (S.mode === "play" || S.mode === "title") && raw < 0.25 && !document.hidden) {
    perf.n++; perf.sum += raw;
    if (perf.sum >= 1.5 && perf.n >= 20) {
      const avg = perf.sum / perf.n;
      perf.slow = avg > 1 / 50 ? (perf.slow || 0) + 1 : 0;   // two slow windows in a row: one is just page load
      if (perf.slow >= 2 && TIER > 0) { applyTier(TIER - 1); perf.lock = true; perf.slow = 0; }
      else if (avg < 1 / 57 && TIER < 3 && !perf.lock && (TIER < 2 || (window.devicePixelRatio || 1) > 1)) applyTier(TIER + 1);
      perf.n = 0; perf.sum = 0;
    }
  }
  // nothing moves while paused: draw once, then let the machine rest
  if (S.mode === "paused" && perf.pausedDrawn) { pollPad(); requestAnimationFrame(frame); return; }
  perf.pausedDrawn = S.mode === "paused";
  const pf = window.__game && window.__game.prof, t0 = performance.now();
  const step = Math.min(0.1, raw), n = Math.min(5, Math.max(1, Math.ceil(step / 0.0175)));
  for (let i = 0; i < n; i++) update(step / n);   // never slow-motion: small fixed-ish steps on slow frames
  updateEngine();
  const t1 = performance.now();
  render();
  if (pf) { pf.update += t1 - t0; pf.render += performance.now() - t1; pf.n++; }
  requestAnimationFrame(frame);
}
// title screen: slowly pan through the world as an attract mode
function attract(dt) {
  if (S.mode !== "title") return;
  P.x += 140 * dt; P.wheel += 140 * dt / 18;
  if (P.x > 2400) P.x = 120;
  const gy = groundY(P.x); P.y = gy === PIT ? 0 : gy; P.angle = Math.atan(slopeAt(P.x));
  S.camX = P.x - VW * 0.58; S.camY = -VH * (SMALL ? 0.74 : 0.66);
}
const _update = update;
update = function (dt) { attract(dt); _update(dt); };

// ---------------------------------------------------------------- DOM wiring
document.getElementById("btn-start").addEventListener("click", startGame);
document.getElementById("btn-resume").addEventListener("click", () => setPause(false));
document.getElementById("btn-again").addEventListener("click", () => location.reload());
document.getElementById("btn-share").addEventListener("click", async () => {
  const note = document.getElementById("share-note"), box = document.getElementById("share-text");
  try { await navigator.clipboard.writeText(S.shareText); note.textContent = "Copied. Paste it in the group chat."; }
  catch (e) { box.value = S.shareText; box.classList.remove("hidden"); box.select(); note.textContent = "Copy this:"; }
});
document.getElementById("btn-sound").addEventListener("click", toggleMute);
syncSoundBtn();
const calmBtn = document.getElementById("btn-calm"); if (calmBtn) { calmBtn.addEventListener("click", toggleCalm); syncCalmBtn(); }
// link list from data
(function fillDom() {
  const links = D.links.map(l => l.url.startsWith("mailto:")
    ? `<a href="${l.url}" target="_blank" rel="noopener">${l.url.slice(7)}</a>`
    : `<a href="${l.url}" target="_blank" rel="noopener">${l.label}</a>`).join("");
  document.querySelectorAll(".links").forEach(el => el.innerHTML = links);
})();

applyTier(store.get("ttp-tier2", 2));
window.__game = { S, P, W_, groundY, keys, FX, perf, applyTier, tier: () => TIER, prof: { render: 0, update: 0, n: 0 } };  // handy for debugging in the console
requestAnimationFrame(frame);
})();
