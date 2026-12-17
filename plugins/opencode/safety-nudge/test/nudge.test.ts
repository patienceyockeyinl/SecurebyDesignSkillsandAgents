import { expect, test } from "bun:test"
import { mkdtemp, mkdir, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import path from "node:path"
import { nudgeText, scan } from "../index"

const project = async (files: Record<string, string>) => {
  const dir = await mkdtemp(path.join(tmpdir(), "nudge-"))
  for (const [name, body] of Object.entries(files)) {
    await mkdir(path.dirname(path.join(dir, name)), { recursive: true })
    await writeFile(path.join(dir, name), body)
  }
  return dir
}

test("nudges a C project with no tooling", async () => {
  const result = await scan(await project({ "src/main.c": "int main(){return 0;}" }))
  expect(result.languages).toEqual(["C"])
  expect(nudgeText(result)).toContain("Ask the user ONCE")
})
test("silent when libFuzzer is present", async () => {
  const dir = await project({ "src/a.cc": "int f();", "fuzz/t.cc": "extern \"C\" int LLVMFuzzerTestOneInput(){return 0;}" })
  expect(nudgeText(await scan(dir))).toBeUndefined()
})
test("silent when sanitizers are in the build", async () => {
  const dir = await project({ "a.c": "x", "CMakeLists.txt": "add_compile_options(-fsanitize=address)" })
  expect(nudgeText(await scan(dir))).toBeUndefined()
})
test("silent for TypeScript only", async () => {
  expect(nudgeText(await scan(await project({ "a.ts": "export {}" })))).toBeUndefined()
})
test("Ada without SPARK gets the SPARK nudge; with SPARK does not", async () => {
  expect(nudgeText(await scan(await project({ "a.adb": "procedure A is begin null; end A;" })))).toContain("SPARK")
  const spark = await scan(await project({ "a.ads": "package A with SPARK_Mode is end A;" }))
  expect(nudgeText(spark) ?? "").not.toContain("without SPARK")
})
