// =====================================================================
//  Office layer: greets the viewer by name, keeps a shared leaderboard
//  and lets everyone race the office record holder's ghost.
//  Only works when hosted as a Claude artifact with db + user declared;
//  everywhere else it quietly does nothing and the game is unchanged.
//
//  scores/<userId>  { time, xp, blocks, parts, ach, at }   small, listed
//  ghosts/<userId>  { time, frames: [[x, y, angle, era], ...] }  20 Hz
// =====================================================================
{
  const $ = (id) => document.getElementById(id);
  const mmss = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  const firstName = (n) => (n || "").trim().split(/\s+/)[0] || "";
  const ok = (r) => r && Number.isFinite(r.time) && r.time > 5 && r.time < 3600;
  let db = null, user = null, me = null, rows = [], mine = null, canPost = true;

  async function boot() {
    if (!window.claude || typeof claude.use !== "function") return;
    const [d, u] = await Promise.all([claude.use("db"), claude.use("user")]);
    db = d; user = u;
    if (user) {
      try { me = await user.id(); } catch (e) {}
      greet();
      try { if ((await user.can("data.write")) === false) canPost = false; } catch (e) {}
    }
    if (db) listen();
  }

  async function greet() {
    try {
      const p = await user.me(), name = firstName(p && p.name);
      if (!name) return;
      const owner = await user.isOwner().catch(() => false);
      const el = $("hello");
      el.textContent = owner ? `Hey ${name}. Testing it again?` : `Hey ${name}. Glad you clicked.`;
      el.classList.remove("hidden");
    } catch (e) {}
  }

  function listen() {
    let settled = false;
    const timer = setTimeout(() => { if (!settled) note("The leaderboard can't be reached right now."); }, 10000);
    db.collection("scores").orderBy("time").limit(10).onSnapshot(async (snap) => {
      if (!snap.metadata.fromCache) { settled = true; clearTimeout(timer); }
      rows = snap.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(ok);
      await render();
      loadChampionGhost();
    }, () => { settled = true; clearTimeout(timer); note("The leaderboard can't be reached right now."); });
    if (me) db.doc("scores/" + me).get().then(s => { if (s.exists) mine = s.data(); }).catch(() => {});
  }

  async function names(ids) {
    if (!user || !ids.length) return {};
    try { return await user.profiles(ids); } catch (e) { return {}; }
  }

  async function render() {
    const ps = await names(rows.map(r => r.id));
    const nameOf = (id) => (ps[id] && ps[id].name) || "Someone";
    // title screen line
    const ob = $("office-best");
    if (rows.length) {
      const top = rows[0];
      ob.textContent = "";
      const b = document.createElement("b"); b.textContent = mmss(top.time);
      ob.append("Office record: ", b, top.id === me ? " by you. Defend it." : ` by ${firstName(nameOf(top.id))}. Their ghost rides with you.`);
      ob.classList.remove("hidden");
    }
    // end screen table
    const list = $("board"); list.textContent = "";
    for (const r of rows) {
      const li = document.createElement("li"); if (r.id === me) li.className = "me";
      const n = document.createElement("div"); n.textContent = r.id === me ? `${nameOf(r.id)} (you)` : nameOf(r.id);
      const meta = document.createElement("span"); meta.textContent = `${Number(r.blocks) || 0}/16 blocks · ${Number(r.parts) || 0}/6 parts`;
      const t = document.createElement("b"); t.textContent = mmss(r.time);
      li.append(n, meta, t); list.append(li);
    }
    $("board-wrap").classList.toggle("hidden", !rows.length && !$("board-note").textContent);
  }

  async function loadChampionGhost() {
    const top = rows[0], G = window.__game;
    if (!top || top.id === me || !G || G.S.mode !== "title") return;
    if (G.S.officeGhost && G.S.officeGhost.id === top.id && G.S.officeGhost.time === top.time) return;
    try {
      const g = await db.doc("ghosts/" + top.id).get();
      const d = g.exists && g.data();
      if (!d || !Array.isArray(d.frames) || !d.frames.length) return;
      const ps = await names([top.id]);
      G.S.officeGhost = { id: top.id, time: top.time, frames: d.frames, label: firstName(ps[top.id] && ps[top.id].name) || "Someone" };
    } catch (e) {}
  }

  function note(text) { $("board-note").textContent = text; $("board-wrap").classList.remove("hidden"); }

  window.addEventListener("ttp-finish", async (e) => {
    const r = e.detail;
    if (!db || !me) return;
    if (!canPost) { note("Your time is saved on this device. Posting to the board needs Contributor access to this page."); return; }
    if (mine && ok(mine) && mine.time <= r.time) { note(`Your board time is still ${mmss(mine.time)}.`); return; }
    const G = window.__game, frames = G ? G.S.rec : [];
    try {
      await db.doc("scores/" + me).set({ time: r.time, xp: r.xp, blocks: r.blocks, parts: r.parts, ach: r.ach, at: new Date().toISOString() });
      mine = { time: r.time };
      note(rows.length && r.time < rows[0].time ? "New office record. Everyone else now races your ghost." : "Posted to the office board.");
      if (frames.length && frames.length < 9000) await db.doc("ghosts/" + me).set({ time: r.time, frames });
    } catch (err) {
      note(err && err.code === "invalid_argument"
        ? "Your time is saved on this device. Posting to the board needs Contributor access to this page."
        : "Couldn't post your time just now.");
    }
  });

  boot();
}
