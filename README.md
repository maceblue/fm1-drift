<a href="https://maceblue.github.io/fm1-drift/"><img src="docs/drift/logo.svg" alt="Drift by mace" width="460"></a>

# FM-1 Drift

Firmware für den M-VAVE FM-1, deren Patterns sich von selbst verändern und dabei in der Tonart bleiben: acht Spuren,
vierzehn Engines und ein Sequencer, der deine Ideen sanft und harmonisch weiterspinnt.

**[Drift im Browser spielen](https://maceblue.github.io/fm1-drift/)** (ohne FM-1, am besten in Chrome oder Edge).
Auf der Seite gibt es auch einen Knopf, um **[Drift auf deinem FM-1 zu installieren](https://maceblue.github.io/fm1-drift/install/)**.
Lies vorher den [Status](#status).

## Was Drift macht

Drift verändert ein Pattern, während es spielt. Jede Variation geht von den Noten aus, die du geschrieben hast, deshalb
entfernt sich das Pattern nie dauerhaft davon.

- **Melodien**: Bei 100 % ändern sich rund 30 % der Noten, bei 40 % rund 12 %. Betonte Zählzeiten bekommen Akkordtöne,
  die anderen Töne aus der Tonleiter des Conductors. Der erste Schritt bleibt, wie er ist, und in einem Akkord bewegt
  sich nur der oberste Ton.
- **Drums**: Kick, Snare und Clap bleiben. Hi-Hat, Shaker und Conga verändern sich, dazu kommen leise Ghost-Snares.
- **Andere Tonart?** Passt ein Pattern nicht zur Tonart des Conductors, nimmt Drift nur Noten, die schon im Pattern sind.

Nicht verändert werden Slice-Spuren, Spuren mit dem Random-Player und die Spur, von der der Conductor seine Akkorde nimmt.

### So benutzt du es

Drück **SEQ**, dann **SEL**. Drift steht ganz oben in der Liste: **SELECT** wählt die Zeile, **ALGORITHM** ändert den Wert.

| Zeile | Was sie macht |
|---|---|
| DRIFT | Wie stark sich die Spur verändert, von aus bis 100 % |
| NEW DRIFT EVERY | Wie oft eine neue Variation kommt: alle 1, 2, 4 oder 8 Durchläufe oder nie |
| NEW DRIFT NOW | Sofort eine neue Variation |
| KEEP DRIFT | Schreibt die Variation fest ins Pattern (**HOME** + **REC** macht das rückgängig) |

Die Drift-Einstellung wird mit dem Projekt gespeichert. Nach dem Einschalten bist du wieder da, wo du aufgehört hast:
dieselbe Seite, Spur und Szene.

### Dein FM-1 als Bedienfeld der Browser-Version

Läuft auf deinem FM-1 Drift 0.2 oder neuer, spielst du die Browser-Version mit seinen Reglern und Tasten, und sein
Display und seine Lichter gehen mit. Der Ton kommt dabei aus dem Browser. Öffne die Seite in Chrome oder Edge, schalte
ein und drück **FM-1 verbinden**. Dann wählst du, womit du weitermachst: mit dem Projekt vom FM-1, mit dem Stand aus dem
Browser oder ganz neu. Auf den FM-1 geschrieben wird nur, wenn du **Auf den FM-1 speichern** drückst und es am Gerät
bestätigst.

## Status

- **Browser-Version**: funktioniert, gespielt wird mit Maus, Touch oder Tastatur. Die Verbindung mit dem FM-1 ist bisher
  nur im Simulator geprüft.
- **Firmware für den FM-1**: läuft auf einem echten FM-1. Drift wurde dort mit dem Installationsprogramm für die
  Kommandozeile (`base/tools/fm1_install.py`) aufgespielt. Bei 0.1 passen Ton, Display und Bedienung, 0.2 ist seit dem
  1. Januar 2027 auf dem Gerät. Ausprobiert ist es bisher auf einem FM-1. Dort noch nicht getestet: der Web-Installer, Bluetooth, USB-Audio und stundenlanges Spielen.

Installiere es auf eigene Gefahr und mach vorher ein Backup. Der Installer kann die Firmware von M-VAVE zurückspielen.
Startet der FM-1 nicht mehr, [holt ein Mac sie per USB zurück](docs/MANUAL.md#recover-an-fm-1-that-wont-start) (englisch).

## Was sonst noch drin ist

Acht Spuren mit vierzehn Engines (Synths, eine TB-303, Samples, ein Drum-Kit, MIDI-Ausgang), ein Sequencer mit bis zu
256 Schritten und Parameter-Locks, Player, eine Conductor-Spur für Akkordfolgen, Effekte, ein Mixer, Szenen und ein
Song. Alles davon erklärt das [Handbuch](docs/MANUAL.md), mit einem Schnellstart in zehn Minuten. Es ist auf Englisch
und stammt von [LOOM-8](https://github.com/charlesvestal/fm1-loom), auf dem Drift basiert.

## Bauen und testen

Der Quellcode von Drift liegt im Zweig [`drift`](https://github.com/maceblue/fm1-drift/tree/drift), `main` folgt LOOM-8.

```
git clone --recursive -b drift https://github.com/maceblue/fm1-drift
cd fm1-drift
base/tools/setup_toolchain.sh --only zig
./build.sh --web
```

Das baut die Browser-Version nach `app/build/emu/`. Du brauchst Python 3 mit Pillow (mit raqm), numpy und fonttools.
In [PROJEKT.md](https://github.com/maceblue/fm1-drift/blob/drift/PROJEKT.md) stehen der Bau der Firmware, die Tests und
die nächsten Schritte. [BUILDING.md](BUILDING.md) ist die Anleitung von LOOM-8 (englisch).

Die Website wird aus `drift` gebaut und vom Workflow
[Website](https://github.com/maceblue/fm1-drift/actions/workflows/browser.yml) veröffentlicht (`tools/drift_site.py`).
Nach neuer Arbeit an `drift` startest du ihn dort mit **Run workflow**.

## Lizenz

Als Ganzes GPL-3.0-only ([COPYING](COPYING)), wie LOOM-8. Die meisten Dateien stehen einzeln unter MPL-2.0
([LICENSE](LICENSE)). Woher der Code kommt, steht in [LICENSING.md](LICENSING.md) (englisch).

## Credits

Drift basiert auf LOOM-8 von Charles Vestal und anderen. Dies sind die Credits von LOOM-8 im Original:

The platform: fm1-base and felucca-bsp (MPL-2.0), from Felucca by Leo Kuroshita (Hügelton Instruments), with his
permission (felucca-bsp#4). cane and voile: Mutable Instruments Braids by Emilie Gillet (MIT). acid: X0X's 303, from Open303 by Robin Schmidt (MIT), with jc303's Devilfish ranges by midilab (GPL-3.0) and dm-Rat's RAT drive by Dave Mollen (GPL-3.0). The reverb's PlayStation modes: PSXVerb (MIT); lush and lush S after Jon Dattorro's plate (the same design as Mutable Instruments' Clouds and Rings reverbs); shimmer after Chordism. The gate: Open-XY's Trance Gate (MIT). The x drums: after MACHINEDRUM by Omodaka9375 (MIT); sophie: Sophie by Matt Estela (MIT); clang: digisophie (MIT). The factory breaks: free loops by u/FCTRYBEATS,
with their permission; the plate reverb and the 909 kick, snare and clap: 9W9 by athousanddetails, under MPL-2.0 with his permission; the 909 kit models: 9W9's circuits by athousanddetails (GPL-3.0); the acid engine's and the 909 sampler's speed-ups: Optimist (GPL-3.0); the 909 hat: ER-99's sample by Matthew Cieplak, through 9W9 (GPL-3.0, in the sound bank only); the 909 cymbals (hat, open hat, ride, crash): ER-99's samples by Matthew Cieplak, through 9W9, played by 9W9's sampler (GPL-3.0, in the resource region beside the firmware); the singing bowl (tulle's texture): hollandm on Freesound (CC0); the recorded instruments: Versilian Studios Chamber
Orchestra 2 Community Edition (CC0). The fonts: Barlow and Terminus (SIL OFL 1.1). The second core's lessons: Melodee (keremimo) and Jangada (zednaked).
Bluetooth MIDI and Bluetooth audio: Optimist's own stack by Henri David (MPL-2.0, in fm1-base), with Android's SBC
encoder (Apache-2.0) and micro-ecc by Kenneth MacKay (BSD-2-Clause); the radio's start-up tables and calibration
after JieLi's AC79 SDK (Apache-2.0).
LOOM-8 SD's USB drives: the USB host's mass-storage code in felucca-bsp follows MDJ by Midlife Crisis Management
(<https://mdj.mlcmgmt.workers.dev>, MPL-2.0).
The idea of a browser emulator: Groove OS.
The conductor's chord kept across a song's bar lines: a fix from [HeiaH-Shroom](https://github.com/HeiaH/HeiaH-Shroom), Lucien Kreiser's fork of LOOM-8.

LOOM-8's way of working owes a great deal to teenage engineering's OP-XY; LOOM-8 is not affiliated with
teenage engineering.
