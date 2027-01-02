#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""The emulator's page: fm1-base's (base/web/emu/index.html, which base/tools/build.py app --web writes to
app/build/emu/index.html) with the app's own bits put in from app/web/emu/page.html. That file is sections, each
after a line "<!-- emu-page: NAME -->":

  name         the app's name on the page (the title, the heading, the CPU line), for fm1.toml's file name
  description  the page's meta description
  head         put in at the end of <head> (the app's colours and styles)
  header       the page's header, in place of fm1-base's (the heading alone; empty: none there)
  top          put in at the start of <main> (a header inside the main part, under a site's own header)
  bar          put in at the end of the bar under the panel (status, mute, reset)
  reader       put in after the Screen Reader box
  end          put in at the end of <main> (the help)

What happens on the page while it runs (its keys, its MIDI, ...) is app/web/emu/app.js and app_worklet.js, which
fm1-base's build loads with the emulator's parts. Every place it puts something must be in the page exactly once, so
a change to fm1-base's page shows here as an error, not as a page without its help.

    tools/emu_page.py            (./build.sh --web runs it)
"""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAGE = ROOT / "app" / "build" / "emu" / "index.html"
PARTS = ROOT / "app" / "web" / "emu" / "page.html"


def sections(text):
    out, name = {}, None
    for line in text.splitlines(keepends=True):
        m = re.fullmatch(r"\s*<!-- emu-page: ([a-z]+) -->\s*", line)
        if m:
            name = m[1]
            out[name] = ""
        elif name:
            out[name] += line
    return {k: v.strip("\n") for k, v in out.items()}


def once(page, old, new, what):
    n = page.count(old)
    if n != 1:
        raise SystemExit(f"emu_page: fm1-base's page has {n} of {what} ({old[:60]!r}), not one")
    return page.replace(old, new)


# A new version without a forced reload: GitHub Pages lets a browser keep every file 10 minutes, so an earlier visit's
# scripts ran on. Asking with "no-cache" makes the browser check its copies (a few bytes each when nothing changed), and
# what the page loads after that is the new one. The page itself too: another version's is loaded once more.
FRESH = """<script>
const EMU_VERSION = "%s";
const emuFresh = location.protocol === "file:" ? Promise.resolve() : (async () => {
  const get = (f) => fetch(f, { cache: "no-cache" }).then((r) => r.ok ? r.text() : "").catch(() => "");
  const at = location.href.split("#")[0], page = await get(at);
  const other = (page.match(/const EMU_VERSION = "([0-9a-f]+)"/) || [])[1];
  let tried = "";
  try { tried = sessionStorage.getItem("emu-version"); sessionStorage.setItem("emu-version", other || ""); } catch { tried = other; }
  if (other && other !== EMU_VERSION && tried !== other) { location.reload(); await new Promise(() => {}); }
  await Promise.all(%s.map(get));
})();
</script>
"""


def fresh(at):
    page = at.read_text()
    files = sorted(f.relative_to(at.parent).as_posix() for f in at.parent.rglob("*")
                   if f.suffix in (".js", ".wasm") and f.relative_to(at.parent).parts[0] not in ("o2", "web"))
    h = hashlib.sha256(page.encode())
    for f in files:
        h.update((at.parent / f).read_bytes())
    page = once(page, "</head>", FRESH % (h.hexdigest()[:12], json.dumps(files)) + "</head>", "</head>")
    at.write_text(once(page, "    if (speakMode() === \"voice\") voiceOn();\n    const [wasm]",
                       "    if (speakMode() === \"voice\") voiceOn();\n    await Promise.race([emuFresh, new Promise((r) => setTimeout(r, 5000))]);\n"
                       "    const [wasm]", "switching on"))


def main():
    m = re.search(r'^name\s*=\s*"([^"]*)"', (ROOT / "app" / "fm1.toml").read_text(), re.M)   # (as base/tools/build.py)
    name = m[1] if m else ""
    page, parts = PAGE.read_text(), sections(PARTS.read_text())
    if "emu-page" in page:
        raise SystemExit(f"emu_page: {PAGE} already has the app's bits (build it again: ./build.sh --web)")
    if "name" in parts:
        show = parts["name"].strip()
        page = once(page, f"<title>{name} in the browser</title>", f"<title>{show} in the browser</title>", "the title")
        page = once(page, f'content="{name} for the M-VAVE FM-1', f'content="{show} for the M-VAVE FM-1', "the description")
        page = once(page, f"`{name} uses ", f"`{show} uses ", "the CPU line")
    if "description" in parts:
        page = re.sub(r'(<meta name="description" content=")[^"]*(">)',
                      lambda m: m[1] + parts["description"].strip().replace('"', "&quot;") + m[2], page, count=1)
    if "head" in parts:
        page = once(page, "</head>", f"<!-- emu-page: head (app/web/emu/page.html) -->\n{parts['head']}\n</head>", "</head>")
    if "header" in parts:
        m = re.search(r"<header>\s*<h1>[^<]*</h1>\s*</header>", page)
        if not m:
            raise SystemExit("emu_page: fm1-base's page has no header with its heading alone")
        page = page[:m.start()] + parts["header"] + page[m.end():]
    if "top" in parts:
        page = once(page, "<main>\n", "<main>\n" + parts["top"] + "\n", "<main>")
    if "bar" in parts:
        page = once(page, '<span id="reset-why" class="sr">', parts["bar"] + '\n  <span id="reset-why" class="sr">', "the bar's end")
    if "reader" in parts:
        page = once(page, "</details>\n", "</details>\n" + parts["reader"] + "\n", "the Screen Reader box")
    if "end" in parts:
        page = once(page, "</main>", parts["end"] + "\n</main>", "</main>")
    PAGE.write_text(page)
    # a real FM-1 connected: link.js after the code it shares with the backup and samples pages (one file: a page opened
    # from a file has no other way to them)
    import make_pages
    (PAGE.parent / "fm1_link.js").write_text("// made by tools/emu_page.py (make_pages.py link_lib, app/web/emu/link.js)\n" +
                                             make_pages.link_lib() + PARTS.with_name("link.js").read_text())
    # the worklet's answer to "how many environment variables": none. fm1-base's stub said yes and wrote no numbers, so
    # the wasm's C library read what was on its stack and, more often than not, ended the program at its first getenv
    # (engine.c work_enabled): the page said "On." and stayed black
    w = PAGE.parent / "worklet.js"
    t = once(w.read_text(), "        fd_prestat_get: () => 8,", """        environ_sizes_get: (count, size) => {
          const v = new DataView(this.mem.buffer);
          v.setUint32(count, 0, true); v.setUint32(size, 0, true);
          return 0;
        },
        fd_prestat_get: () => 8,""", "the worklet's WASI calls")
    w.write_text(once(t, "    this.ex.web_render(n);", """    try { this.ex.web_render(n); } catch (e) {
      this.port.postMessage({ type: "app", trap: String(e && e.message || e) });
      this.ex = null;                                 // (silent from here on; the page says so)
      return true;
    }""", "the worklet's render"))
    fresh(PAGE)
    print(f"emu      page: fm1-base's, with {', '.join(parts)} from {PARTS.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
