#!/usr/bin/env bash
set -euo pipefail
. "$DOTFILES/lib/common.sh"

link_file "$DOTFILES/modules/tmux/files/tmux.conf" "$HOME/.tmux.conf"
link_file "$DOTFILES/modules/tmux/files/session-restore.conf" "$HOME/.config/tmux/session-restore.conf"

# Pinned tags, loaded by session-restore.conf.
for plugin in tmux-resurrect:v4.0.0 tmux-continuum:v3.1.0; do
    dst="$HOME/.tmux/plugins/${plugin%%:*}"
    [ -d "$dst" ] || run git clone -q --depth 1 --branch "${plugin##*:}" \
        "https://github.com/tmux-plugins/${plugin%%:*}" "$dst"
done
