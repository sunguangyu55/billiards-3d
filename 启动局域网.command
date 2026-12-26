#!/bin/zsh
set -e
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null; then
  echo "请先安装 Node.js 22.18 或更高版本（https://nodejs.org/），再启动局域网。"
  read -r "?按回车关闭。"
  exit 1
fi
if [[ ! -d node_modules/ws && -f package-lock.json ]]; then
  npm ci
fi
if [[ ! -f dist/index.html && -f package.json ]]; then
  npm run build
fi
node scripts/launcher.mjs
