/* SPDX-License-Identifier: MPL-2.0 */
/* Drift: the FM-1 as the browser version's panel (app/web/emu/link.js). While a page holds it, the FM-1's buttons, keys,
 * knobs and MASTER go to the page, the page's screen and lights come back, and the FM-1 itself rests: nothing plays,
 * nothing here hears the controls, nothing is saved. The page lets go, or is not heard for RM_GONE_MS (a closed tab, a
 * pulled cable): the FM-1 is itself again, where it was.
 *
 * In samples.c's framing (F0 7D 46 4C cmd args F7), each request answered, so the page sends one at a time:
 *   PANEL    48 op            -> op, RM_VERSION, flags, slot     op 0 let go, 1 hold (and the keep-alive), 2 only asked,
 *                                3 the project made ready to be read: stopped, and what autosave would save saved now.
 *                                flags 1 held, 2 playing, 4 changes not saved, 8 autosave off; slot: the open project's,
 *                                from 0 (127: none)
 *   DRAW     49 seq x2 y2 w2 h data  -> seq, rc     pixels for the rectangle at x, y, w x h (x, y, w: two times
 *                                7 bits, low first; at most RM_PX of them), the code packed 7 to 8:
 *                                  0nnnnnnn n + 1 more of the colour; 10iiiiii the colour at i of the 64 kept, once;
 *                                  11nnnnnn lo hi  a new colour (as it lies in the panel's memory), n + 1 of it, kept at
 *                                  (colour * 40503 >> 10) & 63. rc 1: a bad rectangle or code, nothing drawn; 2 not held
 *   LIGHTS   50 b3 k4 db3 dk4 -> 0       the lit buttons (bit NB: PLAY green) and keys, the dim ones; 7 bits a byte, low first
 * and by itself, while held, at each change and every RM_IDLE_MS:
 *   INPUT    51 b2 k4 e7 m2   the buttons (B_*) and keys held, each encoder's turns since the last one + 64 (EN_*), MASTER */
#define RM_VERSION 1u
#define RM_GONE_MS 5000u
#define RM_IDLE_MS 500u
#define RM_PX (240u * 40u)                           /* (the canvas: gfx.c cv_px) */
_Static_assert(RM_PX <= APP_CANVAS_PX, "a rectangle fits the canvas");
enum { RM_PANEL = 48, RM_DRAW, RM_LIGHTS, RM_INPUT };

static void rm_hold(int on)
{
    if (on == rm_on)
        return;
    if (on) {
        sting_on = 0;
        app_panic();
    }
    rm_on = (uint8_t)on;                             /* (the tick reads it: no key plays from here on: ui.c app_tick) */
    for (int i = 0; i < NE; i++) {
        (void)plat_enc(i);                           /* (turns from before: nobody's) */
        rm_enc[i] = 0;
    }
    rm_sent = 0;
    if (on) {
        plat_lights(0, 0, 0, 0, 0);
        plat_lights_mid(0, 0);
        lcd_fill(0, 0, 240, 240, 0);
    } else {
        ui.btn = plat_buttons();                     /* (held as the page lets go: their release does nothing) */
        ui.btn_used = ~0u;
        ui_redraw();
        lcd_fill(0, 0, 240, 240, K_BG);
    }
}
/* a frame of the page's holding: the controls told; 0: not held */
static int rm_frame(void)
{
    static uint32_t was_b, was_k, was_m;
    const uint32_t now = plat_ms();
    if (!rm_on)
        return 0;
    if (now - rm_heard > RM_GONE_MS) {
        rm_hold(0);
        return 0;
    }
    const uint32_t b = plat_buttons(), k = plat_keys(), m = plat_master();
    uint32_t turned = 0;
    for (int i = 0; i < NE; i++)
        turned |= (uint32_t)(rm_enc[i] += plat_enc(i));
    if (!turned && b == was_b && k == was_k && (m > was_m ? m - was_m : was_m - m) < 8u && rm_sent && now - rm_sent < RM_IDLE_MS)
        return 1;
    if (plat_sysex_room() < 24u)                     /* (the page reads slowly: the next time, the turns added up) */
        return 1;
    rp_start(RM_INPUT);
    rp_num(b, 2);
    rp_num(k, 4);
    for (int i = 0; i < NE; i++) {
        const int32_t d = clampi(rm_enc[i], -63, 63);
        rm_enc[i] -= d;
        rp_byte((uint32_t)(d + 64));
    }
    rp_num(m, 2);
    rp_end();
    was_b = b, was_k = k, was_m = m;
    rm_sent = now | 1u;
    return 1;
}
static uint32_t rm_draw(const uint8_t *a, uint32_t n)   /* -> rc */
{
    uint16_t kept[64] = {0}, c = 0;
    uint8_t g[7];
    uint32_t left = 0, at = 0, have = 0, pos = 0, need = 0, lo = 0;
    const uint32_t x = rp_arg(a, 2), y = rp_arg(a + 2, 2), w = rp_arg(a + 4, 2), h = a[6], px = w * h;
    if (!rm_on)
        return 2;
    if (!w || !h || x + w > 240u || y + h > 240u || px > RM_PX)
        return 1;
    cv_begin(w, h, 0);
    for (a += 7, n -= 7u;;) {
        if (pos == have) {                           /* (seven bytes at a time: nothing kept of the packed code) */
            const uint32_t k = n < 8u ? n : 8u;
            if (k < 2u)
                break;
            have = rp_unpack(a, k, g, sizeof g);
            a += k, n -= k, pos = 0;
        }
        const uint32_t v = g[pos++];
        if (need == 2u)
            lo = v, need = 1;
        else if (need) {
            c = (uint16_t)(lo | v << 8);
            kept[((uint32_t)c * 40503u) >> 10 & 63u] = c;
            need = 0;
        } else if (v < 0x80u)
            left = v + 1u;
        else if (v < 0xC0u)
            c = kept[v & 63u], left = 1;
        else
            left = (v & 63u) + 1u, need = 2;
        if (need)
            continue;
        if (left > px - at)
            return 1;
        while (left)
            cv_px[at++] = c, left--;
    }
    if (at != px || need)
        return 1;
    cv_blit(x, y);
    return 0;
}
/* samples.c smp_frame's: a command of these, its answer begun; 1 answered, 0 not one */
static int rm_command(uint32_t cmd, const uint8_t *a, uint32_t na)
{
    if (cmd == RM_PANEL && na) {
        rm_heard = plat_ms();
        if (a[0] < 2u)
            rm_hold(a[0]);
        else if (a[0] == 3u && !rm_on) {
            app_panic();
            if (ui.dirty && !(proj.rsv[2] & AUTOSAVE_OFF) && proj_slot < NPROJ && project_save(proj_slot) == 0)
                ui.dirty = 0;
        }
        rp_byte(a[0]);
        rp_byte(RM_VERSION);
        rp_byte(rm_on | (seq.playing ? 2u : 0u) | (ui.dirty ? 4u : 0u) | (proj.rsv[2] & AUTOSAVE_OFF ? 8u : 0u));
        rp_byte(proj_slot < NPROJ ? proj_slot : 127u);
        return 1;
    }
    if (cmd == RM_DRAW && na > 9u) {
        rp_byte(a[0]);
        rp_byte(rm_draw(a + 1, na - 1u));
        return 1;
    }
    if (cmd == RM_LIGHTS && na >= 14u) {
        if (rm_on)
            plat_lights(rp_arg(a, 3), rp_arg(a + 3, 4), rp_arg(a + 7, 3), rp_arg(a + 10, 4), 2);
        rp_byte(0);
        return 1;
    }
    return 0;
}
