#!/usr/bin/env bash
set -euo pipefail

REPO_URL="https://github.com/21646533/codex-plugin-antigravity.git"
PLUGINS_ROOT="${HOME}/.gemini/config/plugins"
TARGET_DIR="${PLUGINS_ROOT}/codex-companion"

echo "==> Installing Codex Companion plugin for Google Antigravity..."

command -v git >/dev/null 2>&1 || { echo "Error: git is required." >&2; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Error: Node.js (>= 18.18) is required." >&2; exit 1; }

mkdir -p "${PLUGINS_ROOT}"

if [ -d "${TARGET_DIR}/.git" ]; then
  echo "==> Updating existing installation at ${TARGET_DIR}"
  git -C "${TARGET_DIR}" pull --ff-only
elif [ -e "${TARGET_DIR}" ]; then
  echo "Error: ${TARGET_DIR} already exists without git metadata. Remove or back it up first." >&2
  exit 1
else
  echo "==> Cloning into ${TARGET_DIR}"
  git clone --depth 1 "${REPO_URL}" "${TARGET_DIR}"
fi

echo "==> Running setup health check..."
node "${TARGET_DIR}/scripts/codex-companion.mjs" setup --cwd "$(pwd)" || true

echo ""
echo "Installation complete! Antigravity will auto-discover codex-companion on your next turn."
