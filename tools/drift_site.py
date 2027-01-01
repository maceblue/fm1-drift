#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Drift's website (GitHub Pages, .github/workflows/browser.yml): LOOM-8's site as tools/make_pages.py builds it, with
Drift's name, source and notes, and the browser version as its front page, with a button to the installer.

    tools/drift_site.py DRIFT VERSION OUT

DRIFT: a checkout of the branch drift, built there first: ./build.sh --release VERSION, then ./build.sh --web --release
VERSION. Every place this puts something must be in the page exactly as often as it says, so a change to LOOM-8's pages
shows here as an error.
"""
import re
import shutil
import subprocess
import sys
from pathlib import Path

REPO = "https://github.com/maceblue/fm1-drift"
LOOM = "https://github.com/charlesvestal/fm1-loom"
MANUAL_RECOVER = "../manual/#recover-an-fm-1-that-wont-start"
TRIED = ("<strong>Runs on a real FM-1.</strong> Drift 0.90 plays there without crackles, and its knobs and keys work. "
         "It has been tried on one FM-1 so far, so install it at your own risk and back up first.")
LOGO = Path(__file__).resolve().parents[1] / "docs" / "drift"     # logo.svg, icon.svg: the start animation's threads

BUTTON = f"""<section class="drift-install" aria-labelledby="drift-install-h">
  <h2 id="drift-install-h" class="sr">Install Drift on an FM-1</h2>
  <a class="drift-go" href="../install/">Install on your FM-1</a>
  <p>{TRIED}</p>
</section>
"""
BUTTON_CSS = """<style>
.drift-install { display: flex; flex-wrap: wrap; gap: .6rem 1.1rem; align-items: center; margin: 0 0 1rem; }
.drift-install p { flex: 1 1 18rem; margin: 0; font-size: .92rem; }
.drift-go { background: var(--accent); color: var(--on-accent); border-radius: 999px; padding: .6rem 1.4rem;
            font-weight: 600; text-decoration: none; }
.drift-go:hover { text-decoration: underline; }
.sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
.drift-go:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
</style>
"""


def swap(text, old, new, n=1):
    if text.count(old) != n:
        raise SystemExit(f"drift_site: {old[:70]!r} is there {text.count(old)} times, not {n}")
    return text.replace(old, new)


def main(drift, version, out):
    drift, out = Path(drift).resolve(), Path(out)
    sys.path.insert(0, str(drift / "tools"))
    import changelog
    import make_pages
    sha = subprocess.run(["git", "-C", str(drift), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()

    # the notes: Drift has no releases on GitHub, so what is installed is said here
    changelog.releases = lambda repo: []
    changelog.line = lambda rel, v: (
        f'<p class="which" lang="en">This installs Drift <strong>{v}</strong>, built from '
        f'<a href="{REPO}/tree/{sha}">{sha[:7]}</a>.</p>\n'
        f'  <p class="note" lang="en">{TRIED} That FM-1 got Drift from the '
        f'command-line installer; this page\'s installer has only been tested in simulation. If the FM-1 doesn\'t start afterwards, a Mac can put the stock firmware '
        f'back over USB: <a href="{MANUAL_RECOVER}">read how</a> before you install.</p>')
    changelog.latest = lambda rel, v, repo: ""
    changelog.page = lambda rel, repo, style: "<html><head></head><body></body></html>"   # (not kept: below)
    make_pages.REPO = REPO
    make_pages.SECTIONS = [(d, "Play" if d == "emu/" else t) for d, t in make_pages.SECTIONS if d != "changes/"]
    dress = make_pages.dress

    def dressed(page, here):
        page = dress(page, here)
        up = "../" * here.count("/")
        page, n = re.subn(r'<span class="lm-threads".*?</span>LOOM-8</a>',
                          f'<img class="drift-logo" src="{up}drift/logo.svg" alt="Drift" width="185" height="52"></a>', page)
        if n != 1:
            raise SystemExit(f"drift_site: {here or 'index'}: {n} names in the header, not one")
        page = swap(page, "</head>", f'<link rel="icon" type="image/svg+xml" href="{up}drift/icon.svg">\n'
                    "<style>.lm-top .drift-logo { display: block; width: auto; height: 52px; }</style>\n</head>")
        return swap(page, '<nav aria-label="LOOM-8">', '<nav aria-label="Drift">')
    make_pages.dress = dressed
    make_pages.main(drift / "app" / "build" / f"loom-{version}.fwsc", version, out)
    shutil.rmtree(out / "changes")
    shutil.copytree(LOGO, out / "drift")

    # the presets page is the one make_pages.py leaves without the site's header
    f = out / "presets" / "index.html"
    if 'class="lm-top"' not in f.read_text(encoding="utf-8"):
        f.write_text(dressed(f.read_text(encoding="utf-8"), "presets/"), encoding="utf-8")

    # (LOOM-8 SD isn't built here: its pages are LOOM-8's)
    f = out / "samples" / "index.html"
    f.write_text(swap(f.read_text(encoding="utf-8"), 'href="card/"', 'href="https://charlesvestal.github.io/fm1-loom/samples/card/"'),
                 encoding="utf-8")
    shutil.copytree(drift / "base" / "web" / "fonts", out / "fonts")   # (the browser version's and the backup page's)

    # the installer: Drift's name in what it says. Its scripts stay as they are: they know the FM-1 by the name the
    # firmware answers with, and that is LOOM-8's
    f = out / "install" / "index.html"
    page = f.read_text(encoding="utf-8")
    script, text, end = page.index('<script type="module">'), page.index("const TEXT = {"), page.index('let lang = "en"')
    head, lib, words, rest = page[:script], page[script:text], page[text:end], page[end:]
    head = swap(head, "LOOM-8 is built on fm1-base", "LOOM-8 is built on @LOOM@, fm1-base")
    head = head.replace("LOOM-8", "Drift").replace("@LOOM@", f'<a href="{LOOM}">LOOM-8</a> by Charles Vestal and contributors')
    words = swap(words, "Installing can lose what LOOM-8 has saved.", "Installing can lose the projects, presets and samples on the FM-1.")
    words = swap(words, 'backuplink: "Back up LOOM-8"', 'backuplink: "Back up an FM-1 that runs @LOOM@ or Drift"')
    words = words.replace("LOOM-8", "Drift").replace("@LOOM@", "LOOM-8")
    rest = swap(rest, "say(`LOOM-8 ${meta.version}`)", "say(`Drift ${meta.version}`)")
    f.write_text(head + lib + words + rest, encoding="utf-8")

    # the browser version, and the same page as the site's front page (<base>: its files are emu/'s)
    f = out / "emu" / "index.html"
    page = f.read_text(encoding="utf-8")
    page = swap(page, "<title>LOOM-8 in the browser</title>", "<title>Drift for the FM-1, in the browser</title>")
    page = swap(page, "Play LOOM-8, a pocket groovebox firmware", "Play Drift, a groovebox firmware whose patterns vary by themselves, built on LOOM-8,")
    page = swap(page, "<h1>LOOM-8</h1>\n  <p>a pocket groovebox for the FM-1, in the browser: the same code the FM-1 runs</p>\n</header>\n",
                f'<h1 class="sr">Drift</h1>\n  <p>Patterns that vary by themselves and stay in key, on <a href="{LOOM}">LOOM-8</a> for the FM-1. '
                f'Press SEQ, then SEL: Drift is at the top. <a href="{REPO}#readme">About Drift</a></p>\n</header>\n' + BUTTON)
    page = swap(page, "what you hear is LOOM-8 running", "what you hear is Drift running")
    page = swap(page, "`LOOM-8 uses ", "`Drift uses ")
    page = swap(page, "</head>", BUTTON_CSS + "</head>")
    f.write_text(page, encoding="utf-8")
    (out / "index.html").write_text(swap(page, '<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="emu/">'), encoding="utf-8")
    print(f"drift_site: {out}, Drift {version} from {sha[:7]}")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
