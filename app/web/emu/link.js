// SPDX-License-Identifier: MPL-2.0
// A real FM-1 running Drift, connected to the browser version: its buttons, keys, knobs and MASTER work the emulated
// one, its screen and lights show the emulated one's, and it rests meanwhile (app/remote.c: the protocol). The sound is
// the browser's. It connects by a click, or at switching on (where MIDI isn't allowed yet the page asks first whether there is an FM-1). On connecting the page asks what to go on with: the FM-1's open project, the browser's, or a new one.
// Nothing is written to the FM-1 but by "Save to the FM-1", and there only after SEL on the FM-1 itself.
// tools/emu_page.py puts this after FM1 (tools/make_pages.py link_lib: the backup and samples pages' code) as
// fm1_link.js; it works through the page's own names (base/web/emu/index.html), as app.js does.
const { PB, PARTS, SAMPLES, QLink } = FM1;
const PANEL = 48, DRAW = 49, LIGHTS = 50, INPUT = 51, HEAD = [0xF0, 0x7D, 0x46, 0x4C];
const HELD = 1, PLAYING = 2, UNSAVED = 4, NO_AUTOSAVE = 8;
const ENCS = ["SELECT", "ALGORITHM", "PRESETS", "KNOB1", "KNOB2", "KNOB3", "KNOB4"];
const W = 240, DRAW_BYTES = 540, DRAW_ROWS = 40;    // (a frame: 640 bytes at most between F0 and F7, 7 to 8 packed)

const EN = {
  connect: "Connect FM-1", disconnect: "Disconnect", save: "Save to the FM-1…", cancel: "Cancel", back: "Back",
  hint: "Play the browser version with a real FM-1's knobs and keys.",
  noMidi: "This browser can't reach USB MIDI. Open this page in Chrome or Edge.",
  allow: "The browser asks whether this page may use MIDI. Allow it.",
  denied: "MIDI isn't allowed for this page. Allow it in the site settings, to the left of the address, then connect again.",
  seeking: "Looking for the FM-1…",
  none: "No FM-1 running Drift found. Connect it with a USB data cable and switch it on. Close other programs and tabs that use its MIDI.",
  old: "The Drift on the FM-1 can't do this yet. It needs version 0.2 or later.", update: "Install the update",
  offer: "Is your FM-1 connected?", without: "Play without an FM-1",
  offerSub: "With an FM-1 on the USB cable you go on with its project here and play with its knobs and keys. Next, the browser asks whether this page may use MIDI: allow it.",
  title: "What do you want to go on with?",
  device: "The project on the FM-1", deviceSub: (n) => `Project ${n} comes into the browser, and you go on working on its sound.`,
  deviceNone: "No project is open on the FM-1.",
  into: "Put it in the browser's project", over: (n, d) => `Project ${n} in the browser (${d}) is replaced.`, free: (n) => `Project ${n} in the browser is empty.`,
  browser: "What is in the browser", browserSub: "Everything stays as it is here. The FM-1's projects aren't touched.",
  fresh: "A new project", freshSub: "With new sounds, in the first free project in the browser.",
  freshFull: "With new sounds. All three projects in the browser are taken: choose where it goes when you save.",
  stopping: "Stopping the FM-1 and reading its project…", samples: (p) => `Reading the FM-1's samples: ${p}%`,
  unsaved: "The FM-1 has changes that aren't saved. Press SAVE on the FM-1, then choose again.",
  empty: "Nothing is saved in this project on the FM-1 yet. Press SAVE on the FM-1, then choose again.",
  lose: "The browser has changes that aren't saved, and they would be lost. Choose again to go on without them.",
  on: "Connected: play everything on the FM-1. The sound comes from the browser.",
  off: "Disconnected. The FM-1 plays by itself again.", lost: "The FM-1 stopped answering. Check the cable, then connect again.",
  failed: "That didn't work: ", saveTitle: "Save the browser's project to the FM-1",
  saveSub: (n) => `Project ${n} in the browser, as it is now, goes to the FM-1. Its other projects, presets and samples stay as they are.`,
  target: "Project on the FM-1", saveGo: "Save", saveOver: "What is saved in that project on the FM-1 is replaced. The FM-1 asks once more first.",
  saving: "Sending the project…", ask: "Press SEL on the FM-1 to save, or HOME to keep what is there.",
  saved: (n) => `Saved as project ${n} on the FM-1.`, declined: "Not saved. Nothing on the FM-1 changed.",
  browserUnsaved: "The project in the browser isn't saved yet. Press SAVE, then try again.",
};
const DE = {
  connect: "FM-1 verbinden", disconnect: "Trennen", save: "Auf den FM-1 speichern…", cancel: "Abbrechen", back: "Zurück",
  hint: "Spiel die Browser-Version mit den Reglern und Tasten deines FM-1.",
  noMidi: "Dieser Browser erreicht kein USB-MIDI. Öffne die Seite in Chrome oder Edge.",
  allow: "Der Browser fragt, ob diese Seite MIDI verwenden darf. Erlaube es.",
  denied: "MIDI ist für diese Seite nicht erlaubt. Erlaube es in den Website-Einstellungen links neben der Adresse und verbinde noch einmal.",
  seeking: "Der FM-1 wird gesucht…",
  none: "Kein FM-1 mit Drift gefunden. Schließ ihn mit einem USB-Datenkabel an und schalte ihn ein. Schließ andere Programme und Tabs, die sein MIDI benutzen.",
  old: "Das Drift auf dem FM-1 kann das noch nicht. Es braucht Version 0.2 oder neuer.", update: "Update installieren",
  offer: "Ist dein FM-1 angeschlossen?", without: "Ohne FM-1 spielen",
  offerSub: "Mit einem FM-1 am USB-Kabel machst du hier mit seinem Projekt weiter und spielst mit seinen Reglern und Tasten. Als Nächstes fragt der Browser, ob die Seite MIDI verwenden darf: Erlaube es.",
  title: "Womit möchtest du weitermachen?",
  device: "Mit dem Projekt vom FM-1", deviceSub: (n) => `Projekt ${n} kommt in den Browser, und du arbeitest an seinem Sound weiter.`,
  deviceNone: "Auf dem FM-1 ist kein Projekt offen.",
  into: "Im Browser ablegen als Projekt", over: (n, d) => `Projekt ${n} im Browser (${d}) wird ersetzt.`, free: (n) => `Projekt ${n} im Browser ist leer.`,
  browser: "Mit dem Stand aus dem Browser", browserSub: "Hier bleibt alles, wie es ist. Die Projekte auf dem FM-1 bleiben unberührt.",
  fresh: "Neu beginnen", freshSub: "Neues Projekt mit neuen Sounds, auf dem ersten freien Platz im Browser.",
  freshFull: "Neues Projekt mit neuen Sounds. Im Browser sind alle drei Plätze belegt: Beim Speichern wählst du, wohin es kommt.",
  stopping: "Der FM-1 wird gestoppt und sein Projekt gelesen…", samples: (p) => `Die Samples vom FM-1 werden gelesen: ${p} %`,
  unsaved: "Auf dem FM-1 sind Änderungen nicht gespeichert. Drück dort SAVE und wähle dann noch einmal.",
  empty: "In diesem Projekt ist auf dem FM-1 noch nichts gespeichert. Drück dort SAVE und wähle dann noch einmal.",
  lose: "Im Browser sind Änderungen nicht gespeichert, sie gingen verloren. Wähle noch einmal, um ohne sie weiterzumachen.",
  on: "Verbunden: Spiel alles am FM-1. Der Ton kommt aus dem Browser.",
  off: "Getrennt. Der FM-1 spielt wieder selbst.", lost: "Der FM-1 antwortet nicht mehr. Prüf das Kabel und verbinde noch einmal.",
  failed: "Das hat nicht geklappt: ", saveTitle: "Projekt aus dem Browser auf den FM-1 speichern",
  saveSub: (n) => `Projekt ${n} aus dem Browser kommt so, wie es jetzt ist, auf den FM-1. Seine anderen Projekte, Presets und Samples bleiben, wie sie sind.`,
  target: "Projekt auf dem FM-1", saveGo: "Speichern", saveOver: "Was dort in diesem Projekt gespeichert ist, wird ersetzt. Vorher fragt der FM-1 noch einmal nach.",
  saving: "Das Projekt wird übertragen…", ask: "Drück am FM-1 SEL zum Speichern oder HOME, um zu behalten, was dort ist.",
  saved: (n) => `Als Projekt ${n} auf dem FM-1 gespeichert.`, declined: "Nicht gespeichert. Auf dem FM-1 hat sich nichts geändert.",
  browserUnsaved: "Das Projekt im Browser ist noch nicht gespeichert. Drück SAVE und versuch es noch einmal.",
};
let T = EN;

// ---------------------------------------------------------------- the emulated FM-1 (app_worklet.js)
let port = null, asks = 0;
const waiting = new Map();
export function linkMessage(m) {
  const w = waiting.get(m.id);
  if (w) { waiting.delete(m.id); w(m); }
}
const emu = (m) => new Promise((done) => { const id = ++asks; waiting.set(id, done); port.postMessage({ ...m, type: "app", id }); });
const emuFrame = async (cmd, args) => [...(await emu({ cmd: "sx", bytes: Uint8Array.from([...HEAD, cmd, ...args, 0xF7]) })).bytes];
const state = (b) => ({ flags: b[2], slot: b[3] < PARTS.n ? b[3] : -1 });     // (a PANEL answer's bytes after its command)
const emuState = async (op) => state((await emuFrame(PANEL, [op])).slice(5));
/** a link to it, as the backup page gives its EXTRAS one to an FM-1 */
function emuLink() {
  const q = [];
  return { lost: false,
    send(b) { q.push(emu({ cmd: "sx", bytes: Uint8Array.from(b) }).then((m) => [...m.bytes])); return true; },
    async read() { const b = q.length ? await q.shift() : []; return b.length ? b : null; } };
}
const projects = (image) => { const has = PB.partsOf(PB.parse(image).objs, PARTS); return [0, 1, 2].map((k) => has.find((p) => p.k === k) || null); };

// ---------------------------------------------------------------- the FM-1's side of a screen: the changed pixels
/** the rectangle x, y, w x h of px in DRAW's code (app/remote.c), or null when it takes more than max bytes */
export function encode(px, x, y, w, h, max = DRAW_BYTES) {
  const out = [], kept = new Uint16Array(64);
  let c = 0;
  for (let i = 0, n = w * h; i < n;) {
    const at = (k) => px[(y + Math.floor(k / w)) * W + x + k % w], v = at(i);
    let run = 1;
    while (i + run < n && at(i + run) === v) run++;
    i += run;
    if (v !== c) {
      const k = Math.imul(v, 40503) >>> 10 & 63;
      if (kept[k] === v) { out.push(0x80 | k); run--; }
      else { const r = Math.min(run, 64); out.push(0xC0 | r - 1, v & 0xFF, v >> 8); kept[k] = v; run -= r; }
      c = v;
    }
    for (; run > 0; run -= 128) out.push(Math.min(run, 128) - 1);
    if (out.length > max) return null;
  }
  return out;
}
/** the next rectangle to send for the FM-1's screen (shown) to become want: { x, y, w, h, code }, or null */
export function nextRect(want, shown) {
  let y = 0;
  const span = (r) => {                              // the row's changed columns
    let a = r * W, b = a + W - 1;
    while (a <= b && want[a] === shown[a]) a++;
    if (a > b) return null;
    while (want[b] === shown[b]) b--;
    return [a - r * W, b - r * W];
  };
  while (y < W && !span(y)) y++;
  if (y === W) return null;
  for (let rows = DRAW_ROWS; ; rows >>= 1) {
    let x0 = W, x1 = -1, h = 0;
    for (; h < rows && y + h < W; h++) {
      const s = span(y + h);
      if (!s) break;
      x0 = Math.min(x0, s[0]); x1 = Math.max(x1, s[1]);
    }
    for (let w = x1 - x0 + 1; ; w = Math.ceil(w / 2)) {
      const code = encode(want, x0, y, w, h);
      if (code) return { x: x0, y, w, h, code };
      if (rows > 1) break;                           // (fewer rows first, then half of one)
    }
  }
}

// ---------------------------------------------------------------- holding the FM-1 as the panel
/** the FM-1 on input / output held; on: { input(report), gone() } */
function hold(input, output, on) {
  const shown = new Uint16Array(W * W), low = (v, n) => Array.from({ length: n }, (_, i) => v >>> 7 * i & 127);
  let want = null, leds = null, ledsSent = "", busy = null, seq = 0, alive = 0, over = false, ending = null;
  const now = () => performance.now();
  function send(cmd, args, done) {
    busy = { cmd, frame: Uint8Array.from([...HEAD, cmd, ...args, 0xF7]), at: now(), tries: 1, seq: args[0], done };
    try { output.send(busy.frame); } catch { end(true); }
  }
  function end(lost) {
    if (over) return;
    over = true; busy = null;
    input.onmidimessage = null;
    if (ending) ending();
    else if (lost) on.gone();
  }
  function next() {
    if (over) return;
    const t = now();
    if (busy) {
      if (t - busy.at < 400) return;
      if (busy.tries >= 6 || input.state === "disconnected") { end(true); return; }
      busy.tries++; busy.at = t;                     // (an answer lost: the same again)
      try { output.send(busy.frame); } catch { end(true); }
      return;
    }
    if (ending) { send(PANEL, [0], () => end(false)); return; }
    if (t - alive > 1000) { alive = t; send(PANEL, [1]); return; }
    if (leds && leds.join() !== ledsSent) {
      const [b, k, db, dk] = leds, play = 1 << BTN.PLAY, green = 1 << 14, rec = b >>> BTN.REC & 1;
      ledsSent = leds.join();                        // (PLAY: green, red while recording)
      send(LIGHTS, [...low(!rec && b & play ? b & ~play | green : b, 3), ...low(k, 4), ...low(!rec && db & play ? db & ~play | green : db, 3), ...low(dk, 4)]);
      return;
    }
    const r = want && nextRect(want, shown);
    if (!r) return;
    const from = want;
    seq = seq + 1 & 127;
    send(DRAW, [seq, ...low(r.x, 2), r.y & 127, r.y >> 7, ...low(r.w, 2), r.h, ...FM1.pack7(Uint8Array.from(r.code))], (a) => {
      if (a[1]) { shown.forEach((v, i) => { shown[i] = ~from[i]; }); if (a[1] === 2) alive = 0; return; }
      for (let y = r.y; y < r.y + r.h; y++) shown.set(from.subarray(y * W + r.x, y * W + r.x + r.w), y * W + r.x);
    });
  }
  input.onmidimessage = (e) => {
    const d = e.data;
    if (!d || d.length < 6 || HEAD.some((v, i) => d[i] !== v)) return;
    const a = [...d.slice(5, d.length - 1)];
    if (d[4] === INPUT && a.length >= 15) {
      if (!ending) on.input({ buttons: a[0] | a[1] << 7, keys: a[2] | a[3] << 7 | a[4] << 14 | a[5] << 21, turns: a.slice(6, 13).map((v) => v - 64), master: a[13] | a[14] << 7 });
    } else if (busy && d[4] === busy.cmd && (busy.cmd !== DRAW || a[0] === busy.seq)) {
      const done = busy.done;
      busy = null;
      if (done) done(a);
      next();
    }
  };
  const timer = setInterval(next, 100);              // (the emulator's pictures come 30 times a second, and run it too: in
                                                     // a tab in the background a timer alone would be too slow)
  next();
  return {
    frame(m) { if (m.fb) want = m.fb; leds = [m.buttons, m.keys, m.dimButtons, m.dimKeys]; next(); },
    /** let go: the FM-1 is itself again */
    end() { return new Promise((r) => { ending = r; setTimeout(() => end(false), 1500); next(); }).then(() => clearInterval(timer)); },
    bye() { try { output.send([...HEAD, PANEL, 0, 0xF7]); } catch { /* gone */ } },
    stop() { clearInterval(timer); },
  };
}

// ---------------------------------------------------------------- the page's part
const CSS = `
.fm1-link { display: flex; flex-wrap: wrap; gap: .5rem .9rem; align-items: center; margin: 0 0 .9rem; }
.fm1-link button, .fm1-ask button { font: inherit; cursor: pointer; }
.fm1-link > button { border-radius: 999px; padding: .5rem 1.1rem; font-weight: 600; border: 1px solid var(--accent); background: transparent; color: var(--accent); }
.fm1-link > button.go { background: var(--accent); color: var(--on-accent); }
.fm1-link p { margin: 0; flex: 1 1 16rem; }
.fm1-ask { width: min(34rem, calc(100vw - 2rem)); box-sizing: border-box; border: 1px solid var(--rule); border-radius: 14px; background: var(--card, var(--ground)); color: var(--ink); padding: 1.3rem; }
.fm1-ask::backdrop { background: rgb(0 0 0 / .45); }
.fm1-ask h2 { margin: 0 0 .9rem; font-size: 1.25rem; }
.fm1-ask .pick { display: block; width: 100%; text-align: left; margin: 0 0 .7rem; padding: .8rem 1rem; border: 1px solid var(--muted); border-radius: 10px; background: transparent; color: inherit; }
.fm1-ask .pick:hover:not(:disabled) { border-color: var(--accent); }
.fm1-ask .pick b { display: block; }
.fm1-ask .pick span, .fm1-ask .note { color: var(--muted); font-size: .92rem; }
.fm1-ask .note { margin: -.2rem 0 .9rem 1rem; }
.fm1-ask select { font: inherit; }
.fm1-ask :disabled { opacity: .55; cursor: default; }
.fm1-ask .said { min-height: 1.4em; margin: .4rem 0 .8rem; font-weight: 600; }
.fm1-ask .row { display: flex; gap: .7rem; justify-content: flex-end; }
.fm1-ask .row button { border-radius: 999px; padding: .45rem 1.1rem; border: 1px solid var(--muted); background: transparent; color: inherit; }
.fm1-ask .row button.go { background: var(--accent); color: var(--on-accent); border-color: var(--accent); }
`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const slots = (at) => { const s = el("select"); for (const k of [0, 1, 2]) s.append(new Option(String(k + 1), k)); s.value = String(at); return s; };

export function link(ctx) {
  const box = document.querySelector(".devicebox");
  if (!box || document.querySelector(".fm1-link")) return;
  if (document.documentElement.lang === "de") T = DE;
  port = ctx.node.port;
  document.head.append(el("style", { textContent: CSS }));
  const go = el("button", { type: "button", id: "fm1-connect", className: "go", textContent: T.connect });
  const save = el("button", { type: "button", id: "fm1-save", textContent: T.save, hidden: true });
  const said = el("p", { id: "fm1-said", textContent: T.hint });
  said.setAttribute("role", "status");
  box.before(el("div", { className: "fm1-link" }, go, save, said));
  const say = (t, ...more) => said.replaceChildren(t, ...more);
  const why = (e) => T.failed + (e && e.message || e);
  let held = null, dev = null, lastFb = null, lastMaster = null;

  port.addEventListener("message", (e) => {
    const m = e.data;
    if (!m || m.type !== "frame") return;
    if (m.fb) lastFb = m.fb;
    if (held) held.frame(m);
  });

  // what the FM-1's hands do, on the page's own controls (a press lasts as long as a mouse's at least: holdDown, letGo)
  let down = new Set();
  function input(r) {
    const now = new Set();
    for (let i = 0; i < 14; i++) if (r.buttons >>> i & 1) now.add("db" + i);
    for (let i = 0; i < 27; i++) if (r.keys >>> i & 1) now.add("dk" + i);
    for (const id of now) if (!down.has(id)) holdDown(id, id[1] === "b" ? "btn" : "key", +id.slice(2));
    for (const id of down) if (!now.has(id)) letGo(id);
    down = now;
    ENCS.forEach((n, i) => { if (r.turns[i]) turn(knobs[n], r.turns[i]); });
    if (lastMaster === null || Math.abs(r.master - lastMaster) > 24) {   // (the pot's last bits move by themselves)
      turn(knobs.MASTER, (r.master - master) / 64);
      lastMaster = r.master;
    }
  }
  const handsOff = () => input({ buttons: 0, keys: 0, turns: [], master: lastMaster ?? master });
  function take() {
    lastMaster = null;
    held = hold(dev.input, dev.output, { input, gone() { off(); say(T.lost); } });
    if (window.emuLast) held.frame({ ...window.emuLast, fb: lastFb });
    go.textContent = T.disconnect;
    go.className = "";
    save.hidden = false;
  }
  async function letGoOf() { const h = held; held = null; handsOff(); if (h) await h.end(); }
  function off() {
    if (held) held.stop();
    held = null;
    handsOff();
    go.textContent = T.connect;
    go.className = "go";
    save.hidden = true;
  }
  addEventListener("pagehide", () => { if (held) held.bye(); });
  // closing or reloading the page with changes the autosave hasn't kept yet: the browser asks first
  let unsaved = false;
  setInterval(async () => { unsaved = !!((await emuState(2)).flags & UNSAVED); }, 500);
  let forget = false;                                // (Factory reset, pressed twice: that is asking enough)
  const reset = document.getElementById("reset");
  if (reset) reset.addEventListener("click", () => { if (reset.dataset.armed) forget = true; }, { capture: true });
  addEventListener("beforeunload", (e) => { if (unsaved && !forget) { e.preventDefault(); e.returnValue = true; } });

  const devFrame = async (link, op) => {             // PANEL over the backup page's Link -> its state, null: no answer
    for (let t = 0; t < 2; t++) {
      link.drain();
      link.send([...HEAD, PANEL, op, 0xF7]);
      for (const end = Date.now() + (op === 3 ? 4000 : 700); Date.now() < end;) {
        const p = await link.read(end - Date.now());
        if (p && p[4] === PANEL && p[1] === 0x7D && p[2] === 0x46 && p[5] === op) return state(p.slice(5));
      }
    }
    return null;
  };

  /** auto: at switching on. MIDI allowed already: the FM-1 looked for at once; not asked for yet: the page's own
   *  question first (the browser's alone says nothing about an FM-1); refused once: only by the click */
  async function connect(auto) {
    if (!navigator.requestMIDIAccess) { if (!auto) say(T.noMidi); return; }
    let may = "";
    try { may = (await navigator.permissions.query({ name: "midi", sysex: true })).state; } catch { /* not known here */ }
    if (auto && (may === "denied" || (may !== "granted" && !(await offer())))) return;
    if (may !== "granted") say(T.allow);
    let access;
    try { access = await navigator.requestMIDIAccess({ sysex: true }); } catch { say(T.denied); return; }
    say(T.seeking);
    const res = await FM1.seekLink(access);
    if (!res.link) { say(T.none); return; }
    const { input: i, output: o } = res.link;
    res.link.close();
    dev = { input: i, output: o };
    const l = new QLink(i, o), st = await devFrame(l, 2);
    l.close();
    if (!st) { say(T.old + " ", el("a", { href: new URL("../install/", document.baseURI).href, textContent: T.update })); return; }
    say("");
    const how = await ask(st);
    if (how) { take(); say(T.on); } else say(T.hint);
  }

  /** at switching on: play with an FM-1 or without? true: with */
  function offer() {
    const yes = el("button", { type: "button", id: "fm1-with", className: "go", textContent: T.connect }), no = el("button", { type: "button", id: "fm1-without", textContent: T.without });
    const d = el("dialog", { className: "fm1-ask" }, el("h2", { id: "fm1-offer-h", textContent: T.offer }), el("p", { textContent: T.offerSub }), el("div", { className: "row" }, no, yes));
    d.setAttribute("aria-labelledby", "fm1-offer-h");
    document.body.append(d);
    return new Promise((done) => {
      const finish = (v) => { d.close(); d.remove(); done(v); };
      yes.addEventListener("click", () => finish(true));
      no.addEventListener("click", () => finish(false));
      d.addEventListener("cancel", (e) => { e.preventDefault(); finish(false); });
      d.showModal();
    });
  }
  /** the question on connecting; true: the FM-1 may be held now */
  async function ask(st) {
    await new Promise((r) => setTimeout(r));         // (the emulator's own state first)
    const mine = projects((await emu({ cmd: "make" })).image), full = mine.every(Boolean), none = st.slot < 0;
    const pick = (b, s) => el("button", { type: "button", className: "pick" }, el("b", { textContent: b }), el("span", { textContent: s }));
    const a = pick(T.device, none ? T.deviceNone : T.deviceSub(st.slot + 1)), b = pick(T.browser, T.browserSub), c = pick(T.fresh, full ? T.freshFull : T.freshSub);
    a.id = "fm1-from-device"; b.id = "fm1-from-browser"; c.id = "fm1-fresh";
    const into = slots(Math.max(st.slot, 0)), warn = el("span"), h = el("h2", { id: "fm1-ask-h", textContent: T.title });
    const told = el("p", { className: "said" }), no = el("button", { type: "button", textContent: T.cancel });
    told.setAttribute("role", "status");
    into.id = "fm1-into";
    const what = () => { const p = mine[+into.value]; warn.textContent = " " + (p ? T.over(+into.value + 1, p.said) : T.free(+into.value + 1)); };
    into.addEventListener("change", what);
    what();
    const note = el("p", { className: "note", hidden: none }, el("label", {}, T.into + " ", into), warn);
    const d = el("dialog", { className: "fm1-ask" }, h, a, note, b, c, told, el("div", { className: "row" }, no));
    d.setAttribute("aria-labelledby", "fm1-ask-h");
    document.body.append(d);
    a.disabled = none;
    return new Promise((done) => {
      let sure = false, working = false;
      const finish = (v) => { d.close(); d.remove(); done(v); };
      const run = (job) => async () => {
        if (working) return;
        working = true;
        const off = [a, b, c, into, no].filter((x) => !x.disabled);
        for (const x of off) x.disabled = true;
        let ok = false;
        try { told.textContent = ""; ok = await job(); } catch (e) { told.textContent = why(e); }
        working = false;
        if (ok) { finish(true); return; }
        for (const x of off) x.disabled = false;
      };
      // the browser's own work saved first, as its autosave would; what can't be: said once
      const keepMine = async () => {
        if (!((await emuState(3)).flags & UNSAVED) || sure) return true;
        sure = true;
        told.textContent = T.lose;
        return false;
      };
      a.addEventListener("click", run(async () => {
        told.textContent = T.stopping;
        const l = new QLink(dev.input, dev.output);
        try {
          const now = await devFrame(l, 3);
          if (!now) throw new Error(T.lost);
          if (now.flags & UNSAVED) { told.textContent = T.unsaved; return false; }
          const { image } = await PB.backup(l), to = +into.value;
          if (now.slot < 0 || !projects(image)[now.slot]) { told.textContent = T.empty; return false; }
          if (!(await keepMine())) return false;
          await bank(l, (p) => { told.textContent = T.samples(Math.round(100 * p)); });
          const { rc } = await emu({ cmd: "take", image: PB.only(image, PARTS, now.slot, to), slot: to });
          if (rc) throw new Error("code " + rc);
          return true;
        } finally { l.close(); }
      }));
      b.addEventListener("click", run(async () => true));
      c.addEventListener("click", run(async () => (await keepMine()) && !(await emu({ cmd: "fresh" })).rc));
      no.addEventListener("click", () => finish(false));
      d.addEventListener("cancel", (e) => { e.preventDefault(); if (!working) finish(false); });
      d.showModal();
    });
  }
  /** the user's samples on the FM-1 into the browser, when it has other ones (LOOM-8's own are in the browser build) */
  async function bank(l, onPart) {
    const head = async (k) => {                      // the bank's header, 224 bytes a request
      const out = [];
      for (let at = 0; at < 2016; at += 224) {
        k.send([...HEAD, 17, 0, at & 127, at >> 7 & 127, 0, 224 & 127, 224 >> 7, 0xF7]);
        let p;
        do p = await k.read(3000); while (p && (p[4] !== 17 || p[6] !== (at & 127) || p[7] !== (at >> 7 & 127)));
        if (!p || p[9]) return null;
        out.push(...FM1.unpack7(p.slice(10, -1)).subarray(0, 224));
      }
      return FM1.parseHeader(Uint8Array.from([...out, ...new Array(32).fill(255)]));
    };
    const theirs = await head(l);
    if (!theirs || !theirs.entries.some((e) => !FM1.isFactory(e))) return;
    const own = await head(emuLink());
    if (own && own.crc === theirs.crc && own.dataLen === theirs.dataLen && own.count === theirs.count) return;
    await SAMPLES.restore(emuLink(), await SAMPLES.backup(l, onPart));
  }

  /** the browser's open project onto the FM-1, into the project chosen there; the FM-1 asks too */
  async function saveTo() {
    const st = await emuState(3);
    if (st.slot < 0 || st.flags & UNSAVED) { say(T.browserUnsaved); return; }
    const image = (await emu({ cmd: "make" })).image;
    const to = slots(st.slot), yes = el("button", { type: "button", className: "go", textContent: T.saveGo }), no = el("button", { type: "button", textContent: T.cancel });
    to.id = "fm1-to"; yes.id = "fm1-save-go";
    const d = el("dialog", { className: "fm1-ask" }, el("h2", { id: "fm1-save-h", textContent: T.saveTitle }), el("p", { textContent: T.saveSub(st.slot + 1) }),
      el("p", {}, el("label", {}, T.target + " ", to)), el("p", { textContent: T.saveOver }), el("div", { className: "row" }, no, yes));
    d.setAttribute("aria-labelledby", "fm1-save-h");
    document.body.append(d);
    const ok = await new Promise((done) => {
      yes.addEventListener("click", () => done(true));
      no.addEventListener("click", () => done(false));
      d.addEventListener("cancel", () => done(false));
      d.showModal();
    });
    const at = +to.value;
    d.close(); d.remove();
    if (!ok || !held) return;
    say(T.saving);
    await letGoOf();
    const l = new QLink(dev.input, dev.output);
    let end = T.declined;
    try {
      const rc = await PB.restore(l, PB.only(image, PARTS, st.slot, at), (what) => { if (what === "ask") say(T.ask); });
      if (!rc) end = T.saved(at + 1);
      else if (rc !== PB.DECLINED && rc !== PB.TIMEOUT) end = T.failed + (PB.ERRORS[rc] || "code " + rc);
    } catch (e) { end = why(e); }
    let back = null;                                 // (the FM-1 shows its own answer a moment, then listens again)
    for (let k = 0; k < 5 && !back; k++) back = await devFrame(l, 2);
    l.close();
    if (!back) { off(); say(T.lost); return; }
    take();
    say(end);
  }

  const busy = (job) => async () => {
    go.disabled = save.disabled = true;
    try { await job(); } catch (e) { say(why(e)); }
    go.disabled = save.disabled = false;
  };
  go.addEventListener("click", busy(async () => {
    if (!held) { await connect(false); return; }
    await letGoOf();
    off();
    say(T.off);
  }));
  save.addEventListener("click", busy(saveTo));
  busy(() => connect(true))();
}
