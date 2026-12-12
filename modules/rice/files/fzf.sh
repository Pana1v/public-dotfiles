# Tokyo Night colors for fzf; sourced from ~/.bashrc.
export FZF_DEFAULT_OPTS="--color=bg+:#0f2a12,bg:-1,spinner:#7cff9e,hl:#39d353,fg:#8fdc8f,header:#00ff41,info:#c6ff00,pointer:#7cff9e,marker:#00e639,fg+:#b6ffb6,prompt:#00ff41,hl+:#39d353,border:#0f2a12 --border=rounded"

# fd respects .gitignore and is much faster than find on ROS workspaces.
export FZF_DEFAULT_COMMAND="fdfind --type f --hidden --exclude .git"
export FZF_CTRL_T_COMMAND="$FZF_DEFAULT_COMMAND"
export FZF_ALT_C_COMMAND="fdfind --type d --hidden --exclude .git"

# Previews: file head for Ctrl-T, tree for Alt-C, full command for Ctrl-R.
export FZF_CTRL_T_OPTS="--preview 'head -200 {}' --preview-window right:60%"
export FZF_ALT_C_OPTS="--preview 'tree -C -L 2 {} | head -200'"
export FZF_CTRL_R_OPTS="--preview 'echo {}' --preview-window down:3:wrap"

# key bindings and completion come from `fzf --bash` in ~/.bashrc
