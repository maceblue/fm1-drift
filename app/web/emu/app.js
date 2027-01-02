// SPDX-License-Identifier: MPL-2.0
// LOOM-8's own part of fm1-base's emulator page (base/web/emu/index.html; fm1-base's build loads it as app_own.js
// beside the emulator's parts, when the emulator is switched on). It works through the page's own names (KEYMAP,
// holdDown, turn, knobs, buttons, shortcuts, controls, node): the projects saved by the earlier page, what each
// control does on hover, and LOOM-8's computer keys: Space PLAY, Enter REC, / SEQ, as everywhere on the page, not
// only on the panel. A control reached with Tab keeps Space and Enter for itself (it presses that control); one
// clicked with the mouse or a finger does not, so Space stays PLAY after playing the panel with the mouse.

import { link, linkMessage } from "./fm1_link.js";   // a real FM-1 connected (link.js, put together by tools/emu_page.py)

// the projects the page kept before it was fm1-base's (its own key), moved to fm1-base's page's key once
const OLD_STORE = "xy-emu-store", STORE = "loom-emu-store";
function moveStore() {
  try {
    const old = localStorage.getItem(OLD_STORE);
    if (old === null) return;
    if (localStorage.getItem(STORE) === null) localStorage.setItem(STORE, old);
    localStorage.removeItem(OLD_STORE);
  } catch { /* private window: nothing kept */ }
}

// what each control does, on hover and for a screen reader (the Buttons list below the panel says the same)
const TIP = { FX: "Sends and effects", SEL: "The page's list: copy, paste, weave, presets", ENV: "Envelope and filter",
  LFO: "LFO", EDIT: "The sound", GLO: "Mix, master and setup", HOME: "Arrange; held, the shift key", SAVE: "Save",
  ARP: "Players: arp, strum, hold", SEQ: "Steps; held, play the notes a step takes", PLAY: "Start / stop",
  REC: "Held: record; stopped, a tap: step record", "OCT-": "An octave down", "OCT+": "An octave up", SELECT: "Page",
  ALGORITHM: "Track", PRESETS: "Next sound", MASTER: "Volume" };
function tips() {
  for (const [n, b] of Object.entries(buttons)) if (TIP[n]) { b.hit.title = TIP[n]; b.hit.setAttribute("aria-description", TIP[n]); }
  for (const [n, k] of Object.entries(knobs)) {
    if (!TIP[n] || n === "MASTER") continue;
    const how = k.hit.getAttribute("aria-description");
    k.hit.title = TIP[n];
    k.hit.setAttribute("aria-description", how ? `${TIP[n]}. ${how}` : TIP[n]);
  }
}

// the computer's keys: fm1-base's map (white keys Q-I, A-K; black keys 1-0, -; Esc HOME; Z / X octave) and LOOM-8's
const KNOB_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End"]);
function keyboard() {
  const map = { ...KEYMAP, Space: { btn: BTN.PLAY }, Enter: { btn: BTN.REC }, Slash: { btn: BTN.SEQ } };
  let clicked = null;                    // the control the mouse or a finger last gave the focus to
  controls.addEventListener("pointerdown", (e) => { clicked = e.target.closest(".hit"); }, true);
  addEventListener("keydown", (e) => { if (e.key === "Tab") clicked = null; }, true);
  addEventListener("keydown", (e) => {
    if (!node || !shortcuts.checked || e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if (t !== document.body && t !== document.documentElement && !controls.contains(t)) return;   // the page's fields
    const hit = t.closest ? t.closest(".hit") : null;
    if (hit && hit.classList.contains("knob") && KNOB_KEYS.has(e.key)) return;   // a knob turns with its keys
    if (hit && hit !== clicked && (e.key === " " || e.key === "Enter")) return;   // reached with Tab: presses it
    if (e.code === "ArrowUp" || e.code === "ArrowDown") {
      turn(knobs.SELECT, e.code === "ArrowUp" ? 1 : -1);
      e.preventDefault(); e.stopPropagation();
      return;
    }
    const m = map[e.code];
    if (!m) return;
    e.preventDefault(); e.stopPropagation();
    if (!e.repeat) holdDown("k" + e.code, m.key !== undefined ? "key" : "btn", m.key !== undefined ? m.key : m.btn);
  }, true);
}

/** the emulator ended by itself (the worklet says so: tools/emu_page.py): say it, and offer Switch on again */
function stopped(ctx) {
  ctx.node.port.addEventListener("message", (e) => {
    const m = e.data;
    if (m && m.type === "app" && m.trap) { ctx.status("The emulator stopped (" + m.trap + "). Reload the page."); $("start").hidden = false; }
  });
}

/** the page's own volume, behind the emulated FM-1 (its sound and its files stay as they are): what the FM-1 puts out
 *  leaves room, at MASTER's end a busy beat is at -20 dB or so, so it is made 10 dB louder here, more or less by the
 *  slider; a limiter holds the loud parts, and what gets past it is rounded, never cut off */
const VOLUME = "drift-emu-volume";
export const loudness = (v) => v <= 0 ? 0 : 10 ** ((v - 50) * 0.4 / 20);    // (50: as the FM-1 puts it out; 75: +10 dB, 100: +20)
const ROOF = 0.95, KNEE = 0.8;
export function limiter(ac) {
  const lim = new DynamicsCompressorNode(ac, { threshold: -2, knee: 0, ratio: 20, attack: 0.001, release: 0.12 });
  // (the compressor makes up its own gain, by the Web Audio standard: (1 / what 0 dB comes out as) ^ 0.6. Undone here)
  const unmade = new GainNode(ac, { gain: 10 ** ((-2 + 2 / 20) * 0.6 / 20) });
  const n = 4097, curve = Float32Array.from({ length: n }, (_, i) => {
    const x = 4 * (2 * i / (n - 1) - 1), a = Math.abs(x);               // (-4 .. 4, the shaper's -1 .. 1)
    return Math.sign(x) * (a <= KNEE ? a : KNEE + (ROOF - KNEE) * Math.tanh((a - KNEE) / (ROOF - KNEE)));
  });
  const quarter = new GainNode(ac, { gain: 0.25 }), round = new WaveShaperNode(ac, { curve });
  lim.connect(unmade).connect(quarter).connect(round);
  return { input: lim, output: round };
}
function volume({ ac }) {
  const de = document.documentElement.lang === "de", mute = $("mute");
  let v = 75;
  try { const kept = localStorage.getItem(VOLUME); if (kept !== null && +kept >= 0 && +kept <= 100) v = +kept; } catch { /* private window */ }
  const boost = new GainNode(ac, { gain: loudness(v) }), lim = limiter(ac);
  gain.disconnect();
  gain.connect(boost).connect(lim.input);
  lim.output.connect(ac.destination);
  const box = document.createElement("label"), slider = document.createElement("input");
  box.className = "keys";
  Object.assign(slider, { type: "range", id: "volume", min: 0, max: 100, step: 1, value: v });
  box.append(de ? "Lautstärke " : "Volume ", slider);
  box.title = de ? "Nur im Browser. Der FM-1 selbst bleibt, wie er ist." : "In the browser only. The FM-1 itself stays as it is.";
  slider.addEventListener("input", () => {
    boost.gain.setTargetAtTime(loudness(+slider.value), ac.currentTime, 0.02);
    try { localStorage.setItem(VOLUME, slider.value); } catch { /* private window */ }
  });
  mute.after(box);
}

export function attach(ctx) {
  moveStore();
  tips();
  keyboard();
  stopped(ctx);
  volume(ctx);
  link(ctx);
}
export function message(m) { linkMessage(m); }
