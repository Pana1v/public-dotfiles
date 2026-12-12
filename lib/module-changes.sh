#!/usr/bin/env bash
# What changed in a module since it was last applied on this machine.
#
#   lib/module-changes.sh --tag <module>      one word: new, changed(N), same
#   lib/module-changes.sh <module>            colored detail, for fzf previews
#   lib/module-changes.sh --mark <module>     record "applied now" (bootstrap.sh)
#
# The last applied commit lives in ~/.config/dotfiles/applied/<module>; the
# diff runs against the working tree, so uncommitted edits count too.
set -uo pipefail
DOTFILES="$(cd "$(dirname "$0")/.." && pwd)"
STATE="$HOME/.config/dotfiles/applied"
LOGS="$HOME/.cache/dotfiles/last-apply"

mode=show
case "${1:-}" in --tag|--mark) mode="${1#--}"; shift ;; esac
m="${1:?module}"
last="$(cat "$STATE/$m" 2>/dev/null || true)"
# A commit lost to a rebase counts as never applied.
git -C "$DOTFILES" cat-file -e "${last:-x}^{commit}" 2>/dev/null || last=""

files() { git -C "$DOTFILES" diff --name-only "$last" -- "modules/$m"; }

case "$mode" in
    mark)
        mkdir -p "$STATE"
        git -C "$DOTFILES" rev-parse HEAD > "$STATE/$m" ;;
    tag)
        if [ -z "$last" ]; then echo new
        else n="$(files | wc -l)"; [ "$n" = 0 ] && echo same || echo "changed($n)"; fi ;;
    show)
        printf '\033[1m%s\033[0m  %s\n' "$m" "$(sed -n 's/^DESC="\{0,1\}\([^"]*\).*/\1/p' "$DOTFILES/modules/$m/module.env")"
        if [ -z "$last" ]; then
            printf '\033[33mnever applied on this machine\033[0m\n'
        else
            printf 'last applied at %s (%s)\n\n' "$(git -C "$DOTFILES" log -1 --format='%h %cr' "$last")" \
                "$(date -r "$STATE/$m" '+%F %H:%M')"
            if [ -z "$(files)" ]; then
                printf '\033[32mno changes since then\033[0m\n'
            else
                git -C "$DOTFILES" -c color.ui=always diff --stat=80 "$last" -- "modules/$m" | sed "s|modules/$m/||"
                printf '\n\033[1mcommits since\033[0m\n'
                git -C "$DOTFILES" -c color.ui=always log --oneline "$last"..HEAD -- "modules/$m" | head -15
            fi
        fi
        if [ -f "$LOGS/$m.log" ]; then
            printf '\n\033[1mlast run\033[0m (%s)\n' "$(date -r "$LOGS/$m.log" '+%F %H:%M')"
            tail -25 "$LOGS/$m.log"
        fi ;;
esac
