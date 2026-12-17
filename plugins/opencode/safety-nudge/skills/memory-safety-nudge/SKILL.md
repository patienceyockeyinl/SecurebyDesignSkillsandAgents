---
name: memory-safety-nudge
description: Use when a project is written in a memory-unsafe systems language (C, C++, Objective-C, Assembly, Fortran, Pascal/Delphi, Zig, D, Nim, Ada) and has no fuzzing or dynamic-analysis tooling, or when the user asks to add fuzzing, sanitizers or SPARK. Asks once whether to set up fuzzing and dynamic analysis, then sets it up.
---

# Memory-safety nudge

## 1. Detect (skip if the user already answered in this conversation)
- Languages: look at source extensions (`.c .h .cc .cpp .cxx .hpp .m .mm .s .asm .f90 .pas .dpr .zig .d .nim .adb .ads`).
- Existing tooling: libFuzzer (`LLVMFuzzerTestOneInput`), AFL++ (`afl_fuzz`, `__AFL_FUZZ_INIT`), OSS-Fuzz or ClusterFuzzLite config, Valgrind references or `.supp` files, `-fsanitize=` flags in build files or CI.

## 2. Ask once (use your question tool if you have one, otherwise ask in chat)
If a memory-unsafe language is present and no tooling was found:
> This project uses a memory-unsafe systems language but I didn't detect fuzzing or dynamic-analysis tooling (e.g. libFuzzer, AFL++, Valgrind). Should I set some of this up as part of the work?

Options: **Yes, set it up** (add fuzzing and/or dynamic-analysis tooling) / **Not now** (skip for this session). Do not ask again after an answer.

If the project is Ada with no `SPARK_Mode` pragma, `gnatprove` output or GNAT project reference, also ask: "Should I enforce SPARK_Mode and set up gnatprove as part of the work?" Options: **Yes, enforce SPARK** / **Not now**.

## 3. If the user says yes
- Pick the smallest fit: a libFuzzer or AFL++ harness for a real input boundary (parser, decoder, protocol handler), plus ASan/UBSan builds for the existing tests. Add Valgrind only where sanitizers are unavailable.
- Harness must call production code, avoid network and destructive side effects, and bound input-derived allocation and loops.
- Run the harness briefly to prove it executes; run existing tests under sanitizers.
- For Rust projects, defer to whichever fuzzing setup the project's fuzzing owner provides.
- Record the commands, corpus location and crash-reproduction steps in `AGENTS.md`.
- Prefer a nightly CI job over running fuzzing inside the interactive session: INL testing saw roughly six times longer runtime when fuzzing ran inside the interactive session.

## Notes
This is a prompt to the user, not a gate. Honour "Not now" for the rest of the session.
