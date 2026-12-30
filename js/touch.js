// =====================================================================
//  Touch controls for phones and tablets. Each button sends the same
//  key events the keyboard does, so game.js needs no special cases.
// =====================================================================
{
  const isTouch = () => matchMedia("(pointer: coarse)").matches || "ontouchstart" in window;
  const send = (type, key) => window.dispatchEvent(new KeyboardEvent(type, { key, bubbles: true }));

  const pad = document.getElementById("touch");
  const buttons = [
    { id: "t-left",  key: "ArrowLeft",  label: "◀", hold: true },
    { id: "t-right", key: "ArrowRight", label: "▶", hold: true },
    { id: "t-talk",  key: "e",          label: "Talk" },
    { id: "t-flip",  key: "ArrowDown",  label: "Flip" },
    { id: "t-jump",  key: " ",          label: "Jump", hold: true },
  ];
  pad.innerHTML = `<div class="tl">${buttons.slice(0, 2).map(b => `<button id="${b.id}" aria-label="${b.key}">${b.label}</button>`).join("")}</div>`
    + `<div class="tr">${buttons.slice(2).map(b => `<button id="${b.id}">${b.label}</button>`).join("")}</div>`;

  for (const b of buttons) {
    const el = document.getElementById(b.id);
    let down = false;
    const press = (e) => { e.preventDefault(); if (down) return; down = true; el.classList.add("on"); send("keydown", b.key); if (!b.hold) setTimeout(release, 60); };
    const release = () => { if (!down) return; down = false; el.classList.remove("on"); send("keyup", b.key); };
    el.addEventListener("pointerdown", press);
    for (const ev of ["pointerup", "pointercancel", "pointerleave"]) el.addEventListener(ev, release);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // small top-bar buttons that only make sense without a keyboard
  const bar = document.getElementById("topbar");
  const extra = [["t-log", "Quest log", "Tab"], ["t-pause", "Pause", "p"]].map(([id, label, key]) => {
    const el = document.createElement("button");
    el.className = "btn touch-only"; el.id = id; el.textContent = label;
    el.addEventListener("click", () => { send("keydown", key); setTimeout(() => send("keyup", key), 30); });
    bar.prepend(el); return el;
  });

  const apply = () => document.body.classList.toggle("touch", isTouch());
  apply();
  window.addEventListener("touchstart", () => { if (!document.body.classList.contains("touch")) document.body.classList.add("touch"); }, { once: true, passive: true });

  // tapping the empty world during play counts as a jump, for people who ignore the buttons
  document.getElementById("game").addEventListener("pointerdown", (e) => {
    if (!document.body.classList.contains("touch") || !window.__game || window.__game.S.mode !== "play") return;
    send("keydown", " "); setTimeout(() => send("keyup", " "), 120);
  });
  void extra;
}
