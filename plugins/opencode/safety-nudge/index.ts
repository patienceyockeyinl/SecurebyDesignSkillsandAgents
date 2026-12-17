import { Plugin, Skill } from "@opencode/plugin/effect"
import { Effect } from "effect"
import { readFile, readdir } from "node:fs/promises"
import { fileURLToPath } from "node:url"
import path from "node:path"

/**
 * Memory-safety nudge. Self-contained: scans the project directory itself, so it needs no
 * onboarding service, database table or core changes. When a memory-unsafe language is present
 * and no fuzzing / dynamic-analysis tooling is found, it appends a short instruction to the
 * session's requests telling the agent to ask once (see the memory-safety-nudge skill).
 *
 * Options: { "enabled": true, "maxFiles": 4000 }
 */

const LANGUAGES: Record<string, string> = {
  ".c": "C", ".h": "C", ".cc": "C++", ".cpp": "C++", ".cxx": "C++", ".hpp": "C++", ".hh": "C++",
  ".m": "Objective-C", ".mm": "Objective-C++", ".s": "Assembly", ".asm": "Assembly",
  ".f": "Fortran", ".f90": "Fortran", ".pas": "Pascal", ".dpr": "Pascal", ".zig": "Zig",
  ".d": "D", ".nim": "Nim", ".adb": "Ada", ".ads": "Ada",
}
const SKIP = new Set([".git", "node_modules", "target", "build", "dist", "vendor", "third_party", ".venv", "out"])
const TOOLING_FILES = [/\.supp$/i, /^\.clusterfuzzlite$/, /^oss-fuzz$/i, /^fuzz(ers?|_targets?)?$/i, /^project\.yaml$/]
const TOOLING_TEXT = /LLVMFuzzerTestOneInput|afl_fuzz|__AFL_FUZZ_INIT|-fsanitize=|valgrind/i
const SPARK_TEXT = /SPARK_Mode|gnatprove/i

export interface Scan {
  readonly languages: ReadonlyArray<string>
  readonly hasTooling: boolean
  readonly hasSpark: boolean
}

export async function scan(root: string, maxFiles = 4000): Promise<Scan> {
  const languages = new Set<string>()
  let tooling = false
  let spark = false
  let seen = 0
  let textReads = 0
  const walk = async (dir: string, depth: number): Promise<void> => {
    if (depth > 8 || seen >= maxFiles) return
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => [])
    for (const entry of entries) {
      if (seen >= maxFiles) return
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (TOOLING_FILES.some((re) => re.test(entry.name)) && entry.name !== "project.yaml") tooling = true
        if (!SKIP.has(entry.name)) await walk(full, depth + 1)
        continue
      }
      if (!entry.isFile()) continue
      seen++
      if (TOOLING_FILES.some((re) => re.test(entry.name))) tooling = true
      const extension = path.extname(entry.name).toLowerCase()
      const language = LANGUAGES[extension]
      if (language) languages.add(language)
      const readable = language || /^(CMakeLists\.txt|Makefile|meson\.build|.*\.(gpr|cmake|ya?ml))$/i.test(entry.name)
      if (readable && textReads < 600 && (!tooling || (language === "Ada" && !spark))) {
        textReads++
        const head = (await readFile(full, "utf8").catch(() => "")).slice(0, 65536)
        if (TOOLING_TEXT.test(head)) tooling = true
        if (SPARK_TEXT.test(head)) spark = true
      }
    }
  }
  await walk(root, 0)
  return { languages: [...languages].sort(), hasTooling: tooling, hasSpark: spark }
}

export const nudgeText = (result: Scan): string | undefined => {
  const lines: string[] = []
  if (result.languages.length > 0 && !result.hasTooling)
    lines.push(
      `This project uses memory-unsafe languages (${result.languages.join(", ")}) and no fuzzing or dynamic-analysis tooling was detected.`,
      `Ask the user ONCE, with the question tool, whether to set up fuzzing and/or dynamic analysis (options: "Yes, set it up" / "Not now"). Follow the memory-safety-nudge skill. If the conversation already contains an answer, do not ask again.`,
    )
  if (result.languages.includes("Ada") && !result.hasSpark)
    lines.push(
      `The project uses Ada without SPARK. Also ask once whether to enforce SPARK_Mode and set up gnatprove (options: "Yes, enforce SPARK" / "Not now").`,
    )
  return lines.length ? lines.join("\n") : undefined
}

export default Plugin.define({
  id: "cisa.safety-nudge",
  effect: Effect.fn(function* (ctx) {
    if (ctx.options.enabled === false) return
    const maxFiles = typeof ctx.options.maxFiles === "number" ? ctx.options.maxFiles : 4000
    const file = fileURLToPath(new URL("./skills/memory-safety-nudge/SKILL.md", import.meta.url))
    const body = yield* Effect.promise(() => readFile(file, "utf8"))

    yield* ctx.skill.transform((editor) => {
      const id = Skill.ID.make("memory-safety-nudge")
      if (editor.get(id)) return
      editor.add(
        Skill.Info.make({
          id,
          name: Skill.Name.make("memory-safety-nudge"),
          description:
            "Ask once whether to set up fuzzing, dynamic analysis (or SPARK for Ada) on projects in memory-unsafe languages, then set it up.",
          autoinvoke: true,
          path: Skill.Info.fields.path.make(file),
          content: body.replace(/^---[\s\S]*?---\s*/, ""),
        }),
      )
    })

    // One scan per plugin load; the result is reused for every request.
    let cached: Promise<string | undefined> | undefined
    const text = () => (cached ??= scan(ctx.location.directory, maxFiles).then(nudgeText).catch(() => undefined))

    yield* ctx.session.hook("context", (event) =>
      Effect.promise(text).pipe(
        Effect.map((value) => {
          if (value && !event.system.some((part) => part.text.includes("memory-safety-nudge")))
            event.system.push({ type: "text", text: value })
        }),
      ),
    )
  }),
})
