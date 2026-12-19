import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import Pango from 'gi://Pango';
import St from 'gi://St';

import {Extension, InjectionManager} from 'resource:///org/gnome/shell/extensions/extension.js';
import * as Layout from 'resource:///org/gnome/shell/ui/layout.js';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';

import {offsetText} from './offset.js';

// Panel centre, replacing the shell's own clock text:
//     19 DEC   IST 09:39   CET 05:09
// Lock screen: the clock moves to the top left, with the second zone after the
// date. Zone names follow summer time by themselves (CET / CEST).
// Colours and the big font come from gnome-shell.css (modules/rice).
const ZONE = 'Europe/Berlin';
const CITY = 'Berlin';

const LOCK_LEFT = 120;
const LOCK_TOP = 50;   // the font adds another 90 above the digits

function cssColour(actor, name) {
    const [found, c] = actor.get_theme_node().lookup_color(name, true);
    const hex = v => v.toString(16).padStart(2, '0');
    return found ? `#${hex(c.red)}${hex(c.green)}${hex(c.blue)}` : '#ffffff';
}

const small = (colour, text) => `<span font_desc="Space Mono Bold 10px" color="${colour}">${text}</span>`;

export default class CetClockExtension extends Extension {
    enable() {
        this._zone = GLib.TimeZone.new_identifier(ZONE);
        this._enablePanel();
        this._enableLock();
    }

    disable() {
        // On the lock screen too: the clock there keeps the second zone.
        this._injections.clear();
        this._injections = null;

        this._wallClock.disconnect(this._tickId);
        this._hideCard();
        this._box.destroy();
        this._shellClock.show();
        this._box = this._date = this._here = this._there = this._shellClock = this._wallClock = null;
        this._zone = null;
    }

    _now() {
        return [GLib.DateTime.new_now_local(), GLib.DateTime.new_now(this._zone)];
    }

    _enablePanel() {
        const menu = Main.panel.statusArea.dateMenu;
        this._shellClock = menu._clockDisplay;
        this._shellClock.hide();

        const label = () => {
            const l = new St.Label({style_class: 'zone-clock', y_align: Clutter.ActorAlign.CENTER});
            l.clutter_text.ellipsize = Pango.EllipsizeMode.NONE;
            // St lays the label's colour over the markup when the theme sets font
            // features (Yaru: tnum), so drop that and colour every part here.
            l.connect_after('style-changed', () => {
                l.clutter_text.set_attributes(null);
                this._sync();
            });
            return l;
        };
        this._box = new St.BoxLayout({style_class: 'zone-clocks', y_align: Clutter.ActorAlign.CENTER});
        this._date = label();
        this._here = label();
        this._there = label();
        this._there.set({reactive: true, track_hover: true});
        this._there.connect('notify::hover', l => l.hover ? this._showCard() : this._hideCard());
        this._box.add_child(this._date);
        this._box.add_child(this._here);
        this._box.add_child(this._there);
        this._shellClock.get_parent().insert_child_above(this._box, this._shellClock);

        this._wallClock = menu._clock;
        this._tickId = this._wallClock.connect('notify::clock', () => this._sync());
        this._sync();
    }

    _sync() {
        // Colours need a theme node, which an unparented actor lacks.
        if (!this._there?.get_stage())
            return;
        const [here, there] = this._now();
        const tag = cssColour(this._here, '-tag-color');
        const lit = cssColour(this._here, 'color');
        const time = t => `${small(tag, t.format('%Z'))}<span color="${lit}"> ${t.format('%H:%M')}</span>`;
        // The empty Doto space keeps all three labels on one baseline.
        const date = small(cssColour(this._here, '-date-color'), here.format('%-d %b').toUpperCase());
        this._date.clutter_text.set_markup(`${date} `);
        this._here.clutter_text.set_markup(time(here));
        this._there.clutter_text.set_markup(time(there));
        if (this._card)
            this._showCard();
    }

    _showCard() {
        this._hideCard();
        const [here, there] = this._now();
        this._card = new St.BoxLayout({style_class: 'cet-card', orientation: Clutter.Orientation.VERTICAL});
        this._card.add_child(new St.Label({
            style_class: 'cet-card-time',
            text: `${CITY}, ${there.format('%A %H:%M')}`,
        }));
        this._card.add_child(new St.Label({
            style_class: 'cet-card-diff',
            text: offsetText((there.get_utc_offset() - here.get_utc_offset()) / 60e6),
        }));
        Main.layoutManager.addTopChrome(this._card);
        const [x, y] = this._there.get_transformed_position();
        const [w] = this._there.get_transformed_size();
        this._card.set_position(
            Math.round(x + w / 2 - this._card.width / 2),
            Math.round(Math.max(y, Main.panel.height) + 10));
    }

    _hideCard() {
        this._card?.destroy();
        this._card = null;
    }

    _enableLock() {
        // The dialog is built anew for every lock, so patch its constructor.
        this._injections = new InjectionManager();
        const ext = this;
        const proto = Main.sessionMode.unlockDialog?.prototype;
        if (!proto)
            return;
        this._injections.overrideMethod(proto, '_init', original => function (...args) {
            original.call(this, ...args);
            // A failure here must not stop the dialog that unlocks the machine.
            try {
                ext._placeLockClock(this);
            } catch (e) {
                console.error(e, 'cet-clock: lock screen layout');
            }
        });
    }

    _placeLockClock(dialog) {
        const clock = dialog._clock;
        const holder = new St.Widget({
            layout_manager: new Clutter.BinLayout(),
            style: `padding: ${LOCK_TOP}px 0 0 ${LOCK_LEFT}px;`,
        });
        holder.add_constraint(new Layout.MonitorConstraint({primary: true}));
        dialog.add_child(holder);
        dialog._stack.remove_child(clock);
        clock.set({
            x_align: Clutter.ActorAlign.START, y_align: Clutter.ActorAlign.START,
            x_expand: true, y_expand: true,
        });
        holder.add_child(clock);
        for (const label of clock)
            label.x_align = Clutter.ActorAlign.START;

        const sync = () => {
            const here = GLib.DateTime.new_now_local();
            const there = GLib.DateTime.new_now(GLib.TimeZone.new_identifier(ZONE));
            clock._date.clutter_text.set_markup(
                `${GLib.markup_escape_text(here.format('%A %-d %B'), -1)}   ` +
                `<span color="${cssColour(clock._date, '-tag-color')}">${there.format('%Z %H:%M')}</span>`);
        };
        // After the dialog's own handler, which writes the plain date.
        clock._wallClock.connect('notify::clock', sync);
        clock._date.connect('style-changed', sync);

        // Notifications line up under the clock instead of the screen's centre.
        const notifications = dialog._notificationsBox;
        notifications.connect('notify::allocation', () => {
            const left = LOCK_LEFT - 12;   // the box has a 12px margin
            notifications.translation_x = left - notifications.allocation.x1;
        });
    }
}
