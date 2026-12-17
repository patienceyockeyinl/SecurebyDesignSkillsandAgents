# CISA Secure-by-Design kit for AI coding agents

Two reusable pieces of guidance, developed by INL for CISA while testing OpenCode, packaged as
[Agent Skills](https://agentskills.io/) and as OpenCode plugins.

| Skill | What it does |
|---|---|
| `secure-by-design-review` | Reviews a plan or design against CISA and OWASP Secure by Design principles and reports findings with severity and a concrete remediation. |
| `memory-safety-nudge` | On C, C++, Ada and similar projects with no fuzzing or dynamic-analysis tooling, asks once whether to set it up. |

Plus `prompt-library/`: two `AGENTS.md` files (general and deep security review; test-harness creation).

**Site and downloads:** see the GitHub Pages site for this repo (built from `docs/`).

## Layout
```
skills/                      source of truth, one folder per skill (SKILL.md + references)
plugins/opencode/            OpenCode plugins that bundle those skills and add enforcement
prompt-library/              AGENTS.md files for Codex, OpenCode and similar (rename to CLAUDE.md for Claude Code)
docs/                        the GitHub Pages site
scripts/build.py             syncs skills into plugins and builds the download zips
```
Edit skills only under `skills/`, then run `python3 scripts/build.py`. CI fails if the plugin copies are stale.

## Enforcement: read this first
Skills are guidance the model may or may not follow. Only the OpenCode plugin enforces anything, and only the Plan-mode gate does.
See the site's Enforcement section for the per-agent table. Do not describe this kit as a security control.

## Status
- OpenCode plugins: typechecked against OpenCode V2 plugin API (upstream `80c9704a`), 8 unit tests pass. Not yet exercised in a running OpenCode.
- Skills in Claude Code, Codex and ChatGPT: format checked against vendor docs, **not yet loaded or triggered in any of them**. Run the checks on the site's "Verify" list before claiming portability.
- No license has been chosen. Add one before publishing. Principle text is derived from CISA (public domain) and OWASP SbD v0.5.0 (CC BY-SA 4.0, see `skills/secure-by-design-review/references/source/README.md`), which affects what license can apply to that file.
- The Rust nightly fuzzing kit is not part of this repo.
