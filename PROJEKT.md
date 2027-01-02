# FM-1 Drift: Projektdatei

Eigene Firmware für den M-VAVE FM-1 auf Basis von [LOOM-8](https://github.com/charlesvestal/fm1-loom).
Stand: 1. Januar 2027. Diese Datei zuerst lesen, wenn eine neue Unterhaltung oder ein neues Werkzeug hier weiterarbeitet.

## Ziel (Marcus' Notizen)

**Generell**
- 8 Spuren, eine davon für das Drum-Kit, die übrigen für Sounds verschiedenster Art
- Groove mit Analog- oder TB-303-Acid-Sound
- Flächen mit Pads über Wavetable-Synth
- Chords mit Echo über Analog-Synths

**Drum-Kit:** einfach im Sequencer editierbar, austauschbare Sounds je Element.

**Display:** Ausgabe immer übersichtlich, weil das Display klein ist (240 x 240).

**Automation**
- Generative Einflüsse auf Melodien oder Grooves über eine Art Random-Funktion, die nicht zu extrem vom aktuellen
  Stand abweicht
- Änderungen sind immer harmonisch
- Übergreifende Spuren oder Möglichkeiten, die Sound oder Noten harmonisch transponieren

## Was LOOM-8 davon schon kann

| Notiz | In LOOM-8 |
|---|---|
| 8 Spuren, Drum-Kit | 8 frei belegbare Spuren, Kit auf T1 |
| 303 / Analog | Engines `acid` und `knit` |
| Wavetable-Flächen | Engine `jacquard` |
| Chords mit Echo | Akkorde pro Step, tempo-synchrones Delay (passende Presets fehlen noch) |
| Austauschbare Drum-Sounds | je Taste ein Modell wählbar |
| Harmonisch transponieren | Conductor-Spur |
| Sanfte, harmonische Zufallsvariation | **fehlte: das ist Drift** |
| Übersichtliches Display | **offen: Bedienung vereinfachen** |

## Was in diesem Zweig neu ist

**Drift** (`app/seq/seq.c`, `seq.h`; Menü in `app/pages.c`, `app/ui.c`; Texte in `tools/gen_cards.py`)
- Variiert ein Pattern beim Abspielen, immer vom Geschriebenen aus. Es läuft also nie davon.
- Melodie: bei 100 % ändern sich rund 30 % der Noten, bei 40 % rund 12 %. Betonte Schläge gehen auf Akkordtöne, sonst auf
  Töne der Conductor-Tonleiter. Der erste Schritt bleibt. Bei Akkorden bewegt sich nur der oberste Ton.
- Passt das Pattern nicht zur Conductor-Tonart, nutzt Drift nur die Töne, die im Pattern vorkommen.
- Drums: Kick, Snare und Clap bleiben. Hi-Hat, Shaker und Conga variieren, dazu leise Ghost-Snares.
- Drum-Player Ghost und Fill (neu aus LOOM-8) laufen zusammen mit Drift: kein Schlag doppelt. Treffer, die Drift hinzufügt,
  ändern nicht, wie laut ein Fill oder Ghost spielt. Echo und Harmony arbeiten mit den Noten, die Drift gerade spielt.
- Ausgenommen: Slice-Spuren, Spuren mit Random-Player und die Spur, aus der die Conductor-Akkorde kommen.
- Bedienung: SEQ, dann SEL. Ganz oben: DRIFT, NEW DRIFT EVERY, NEW DRIFT NOW, KEEP DRIFT. Ändern mit ALGORITHM, Zeile
  mit SELECT. KEEP DRIFT schreibt die Variation ins Pattern, HOME + REC macht es rückgängig.

**Startanimation** (`app/boot_anim.c`): Acht Saiten in den Farben der acht Spuren schwingen und setzen sich zu DRIFT
zusammen, darunter „by mace“. Dauert 3 Sekunden; jede Taste und jeder Regler beendet sie sofort. Der Start wird nicht
verzögert. Im Simulator läuft sie nur auf den Befehl `bootanim` (Test: `tests/scenarios/bootanim.xy`).

**Weitermachen, wo man war** (`app/project.c`: KEEP, `app/ui.c`: `where_back`, `autosave`)
- Mit jedem Projekt gespeichert: Drift je Spur (Stärke, Wechsel, welche Variation), dazu Seite, Takt, Spur und Szene.
- LOOM-8 speichert Änderungen von selbst 3 Sekunden nach dem Stoppen, wenn es still ist. Wurde nur die Seite oder Spur
  gewechselt, speichert Drift das nach 10 Sekunden Ruhe (seltener, weil jedes Mal der Flash beschrieben wird).
- Während der Wiedergabe wird nicht gespeichert, das würde den Ton unterbrechen. Mit AUTOSAVE off zählt nur SAVE.
- Das Projektformat bleibt 40: Die Werte liegen hinter der Marke `DRF1` im ungenutzten Drum-Kit der WEAVE-Spur. Ältere
  Projekte laden wie bisher (Drift aus), und LOOM-8 kann Drift-Projekte weiter öffnen. Test: `tests/scenarios/keepplace.xy`.

**Große Schrift ab Werk** (`app/pages.c`: LARGE_DEF): LARGE TYPE (GLO, SEL, SETTINGS) ist eingeschaltet, solange weder die
Schriftgröße noch THEME je verstellt wurde. Nach einem Update gilt das auch für vorhandene Projekte. Wer eines davon schon
verstellt hat, behält seine Einstellung. Die Szenarien der Tests laufen weiter in kleiner Schrift (`LOOM_SMALL_TYPE=1`),
nur `tests/scenarios/largetype.xy` nicht.

**FM-1 als Bedienfeld der Browser-Version** (`app/remote.c`, `app/web/emu/link.js`, ab Drift 0.2)
- Auf der Seite: einschalten, FM-1 VERBINDEN. Regler, Tasten und MASTER des FM-1 bedienen dann den Browser, sein Display und
  seine Lichter zeigen das Bild aus dem Browser. Der Ton kommt aus dem Browser (Marcus' Entscheidung), der FM-1 schweigt.
- Direkt nach dem Einschalten fragt die Seite, ob ein FM-1 angeschlossen ist. Hat der Browser MIDI für sie schon erlaubt,
  sucht sie ihn ohne diese Frage und fragt gleich, womit es weitergeht. Später geht es mit dem Knopf FM-1 VERBINDEN.
- Beim Verbinden fragt die Seite: mit dem Projekt vom FM-1, mit dem Stand aus dem Browser oder neu beginnen. Die eigenen
  Samples des FM-1 kommen mit, wenn es welche gibt, und bleiben im Browser (Baustein `data`).
- Solange die Seite den FM-1 hält, hört und speichert er selbst nichts. Meldet sie sich 5 Sekunden nicht, ist er wieder
  er selbst.
- Auf den FM-1 geschrieben wird nur mit AUF DEN FM-1 SPEICHERN: ein Projekt auf einen gewählten Platz, und der FM-1 fragt
  selbst noch einmal (SEL ja, HOME nein).
- Eigenes Protokoll in LOOM-8s SysEx-Rahmen (Befehle 48 bis 51, beschrieben in `app/remote.c`), ein Befehl nach dem
  anderen. `mirror` in `fm1.toml` bleibt aus, es bräuchte 7,8 KB Arbeitsspeicher; das hier braucht 40 Byte.
- Die Browser-Version speichert auch während der Wiedergabe, etwa 3 Sekunden nach der letzten Änderung, und fragt vor dem
  Schließen nach, wenn noch etwas nicht gespeichert ist. Der FM-1 speichert weiter erst nach dem Stop (ein Schreiben in
  den Flash unterbricht dort den Ton). Die Webseite und die Datei zum Doppelklicken haben getrennte Speicher.
- Lautstärke: Die Seite hat einen eigenen Regler hinter dem FM-1 (`volume` und `limiter` in `app/web/emu/app.js`). Ab Werk
  10 dB lauter, als der FM-1 den Ton ausgibt, mit Limiter. Der FM-1 selbst und seine Dateien bleiben, wie sie sind.
- Neue Fassungen lädt die Seite von selbst (`FRESH` in `tools/emu_page.py`): Beim Öffnen prüft der Browser seine Kopien.
- Test: `tests/host/link_page.mjs` (die Seite in Chromium, dahinter als FM-1 dieselbe Firmware ein zweites Mal).

**Startfehler der Browser-Version behoben** (`tools/emu_page.py`): Der Kern brach beim Start oft ab, weil die Abfrage der
Umgebungsvariablen zufällige Werte bekam. Der Fehler steckt auch im Original (Stand b4e1893).

**Browser-Version als eine Datei** (`tools/single_page.py`), per Doppelklick in Chrome zu öffnen.

## Bauen

Nach dem Klonen: `git submodule update --init --recursive`.

### Browser-Version
Braucht Python 3 mit Pillow (mit raqm), numpy und fonttools sowie Zig.

```
base/tools/setup_toolchain.sh --only zig
./build.sh --web
python3 tools/single_page.py FM1-Drift.html "LOOM-8 Drift"
```

Gibt es für den Rechner kein fertiges Zig-Paket (Linux auf ARM): `pip install ziglang==0.17.0` und die Umgebungsvariable
`ZIG` auf die Datei `zig` in diesem Paket setzen.

### Geräte-Fassung
1. **Compiler:** pi32v2-llvm 23.1.8-4 von <https://github.com/jvitkauskas/pi32v2-llvm/releases>, Archiv gegen `SHA256SUMS`
   prüfen, nach `~/.pi32v2-llvm/` entpacken, `~/.pi32v2-llvm/current` darauf zeigen lassen.
2. **upkr:** `cargo install --locked --git https://github.com/exoticorn/upkr --rev a9e56d9d50d1f64cab7590f2c584a12b173e7715 upkr`
3. **Drei Dateien aus JieLis AC79-SDK** (Tag `AC79NN_SDK_V1.2.1_2023-12-13`, gitee.com) unter
   `SDK/cpu/wl82/tools/`: `uboot.boot`, `cfg_tool.bin`, `cfg/eq_cfg_hw.bin`. Die Prüfsummen stehen in `base/tools/build.py`
   (`SDK_SHA256`). Die Dateien liegen nicht in diesem Repo. Marcus hat sie als `fm1-chip.zip`.
4. **Bauen:** `UPKR=/pfad/zu/upkr ./build.sh --sdk /pfad/zu/SDK --release 0.2`

Ergebnis: `app/build/drift-0.2.fwsc` und `drift-0.2-res.bin` (dieselben Dateien liegen dort auch als `loom-0.2…`, die
braucht der Bau der Seite). Beide müssen denselben Namensanfang haben, sonst findet der Installer die zweite nicht. Immer
mit `--release` bauen: Eine Entwicklungs-Version mit Diagnose kann für den Programmbereich zu groß sein. Die Nummer ist
Drifts eigene, der FM-1 zeigt sie unter GLO als `drift-0.2`. Die erste Fassung auf dem Gerät hieß noch 0.90. Ein Update
auf die kleinere Nummer geht, denn verglichen wird nur das Modell.

Gemessen am 1. Januar 2027:

| | LOOM-8 (abd6a6f) | mit Drift | Grenze |
|---|---|---|---|
| Programm | 558.624 B | 563.748 B | rund 598.000 B |
| Arbeitsspeicher | 483.928 B | 484.000 B | 487.168 B, davon 1.520 B Reserve |

**Der Arbeitsspeicher ist die enge Stelle:** rund 1,6 KB sind noch nutzbar.

### Aufspielen
`base/tools/fm1_install.py drift-0.1.fwsc` (braucht `mido` und `python-rtmidi`), die `-res.bin` muss daneben liegen.
`--info` zeigt nur, was auf dem Gerät läuft.

Danach LOOM-8s Klänge laden, sonst bleiben Teile der Drum-Kits stumm: `python3 tools/loom_samples.py factory`.

- Vorher Chrome und alle MIDI-Programme ganz beenden. Antwortet der FM-1 nicht, neu starten und neu anstecken.
- Auf dem Mac (macOS 15.3.1, Python 3.13.7) blieb `python-rtmidi` beim Empfangen einmal hängen. Der Starter
  `sicher_starten.py` (auf Marcus' Mac in `Documents/fm1-drift/fm1-aufspielen`, nicht im Repo) umgeht das.

## Testen

- `sh tests/host/seq_test.sh`: Sequencer, mit eigenem Drift-Test
- `tests/scenarios/drift.xy`: Bedienung von Drift im Simulator (`./build.sh --host`)
- Update-Ablauf: `base/tests/ota_test.c`, `ldr_test.c`, `boot_pack_test.sh`
- `tests/run_tests.sh`: alle 312 Prüfungen bestanden (b215623)

| Stand | Ergebnis |
|---|---|
| Browser-Version | Start 30 von 30 Mal (vorher 5 von 12) |
| Geräte-Fassung 0.90 (b215623) | am 1. Januar 2027 von RemoteFM1 0.4.1 aus auf Marcus' FM-1 aufgespielt, läuft: kein Knacksen, Regler und Tasten gehen |
| Geräte-Fassung drift-0.1 (letzter Stand bleibt erhalten) | gebaut (562.572 B, Arbeitsspeicher wie 0.90); am 1. Januar 2027 von 0.90 aus aufgespielt, startet, Projekte und Klänge erhalten; von Marcus bestätigt |
| Geräte-Fassung drift-0.2 (Bedienfeld für den Browser) | gebaut (563.748 B, Arbeitsspeicher 484.000 B), im Simulator geprüft; am 1. Januar 2027 von 0.1 aus aufgespielt, startet, Projekte und Klänge erhalten; Verbindung mit dem Browser von Marcus am 2. Januar 2027 bestätigt |
| Noch nicht am Gerät getestet | Bluetooth, USB-Audio, SD-Karten-Fassung, Dauerlauf, Aufspielen über eine Webseite, Weg zurück zur Originalfirmware |

## Arbeitsregeln

1. Neues zuerst im Browser testen, nur gute Zwischenstände aufs Gerät.
2. Auf den FM-1 wird nur nach ausdrücklichem Ja von Marcus aufgespielt. Vorher Projekte sichern.
3. Ein misslungenes Aufspielen kann das Gerät lahmlegen. Für die Rettung ohne Öffnen braucht es einen kleinen Dongle
   (z. B. FM-1 Transporter).
4. Lizenz: Die Firmware als Ganzes ist GPL-3.0 (siehe `LICENSING.md`). Wer sie weitergibt, muss den Quellcode mitgeben.
5. Keine Schlüssel oder Passwörter ins Repo.

## Nächste Schritte

1. Erledigt am 1. Januar 2027: Geräte-Fassung auf dem FM-1 getestet
2. Rückmeldung zum Klang: zu zahm, zu wild oder richtig?
3. Erledigt am 1. Januar 2027: Änderungen aus LOOM-8 bis abd6a6f übernommen (38 Commits)
4. Erledigt am 1. Januar 2027: Drift-Einstellung und letzter Stand bleiben nach dem Ausschalten erhalten (auf
   dem FM-1 bestätigt)
5. Bedienung und Display vereinfachen
6. Presets für Analog-Chords mit Echo und Wavetable-Flächen
7. Browser-Tests ins Repo übernehmen
