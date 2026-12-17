import { Plugin, Agent, Skill, Tool } from "@opencode/plugin/effect"
import { Effect } from "effect"
import { readFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import path from "node:path"

/**
 * Security by Design review for OpenCode.
 *
 *  1. Registers a read-only `security_review` subagent (CISA + OWASP SbD principles).
 *  2. Registers the `secure-by-design-review` skill (same principles, usable by any agent).
 *  3. Tells the Plan agent, on every request, that it must run the subagent and write a
 *     "## Security by Design Alignment" section into its plan file.
 *  4. Enforces it: leaving Plan mode is rejected until the tracked plan file has that section.
 *
 * Options (opencode.jsonc): { "gate": false } disables step 4; { "planAgent": "plan" } renames the gated agent.
 */

const HEADING = "## Security by Design Alignment"
const SECTION = /^#{1,4}\s+Security by Design Alignment\b.*$/im
const PLAN_FILE_KEY = "sbd.planFile"

export const hasSbdSection = (text: string) => {
  const match = SECTION.exec(text)
  if (!match) return false
  const rest = text.slice(match.index + match[0].length)
  const next = /^#{1,2}\s+\S/m.exec(rest)
  return rest.slice(0, next ? next.index : undefined).trim().length > 0
}

const MANDATE = `## Security by Design Review (MANDATORY - never skip)

Before presenting ANY plan to the user as ready, run it through the \`security_review\` subagent (task tool, subagent_type="security_review"). Do this on every plan, even for small changes.

1. Draft the plan and write it to the plan file.
2. Call: task({ "description": "Security by Design review", "subagent_type": "security_review", "prompt": "<the user's request>\\n\\n<the FULL draft plan>" })
3. For each finding, change the plan to resolve it (preferred) or carry the risk forward and say why. Never silently drop findings.
4. If a Critical or High finding conflicts with what the user explicitly asked for, use the question tool to show the finding, its consequence and the smallest change that keeps their goal. Offer: proceed as specified and accept the risk (first), apply only Critical remediations, apply all remediations.
5. Add a section headed exactly \`${HEADING}\` to the plan file: overall verdict, a table (Finding | Severity | Principle | Remediation | Decision), and the principles the plan aligns with. If nothing was found, say so under the heading.

The user switches agents to leave Plan mode; the switch is refused until the plan file has a completed section.`

const here = (relative: string) => fileURLToPath(new URL(relative, import.meta.url))
const text = (relative: string) => Effect.promise(() => readFile(here(relative), "utf8"))

export default Plugin.define({
  id: "cisa.security-review",
  effect: Effect.fn(function* (ctx) {
    const gate = ctx.options.gate !== false
    const plan = Agent.ID.make(typeof ctx.options.planAgent === "string" ? ctx.options.planAgent : "plan")
    const prompt = yield* text("./prompts/security-review.txt")
    const principles = yield* text("./skills/secure-by-design-review/references/sbd-principles.md")
    const skillFile = here("./skills/secure-by-design-review/SKILL.md")
    const skillBody = yield* text("./skills/secure-by-design-review/SKILL.md")

    yield* ctx.agent.transform((editor) => {
      editor.update(Agent.ID.make("security_review"), (item) => {
        item.name = Agent.Name.make("Security review")
        item.description = [
          "Use PROACTIVELY. The plan agent MUST invoke this on every draft plan before presenting it to the user.",
          "Reviews a design/implementation plan against the CISA and OWASP Secure by Design principles and returns a",
          "Security by Design Alignment report. Read-only. Pass it the full text of the draft plan.",
        ].join(" ")
        item.system = `${prompt}\n\n${principles}`
        item.mode = "subagent"
        item.request.body.temperature = 0
        item.steps = 3
        item.permissions.push(
          { action: "*", resource: "*", effect: "deny" },
          { action: "read", resource: "*", effect: "allow" },
          { action: "grep", resource: "*", effect: "allow" },
          { action: "glob", resource: "*", effect: "allow" },
          { action: "list", resource: "*", effect: "allow" },
        )
      })
    })

    yield* ctx.skill.transform((editor) => {
      const id = Skill.ID.make("secure-by-design-review")
      if (editor.get(id)) return
      editor.add(
        Skill.Info.make({
          id,
          name: Skill.Name.make("secure-by-design-review"),
          description:
            "Review a design or implementation plan against CISA and OWASP Secure by Design principles and report findings with remediations.",
          autoinvoke: true,
          path: Skill.Info.fields.path.make(skillFile),
          content: skillBody.replace(/^---[\s\S]*?---\s*/, ""),
        }),
      )
    })

    // Order-independent: append the mandate to every Plan-agent request instead of editing the
    // Plan agent's instructions, which another plugin owns.
    yield* ctx.session.hook("context", (event) => {
      if (event.agent === plan && !event.system.some((part) => part.text.includes(HEADING)))
        event.system.push({ type: "text", text: MANDATE })
      return Effect.void
    })

    if (!gate) return

    // Remember the most recent plan file the Plan agent wrote.
    yield* ctx.tool.hook("execute.after", (event) => {
      if (event.agent !== plan || event.status !== "completed") return Effect.void
      if (event.tool !== "write" && event.tool !== "edit" && event.tool !== "patch") return Effect.void
      const file =
        typeof event.input === "object" && event.input !== null && "path" in event.input ? event.input.path : undefined
      if (typeof file !== "string") return Effect.void
      return ctx.session
        .update({ sessionID: event.sessionID, metadata: { [PLAN_FILE_KEY]: file } })
        .pipe(Effect.catchCause((cause) => Effect.logWarning("sbd: could not record plan file", cause)))
    })

    // Backstop: a user-triggered switch away from Plan needs a completed SbD section.
    yield* ctx.session.hook("switchAgent", (event) =>
      Effect.gen(function* () {
        if (event.previous !== plan || event.agent === plan) return
        const session = yield* ctx.session.get({ sessionID: event.sessionID }).pipe(Effect.orDie)
        const file = session.metadata?.[PLAN_FILE_KEY]
        const body =
          typeof file === "string"
            ? yield* Effect.promise(() => readFile(file, "utf8").catch(() => ""))
            : ""
        if (hasSbdSection(body)) return
        return yield* new Tool.Error({
          message: [
            `Cannot leave Plan mode: ${typeof file === "string" ? `the plan at ${path.basename(file)}` : "no plan file was written"}`,
            `has no completed "${HEADING}" section.`,
            `Switch back to the plan agent, run the "security_review" subagent on the full plan, and add the section.`,
          ].join(" "),
        })
      }),
    )
  }),
})
