# @cisa/opencode-plugin-security-review

Adds a read-only `security_review` subagent, a `secure-by-design-review` skill, and a Plan-mode gate.

Install (local): copy this folder to `.opencode/plugins/security-review/` or add it to `opencode.jsonc`:

```jsonc
{ "plugins": [ { "package": "./plugins/security-review", "options": { "gate": true, "planAgent": "plan" } } ] }
```

- `gate: false` keeps the subagent and skill but stops refusing the Plan-mode switch.
- Skill only (no plugin, any harness): copy `skills/secure-by-design-review/` into `.opencode/skills/` (or `~/.claude/skills/`).
- Principle text: CISA et al. (public domain) and OWASP SbD v0.5.0 (CC BY-SA 4.0), see `skills/secure-by-design-review/references/source/README.md`.
