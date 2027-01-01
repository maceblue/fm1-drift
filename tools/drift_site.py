#!/usr/bin/env python3
# SPDX-License-Identifier: MPL-2.0
"""Drift's website (GitHub Pages, .github/workflows/browser.yml): LOOM-8's site as tools/make_pages.py builds it, with
Drift's name, source and notes, in German (tools/drift_de.txt), and the browser version as its front page, with a button
to the installer. The manual stays LOOM-8's, in English.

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
TRIED = ("<strong>Läuft auf dem echten FM-1.</strong> Ton, Display und Bedienung passen dort. Neu in Drift 0.2 ist "
         "die Verbindung mit dem Browser, sie ist bisher nur im Simulator geprüft. Drift ist auf einem Gerät ausprobiert: Installiere es auf eigene Gefahr und mach vorher ein Backup.")
LOGO = Path(__file__).resolve().parents[1] / "docs" / "drift"     # logo.svg, icon.svg: the start animation's threads

BUTTON = f"""<section class="drift-install" aria-labelledby="drift-install-h">
  <h2 id="drift-install-h" class="sr">Drift installieren</h2>
  <a class="drift-go" href="../install/">Auf deinem FM-1 installieren</a>
  <p>{TRIED}</p>
</section>
"""
FOOT = f"""<footer class="drift-foot">Drift by mace · freie Software (GPL-3.0), ohne Gewähr · <a href="{REPO}">Quellcode</a> ·
basiert auf <a href="{LOOM}">LOOM-8</a> von Charles Vestal und anderen (<a href="{REPO}#credits">Credits</a>) ·
M-VAVE und FM-1 sind Marken ihrer Inhaber</footer>
"""
FOOT_CSS = """<style>
.drift-foot { max-width: 64rem; margin: 2.5rem auto 0; padding: .9rem 0 1.5rem; border-top: 1px solid var(--rule); color: var(--muted);
              font-size: .8rem; line-height: 1.5; }
.drift-foot a { color: inherit; }
</style>
"""
NAV = {"emu/": "Spielen", "install/": "Installieren", "manual/": "Handbuch", "samples/": "Samples", "presets/": "Presets",
       "backup/": "Backup", "export/": "Export"}
MANUAL_NOTE = """<p class="drift-note" lang="de">Dieses Handbuch ist auf Englisch und stammt von LOOM-8, der Basis von Drift. Fast alles
darin gilt auch für Drift. Wie du Drift selbst benutzt, steht auf der Seite <a href="../#drift">Spielen</a>.</p>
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


def german(files):
    """tools/drift_de.txt put into the pages: {page: path}; an English text that isn't there any more is a warning"""
    de, pages = [], []
    for part in re.split(r"^(@ .*)$", Path(__file__).with_name("drift_de.txt").read_text(encoding="utf-8"), flags=re.M)[1:]:
        if part.startswith("@ "):
            pages = part[2:].split()
            continue
        for one in re.split(r"^--$", part, flags=re.M):
            en, _, to = one.partition("\n=>")
            de.append((pages, en.strip(), to.strip()))
    lost = 0
    for page, path in files.items():
        text = path.read_text(encoding="utf-8")
        # the longest first: a short text may be a piece of a longer one
        for _, en, to in sorted((d for d in de if page in d[0]), key=lambda d: -len(d[1])):
            text, n = re.subn(r"\s+".join(map(re.escape, en.split())), lambda m: to, text)
            if not n:
                lost += 1
                print(f"::warning::drift_site: {page}: not in the page: {en[:90]!r}")
        text = text.replace("${esc(FW.name)}", "Drift").replace('<html lang="en">', '<html lang="de">')
        # what is left in English (rare errors): LOOM-8's name in sentences. Never a name alone, a port, a file or a folder
        text = re.sub(r"(?<=[\"`\s])LOOM-8(?='s | (?:is|was|didn't|couldn't|shows|stopped|on the|too|doesn't|can't)\b)", "Drift", text)
        path.write_text(text, encoding="utf-8")
    return lost


def main(drift, version, out):
    drift, out = Path(drift).resolve(), Path(out)
    sys.path.insert(0, str(drift / "tools"))
    import changelog
    import make_pages
    sha = subprocess.run(["git", "-C", str(drift), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()

    # the notes: Drift has no releases on GitHub, so what is installed is said here
    changelog.releases = lambda repo: []
    changelog.line = lambda rel, v: (
        f'<p class="which" lang="de">Installiert wird Drift <strong>{v}</strong>, gebaut aus '
        f'<a href="{REPO}/tree/{sha}">{sha[:7]}</a>.</p>\n'
        f'  <p class="note" lang="de">{TRIED} Aufgespielt wurde Drift dort mit dem Installationsprogramm am Mac, dieser '
        f'Web-Installer ist bisher nur simuliert getestet. Falls der FM-1 danach nicht mehr startet, holt ein Mac die '
        f'Originalfirmware per USB zurück. <a href="{MANUAL_RECOVER}">Lies vorher, wie das geht</a> (englisch).</p>')
    changelog.latest = lambda rel, v, repo: ""
    changelog.page = lambda rel, repo, style: "<html><head></head><body></body></html>"   # (not kept: below)
    make_pages.REPO = REPO
    make_pages.SECTIONS = list(NAV.items())
    dress = make_pages.dress

    def dressed(page, here):
        page = dress(page, here)
        up = "../" * here.count("/")
        page, n = re.subn(r'<span class="lm-threads".*?</span>LOOM-8</a>',
                          f'<img class="drift-logo" src="{up}drift/logo.svg" alt="Drift by mace" width="273" height="84"></a>', page)
        if n != 1:
            raise SystemExit(f"drift_site: {here or 'index'}: {n} names in the header, not one")
        page = swap(page, "</head>", f'<link rel="icon" type="image/svg+xml" href="{up}drift/icon.svg">\n'
                    "<style>.lm-top .drift-logo { display: block; width: auto; height: 84px; }</style>\n</head>")
        page = swap(page, ">Source</a></nav>", ">Quellcode</a></nav>")
        if here != "install/":                       # (the installer has its own)
            page = swap(swap(page, "</head>", FOOT_CSS + "</head>"), "</body>", FOOT + "</body>")
        if here == "manual/":
            page = re.sub(r"(<main[^>]*>)", lambda m: m.group(1) + MANUAL_NOTE, page, count=1)
        return swap(page, '<nav aria-label="LOOM-8">', '<nav aria-label="Drift">')
    make_pages.dress = dressed
    make_pages.main(drift / "app" / "build" / f"loom-{version}.fwsc", version, out)
    shutil.rmtree(out / "changes")
    # the firmware's two files under Drift's name (the installer finds them by the page's "pkg" and "res")
    for name in (f"loom-{version}.fwsc", f"loom-{version}-res.bin"):
        (out / "firmware" / name).rename(out / "firmware" / name.replace("loom-", "drift-"))
    f = out / "install" / "index.html"
    f.write_text(swap(f.read_text(encoding="utf-8"), f"firmware/loom-{version}", f"firmware/drift-{version}", 2), encoding="utf-8")
    shutil.copytree(LOGO, out / "drift")

    # the presets page is the one make_pages.py leaves without the site's header
    f = out / "presets" / "index.html"
    if 'class="lm-top"' not in f.read_text(encoding="utf-8"):
        f.write_text(dressed(f.read_text(encoding="utf-8"), "presets/"), encoding="utf-8")

    shutil.copytree(drift / "base" / "web" / "fonts", out / "fonts")   # (the browser version's and the backup page's)

    # the installer: Drift's name in what it says. Its scripts stay as they are: they know the FM-1 by the name the
    # firmware answers with, and that is LOOM-8's
    f = out / "install" / "index.html"
    page = f.read_text(encoding="utf-8")
    # its texts: German in place of the Japanese, and first; the English stays, behind the button
    ja, en = page.index("  ja: {", page.index("const TEXT = {")), page.index("\n  en: {")
    end = page.index('let lang = "en"')
    de = Path(__file__).with_name("drift_installer_de.js").read_text(encoding="utf-8")
    missing = set(re.findall(r"(?:^|[,{]\s*)(\w+): \"", page[en:end], re.M)) - set(re.findall(r"(?:^|[,{]\s*)(\w+): \"", de, re.M))
    if missing:
        raise SystemExit(f"drift_site: drift_installer_de.js has no {sorted(missing)}")
    words = swap(page[en:end], "Installing can lose what LOOM-8 has saved.", "Installing can lose the projects, presets and samples on the FM-1.")
    words = swap(words, 'other: "日本語"', 'other: "Deutsch"').replace("LOOM-8", "Drift")
    head, rest = page[:ja], page[end:]
    script = head.index('<script type="module">')
    top = swap(head[:script], "LOOM-8 is built on fm1-base", "LOOM-8 is built on @LOOM@, fm1-base")
    top = swap(top, 'id="lang" lang="ja">日本語<', 'id="lang" lang="en">English<')
    top = top.replace("LOOM-8", "Drift").replace("@LOOM@", f'<a href="{LOOM}">LOOM-8</a> by Charles Vestal and contributors')
    top = swap(top, '<html lang="en">', '<html lang="de">')
    top = re.sub(r"Drift is built on (<a .*?</a>) by Charles Vestal and contributors, fm1-base and felucca-bsp, from Felucca by",
                 r"Drift basiert auf \1 von Charles Vestal und anderen, fm1-base und felucca-bsp, nach Felucca von", top)
    top = swap(top, "M-VAVE and FM-1 are trademarks of their respective owners.", "M-VAVE und FM-1 sind Marken ihrer Inhaber.")
    rest = swap(rest, 'let lang = "en"', 'let lang = "de"')
    rest = swap(rest, 'lang === "ja" ? "en" : "ja"', 'lang === "de" ? "en" : "de"', 2)
    rest = swap(rest, "say(`LOOM-8 ${meta.version}`)", "say(`Drift ${meta.version}`)")
    page = top + head[script:] + de.rstrip() + words + rest
    page = re.sub(r"Install Drift</h1>", "Drift installieren</h1>", page)
    page = swap(page, "<title>Install · Drift</title>", "<title>Installieren · Drift</title>")
    f.write_text(page, encoding="utf-8")

    # the browser version, and the same page as the site's front page (<base>: its files are emu/'s)
    f = out / "emu" / "index.html"
    page = f.read_text(encoding="utf-8")
    page = swap(page, "<h1>LOOM-8</h1>\n  <p>a pocket groovebox for the FM-1, in the browser: the same code the FM-1 runs</p>\n</header>\n",
                '<h1 class="sr">Drift</h1>\n  <p>Patterns, die sich von selbst verändern und dabei in der Tonart bleiben. Eine '
                'Groovebox für den M-VAVE FM-1, hier direkt im Browser. <a href="#drift">So benutzt du Drift</a></p>\n</header>\n' + BUTTON)
    page = swap(page, "</head>", BUTTON_CSS + "</head>")
    f.write_text(page, encoding="utf-8")
    lost = german({"emu": f, "emu/app_own.js": out / "emu" / "app_own.js", "emu/fm1_link.js": out / "emu" / "fm1_link.js",
                   "emu/parts/backup.js": out / "emu" / "parts" / "backup.js",
                   **{p: out / p / "index.html" for p in ("install", "backup", "samples", "presets", "export")}})
    page = f.read_text(encoding="utf-8")
    page = swap(page, 'href="#drift"', 'href="../#drift"')         # (<base>: an anchor alone would lead to emu/)
    (out / "index.html").write_text(swap(page, '<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="emu/">'), encoding="utf-8")
    print(f"drift_site: {out}, Drift {version} from {sha[:7]}, {lost} German texts without a place")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
