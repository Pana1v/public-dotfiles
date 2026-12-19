#!/usr/bin/env python3
"""Rofi script mode: every shortcut, searchable by what it does (Super+/).

The rows come from key-hints@pan.local/actions.tsv, the list the held-Super map
also uses. Bindings are read live from gsettings, so rebinding updates the
sheet. Picking a row just closes rofi.
"""
import os
import re
import sys
from html import escape
from pathlib import Path

import gi
gi.require_version("Gio", "2.0")
from gi.repository import Gio  # noqa: E402

EXTS = Path.home() / ".local/share/gnome-shell/extensions"
CUSTOM = "org.gnome.settings-daemon.plugins.media-keys.custom-keybinding"
CUSTOM_PATH = "/org/gnome/settings-daemon/plugins/media-keys/custom-keybindings"
UUIDS = {"pop-shell": "pop-shell@system76.com", "clip-deck": "clip-deck@pan.local"}
KEY_WIDTH = 28
NAMES = {"primary": "Ctrl", "control": "Ctrl", "above_tab": "`", "return": "Enter", "escape": "Esc",
         "comma": ",", "slash": "/", "period": ".", "space": "Space"}
ORDER = ["Ctrl", "Alt", "Shift", "Super"]


def pretty(accel):
    """Check with python3 -m doctest keys.py

    >>> pretty("<Super><Shift>comma"), pretty("<Primary><Super>q"), pretty("<Super>Above_Tab")
    ('Shift+Super+,', 'Ctrl+Super+Q', 'Super+`')
    """
    mods = [NAMES.get(m.lower(), m.capitalize()) for m in re.findall(r"<(\w+)>", accel)]
    key = re.sub(r"<\w+>", "", accel)
    mods.sort(key=lambda m: ORDER.index(m) if m in ORDER else 9)
    return "+".join(mods + [NAMES.get(key.lower(), key.upper() if len(key) == 1 else key)])


def settings(schema, path=None, cache={}):
    if (schema, path) not in cache:
        source = Gio.SettingsSchemaSource.get_default()
        found = source.lookup(schema, True)
        extra = EXTS / UUIDS.get(schema.split(".")[-1], "-") / "schemas"
        if not found and (extra / "gschemas.compiled").exists():
            found = Gio.SettingsSchemaSource.new_from_directory(str(extra), source, False).lookup(schema, True)
        cache[schema, path] = found and Gio.Settings.new_full(found, None, path)
    return cache[schema, path]


def accels(schema, key):
    if schema == "-":
        return [key]
    if schema == CUSTOM:
        path = f"{CUSTOM_PATH}/{key}/"
        if path not in settings(CUSTOM.rsplit(".", 1)[0]).get_strv("custom-keybindings"):
            return []
        return [settings(CUSTOM, path).get_string("binding")]
    s = settings(schema)
    series = key.endswith("-N")   # one row for all nine; its key is 1's
    key = key[:-1] + "1" if series else key
    if not s or not s.props.settings_schema.has_key(key):
        return []
    found = s.get_strv(key)
    return [a[:-1] + "1..9" for a in found if a.endswith(">1")] if series else found


def rows(tsv):
    group = None
    for line in tsv.read_text().splitlines():
        if not line or line.startswith("#"):
            continue
        g, schema, key, _flags, _label, what = line.split("\t")
        # Keypad copies of the arrows and raw media key names add noise.
        keys = [pretty(a) for a in accels(schema, key) if a and not re.search("KP_|XF86", a)]
        keys = sorted(keys, key=len)[:2]
        if not keys:
            continue
        if g != group:
            group = g
            yield f'<span font="Space Mono Bold 9">{g}</span>\0nonselectable\x1ftrue'
        text = " / ".join(keys)
        if len(text) > KEY_WIDTH - 2:
            text = keys[0]
        pad = " " * max(2, KEY_WIDTH - len(text))
        yield f"<b>{escape(text)}</b>{pad}{escape(what)}\0meta\x1f{key} {g.lower()}"


if __name__ == "__main__":
    if os.environ.get("ROFI_INFO") or len(sys.argv) > 1:
        sys.exit()
    tsv = EXTS / "key-hints@pan.local/actions.tsv"
    print("\0markup-rows\x1ftrue")
    print("\0no-custom\x1ftrue")
    if tsv.exists():
        print("\n".join(rows(tsv)))
    else:
        print("Run the gnome-extensions module to install the shortcut list")
