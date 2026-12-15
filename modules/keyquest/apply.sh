#!/usr/bin/env bash
set -euo pipefail
. "$DOTFILES/lib/common.sh"
MOD="$DOTFILES/modules/keyquest"
APP="$MOD/app"

apt_install "$MOD/packages.apt"

# app/ is the keyquest repo as a submodule; public, so no gh auth needed.
[ -f "$APP/keyquest-launch" ] || run git -C "$DOTFILES" submodule update --init modules/keyquest/app

# The launcher finds this repo through the submodule, so the game reads these dotfiles' keys.
link_file "$APP/keyquest-launch" "$HOME/.local/bin/keyquest"
link_file "$APP/keyquest.desktop" "$HOME/.local/share/applications/keyquest.desktop"
