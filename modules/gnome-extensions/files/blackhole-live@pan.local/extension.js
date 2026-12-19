// Blackhole Live: the Ember black hole over the wallpaper and behind the GDM
// login dialog. ember.png is the ray-traced frame (modules/rice/tools/
// blackhole.py base); the shader below keeps it moving: streaks orbit the
// hole, the glow wobbles and breathes, and the result is drawn as a dot matrix.
// blackhole.py animate() and dots() are the same code in numpy for the stills
// and the lock-screen video; keep the two in step.
//
// Same frame as grid-live: one widget per monitor above the background actors
// (or at the bottom of the login dialog group on GDM), 24 fps, paused while a
// maximised or fullscreen window hides the desktop.
import Cogl from 'gi://Cogl';
import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';
import St from 'gi://St';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

const FPS = 24;
const LOOP = 10.0;   // seconds; every motion term below completes whole cycles
const DOT_PITCH = 12;   // px at 1200 high, CELL in blackhole.py

const DECLARATIONS = `
uniform float t;
uniform float cell;
uniform vec2 res;
uniform vec3 accent;
uniform vec3 black;
uniform vec3 card;
uniform vec3 select;
uniform vec3 bright_black;
uniform vec3 dim;
uniform vec3 dim2;
const vec2 CENTER = vec2(0.631, 0.570);
const float SHADOW_R = 0.240;
const float TAU = 6.2831853;
const float LOOP = ${LOOP.toFixed(1)};
`;

const CODE = `
// Everything below is evaluated at the centre of this pixel's dot cell.
vec2 px = cogl_tex_coord_in[0].xy * res;
vec2 cc = (floor(px / cell) + 0.5) * cell;
vec2 uv = cc / res;
float asp = res.x / res.y;
vec2 d = vec2((uv.x - CENTER.x) * asp, uv.y - CENTER.y) / SHADOW_R;
float r = max(length(d), 0.05);
float phi = atan(d.y, d.x);
float lr = log(r);
float w = TAU * t / LOOP;

// slow wobble of the whole glow around the hole
float a = 0.010 * sin(w + 3.0 * lr);
vec2 dr = vec2(cos(a) * d.x - sin(a) * d.y, sin(a) * d.x + cos(a) * d.y) * SHADOW_R;
// clamped: the wobble must not wrap the bottom edge's glow onto the top
vec3 s = texture2D(cogl_sampler0, clamp(vec2(CENTER.x + dr.x / asp, CENTER.y + dr.y), 0.5 / res, 1.0 - 0.5 / res)).rgb;

// streaks orbiting the hole, inner ones faster; none inside the shadow
float st = 0.5 * sin(3.0 * phi + 5.0 * lr + 1.3 - w)
         + 0.3 * sin(7.0 * phi + 9.0 * lr + 4.1 - 3.0 * w)
         + 0.2 * sin(13.0 * phi + 14.0 * lr + 2.2 - 7.0 * w);
float m = smoothstep(0.85, 1.25, r) * exp(-max(r - 1.0, 0.0) / 3.0);
float lum = dot(s, vec3(0.3, 0.59, 0.11));
vec3 col = s * (1.0 + 0.5 * st * m);
col += accent * 0.08 * max(st, 0.0) * m * smoothstep(0.05, 0.5, lum);
col *= 1.0 + 0.04 * sin(w);

// brightness picks the dot's size and palette step
float v = clamp(max(col.r, max(col.g, col.b)), 0.0, 1.0);
float rad = (v > 0.06 ? 0.7 + 3.9 * pow(v, 0.8) : 0.7) * cell / 12.0;
vec3 ink = card;
ink = mix(ink, select, smoothstep(0.02, 0.10, v));
ink = mix(ink, bright_black, smoothstep(0.31, 0.39, v));
ink = mix(ink, dim, smoothstep(0.58, 0.66, v));
ink = mix(ink, 0.5 * (dim2 + accent), smoothstep(0.89, 0.97, v));
float lit = clamp(rad + 0.5 - distance(px, cc), 0.0, 1.0);
cogl_color_out = vec4(mix(black, ink, lit), 1.0);
`;

const EmberEffect = GObject.registerClass(
class EmberEffect extends Shell.GLSLEffect {
    vfunc_build_pipeline() {
        this.add_glsl_snippet(Cogl.SnippetHook.FRAGMENT, DECLARATIONS, CODE, true);
    }

    setup(width, height, colours) {
        this.set_uniform_float(this.get_uniform_location('res'), 2, [width, height]);
        this.set_uniform_float(this.get_uniform_location('cell'), 1, [DOT_PITCH * height / 1200]);
        for (const [role, rgb] of Object.entries(colours))
            this.set_uniform_float(this.get_uniform_location(role), 3, rgb);
        this._t = this.get_uniform_location('t');
    }

    setTime(t) {
        this.set_uniform_float(this._t, 1, [t]);
        this.queue_repaint();
    }
});

// Palette roles the dots use, as 0..1 floats. GDM has no user palette, so it
// reads the copy system-rice.sh puts beside the extension.
function readColours(dir) {
    const hex = {
        accent: '#ff1f3d', black: '#020101', card: '#1a0b0d', select: '#4a161b',
        bright_black: '#5e1f25', dim: '#8a3a44', dim2: '#b86a72',
    };
    try {
        let path = GLib.build_filenamev([GLib.get_home_dir(), '.config', 'rice', 'palette']);
        if (!GLib.file_test(path, GLib.FileTest.EXISTS))
            path = GLib.build_filenamev([dir, 'palette']);
        const [, bytes] = GLib.file_get_contents(path);
        for (const line of new TextDecoder().decode(bytes).split('\n')) {
            const [key, val] = line.trim().split(/\s+/);
            if (key in hex && val?.startsWith('#'))
                hex[key] = val;
        }
    } catch {
        // no palette: keep the Ares colours
    }
    return Object.fromEntries(Object.entries(hex).map(([role, h]) =>
        [role, [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)]));
}

export default class BlackholeLiveExtension extends Extension {
    enable() {
        this._greeter = Main.sessionMode.isGreeter;
        this._group = this._greeter
            ? Main.screenShield._lockDialogGroup
            : Main.layoutManager._backgroundGroup;
        // switch-theme.sh renders this per palette; the bundled one is the fallback.
        const rendered = GLib.build_filenamev([GLib.get_home_dir(), '.config', 'rice', 'ember.png']);
        const load = () => {
            this._colours = readColours(this.path);
            this._image = GLib.file_test(rendered, GLib.FileTest.EXISTS)
                ? rendered : GLib.build_filenamev([this.path, 'ember.png']);
        };
        load();
        this._monitor = Gio.File.new_for_path(rendered).monitor_file(Gio.FileMonitorFlags.NONE, null);
        this._monitor.connect('changed', (_m, _f, _o, event) => {
            if (event === Gio.FileMonitorEvent.CHANGES_DONE_HINT) {
                load();
                this._build();
            }
        });
        this._holes = [];
        this._start = GLib.get_monotonic_time();

        this._build();
        this._monitorsId = Main.layoutManager.connect('monitors-changed', () => this._build());
        // A wallpaper change adds new background actors on top; stay above them.
        this._childId = this._greeter
            ? 0 : this._group.connect('child-added', () => this._raise());

        this._tickId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, Math.round(1000 / FPS), () => {
            if (!this._paused) {
                const t = ((GLib.get_monotonic_time() - this._start) / 1e6) % LOOP;
                for (const h of this._holes)
                    h.effect.setTime(t);
            }
            return GLib.SOURCE_CONTINUE;
        });
        this._checkId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 1, () => {
            this._paused = !this._greeter && this._desktopHidden();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        for (const id of [this._tickId, this._checkId])
            if (id)
                GLib.source_remove(id);
        this._tickId = this._checkId = 0;
        this._monitor.cancel();
        this._monitor = null;
        Main.layoutManager.disconnect(this._monitorsId);
        if (this._childId)
            this._group.disconnect(this._childId);
        this._clear();
        this._group = null;
    }

    _clear() {
        for (const h of this._holes)
            h.actor.destroy();
        this._holes = [];
    }

    _build() {
        this._clear();
        for (const m of Main.layoutManager.monitors) {
            // The widget paints ember.png; the effect reads it back as
            // cogl_sampler0 and moves it.
            const actor = new St.Widget({
                x: m.x, y: m.y, width: m.width, height: m.height,
                style: `background-color: black; background-image: url("file://${this._image}");` +
                    ' background-size: cover; background-position: center;',
                reactive: false,
            });
            const effect = new EmberEffect();
            actor.add_effect(effect);
            const scale = m.geometry_scale ?? 1;
            effect.setup(m.width * scale, m.height * scale, this._colours);
            this._group.add_child(actor);
            this._holes.push({actor, effect, monitor: m});
        }
        this._raise();
    }

    _raise() {
        for (const h of this._holes) {
            if (this._greeter)
                this._group.set_child_below_sibling(h.actor, null);
            else
                this._group.set_child_above_sibling(h.actor, null);
        }
    }

    // True when every monitor is covered by a maximised or fullscreen window.
    _desktopHidden() {
        const ws = global.workspace_manager.get_active_workspace();
        const covered = new Set();
        for (const wa of global.get_window_actors()) {
            const w = wa.meta_window;
            if (!w || w.minimized || !w.located_on_workspace(ws))
                continue;
            const max = typeof w.is_maximized === 'function'
                ? w.is_maximized() : w.get_maximized?.() === 3;
            if (max || w.is_fullscreen())
                covered.add(w.get_monitor());
        }
        return this._holes.length > 0 && this._holes.every(h => covered.has(h.monitor.index));
    }
}
