#!/usr/bin/env bash
# System side of the rice. Run with sudo. Safe to run again.
#
#   1. Boot error "Failed to open \EFI\ubuntu\<garbage>": the only firmware
#      entry, "Windows Boot Manager", points at shim but still carries the
#      Windows BCD blob ("WINDOWS....BCDOBJECT={...}") as load options. Shim
#      reads load options as the path of the next loader, fails on the junk,
#      then falls back to grubx64.efi. Recreate that entry without the blob and
#      put a clean "The Grid" entry first.
#   2. Plymouth: a moving splash instead of the vendor logo.
#   3. GDM: no Ubuntu logo, lock-screen styling, X avatar.
#   4. GRUB: dotted countdown and menu at the panel's 1920x1200.
#   5. Text console: the palette's 16 colours.
#   Steps 2-5 follow the machine's palette (RICE_THEME) and RICE_BACKDROP:
#     grid   Tron grid on all three (live on the greeter)
#     ember  faint dotted black hole in GRUB, rain in the splash and greeter
#
# Step 1 rewrites firmware boot entries for one specific HP laptop, so it only
# runs with --firmware. Steps 2-5 are safe on any machine.
#
# Root's copies do not follow switch-theme.sh: run this again after a switch.
#
#   sudo ./system-rice.sh              splash, greeter, GRUB theme, console
#   sudo ./system-rice.sh --firmware   also step 1
#
# Backups land in /root/rice-backup-<timestamp>/.
set -euo pipefail
[ "$(id -u)" = 0 ] || { echo "run with sudo" >&2; exit 1; }
FIRMWARE=0
[ "${1:-}" = --firmware ] && FIRMWARE=1

HERE="$(cd "$(dirname "$0")" && pwd)"
F="$HERE/files"
USER_NAME="${SUDO_USER:-$(logname 2>/dev/null || id -un)}"
USER_HOME="$(getent passwd "$USER_NAME" | cut -d: -f6)"
DISK=/dev/nvme0n1
ESP_PART=1
BK="/root/rice-backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BK"
echo "backups in $BK"

# The splash, greeter, GRUB and avatar assets are drawn in the Ares palette.
# Recolour a copy for this machine's palette: RICE_THEME in the user's
# local.env, else whatever the repo files hold (current-theme).
THEME="$(sed -n "s/^[[:space:]]*RICE_THEME[[:space:]]*=[[:space:]]*[\"']\?\([A-Za-z0-9_-]*\).*/\1/p" \
    "$USER_HOME/.config/dotfiles/local.env" 2>/dev/null | tail -1)"
THEME="${THEME:-$(cat "$HERE/current-theme")}"
# Backdrop: RICE_BACKDROP in local.env, "grid" (default) or "ember" (black hole).
BACKDROP="$(sed -n "s/^[[:space:]]*RICE_BACKDROP[[:space:]]*=[[:space:]]*[\"']\?\([a-z]*\).*/\1/p" \
    "$USER_HOME/.config/dotfiles/local.env" 2>/dev/null | tail -1)"
BACKDROP="${BACKDROP:-grid}"
if [ "$BACKDROP" = ember ]; then SPLASH=rain; else SPLASH=ares-grid; fi
echo "backdrop: $BACKDROP"
[ -f "$HERE/themes/$THEME.palette" ] || { echo "no palette themes/$THEME.palette" >&2; exit 1; }
ASSETS="$(mktemp -d)"
WORK=""
trap 'rm -rf "$ASSETS" ${WORK:+"$WORK"}' EXIT
mkdir "$ASSETS/src"
cp -r "$F"/grub "$F"/gdm "$F"/plymouth "$F"/avatar "$ASSETS/src/"
python3 -I "$HERE/tools/recolor-assets.py" "$HERE/themes/ares.palette" "$HERE/themes/$THEME.palette" \
    "$ASSETS/src" "$ASSETS/out"
F="$ASSETS/out"
if [ "$BACKDROP" = ember ]; then
    # Drawn from the palette, not recoloured. switch-theme.sh renders the hole;
    # the repo's own ember.png (undotted) stands in when it has not run yet.
    EMBER_GRUB="$USER_HOME/.cache/dotfiles/ember-grub-$THEME.png"
    [ -f "$EMBER_GRUB" ] || EMBER_GRUB="$F/grub/ember.png"
    cp "$EMBER_GRUB" "$F/grub/ares/background.png"
    export RICE_PALETTE="$HERE/themes/$THEME.palette"
    python3 -I "$HERE/tools/rain.py" plymouth "$F/plymouth/rain"
    python3 -I "$HERE/tools/rain.py" still "$F/gdm/grid.png"
fi
echo "assets: recoloured for the $THEME palette"

# ---- 1. firmware boot entries (--firmware only) -------------------------------
if [ "$FIRMWARE" = 1 ]; then
efibootmgr -v > "$BK/efibootmgr.txt"
LOADER='\EFI\ubuntu\shimx64.efi'

entry_id() {  # entry_id LABEL -> 4-hex id of the first entry with that label
    efibootmgr | sed -n "s/^Boot\([0-9A-F]\{4\}\)\*\? $1\s.*/\1/p" | head -1
}

# The Windows entry on shim with the BCD blob is what prints the garbage path.
WBM="$(entry_id 'Windows Boot Manager')"
if [ -n "$WBM" ] && efibootmgr -v | grep "^Boot$WBM" | grep -qi 'shimx64.efi' \
   && efibootmgr -v | grep "^Boot$WBM" | grep -q '57494e444f5753'; then   # "WINDOWS"
    efibootmgr -q -b "$WBM" -B
    efibootmgr -q -c -d "$DISK" -p "$ESP_PART" -L 'Windows Boot Manager' -l "$LOADER"
    echo "firmware: Windows Boot Manager recreated on shim without the BCD load options"
fi

GRID="$(entry_id 'The Grid')"
if [ -z "$GRID" ]; then
    efibootmgr -q -c -d "$DISK" -p "$ESP_PART" -L 'The Grid' -l "$LOADER"
    GRID="$(entry_id 'The Grid')"
fi
REST="$(efibootmgr | sed -n 's/^BootOrder: //p' | tr ',' '\n' | grep -v "^$GRID$" | paste -sd,)"
efibootmgr -q -o "$GRID${REST:+,$REST}"
echo "firmware: The Grid (Boot$GRID) first"
efibootmgr
else
    echo "firmware: skipped (pass --firmware for the HP boot-entry fix)"
fi

# ---- 2. Plymouth ----------------------------------------------------------------
PDIR=/usr/share/plymouth/themes/$SPLASH
mkdir -p "$PDIR"
rm -f "$PDIR"/*
cp "$F/plymouth/$SPLASH"/* "$PDIR/"
readlink -f /etc/alternatives/default.plymouth > "$BK/plymouth-default.txt" || true
# The other backdrop's splash, if this machine had it: same priority, so "undo"
# would fall back to it instead of the vendor splash.
for old in ares-grid rain; do
    [ "$old" = "$SPLASH" ] && continue
    update-alternatives --quiet --remove default.plymouth "/usr/share/plymouth/themes/$old/$old.plymouth" || true
    rm -rf "/usr/share/plymouth/themes/$old"
done
update-alternatives --quiet --install /usr/share/plymouth/themes/default.plymouth \
    default.plymouth "$PDIR/$SPLASH.plymouth" 200
update-alternatives --quiet --set default.plymouth "$PDIR/$SPLASH.plymouth"
echo "plymouth: $SPLASH set, rebuilding initramfs"
update-initramfs -u

# ---- 3. GDM ------------------------------------------------------------------------
# Fonts the greeter needs (it cannot see ~/.local/share/fonts).
mkdir -p /usr/local/share/fonts/rice
cp "$HERE"/../fonts-cursors/files/fonts/{Doto,SpaceMono}* /usr/local/share/fonts/rice/
fc-cache -f /usr/local/share/fonts/rice >/dev/null

# Theme: the distro GDM theme with rice.css appended and the backdrop added.
command -v glib-compile-resources >/dev/null || apt-get install -y libglib2.0-dev-bin
SRC=/usr/share/gnome-shell/theme/Yaru/gnome-shell-theme.gresource
[ -f "$SRC" ] || SRC=/usr/share/gnome-shell/gnome-shell-theme.gresource
WORK="$(mktemp -d)"
for r in $(gresource list "$SRC"); do
    mkdir -p "$WORK/$(dirname "${r#/org/gnome/shell/theme/}")"
    gresource extract "$SRC" "$r" > "$WORK/${r#/org/gnome/shell/theme/}"
done
for css in "$WORK"/gdm.css "$WORK"/*/gnome-shell*.css "$WORK"/gnome-shell*.css; do
    [ -f "$css" ] && cat "$F/gdm/rice.css" >> "$css"
done
cp "$F/gdm/grid.png" "$WORK/rice-grid.png"
{
    echo '<?xml version="1.0" encoding="UTF-8"?><gresources><gresource prefix="/org/gnome/shell/theme">'
    (cd "$WORK" && find . -type f ! -name '*.xml' | sed 's|^\./|  <file>|; s|$|</file>|')
    echo '</gresource></gresources>'
} > "$WORK/rice.gresource.xml"
mkdir -p /usr/share/gnome-shell/theme/Rice
glib-compile-resources --sourcedir="$WORK" \
    --target=/usr/share/gnome-shell/theme/Rice/gnome-shell-theme.gresource "$WORK/rice.gresource.xml"
update-alternatives --quiet --install /usr/share/gnome-shell/gdm-theme.gresource gdm-theme.gresource \
    /usr/share/gnome-shell/theme/Rice/gnome-shell-theme.gresource 20
update-alternatives --quiet --set gdm-theme.gresource /usr/share/gnome-shell/theme/Rice/gnome-shell-theme.gresource
echo "gdm: Rice theme installed"

# No Ubuntu logo on the greeter. Ubuntu's gdm profile reads one compiled file
# built from /usr/share/gdm/dconf (which links /etc/gdm3/greeter.dconf-defaults).
# On the grid backdrop the greeter also runs grid-live (a system-wide copy), so
# the login screen moves like the desktop after it. Rain there is a still.
LIVE=grid-live@pan.local
if [ "$BACKDROP" = ember ]; then GREETER_EXTS="@as []"; else GREETER_EXTS="['$LIVE']"; fi
cat > /usr/share/gdm/dconf/95-rice <<EOF
[org/gnome/login-screen]
logo=''

[org/gnome/shell]
enabled-extensions=$GREETER_EXTS
EOF
rm -rf /usr/share/gnome-shell/extensions/{grid,blackhole}-live@pan.local
if [ "$BACKDROP" != ember ]; then
    EXT=/usr/share/gnome-shell/extensions/$LIVE
    cp -r "$HERE/../gnome-extensions/files/$LIVE" "$EXT"
    cp "$HERE/themes/$THEME.palette" "$EXT/palette"
    chmod -R a+rX "$EXT"
fi
echo "gdm: login screen extensions $GREETER_EXTS"
dconf compile /var/lib/gdm3/greeter-dconf-defaults /usr/share/gdm/dconf

# Avatar for the greeter list.
if [ -f "$F/avatar/ares-x.png" ]; then
    cp "$F/avatar/ares-x.png" "/var/lib/AccountsService/icons/$USER_NAME"
    chmod 644 "/var/lib/AccountsService/icons/$USER_NAME"
fi

# ---- 4. GRUB -------------------------------------------------------------------------
# Installs the Ares theme if missing, and shows the menu for 5s so it is seen
# (Ubuntu ships it hidden with a 0s timeout).
{
    mkdir -p /boot/grub/themes/ares
    # 00_header loads every .pf2 in the folder, so old fonts must not stay.
    rm -f /boot/grub/themes/ares/*
    cp "$F"/grub/ares/* /boot/grub/themes/ares/
    cp /etc/default/grub "$BK/grub.default"
    set_grub() {  # set_grub KEY VALUE: replace or append in /etc/default/grub
        if grep -q "^#\?$1=" /etc/default/grub; then
            sed -i "s|^#\?$1=.*|$1=$2|" /etc/default/grub
        else
            echo "$1=$2" >> /etc/default/grub
        fi
    }
    set_grub GRUB_THEME /boot/grub/themes/ares/theme.txt
    set_grub GRUB_TIMEOUT_STYLE menu
    set_grub GRUB_TIMEOUT 5
    set_grub GRUB_GFXMODE 1920x1200,1920x1080,auto
    # After an entry is picked GRUB drops to its terminal, which is black unless
    # it has a background: give it the same picture, and hand that framebuffer
    # to the kernel untouched, so the picture holds until the splash animates it.
    set_grub GRUB_BACKGROUND /boot/grub/themes/ares/background.png
    set_grub GRUB_GFXPAYLOAD_LINUX keep
    update-grub
}

# ---- 5. Text console -------------------------------------------------------------------
# /etc/vtrgb holds three lines (red, green, blue) of 16 values; setvtrgb.service
# loads it at boot. Same order as the terminal palette.
VTRGB=/etc/console-setup/vtrgb.rice
python3 -I - "$HERE/themes/$THEME.palette" > "$VTRGB" <<'PY'
import sys
p = dict(l.split()[:2] for l in open(sys.argv[1]) if len(l.split()) >= 2 and l.split()[1].startswith("#"))
roles = ("black red ansi_green yellow ansi_blue magenta ansi_cyan fg2 "
         "dim2 red ansi_green yellow ansi_blue magenta ansi_cyan fg").split()
for i in (1, 3, 5):
    print(",".join(str(int(p[r][i:i + 2], 16)) for r in roles))
PY
update-alternatives --quiet --install /etc/vtrgb vtrgb "$VTRGB" 20
update-alternatives --quiet --set vtrgb "$VTRGB"
echo "console: $THEME colours"

echo
echo "done. Reboot to see the splash and greeter."
echo "undo: update-alternatives --remove default.plymouth $PDIR/$SPLASH.plymouth; update-alternatives --remove gdm-theme.gresource /usr/share/gnome-shell/theme/Rice/gnome-shell-theme.gresource; update-alternatives --remove vtrgb $VTRGB;"
echo "      cp $BK/grub.default /etc/default/grub && update-grub;"
echo "      rm -rf /usr/share/gdm/dconf/95-rice /usr/share/gnome-shell/extensions/$LIVE; dconf compile /var/lib/gdm3/greeter-dconf-defaults /usr/share/gdm/dconf; update-initramfs -u"
