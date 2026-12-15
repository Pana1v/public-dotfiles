"""Autosave the open Terminator layout so terminator-session can reopen it.

Writes to its own file, not ~/.config/terminator/config: that file is a
symlink into the public dotfiles repo, and a layout carries window titles
and paths.
"""
import os

from configobj import ConfigObj
from gi.repository import GLib

import terminatorlib.plugin as plugin
from terminatorlib.terminator import Terminator

AVAILABLE = ['SessionAutosave']

SAVE_PERIOD_S = 30
LAYOUT_FILE = os.path.expanduser('~/.local/state/terminator/last_session.conf')


class SessionAutosave(plugin.Plugin):
    capabilities = []

    def __init__(self):
        plugin.Plugin.__init__(self)
        self._last_layout = None
        self._timer = GLib.timeout_add_seconds(SAVE_PERIOD_S, self._save)

    def unload(self):
        # The registry re-creates plugins on every new terminal: drop the old timer.
        GLib.source_remove(self._timer)

    def _save(self):
        terminator = Terminator()

        # Last window closing: keep the previous layout instead of an empty one.
        if not terminator.windows:
            return GLib.SOURCE_CONTINUE

        layout = terminator.describe_layout(save_cwd=True)
        if layout == self._last_layout:
            return GLib.SOURCE_CONTINUE

        # Write then rename, so a logoff mid-write never leaves a torn file.
        os.makedirs(os.path.dirname(LAYOUT_FILE), exist_ok=True)
        saved = ConfigObj(layout, encoding='utf-8')
        saved.filename = LAYOUT_FILE + '.tmp'
        saved.write()
        os.replace(saved.filename, LAYOUT_FILE)

        self._last_layout = layout
        return GLib.SOURCE_CONTINUE
