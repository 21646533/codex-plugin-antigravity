# Codex Plugin for Google Antigravity (`codex-companion`)

[![CI](https://github.com/21646533/codex-plugin-antigravity/actions/workflows/ci.yml/badge.svg)](https://github.com/21646533/codex-plugin-antigravity/actions/workflows/ci.yml)
[![Node.js >= 18.18](https://img.shields.io/badge/Node.js-%3E%3D18.18-339933.svg)](https://nodejs.org/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](./LICENSE)

**English** | [Tiếng Việt](./README.vi.md)

Use **OpenAI Codex** directly from inside **Google Antigravity** for read-only code reviews, skeptical adversarial design reviews, delegated debugging/implementation tasks, and detached background job management.

Adapted from OpenAI's official [`openai/codex-plugin-cc`](https://github.com/openai/codex-plugin-cc) for Claude Code, rebuilt as a **native Antigravity plugin** (`plugin.json` + `skills/` + `agents/`) with zero npm runtime dependencies and Windows-hardened process/IPC handling.

---

## What You Get

- **Native Antigravity Skill (`codex-companion`)**: Automatically triggers when you ask Antigravity to consult Codex, run a Codex review, perform an adversarial challenge review, delegate a fix, or inspect Codex jobs.
- **Native Antigravity Subagent (`codex-rescue`)**: Isolated forwarding subagent for handing deep debugging, root-cause diagnosis, or bounded coding tasks to Codex without cluttering your main thread.
- **Complete Companion Runtime (`scripts/codex-companion.mjs`)**:
  - `setup` — checks Node.js, Codex CLI, ChatGPT/API authentication, and shared runtime status.
  - `review` — read-only code review powered by Codex's built-in reviewer (uncommitted changes or `--base <ref>`).
  - `adversarial-review` — steerable challenge review that stress-tests architecture, tradeoffs, race conditions, and edge cases using a strict JSON output schema.
  - `task` — delegates read-only investigation or write-capable (`--write`) implementation with `--resume-last`, `--fresh`, `--model`, `--effort`, and `--prompt-file`.
  - `status`, `result`, `cancel` — tracks foreground and detached `--background` jobs, fetches saved reports, and interrupts running turns cleanly.
  - `broker <status|start|stop>` — manages the shared persistent `codex app-server` daemon (Windows named pipes / Unix domain sockets).
- **GPT-5.4 / Codex Prompting Playbook**: Bundled XML prompt blocks, recipes, and anti-patterns under `skills/codex-companion/references/`.

---

## Requirements

- **Google Antigravity** (Desktop IDE or CLI)
- **ChatGPT subscription (including Free) or an OpenAI API key** — usage counts toward your Codex limits ([pricing](https://developers.openai.com/codex/pricing))
- **Node.js 18.18 or later**
- **OpenAI Codex CLI** (`npm install -g @openai/codex`)

---

## Install

### Option 1: Antigravity CLI (`agy`) or One-Line Installer (Recommended)

**Via Antigravity CLI (`agy`):**
```bash
agy plugin install https://github.com/21646533/codex-plugin-antigravity
```

**Windows (PowerShell):**
```powershell
irm https://raw.githubusercontent.com/21646533/codex-plugin-antigravity/main/install.ps1 | iex
```

**macOS / Linux:**
```bash
curl -fsSL https://raw.githubusercontent.com/21646533/codex-plugin-antigravity/main/install.sh | bash
```

### Option 2: Direct `git clone` into Antigravity's Global Plugins Folder

Because this repository is already structured as a native Antigravity plugin at its root, cloning directly into `~/.gemini/config/plugins/codex-companion` activates it automatically on your next turn (no restart required):

**Windows (PowerShell):**
```powershell
git clone https://github.com/21646533/codex-plugin-antigravity.git "$env:USERPROFILE\.gemini\config\plugins\codex-companion"
```

**macOS / Linux:**
```bash
git clone https://github.com/21646533/codex-plugin-antigravity.git "$HOME/.gemini/config/plugins/codex-companion"
```

### Install & Sign In to Codex CLI (if not done yet)

```bash
npm install -g @openai/codex
codex login
```

Alternative login methods if browser callback is blocked or you prefer API billing:
```bash
# Device-code browser flow
codex login --device-auth

# OpenAI API key (PowerShell)
"sk-your-api-key" | codex login --with-api-key

# OpenAI API key (macOS / Linux)
printf '%s' "$OPENAI_API_KEY" | codex login --with-api-key
```

Verify everything is ready:
```powershell
# Windows
node "$env:USERPROFILE\.gemini\config\plugins\codex-companion\scripts\codex-companion.mjs" setup --cwd .

# macOS / Linux
node "$HOME/.gemini/config/plugins/codex-companion/scripts/codex-companion.mjs" setup --cwd .
```

You should see `Status: ready`.

---

## Usage in Antigravity

Once installed, Antigravity automatically discovers the **`codex-companion`** skill and **`codex-rescue`** subagent on your next conversation turn. You can simply talk to Antigravity naturally:

- *"Ask Codex to review my uncommitted changes"* → runs `review` (read-only)
- *"Run a Codex adversarial review against `main` focusing on auth and race conditions"* → runs `adversarial-review`
- *"Delegate investigating why this integration test is flaky to Codex"* → runs `task` or `codex-rescue`
- *"Have Codex apply the smallest safe fix for this bug"* → runs `task --write`
- *"Check Codex job status / get the last Codex result / cancel the running Codex job"* → runs `status` / `result` / `cancel`

---

## Direct CLI Reference

Set a shortcut variable for brevity:
```powershell
# Windows PowerShell
$CC = "$env:USERPROFILE\.gemini\config\plugins\codex-companion\scripts\codex-companion.mjs"
```
```bash
# macOS / Linux
CC="$HOME/.gemini/config/plugins/codex-companion/scripts/codex-companion.mjs"
```

### `setup`
Checks Node.js, npm, `codex` CLI, `codex app-server`, active ChatGPT/API login, and broker status.
```bash
node "$CC" setup --cwd .
node "$CC" setup --cwd . --json
```

### `review`
Runs Codex's built-in read-only code reviewer against local Git state (uncommitted working tree or branch diff). Does not modify files and does not accept custom focus text.
```bash
node "$CC" review --cwd .
node "$CC" review --cwd . --base main
node "$CC" review --cwd . --scope working-tree
node "$CC" review --cwd . --background
```

### `adversarial-review`
Runs a **steerable, skeptical challenge review** that questions architecture, hidden assumptions, failure modes, and tradeoffs, returning structured severity-ordered findings validated against `schemas/review-output.schema.json`. Strictly read-only.
```bash
node "$CC" adversarial-review --cwd .
node "$CC" adversarial-review --cwd . --base main "challenge whether this caching and retry design can corrupt state"
node "$CC" adversarial-review --cwd . --background "look for race conditions, auth bypasses, and partial failures"
```

### `task`
Delegates diagnosis, research, planning, or write-capable implementation (`--write`) to Codex. Works in both Git and non-Git directories.
```bash
# Read-only diagnosis
node "$CC" task --cwd . "investigate why the tests started failing"

# Write-capable fix (workspace-write sandbox)
node "$CC" task --cwd . --write "fix the failing test with the smallest safe patch"

# Continue the most recent Codex thread in this workspace
node "$CC" task --cwd . --resume-last --write "apply the top fix from the previous run"

# Choose model / reasoning effort explicitly (`spark` -> `gpt-5.3-codex-spark`)
node "$CC" task --cwd . --model gpt-5.4-mini --effort medium "diagnose the flaky integration test"
node "$CC" task --cwd . --model spark --write "fix the typo and rerun tests"

# Long-running detached background task
node "$CC" task --cwd . --background --write "investigate and fix the regression"

# Complex multiline prompt from file (recommended on Windows PowerShell)
node "$CC" task --cwd . --write --prompt-file ./prompt.txt
```

### `status`, `result`, and `cancel`
Monitor, fetch, or abort background jobs (for `review`, `adversarial-review`, and `task`):
```bash
# List active & recent jobs
node "$CC" status --cwd .
node "$CC" status --cwd . --all

# Watch/wait for a specific job until completion
node "$CC" status --cwd . <job-id> --wait

# Print stored final output + Codex resume command
node "$CC" result --cwd . [job-id]

# Interrupt active Codex turn and kill detached worker tree
node "$CC" cancel --cwd . [job-id]
```

### `broker`
Manage the shared persistent `codex app-server` daemon per workspace:
```bash
node "$CC" broker status --cwd .
node "$CC" broker start --cwd .
node "$CC" broker stop --cwd .
```

---

## Typical Flows

### Review Before Shipping
```bash
node "$CC" review --cwd .
```

### Stress-Test a High-Risk Change
```bash
node "$CC" adversarial-review --cwd . --base main "audit auth boundaries, rollback safety, and concurrency"
```

### Run Long Jobs in the Background
```bash
node "$CC" adversarial-review --cwd . --background
node "$CC" task --cwd . --background "investigate the flaky integration test"
node "$CC" status --cwd .
node "$CC" result --cwd . <job-id>
```

---

## Codex Configuration (`config.toml`)

The plugin invokes your local `codex` binary through `codex app-server` and automatically inherits your standard Codex configuration:

- User-level config: `~/.codex/config.toml`
- Project-level overrides (when trusted): `.codex/config.toml`

Example `.codex/config.toml`:
```toml
model = "gpt-5.4-mini"
model_reasoning_effort = "high"
```

See the official [Codex Configuration Reference](https://developers.openai.com/codex/config-reference) for all supported options.

### Continuing Work Directly Inside Codex CLI

Every finished `task` and `result` prints the persistent thread ID:
```text
Codex session ID: 01a249c8-...
Resume in Codex: codex resume 01a249c8-...
```
Run `codex resume <threadId>` in your terminal to open that exact conversation interactively in Codex CLI.

---

## Enhancements Over Upstream `codex-plugin-cc`

| Area | Improvement in `codex-plugin-antigravity` |
| :--- | :--- |
| **Antigravity Native Bundle** | Packaged with native `plugin.json`, `skills/codex-companion/SKILL.md`, and `agents/codex-rescue.md` (zero Claude Code runtime dependencies). |
| **Windows Process Spawning** | `lib/process.mjs` directly unwraps npm `.cmd` shims (`codex.cmd` → `node.exe .../codex.js`) with `shell: false` and `windowsHide: true`, eliminating Node `[DEP0190]` warnings, `cmd.exe` quoting hazards, and console window flashes. |
| **True Detached Background Reviews** | Adds `review-worker` so `review --background` and `adversarial-review --background` detach cleanly just like `task --background`. |
| **Persistent Job State** | Persists job history and resumable threads in `~/.codex/antigravity-companion/state` (overridable via `CODEX_COMPANION_DATA`) instead of volatile temp folders. |
| **Broker Lifecycle CLI** | Adds `broker status\|start\|stop` for explicit control of the shared `codex app-server` named pipe / Unix socket daemon. |

---

## FAQ

### Do I need a separate Codex account for this plugin?
No. It reuses your local `codex` CLI login state (`codex login` with ChatGPT or an OpenAI API key).

### Does it run a separate Codex runtime or install extra npm packages?
No. It has **zero npm runtime dependencies** and delegates directly to your local `codex` CLI via `codex app-server`.

### Will my existing `config.toml`, API key, or custom `openai_base_url` still work?
Yes. All `~/.codex/config.toml` and project `.codex/config.toml` settings apply automatically.

### How do I run the unit tests?
```bash
npm test
```

### How do I uninstall or disable it?
- Disable or manage it inside Antigravity's **Customizations / Plugins** page (`Codex Companion`).
- Or remove the folder `~/.gemini/config/plugins/codex-companion`.

---

## License & Attribution

Licensed under the [Apache License 2.0](./LICENSE).
Adapted from OpenAI's [`openai/codex-plugin-cc`](https://github.com/openai/codex-plugin-cc) — see [NOTICE](./NOTICE) for upstream attribution.
