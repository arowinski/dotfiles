alias c='clear'

alias v="nvim"
alias cc="env -u DO_NOT_TRACK claude"
alias k=kubectl

alias b='bundle exec'
alias rc='bundle exec rails c'
alias dbm='bundle exec rails db:migrate'

alias r='bundle exec rails'

# ws up/down keep the old gat-local ws verbs; anything else is `gatt ws ...`
ws() {
  case "$1" in
    up)   shift; gatt ws run -D "$@" ;;
    down) shift; gatt ws stop "$@" ;;
    *)    gatt ws "$@" ;;
  esac
}
