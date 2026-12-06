# GPT-5.4 / Codex Prompting Playbook

Use this playbook when composing `codex-companion.mjs task` prompts for coding, diagnosis, review, or research.

Prompt Codex like an operator, not a collaborator. Keep prompts compact and block-structured with XML tags. State the task, the output contract, the follow-through defaults, and only the constraints that matter.

## Core Rules

- Prefer one clear task per Codex run. Split unrelated asks into separate runs.
- State explicitly what "done" looks like; do not assume Codex will infer the end state.
- Add explicit grounding and verification rules whenever unsupported guesses would hurt quality.
- Prefer tighter prompt contracts over blindly raising `--effort`.
- Use stable XML tags matching [prompt-blocks.md](prompt-blocks.md).

## Default Prompt Recipe

- `<task>`: concrete job, target files/failure context, and expected end state.
- `<structured_output_contract>` or `<compact_output_contract>`: exact shape, ordering, and brevity.
- `<default_follow_through_policy>`: how Codex proceeds without pausing for routine questions.
- `<verification_loop>` or `<completeness_contract>`: required for debugging, implementation, or risky fixes.
- `<grounding_rules>` or `<citation_rules>`: required for review, research, or root-cause analysis.
- `<action_safety>`: required for `--write` runs so Codex stays narrowly scoped and avoids unrelated refactors.

## Choosing Command vs Prompt Shape

- Local git diff review -> use `review` or `adversarial-review` directly (built-in review contract + schema).
- Diagnosis, planning, research, or implementation -> use `task` (add `--write` only when Codex should edit files).
- Follow-up on the same thread -> use `task --resume-last` and send only the delta instruction.

See also:
- [prompt-blocks.md](prompt-blocks.md)
- [codex-prompt-recipes.md](codex-prompt-recipes.md)
- [codex-prompt-antipatterns.md](codex-prompt-antipatterns.md)
