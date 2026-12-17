import { expect, test } from "bun:test"
import { hasSbdSection } from "../index"

test("rejects plans without the section", () => expect(hasSbdSection("# Plan\nDo it")).toBe(false))
test("rejects an empty heading", () => expect(hasSbdSection("# Plan\n## Security by Design Alignment\n\n# Next")).toBe(false))
test("accepts a completed section", () =>
  expect(hasSbdSection("# Plan\n\n## Security by Design Alignment\n**Overall:** ALIGNED")).toBe(true))
