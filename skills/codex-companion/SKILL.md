---
name: codex-companion
description: >-
  Run OpenAI Codex locally from Antigravity via the shared Codex App Server runtime.
  Use whenever the user asks to call Codex, get a second opinion from Codex, run a Codex
  code review or adversarial review, delegate debugging/research/coding tasks to Codex
  (rescue/task), resume a prior Codex thread, or check/fetch/cancel Codex background jobs
  ("nhờ Codex", "hỏi Codex", "Codex review", "adversarial review", "codex rescue", "/codex").
---

# Codex Companion (Antigravity Runtime)

Bridges Google Antigravity to your local OpenAI Codex CLI (`codex app-server`) with native code reviews, structured adversarial reviews, persistent thread resume, shared broker reuse, and detached background job tracking.

## Companion CLI Path

Resolve the companion script relative to the plugin install directory (`~/.gemini/config/plugins/codex-companion`):

- **Windows (PowerShell):**
  ```powershell
  $CODEX_COMPANION = "$env:USERPROFILE\.gemini\config\plugins\codex-companion\scripts\codex-companion.mjs"
  ```
- **macOS / Linux (POSIX shell):**
  ```bash
  CODEX_COMPANION="$HOME/.gemini/config/plugins/codex-companion/scripts/codex-companion.mjs"
  ```

Always pass `--cwd "<target-workspace-path>"` explicitly so Codex operates on the exact repository the user is working on.

On **Windows PowerShell 5.1**, avoid multiline quoting issues by writing complex prompts to a temporary UTF-8 file and passing `--prompt-file "<path>"` to `task`.

## Command Reference

| Intent | Command |
| :--- | :--- |
| **Verify CLI, auth & runtime** | `node "$CODEX_COMPANION" setup --cwd "<dir>"` |
| **Read-only code review** (native Codex reviewer) | `node "$CODEX_COMPANION" review --cwd "<dir>" [--base <ref>] [--scope auto\|working-tree\|branch] [--model <model\|spark>] [--background]` |
| **Adversarial challenge review** (steerable JSON findings) | `node "$CODEX_COMPANION" adversarial-review --cwd "<dir>" [--base <ref>] [--scope auto\|working-tree\|branch] [--model <model\|spark>] [--background] [focus text]` |
| **Delegate read-only diagnosis / research** | `node "$CODEX_COMPANION" task --cwd "<dir>" [--model <model\|spark>] [--effort <none\|minimal\|low\|medium\|high\|xhigh>] [--resume-last\|--fresh] [--background] (--prompt-file "<file>" \| "<prompt>")` |
| **Delegate write-capable coding / fix** | Add `--write` to `task` (uses Codex `workspace-write` sandbox). |
| **Check job queue / wait for job** | `node "$CODEX_COMPANION" status --cwd "<dir>" [job-id] [--wait] [--all] [--json]` |
| **Fetch stored job output** | `node "$CODEX_COMPANION" result --cwd "<dir>" [job-id] [--json]` |
| **Cancel active job** | `node "$CODEX_COMPANION" cancel --cwd "<dir>" [job-id] [--json]` |
| **Manage shared app-server broker** | `node "$CODEX_COMPANION" broker <status\|start\|stop> --cwd "<dir>" [--json]` |

## Execution Rules

1. **Choose the right mode:**
   - **Small / quick check (1–2 files or targeted question):** run in foreground (omit `--background`; set `WaitMsBeforeAsync: 10000` on `run_command`).
   - **Large multi-file review or long-running fix:** pass `--background` (returns a `jobId` immediately), then inspect with `status <jobId>` / `result <jobId>`, OR delegate to the `codex-rescue` subagent via `invoke_subagent`.
2. **Model & effort discipline:**
   - Leave `--model` and `--effort` unset by default so Codex respects the user's `~/.codex/config.toml` or `.codex/config.toml`.
   - Only pass `--model` / `--effort` when explicitly requested (`spark` maps to `gpt-5.3-codex-spark`).
3. **Prompting Codex effectively:**
   - For non-trivial `task` delegations, structure the prompt with compact XML tags (`<task>`, `<structured_output_contract>`, `<default_follow_through_policy>`, `<verification_loop>`, `<grounding_rules>`, `<action_safety>`).
   - Read [references/gpt-5-4-prompting.md](references/gpt-5-4-prompting.md) and [references/codex-prompt-recipes.md](references/codex-prompt-recipes.md) when crafting complex prompts.
4. **Resuming Codex threads:**
   - Before starting a follow-up `task`, check `task-resume-candidate --cwd "<dir>" --json` if unsure whether a previous thread exists.
   - Pass `--resume-last` to continue the latest Codex thread in that workspace, or `--fresh` to force a clean thread.
   - Every finished task prints `Codex session ID` and `codex resume <threadId>` so the user can continue directly in the interactive Codex CLI.

## Result Handling & Safety Guardrails

- **Review-only discipline:** `review` and `adversarial-review` are strictly read-only. After presenting review findings, **STOP and do NOT edit files automatically** unless the user explicitly asked you to review *and* fix. Present findings ordered by severity with exact `file:line` references, then ask which items to fix.
- **Preserve evidence boundaries:** Keep Codex's verdict, severity ordering, exact file paths/lines, touched files list, and any stated uncertainties/inferences intact.
- **No silent fallback on failures:** If Codex fails, times out, or is unauthenticated, surface the actionable stderr/error lines and tell the user to run `setup` or `codex login` rather than pretending Codex produced an answer.
- **Non-git workspaces:** `task` works in any directory (git or non-git). `review` and `adversarial-review` require a Git repository.

## References

- Prompting overview: [references/gpt-5-4-prompting.md](references/gpt-5-4-prompting.md)
- Reusable XML blocks: [references/prompt-blocks.md](references/prompt-blocks.md)
- Concrete recipes: [references/codex-prompt-recipes.md](references/codex-prompt-recipes.md)
- Prompt anti-patterns: [references/codex-prompt-antipatterns.md](references/codex-prompt-antipatterns.md)
