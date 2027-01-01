<a href="https://maceblue.github.io/fm1-drift/"><img src="docs/drift/logo.svg" alt="Drift by mace" width="460"></a>

# FM-1 Drift

Firmware for the M-VAVE FM-1 whose patterns vary by themselves and stay in key. Drift is built on
[LOOM-8](https://github.com/charlesvestal/fm1-loom), a pocket groovebox by Charles Vestal and contributors, and
adds gentle, harmonic variation to its sequencer.

**[Play Drift in your browser](https://maceblue.github.io/fm1-drift/)** (no FM-1 needed; Chrome or Edge recommended).
The page also has a button to **[install Drift on your FM-1](https://maceblue.github.io/fm1-drift/install/)**; read
[Status](#status) first.

## What Drift does

Drift varies a pattern while it plays. Each variation starts from the notes you wrote, so the pattern never wanders
off for good.

- **Melodies**: at 100 % about 30 % of the notes change, at 40 % about 12 %. Strong beats go to chord tones, the others
  to notes of the conductor's scale. The first step stays as it is, and in a chord only the top note moves.
- **Drums**: kick, snare and clap stay. Hi-hat, shaker and conga vary, with quiet ghost snares added.
- **Not your key?** If a pattern doesn't fit the conductor's key, Drift uses only the notes the pattern already has.

Slice tracks, tracks with the Random player, and the track the conductor takes its chords from don't drift.

### Using it

Press **SEQ**, then **SEL**. Drift is at the top of the list: **SELECT** picks the row, **ALGORITHM** changes the value.

| Row | What it does |
|---|---|
| DRIFT | How much the track varies, from off to 100 % |
| NEW DRIFT EVERY | How often a new variation comes: every 1, 2, 4 or 8 loops, or never |
| NEW DRIFT NOW | A new variation right away |
| KEEP DRIFT | Writes the variation into the pattern (**HOME** + **REC** undoes it) |

The Drift setting isn't saved with the project yet: it is lost when the FM-1 is switched off.

### Your FM-1 as the browser version's panel

With [RemoteFM1](https://github.com/Quixotic7/RemoteFM1) running on the FM-1, its keys, buttons and knobs play the
browser version, and its screen and lights follow along. The sound comes from the computer. Press **Connect FM-1** on
the page and allow MIDI.

## Status

- **Browser version**: works, and has been played from a real FM-1.
- **Firmware for the FM-1**: runs on a real FM-1. Drift 0.90 was installed over RemoteFM1 0.4.1 with the command-line
  installer (`base/tools/fm1_install.py`); it plays without crackles, and its knobs and keys work. It has been tried on
  one FM-1 so far. Not tried there yet: the web installer, Bluetooth, USB audio, and playing for hours.

Install it at your own risk, and back up first. The installer can put M-VAVE's firmware back. If the FM-1 no longer
starts, [a Mac can recover it over USB](docs/MANUAL.md#recover-an-fm-1-that-wont-start).

## What comes from LOOM-8

Eight tracks on fourteen engines (synths, a TB-303, samples, a drum kit, MIDI out), a sequencer of up to 256 steps with
parameter locks, players, a conductor track for chord progressions, effects, a mixer, scenes and a song. All of it is in
[LOOM-8's manual](docs/MANUAL.md), with a ten-minute quick start.

## Building and testing

Drift's source is in the branch [`drift`](https://github.com/maceblue/fm1-drift/tree/drift); `main` follows LOOM-8.

```
git clone --recursive -b drift https://github.com/maceblue/fm1-drift
cd fm1-drift
base/tools/setup_toolchain.sh --only zig
./build.sh --web
```

This builds the browser version in `app/build/emu/`. It needs Python 3 with Pillow (with raqm), numpy and fonttools.
[PROJEKT.md](https://github.com/maceblue/fm1-drift/blob/drift/PROJEKT.md) (in German) has the firmware build, the tests
and the next steps, and [BUILDING.md](BUILDING.md) is LOOM-8's own guide.

The website is built from `drift` and published by the workflow
[Website](https://github.com/maceblue/fm1-drift/actions/workflows/browser.yml) (`tools/drift_site.py`). After new work
on `drift`, start it there with **Run workflow**.

## License

As a whole GPL-3.0-only ([COPYING](COPYING)), like LOOM-8; most files are MPL-2.0 ([LICENSE](LICENSE)), each on its own.
[LICENSING.md](LICENSING.md) says where the code comes from.

## Credits

Drift is built on LOOM-8. These are LOOM-8's credits:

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
