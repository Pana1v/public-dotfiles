# shellcheck shell=bash
# Sourced from ~/.bashrc after starship and fzf, before ble-attach: atuin hooks
# into ble.sh only if it loads first, and direnv must hook the prompt last.

# bat and fd: Ubuntu ships them as batcat and fdfind. cli-tools/apply.sh links
# the short names into ~/.local/bin so scripts (fzf previews, yazi) find them too.
export MANPAGER="sh -c 'col -bx | batcat -l man -p'"
export MANROFFOPT="-c"
export BAT_THEME=Ares   # bat/themes/Ares.tmTheme, also delta's syntax theme

# Palette hexes as 24-bit SGR codes, so rice/switch-theme.sh can recolour them.
_rice_sgr() { local h="${2#\#}"; printf '%s;2;%d;%d;%d' "$1" "0x${h:0:2}" "0x${h:2:2}" "0x${h:4:2}"; }
_rice_fg() { _rice_sgr 38 "$1"; }
_rice_bg() { _rice_sgr 48 "$1"; }

# File kinds for ls, eza, fd and tree, on top of dircolors' extension colours.
# eza takes everything else from ~/.config/eza/theme.yml.
LS_COLORS="${LS_COLORS:+$LS_COLORS:}di=1;$(_rice_fg '#00ff41'):ln=$(_rice_fg '#7cff9e'):ex=1;$(_rice_fg '#00e639'):fi=$(_rice_fg '#8fdc8f')"
LS_COLORS+=":pi=$(_rice_fg '#c6ff00'):so=1;$(_rice_fg '#39d353'):bd=1;$(_rice_fg '#c6ff00'):cd=1;$(_rice_fg '#c6ff00')"
LS_COLORS+=":or=$(_rice_fg '#ff3b3b');$(_rice_bg '#2e0b0b'):mi=$(_rice_fg '#ff3b3b');$(_rice_bg '#2e0b0b')"
LS_COLORS+=":su=$(_rice_fg '#000000');$(_rice_bg '#ff3b3b'):sg=$(_rice_fg '#000000');$(_rice_bg '#c6ff00')"
LS_COLORS+=":tw=$(_rice_fg '#000000');$(_rice_bg '#00ff41'):ow=$(_rice_fg '#00ff41');$(_rice_bg '#0f2a12'):st=$(_rice_fg '#000000');$(_rice_bg '#39d353')"
export LS_COLORS

# less (man without bat, git help): bold, underline and the status/search bar.
export LESS_TERMCAP_md=$'\e[1;'"$(_rice_fg '#00ff41')m"
export LESS_TERMCAP_us=$'\e[4;'"$(_rice_fg '#7cff9e')m"
export LESS_TERMCAP_so=$'\e['"$(_rice_fg '#b6ffb6');$(_rice_bg '#14451a')m"
export LESS_TERMCAP_mb=$'\e[1;'"$(_rice_fg '#39d353')m"
export LESS_TERMCAP_me=$'\e[0m' LESS_TERMCAP_ue=$'\e[0m' LESS_TERMCAP_se=$'\e[0m'
unset -f _rice_sgr _rice_fg _rice_bg

alias ls='eza --group-directories-first --icons=auto'
alias ll='eza -l --git --group-directories-first --icons=auto --time-style=relative'
alias la='eza -la --git --group-directories-first --icons=auto --time-style=relative'
alias lt='eza -T --level=2 --git-ignore --icons=auto'

alias lg='lazygit'

# Ctrl-R opens atuin, up arrow stays plain bash history.
[ -d "$HOME/.atuin/bin" ] && PATH="$HOME/.atuin/bin:$PATH"
command -v atuin >/dev/null && eval "$(atuin init bash --disable-up-arrow)"

# zoxide: `z foo` jumps by frecency, `zi foo` picks with fzf. Plain cd untouched.
export _ZO_FZF_OPTS="--height=40% --layout=reverse --preview 'eza -1 --icons=always --color=always {2..}' --preview-window right:40%"
command -v zoxide >/dev/null && eval "$(zoxide init bash)"

# yazi: `y` opens it and leaves the shell in the directory you quit from.
y() {
    local tmp cwd
    tmp="$(mktemp -t yazi-cwd.XXXXXX)"
    yazi "$@" --cwd-file="$tmp"
    if cwd="$(command cat -- "$tmp")" && [ -n "$cwd" ] && [ "$cwd" != "$PWD" ]; then
        builtin cd -- "$cwd" || return
    fi
    rm -f -- "$tmp"
}

# direnv last: its hook diffs the environment after every other prompt hook.
export DIRENV_LOG_FORMAT=$'\e[2mdirenv: %s\e[0m'
command -v direnv >/dev/null && eval "$(direnv hook bash)"
