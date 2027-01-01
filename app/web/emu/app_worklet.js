// SPDX-License-Identifier: MPL-2.0
// Drift's own side of the emulator's worklet: what connecting a real FM-1 (link.js) needs of the emulated one. Each
// message { cmd, id, .. } is answered with { id, .. } (app.js message):
//   sx { bytes }            a SysEx frame (F0 .. F7) to the firmware -> { bytes }: its answers, one after another
//   make                    -> { image }: everything saved, as a backup (base/web/emu/parts/backup_worklet.js)
//   take { image, slot }    a backup put in (the parts it leaves out stay), then project slot opened -> { rc }: 0, or why not
//   fresh                   a new project in the first free slot, nothing saved replaced -> { rc }
globalThis.fm1App = {
  message(fm1, m) {
    const ex = fm1.ex, say = (r, t) => fm1.port.postMessage({ ...r, type: "app", id: m.id }, t || []);
    const put = (at, b) => new Uint8Array(fm1.mem.buffer, at, b.length).set(b);
    if (m.cmd === "sx") {
      put(ex.loom_x_sx_buf(), m.bytes);
      ex.loom_x_out_clear();
      ex.loom_x_sx(m.bytes.length);
      const out = new Uint8Array(fm1.mem.buffer, ex.loom_x_out(), ex.loom_x_out_len()).slice();
      ex.loom_x_out_clear();
      say({ bytes: out }, [out.buffer]);
    } else if (m.cmd === "make") {
      const n = ex.web_backup_make(), image = new Uint8Array(fm1.mem.buffer, ex.web_backup_buf(), n).slice();
      say({ image }, [image.buffer]);
    } else if (m.cmd === "take") {
      let rc = 3;
      if (m.image.length <= ex.web_backup_max()) {
        put(ex.web_backup_buf(), m.image);
        rc = ex.web_backup_restore(m.image.length);
        if (!rc && !ex.loom_x_load(m.slot)) rc = 99;
      }
      say({ rc });
    } else if (m.cmd === "fresh") {
      ex.loom_x_fresh();
      say({ rc: 0 });
    }
  },
};
