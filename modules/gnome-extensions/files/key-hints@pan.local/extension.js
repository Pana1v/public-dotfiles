// Key Hints: hold Super for half a second and a keyboard map appears, with the
// keys that do something right now lit and named. Let go and it is gone. Adding
// Shift, Ctrl or Alt while holding shows that layer. Shortcuts still work while
// the map is up, so you can read a key and press it.
//
// The shell gets no key events while an app has focus, but the keymap reports
// every modifier change, so nothing polls.
import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Shell from 'gi://Shell';
import St from 'gi://St';

import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {layerName, readActions, readLayers} from './bindings.js';
import {CORE} from './core.js';

const HOLD_MS = 500;
const FADE_MS = 120;
const DIM_OPACITY = 184;   // 72%
const KEY = 104, WIDE = 124, HEIGHT = 84;

const {ModifierType} = Clutter;
const MASKS = {
    super: ModifierType.MOD4_MASK, shift: ModifierType.SHIFT_MASK,
    ctrl: ModifierType.CONTROL_MASK, alt: ModifierType.MOD1_MASK,
};
const BUTTONS = ModifierType.BUTTON1_MASK | ModifierType.BUTTON2_MASK | ModifierType.BUTTON3_MASK;

const keys = chars => [...chars].map(c => [c, c.toUpperCase(), KEY]);
const ROWS = [
    [['esc', 'Esc', WIDE], ...keys('`123456789')],
    [['tab', 'Tab', WIDE], ...keys('qwertyuiop')],
    [['caps', 'Caps', WIDE], ...keys('asdfghjkl'), ['enter', 'Enter', WIDE]],
    [['shift', 'Shift', WIDE], ...keys('zxcvbnm,./')],
    [['ctrl', 'Ctrl', WIDE], ['super', 'Super', WIDE], ['alt', 'Alt', KEY], ['space', 'Space', 400],
        ['left', '←', KEY], ['down', '↓', KEY], ['up', '↑', KEY], ['right', '→', KEY]],
];

export default class KeyHintsExtension extends Extension {
    enable() {
        this._actions = readActions(`${this.path}/actions.tsv`);
        this._keymap = Clutter.get_default_backend().get_default_seat().get_keymap();
        this._signals = [
            [this._keymap, this._keymap.connect('state-changed', () => this._onModifiers())],
            // Super is in use for something else: no map for this press.
            [global.display, global.display.connect('notify::focus-window', () => this._onUse())],
            [global.workspace_manager, global.workspace_manager.connect('active-workspace-changed', () => this._onUse())],
            [global.display, global.display.connect('grab-op-begin', () => this._dismiss())],
            [global.stage, global.stage.connect('notify::key-focus', () => global.stage.key_focus && this._dismiss())],
        ];
        // Letting go of Super alone opens the overview. After reading the map
        // that is not what anyone wants.
        this._injections = new InjectionManager();
        const ext = this;
        this._injections.overrideMethod(Main.overview, 'toggle', original => function () {
            if (!ext._swallow)
                original.call(this);
        });
    }

    disable() {
        this._injections.clear();
        this._injections = null;
        for (const [obj, id] of this._signals)
            obj.disconnect(id);
        this._signals = this._keymap = this._actions = null;
        this._cancelHold();
        if (this._swallowId)
            GLib.source_remove(this._swallowId);
        this._swallowId = 0;
        this._swallow = this._spent = false;
        this._root?.destroy();
        this._root = null;
    }

    _held() {
        const [, , state] = global.get_pointer();
        return Object.keys(MASKS).filter(m => state & MASKS[m]);
    }

    _onModifiers() {
        const held = this._held();
        if (!held.includes('super')) {
            this._cancelHold();
            this._spent = false;
            this._hide();
        } else if (this._root) {
            this._fill(held);
        } else if (!this._holdId && !this._spent) {
            this._holdId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, HOLD_MS, () => {
                this._holdId = 0;
                this._show();
                return GLib.SOURCE_REMOVE;
            });
        }
    }

    _onUse() {
        if (this._root)
            this._fill(this._held());
        else if (this._holdId)
            this._dismiss();
    }

    _dismiss() {
        this._spent = !!this._holdId || !!this._root;
        this._cancelHold();
        this._hide();
    }

    _cancelHold() {
        if (this._holdId)
            GLib.source_remove(this._holdId);
        this._holdId = 0;
    }

    _show() {
        const [, , state] = global.get_pointer();
        if (Main.actionMode !== Shell.ActionMode.NORMAL || state & BUTTONS)
            return;
        this._layers = readLayers(this._actions, GLib.path_get_dirname(this.path));

        const monitor = Main.layoutManager.currentMonitor;
        const top = monitor === Main.layoutManager.primaryMonitor ? Main.panel.height : 0;
        this._root = new St.Widget({x: monitor.x, y: monitor.y, width: monitor.width, height: monitor.height, opacity: 0});
        this._root.add_child(new St.Widget({
            style_class: 'key-hints-dim', y: top,
            width: monitor.width, height: monitor.height - top, opacity: DIM_OPACITY,
        }));

        this._cells = new Map();
        const card = new St.BoxLayout({style_class: 'key-hints', orientation: Clutter.Orientation.VERTICAL});
        for (const row of ROWS) {
            const line = new St.BoxLayout({style_class: 'key-hints-row', x_align: Clutter.ActorAlign.CENTER});
            for (const [id, name, width] of row) {
                const cell = new St.BoxLayout({
                    style_class: 'key-cell', orientation: Clutter.Orientation.VERTICAL, width, height: HEIGHT,
                });
                cell.add_child(new St.Label({style_class: 'key-name', text: name}));
                cell.add_child(new St.Label({style_class: 'key-action'}));
                line.add_child(cell);
                this._cells.set(id, cell);
            }
            card.add_child(line);
        }
        this._root.add_child(card);
        Main.uiGroup.add_child(this._root);
        this._fill(this._held());

        const [, , w, h] = card.get_preferred_size();
        const scale = Math.min(1, (monitor.width - 80) / w);
        card.set_pivot_point(0.5, 0.5);
        card.set({
            x: Math.round((monitor.width - w) / 2), y: Math.round((monitor.height - h) / 2),
            scale_x: scale, scale_y: scale,
        });
        this._swallow = true;
        this._root.ease({opacity: 255, duration: FADE_MS, mode: Clutter.AnimationMode.LINEAR});
    }

    _fill(held) {
        const layer = this._layers.get(layerName(held));
        for (const [id, cell] of this._cells) {
            let action = layer?.get(id);
            if (action?.needsWindow && !global.display.focus_window)
                action = null;
            cell.get_last_child().text = action?.label ?? '';
            for (const [name, on] of Object.entries({
                live: !!action, core: !!action && CORE.includes(action.key), held: held.includes(id),
            }))
                cell[on ? 'add_style_class_name' : 'remove_style_class_name'](name);
        }
    }

    _hide() {
        if (!this._root)
            return;
        const root = this._root;
        this._root = this._cells = this._layers = null;
        root.ease({
            opacity: 0, duration: FADE_MS, mode: Clutter.AnimationMode.LINEAR,
            onComplete: () => root.destroy(),
        });
        // The overview trigger arrives right after the key release.
        if (this._swallowId)
            GLib.source_remove(this._swallowId);
        this._swallowId = GLib.timeout_add(GLib.PRIORITY_DEFAULT, 100, () => {
            this._swallow = false;
            this._swallowId = 0;
            return GLib.SOURCE_REMOVE;
        });
    }
}
