// SPDX-License-Identifier: MPL-2.0
// A real FM-1 connected to the browser version (app/web/emu/link.js, app/remote.c), in Chromium: the page as
// ./build.sh --web makes it, and behind its Web MIDI a second app.wasm, the FM-1: the same firmware, its SysEx as USB
// hands it on, its buttons and knobs turned here; the backup and restore frames (base/device/backup.c) stood in for.
//   node tests/host/link_page.mjs app/build/emu [SCREENSHOT DIR|-] [USER BANK.bin]
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { extname, join } from "node:path";

const dir = process.argv[2] || "app/build/emu", shots = process.argv[3] === "-" ? "" : process.argv[3], bank = process.argv[4];
let chromium;
for (const at of ["../../package.json", "../../../fm1-reader/tools/a11y/package.json"])
  try { ({ chromium } = createRequire(new URL(at, import.meta.url))("playwright")); break; } catch { /* the next */ }
if (!chromium) { console.log("  skipped: no Playwright"); process.exit(0); }
if (shots) mkdirSync(shots, { recursive: true });
let bad = 0;
const check = (ok, what) => { console.log(`  ${ok ? "ok  " : "FAIL"} ${what}`); if (!ok) bad++; };

const TYPES = { ".js": "text/javascript", ".html": "text/html", ".wasm": "application/wasm" };
let maxAge = 0, swap = (f, t) => t;                   // (a kept copy, another version: the test of that below)
const server = createServer((q, r) => {
  const f = join(dir, q.url.split("?")[0].replace(/\/$/, "/index.html"));
  if (!existsSync(f)) { r.writeHead(404); r.end(); return; }
  const old = swap(f, "") || f.endsWith("index.html") ? Buffer.from(swap(f, readFileSync(f, "utf8"))) : readFileSync(f);
  r.writeHead(200, { "content-type": TYPES[extname(f)] || "text/plain", ...(maxAge ? { "cache-control": `max-age=${maxAge}` } : {}) });
  r.end(old);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/`;
const made = readFileSync(join(dir, "fm1_link.js"), "utf8"), lib = made.slice(0, made.indexOf("// SPDX-License-Identifier", made.indexOf("return { PB, SAMPLES")));

// the FM-1, in the page before its own scripts
function fakeFM1({ lib, old, dead }) {
  const { PB, SAMPLES } = new Function(lib + "\nreturn FM1;")();
  const dev = window.dev = { saves: [], sel: true, dead, lights: 0, asked: 0 };
  let ex, mem;
  const input = Object.assign(new EventTarget(), { id: "i", name: "LOOM-8 FM-1", state: "connected", onmidimessage: null, open: async () => {} });
  const say = (bytes) => setTimeout(() => {
    if (dev.dead) return;
    const e = new Event("midimessage");
    e.data = Uint8Array.from(bytes);
    input.dispatchEvent(e);
    if (input.onmidimessage) input.onmidimessage(e);
  }, 1);
  const split = (b) => { for (let i = b.indexOf(0xF0); i >= 0;) { const j = b.indexOf(0xF7, i); say(b.slice(i, j + 1)); i = b.indexOf(0xF0, j + 1); } };
  const drain = () => { const n = ex.loom_x_out_len(); if (n) { split(new Uint8Array(mem.buffer, ex.loom_x_out(), n).slice()); ex.loom_x_out_clear(); } };
  const le = (v) => [v & 255, v >>> 8 & 255, v >>> 16 & 255, v >>> 24 & 255];
  let pull = null;                                // a restore under way: { want, got, image }
  const read = (addr, len) => say([0xF0, ...PB.pack7((() => { const b = [0, 0x59, 0x30, 8, 0, 0, 0, ...le(addr), len & 255, len >> 8, 0]; return [...b, ~b.slice(6).reduce((a, v) => a + v, 0) & 255]; })()), 0xF7]);
  const output = { id: "o", name: "LOOM-8 FM-1", state: "connected", open: async () => {}, send(data) {
    const d = Uint8Array.from(data);
    if (dev.dead) return;
    if (d.length > 642) throw new Error("a frame of " + d.length);
    if (d[1] === 0x7D && d[2] === 0x53) { if (d[4] === 1) say([0xF0, 0x7D, 0x53, 0x52, 1, 1, ...[..."LOOM-8 0.2"].map((c) => c.charCodeAt(0)), 0, 0xF7]); return; }
    if (d[1] === 0x7D && d[2] === 0x46) {
      if (old && d[4] >= 48) return;
      if (d[4] === 50) dev.lights++;
      new Uint8Array(mem.buffer, ex.loom_x_sx_buf(), d.length).set(d);
      ex.loom_x_sx(d.length);
      drain();
      return;
    }
    const f = PB.parseFrame([...d]);
    if (!f) return;
    if (f.cmd === PB.BU_REQ) {
      const n = ex.web_backup_make(), img = new Uint8Array(mem.buffer, ex.web_backup_buf(), n).slice();
      for (let i = 0; i < n; i += 128) say(PB.frame(PB.BU_REQ, [...le(i), ...img.subarray(i, i + 128)]));
      say(PB.frame(PB.BU_END, [...le(n), ...le(PB.crc32(img)), 0, 0]));
    } else if (f.cmd === PB.RS_REQ) {
      pull = { n: f.body[0] | f.body[1] << 8 | f.body[2] << 16, got: [] };
      read(0, Math.min(512, pull.n));
    } else if (f.cmd === 0x30 && pull) {
      const addr = (f.body[1] | f.body[2] << 8 | f.body[3] << 16 | f.body[4] << 24) >>> 0;
      if (addr === PB.ASK_ADDR) {
        if (dev.sel) {
          new Uint8Array(mem.buffer, ex.web_backup_buf(), pull.n).set(pull.got.slice(0, pull.n));
          dev.saves.push(ex.web_backup_restore(pull.n));
        }
        read(dev.sel ? PB.OK_ADDR : PB.FAIL_ADDR | PB.DECLINED, 8);
        pull = null;
      } else {
        pull.got.push(...f.body.slice(8));
        if (pull.got.length < pull.n) read(pull.got.length, Math.min(512, pull.n - pull.got.length)); else read(PB.ASK_ADDR, 8);
      }
    }
  } };
  const on = (async () => {
    const wasi = new Proxy({ clock_time_get: (i, p, o) => { new DataView(mem.buffer).setBigUint64(o, BigInt(Math.round(performance.now() * 1e6)), true); return 0; },
      environ_sizes_get: (a, b) => { const v = new DataView(mem.buffer); v.setUint32(a, 0, true); v.setUint32(b, 0, true); return 0; },
      fd_prestat_get: () => 8, fd_write: (fd, iov, n, o) => { new DataView(mem.buffer).setUint32(o, 0, true); return 0; } }, { get: (t, k) => (k in t ? t[k] : () => 0) });
    const { instance } = await WebAssembly.instantiate(await (await fetch("app.wasm")).arrayBuffer(), { wasi_snapshot_preview1: wasi, env: new Proxy({}, { get: () => () => 0 }) });
    ex = instance.exports; mem = ex.memory;
    if (ex._initialize) ex._initialize();
    ex.web_master(3000); ex.web_boot(); ex.web_render(1024);
    dev.ex = ex;
    dev.fb = () => new Uint16Array(mem.buffer, ex.web_fb(), 57600).slice();
    dev.load = (img) => {                         // the user's samples put on it, as the samples page does
      const q = [];
      return SAMPLES.restore({ lost: false, send(b) { new Uint8Array(mem.buffer, ex.loom_x_sx_buf(), b.length).set(b); ex.loom_x_sx(b.length);
        q.push([...new Uint8Array(mem.buffer, ex.loom_x_out(), ex.loom_x_out_len())]); ex.loom_x_out_clear(); return true; }, read: async () => q.shift() || null }, Uint8Array.from(img));
    };
    dev.peak = 0;
    let t = performance.now();
    setInterval(() => {                           // (its clock: the page's)
      const n = Math.min(4410, Math.round((performance.now() - t) * 44.1)) & ~127;
      t += n / 44.1;
      for (let i = 0; i < n; i += 128) { ex.web_render(128); for (const v of new Float32Array(mem.buffer, ex.web_out_l(), 128)) dev.peak = Math.max(dev.peak, Math.abs(v)); }
      drain();
    }, 5);
  })();
  navigator.requestMIDIAccess = async () => { dev.asked++; await on; return { inputs: new Map([["i", input]]), outputs: new Map([["o", output]]), onstatechange: null }; };
  window.devOn = on;
}

const b = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
async function open({ old = false, dead = false, lang = "", allowed = false, may = "denied" } = {}) {
  const ctx = await b.newContext({ viewport: { width: 1000, height: 1000 }, deviceScaleFactor: shots ? 2 : 1 });
  if (allowed) await ctx.grantPermissions(["midi", "midi-sysex"], { origin: url });
  const page = await ctx.newPage();
  page.errs = [];
  page.on("pageerror", (e) => page.errs.push(e.message));
  if (lang) await page.addInitScript((l) => document.addEventListener("DOMContentLoaded", () => { document.documentElement.lang = l; }), lang);
  // (what the browser would say about MIDI: refused, so that only the click connects, unless the test wants it)
  if (!allowed) await page.addInitScript((state) => { navigator.permissions.query = async () => ({ state }); }, may);
  await page.addInitScript(fakeFM1, { lib, old, dead });
  await page.goto(url);
  await page.evaluate(() => window.devOn);
  await page.click("#go");
  await page.waitForSelector("#fm1-connect");
  await page.waitForFunction(() => /^On/.test(document.querySelector("#status").textContent));
  return page;
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const said = (p) => p.locator("#fm1-said").innerText();
const shot = async (p, name) => { if (shots) await p.screenshot({ path: join(shots, name + ".png") }); };
const until = (p, fn, arg, ms = 8000) => p.waitForFunction(fn, arg, { timeout: ms }).then(() => true, () => false);
// the FM-1's screen is the browser's, pixel by pixel (the browser's drawn canvas keeps the colours exactly)
const same = (p) => until(p, () => {
  const c = document.querySelector("#screen"), n = c.width / 240, px = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, fb = window.dev.fb();
  let lit = 0;
  for (let y = 0; y < 240; y++) for (let x = 0; x < 240; x++) {
    const v = fb[y * 240 + x], q = (v >> 8 | v << 8) & 0xFFFF, i = ((y * n + (n >> 1)) * c.width + x * n + (n >> 1)) * 4;
    if (Math.abs(px[i] - (q >> 11) * 255 / 31) > 2 || Math.abs(px[i + 1] - (q >> 5 & 63) * 255 / 63) > 2 || Math.abs(px[i + 2] - (q & 31) * 255 / 31) > 2) return false;
    if (v) lit++;
  }
  return lit > 1000;
});
const press = async (p, i) => { await p.evaluate((m) => window.dev.ex.web_buttons(m), 1 << i); await sleep(60); await p.evaluate(() => window.dev.ex.web_buttons(0)); await sleep(150); };
const knob = (p, role, n) => p.evaluate(([r, k]) => window.dev.ex.web_enc(r, k), [role, n]);
const devSlot = (p, s) => p.evaluate((k) => window.dev.ex.loom_x_slot(k) >>> 0, s);
const B = { GLO: 5, HOME: 6, PLAY: 10 };

{ // an FM-1 with Drift 0.1
  const p = await open({ old: true });
  await p.click("#fm1-connect");
  check(await until(p, () => /0\.2/.test(document.querySelector("#fm1-said").textContent)), `an older Drift: ${await said(p)}`);
  check(await p.evaluate(() => !document.querySelector("dialog")), "no question then");
  await p.context().close();
}
{ // MIDI allowed already: asked at switching on, without a click
  const p = await open({ allowed: true });
  check(await until(p, () => document.querySelector("dialog[open] #fm1-from-browser")), "asked at switching on");
  check(await p.evaluate(() => window.dev.lights === 0), "nothing held before the answer");
  await p.click("#fm1-from-browser");
  check(await until(p, () => /Connected/.test(document.querySelector("#fm1-said").textContent)) && await same(p), `connected: ${await said(p)}`);
  check(!p.errs.length, `no page errors ${p.errs}`);
  await p.context().close();
}
{ // the same without an FM-1 that answers
  const p = await open({ allowed: true, dead: true });
  check(await until(p, () => /^No FM-1/.test(document.querySelector("#fm1-said").textContent), null, 15000), `no FM-1: ${await said(p)}`);
  check(await p.evaluate(() => !document.querySelector("dialog")), "no question then");
  await p.context().close();
}
{ // MIDI not asked for yet: the page asks for the FM-1 at switching on, and goes on to what to work on
  const p = await open({ lang: "de", may: "prompt" });
  check(await until(p, () => document.querySelector("dialog[open] #fm1-with")), "asked for an FM-1 at switching on");
  await sleep(200);
  await shot(p, "fm1-angeschlossen");
  check(await p.evaluate(() => window.dev.asked === 0), "the browser's own question not before the answer");
  await p.click("#fm1-with");
  check(await until(p, () => document.querySelector("dialog[open] #fm1-from-device")), "then what to go on with");
  await p.context().close();
  const q = await open({ may: "prompt" });
  await q.click("#fm1-without");
  await sleep(300);
  check(await q.evaluate(() => !document.querySelector("dialog") && window.dev.asked === 0 && !document.querySelector("#fm1-connect").disabled), "without one: nothing more asked, the button stays");
  await q.context().close();
}
{ // the page's volume: louder than the FM-1 puts it out, never cut off, and kept
  const p = await open();
  const r = await p.evaluate(async () => {
    const { limiter, loudness } = await import("./app_own.js");
    const through = async (peak) => {             // a 220 Hz tone of that peak (the FM-1's), a second of it
      const ac = new OfflineAudioContext(1, 44100, 44100), o = new OscillatorNode(ac, { frequency: 220 }), g = new GainNode(ac, { gain: peak * loudness(75) }), l = limiter(ac);
      o.connect(g).connect(l.input); l.output.connect(ac.destination); o.start();
      const out = (await ac.startRendering()).getChannelData(0), end = out.subarray(22050, 22050 + 44100 / 2);
      let re = 0, im = 0, all = 0;                 // (what isn't the tone: the distortion)
      end.forEach((v, i) => { const w = 2 * Math.PI * 220 * i / 44100; re += v * Math.cos(w); im += v * Math.sin(w); all += v * v; });
      const tone = 2 * (re * re + im * im) / end.length;
      return { max: out.reduce((a, v) => Math.max(a, Math.abs(v)), 0), end: end.reduce((a, v) => Math.max(a, Math.abs(v)), 0), thd: Math.sqrt(Math.max(0, all - tone) / all) };
    };
    return { soft: await through(0.05), loud: await through(0.4), over: await through(1), same: loudness(50), off: loudness(0) };
  });
  check(r.same === 1 && r.off === 0 && Math.abs(r.soft.end / 0.05 - 3.162) < 0.05, `10 dB louder: ${(r.soft.end / 0.05).toFixed(2)} times`);
  check(r.soft.thd < 0.002 && r.loud.thd < 0.02, `clean: ${(100 * r.soft.thd).toFixed(2)} % soft, ${(100 * r.loud.thd).toFixed(2)} % at the FM-1's loudest`);
  check(r.over.max <= 0.951 && r.loud.end > 0.55, `never over the top: ${r.over.max.toFixed(3)} at most, a loud part at ${r.loud.end.toFixed(2)}`);
  await p.fill("#volume", "90");
  check(await p.evaluate(() => localStorage.getItem("drift-emu-volume")) === "90", "the slider's place is kept");
  check(!p.errs.length, `no page errors ${p.errs}`);
  await p.context().close();
}
{ // a new version on the server, the files of the one before kept by the browser for 10 minutes: the new one runs
  maxAge = 600;
  const c = await b.newContext(), p = await c.newPage();
  const word = () => p.evaluate(async () => (await import("./app_own.js")).which);
  swap = (f, t) => f.endsWith("app_own.js") ? t + "\nexport const which = 1;" : t;
  await p.goto(url); await p.evaluate(() => emuFresh);
  check(await word() === 1, "the version before");
  swap = (f, t) => f.endsWith("app_own.js") ? t + "\nexport const which = 2;" : f.endsWith("index.html") ? t.replace(/(const EMU_VERSION = ")[0-9a-f]+/, "$1abc123") : t;
  await p.goto("about:blank"); await p.goto(url);
  check(await p.waitForFunction(() => EMU_VERSION === "abc123", null, { timeout: 5000 }).then(() => true, () => false), "the new page, without a forced reload");
  await p.evaluate(() => emuFresh);
  check(await word() === 2, "and its new scripts");
  swap = (f, t) => t; maxAge = 0;
  await c.close();
}
{ // what is made while it plays: kept without a stop, and the browser asks before it closes too early
  const p = await open();
  const raw = () => p.evaluate(() => localStorage.getItem("loom-emu-store"));
  const tap = async (i) => { await p.evaluate((n) => holdDown("t", "btn", n), i); await sleep(120); await p.evaluate(() => letGo("t")); await sleep(250); };
  await sleep(3500);
  await tap(B.GLO);
  await tap(B.PLAY);
  const was = await raw();
  await p.evaluate(() => turn(knobs.KNOB4, -9));
  await sleep(900);
  const asked = [];
  p.on("dialog", async (d) => { asked.push(d.type()); await d.dismiss(); });
  await p.mouse.click(5, 5);
  p.close({ runBeforeUnload: true });
  await sleep(700);
  check(asked.join() === "beforeunload", `closing with changes not saved asks first (${asked})`);
  check(await until(p, (w) => localStorage.getItem("loom-emu-store") !== w, was), "saved while it plays");
  check(await p.evaluate(() => buttons.PLAY && window.emuLast && (window.emuLast.buttons >>> 10 & 1) === 1), "and it plays on");
  await sleep(1200);
  const end = p.waitForEvent("close", { timeout: 4000 }).then(() => true, () => false);
  p.close({ runBeforeUnload: true });
  check(await end && asked.length === 1, "then it closes without a question");
}
{ // the browser's state, the controls, the FM-1 at rest, letting go
  const p = await open({ lang: "de" });
  await sleep(3500);                                  // (the FM-1's start animation over)
  const before = await p.evaluate(() => [...window.dev.fb()]);
  await p.click("#fm1-connect");
  await p.waitForSelector("dialog[open]");
  check((await p.locator("dialog .pick").count()) === 3, `asked: ${(await p.locator("dialog .pick b").allInnerTexts()).join(" / ")}`);
  await sleep(200);
  await shot(p, "frage");
  check(await p.evaluate(() => document.querySelector("dialog").scrollWidth <= document.querySelector("dialog").clientWidth), "the question fits");
  await p.click("#fm1-from-browser");
  check(await until(p, () => /Verbunden/.test(document.querySelector("#fm1-said").textContent)), `connected: ${await said(p)}`);
  check(await same(p), "the FM-1 shows the browser's screen");
  await press(p, B.GLO);
  await sleep(300);
  check(await same(p), "GLO pressed on the FM-1: the browser's page, shown on both");
  await shot(p, "verbunden");
  const page1 = await p.evaluate(() => [...window.dev.fb()].join());
  await knob(p, 0, 1);
  await sleep(400);
  check((await p.evaluate(() => [...window.dev.fb()].join())) !== page1 && await same(p), "SELECT turned on the FM-1: another page, on both");
  await p.evaluate(() => { window.dev.ex.web_master(4096); });
  check(await until(p, () => document.querySelector('[aria-label^="MASTER"]')?.getAttribute("aria-valuenow") === "100" || master === 4096), "MASTER follows the FM-1's");
  await p.evaluate(() => { window.dev.peak = 0; });
  await p.evaluate(() => window.dev.ex.web_keys(1 << 5));
  check(await until(p, () => keyMask === 1 << 5), "a key held on the FM-1 is held in the browser");
  await sleep(200);
  await p.evaluate(() => window.dev.ex.web_keys(0));
  check(await until(p, () => keyMask === 0), "and let go");
  await press(p, B.PLAY);
  await sleep(500);
  check((await p.evaluate(() => window.dev.peak)) < 1e-4, "the FM-1 itself is silent");
  check(await p.evaluate(() => window.dev.lights > 1 && window.dev.ex.web_lit_buttons() !== 0), "its lights are the browser's");
  await press(p, B.PLAY);
  await p.click("#fm1-connect");
  check(await until(p, () => /Getrennt/.test(document.querySelector("#fm1-said").textContent)), `let go: ${await said(p)}`);
  await sleep(400);
  const diff = await p.evaluate((w) => { const f = window.dev.fb(); return w.reduce((n, v, i) => n + (v !== f[i]), 0); }, before);
  check(diff < 600, `the FM-1 shows its own page again (${diff} pixels differ)`);
  // the page gone without a word: the FM-1 is itself again
  await p.click("#fm1-connect");
  await p.waitForSelector("dialog[open]");
  await p.click("#fm1-from-browser");
  check(await same(p), "connected again");
  await p.evaluate(() => { window.dev.dead = true; });
  check(await until(p, () => /antwortet nicht/.test(document.querySelector("#fm1-said").textContent)), `the cable pulled: ${await said(p)}`);
  await sleep(5500);
  const diff2 = await p.evaluate((w) => { const f = window.dev.fb(); return w.reduce((n, v, i) => n + (v !== f[i]), 0); }, before);
  check(diff2 < 600, `after 5 s the FM-1 is itself again (${diff2} pixels differ)`);
  check(!p.errs.length, `no page errors ${p.errs}`);
  await p.context().close();
}
{ // the FM-1's project into the browser, and back onto the FM-1
  const p = await open();
  // project 1 on the FM-1: HOME held, SELECT turned: another tempo; a new project in the browser meanwhile
  await p.evaluate(() => window.dev.ex.web_buttons(1 << 6));
  await sleep(100);
  await knob(p, 0, 7);
  await sleep(100);
  await p.evaluate(() => window.dev.ex.web_buttons(0));
  await sleep(200);
  check(await devSlot(p, 0) === 0, "the FM-1's project isn't saved yet");
  await p.click("#fm1-connect");
  await p.waitForSelector("dialog[open]");
  await p.click("#fm1-from-device");
  check(await until(p, () => /Connected/.test(document.querySelector("#fm1-said").textContent)), `taken from the FM-1: ${await said(p)} ${await p.evaluate(() => document.querySelector("dialog .said")?.textContent || "")}`);
  const tempo = (await devSlot(p, 0)) & 0xFFFF;
  check(tempo > 0 && tempo !== 1200, `its project, saved there as its autosave would: ${tempo / 10} BPM`);
  check(await same(p), "both show it");
  const mine = () => p.evaluate(() => { const raw = JSON.parse(localStorage.getItem("loom-emu-store")); const s = (o) => { if (!raw[o]) return 0; const b = atob(raw[o]); return b.length > 21 ? b.charCodeAt(20) | b.charCodeAt(21) << 8 : 0; }; return [s(2), s(9), s(16)]; });
  await sleep(300);
  check((await mine())[0] === tempo, `the browser keeps it as project 1 (${(await mine()).map((v) => v / 10)})`);
  // work on it: the tempo again, from the FM-1
  await p.evaluate(() => window.dev.ex.web_buttons(1 << 6));
  await sleep(150);
  await knob(p, 0, 5);
  await sleep(150);
  await p.evaluate(() => window.dev.ex.web_buttons(0));
  await sleep(300);
  check(((await devSlot(p, 0)) & 0xFFFF) === tempo, "the FM-1's own project stays as it was");
  const save = async (to) => { await p.click("#fm1-save"); await p.waitForSelector("#fm1-save-go"); await p.selectOption("#fm1-to", { value: String(to) }); await shot(p, "save"); await p.click("#fm1-save-go"); };
  await p.evaluate(() => { window.dev.sel = false; });
  await save(0);
  check(await until(p, () => /Not saved/.test(document.querySelector("#fm1-said").textContent)), `HOME on the FM-1: ${await said(p)}`);
  check(((await devSlot(p, 0)) & 0xFFFF) === tempo && !(await p.evaluate(() => window.dev.saves.length)), "nothing changed there");
  await p.evaluate(() => { window.dev.sel = true; });
  await save(1);
  check(await until(p, () => /Saved as project 2/.test(document.querySelector("#fm1-said").textContent)), `SEL: ${await said(p)}`);
  const [d0, d1] = [(await devSlot(p, 0)) & 0xFFFF, (await devSlot(p, 1)) & 0xFFFF];
  check(d0 === tempo && d1 > tempo, `the FM-1 has both: ${d0 / 10} and ${d1 / 10} BPM`);
  check(await same(p), "and is the browser's panel again");
  // once more, a new project: none of the saved ones replaced
  const had = (await mine())[0];
  await p.click("#fm1-connect");
  await until(p, () => /Disconnected/.test(document.querySelector("#fm1-said").textContent));
  await p.click("#fm1-connect");
  await p.waitForSelector("dialog[open]");
  check(/is replaced/.test(await p.locator("dialog .note").innerText()), `a project in the way is named: ${await p.locator("dialog .note span").innerText()}`);
  await p.click("#fm1-fresh");
  check(await until(p, () => /Connected/.test(document.querySelector("#fm1-said").textContent)) && await same(p), "a new project");
  await sleep(5000);
  const after = await mine();
  check(after[0] === had && after[1] > 0, `in the browser's project 2, project 1 as it was (${after.map((v) => v / 10)})`);
  check(!p.errs.length, `no page errors ${p.errs}`);
  await p.context().close();
}
if (bank) { // the user's samples come along, and stay over a reload
  const p = await open(), img = readFileSync(bank);
  await p.evaluate((i) => window.dev.load(i), [...img]);
  await p.evaluate(() => window.dev.ex.web_buttons(1 << 6));
  await sleep(100);
  await knob(p, 0, 3);
  await sleep(100);
  await p.evaluate(() => window.dev.ex.web_buttons(0));
  await sleep(200);
  await p.click("#fm1-connect");
  await p.waitForSelector("dialog[open]");
  await p.click("#fm1-from-device");
  check(await until(p, () => /Connected/.test(document.querySelector("#fm1-said").textContent), null, 30000), `with the FM-1's samples: ${await said(p)}`);
  const kept = () => p.evaluate(() => new Promise((done) => { const r = indexedDB.open("fm1-emu", 1); r.onsuccess = () => { const q = r.result.transaction("state").objectStore("state").get("loom:data"); q.onsuccess = () => done(q.result ? [...new Uint8Array(q.result)].slice(0xC1000 - window.base, 0xC1000 - window.base + 2048) : null); }; }));
  await p.evaluate(() => { window.base = window.dev.ex.web_data_base(); });
  await sleep(1500);
  const got = await kept();
  check(!!got && Buffer.compare(Buffer.from(got.slice(0, 64 + 40 * img[6])), img.subarray(0, 64 + 40 * img[6])) === 0, "the browser keeps them for the next time");
  check(!p.errs.length, `no page errors ${p.errs}`);
  await p.context().close();
}
await b.close();
server.close();
console.log(bad ? `${bad} failed` : "all passed");
process.exit(bad ? 1 : 0);
