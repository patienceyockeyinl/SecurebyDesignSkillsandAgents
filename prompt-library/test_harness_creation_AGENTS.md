# AGENTS.md

Instructions for opencode (and any other coding agent) working in this repository.
Follow them on every task that changes source code. If something here conflicts with a
one-off instruction from the user in the current session, follow the user and say so.

---

## 0. Project configuration (fill in once)

| Setting | Value |
|---|---|
| Primary language / runtime | `<e.g. Python 3.11 / C++17 / TypeScript on Node 20>` |
| Source directories covered by the harness | `<e.g. src/, lib/>` |
| Directories excluded from the harness | `<e.g. vendor/, generated/, docs/>` |
| Harness run command | `<e.g. python test_harness/run_harness.py>` |
| Build step needed before the harness, if any | `<e.g. cmake --build build>` |
| Existing unit-test framework, if any | `<e.g. pytest / GoogleTest / none>` |

If a value is still a placeholder when you start work, infer it from the repository, use
it, and tell the user which values you assumed so they can fill in this table.

---

## 1. The rule in one paragraph

Every time you add or change a function or method, you also add test cases for it to the
**test case bank** in `test_harness/`. Each case calls the changed method directly with
specific inputs and states the result it should produce. Before any commit, the whole
bank is run by the **harness runner**. If any case fails, the commit does not happen. The
bank only grows: earlier cases stay in place and keep running, so they guard against
regressions.

---

## 2. Repository layout

The harness lives at the project root:

```
test_harness/
├── README.md              # how to run the harness and add cases (you maintain this)
├── run_harness.<ext>      # the runner: loads every case file, calls targets, compares results
├── adapters/              # small shims for targets that need setup, fixtures, or stubs
├── cases/                 # THE TEST CASE BANK, one JSON file per target method
│   └── <source path mirrored>/<ClassName.method_name>.json
├── UNTESTED.md            # changed methods that could not practically be tested, and why
└── reports/               # run output (git-ignored)
.githooks/
└── pre-commit             # runs the harness and blocks the commit on failure
```

If `test_harness/` does not exist yet, create it on your first code change (see §7).

---

## 3. When you must add test cases

Add or extend cases whenever your change:

- adds a new public or internal function or method,
- changes the behavior, signature, return value, error handling, or side effects of an
  existing one,
- fixes a bug (add a **regression** case that fails on the old code and passes on the new),
- refactors code: no new cases are needed if the existing cases already cover the method,
  but if the method has no cases yet, add baseline cases before refactoring.

Changes that need no cases: comments, formatting, documentation, build configuration, and
changes confined to excluded directories. Say in your summary that no cases were needed and
why.

---

## 4. How to write test cases

### 4.1 Pick the values

For each changed method, write cases from these categories as they apply:

| Category | What it covers | Minimum |
|---|---|---|
| `nominal` | Typical, valid inputs | 2 |
| `boundary` | Edges: 0, empty, 1 element, max/min values, off-by-one, limits of numeric types, exact thresholds in the logic | 1 per boundary in the code |
| `invalid` | Bad types, out-of-range values, null/None, malformed data; expected result is a specific error or error return | 1 per validation path |
| `regression` | The exact input that triggered a bug you are fixing | 1 per bug fix |
| `property` (optional) | Invariants such as round-trips (`decode(encode(x)) == x`) checked over several inputs | as useful |

Go through every branch in the method you changed and make sure at least one case reaches it.

### 4.2 Get expected results from the intent, not from the code

The point of a case is to catch code that is wrong. So:

- Work out each expected result from the specification, the docstring, the user's request,
  a reference document, or a hand calculation. Do **not** run the new code and copy its
  output into `expected`. That only proves the code agrees with itself.
- Record where the expected value came from in `oracle` (e.g. `"hand calculation"`,
  `"ARINC 429 Part 1, label 203 encoding"`, `"user requirement in issue #42"`).
- If you cannot determine the correct result with confidence, still write the case, set
  `"status": "needs_review"`, and list it in your summary for the user to confirm.
  `needs_review` cases run and report, but do not block a commit.

### 4.3 Case file format

One JSON file per target method. The file holds an array of cases. Example:

```json
{
  "target": "src/protocol/encoder.py::LabelEncoder.encode",
  "invocation": "method",
  "constructor": { "args": [], "kwargs": { "parity": "odd" } },
  "adapter": null,
  "cases": [
    {
      "id": "encoder.encode-0001",
      "added": "2026-11-11",
      "change_ref": "Add odd-parity support to LabelEncoder",
      "category": "nominal",
      "description": "Encodes label 0o203 with zero data and odd parity",
      "input": { "args": [131, 0], "kwargs": {} },
      "expected": { "returns": 2147483779 },
      "tolerance": null,
      "oracle": "hand calculation of bit layout",
      "status": "active"
    },
    {
      "id": "encoder.encode-0002",
      "added": "2026-11-11",
      "change_ref": "Add odd-parity support to LabelEncoder",
      "category": "invalid",
      "description": "Label above 255 is rejected",
      "input": { "args": [256, 0], "kwargs": {} },
      "expected": { "raises": "ValueError" },
      "tolerance": null,
      "oracle": "labels are 8 bits",
      "status": "active"
    }
  ]
}
```

Field rules:

- `target`: `<path relative to repo root>::<Class.method>` or `::<function>`.
- `invocation`: `function`, `method` (build an instance with `constructor`, then call),
  `static`, or `adapter` (the runner hands the case to the named adapter).
- `expected`: exactly one of
  - `returns`: the value to compare (use `tolerance` for floating point),
  - `raises`: the error/exception type name (or, in languages without exceptions, the
    specific error code or error value),
  - `state`: for methods that return nothing but change an object, a map of attribute →
    expected value after the call,
  - `output`: expected stdout/text for methods whose result is printed.
- `id`: `<file-stem>-NNNN`, numbered sequentially within the file. Never reuse an id.
- `status`: `active`, `needs_review`, or `superseded` (see §5).
- Values that JSON cannot express directly (bytes, enums, dates, custom objects) are
  written as `{"__type__": "<name>", "value": ...}`. The runner converts them, and you
  extend its converter when you need a new type.

### 4.4 Methods that are hard to call directly

"Where practical" means: call the real method whenever you can do so without real hardware,
network, a live database, the user's files, or irreversible side effects.

- **Needs setup or dependencies:** write a small adapter in `test_harness/adapters/` that
  builds the object with test doubles (stubs, fakes, in-memory buffers, a temp directory),
  then reference it with `"invocation": "adapter"`.
- **Talks to hardware or external services:** test the logic one layer down, such as the
  function that builds the message or parses the response, and stub the I/O.
- **Private or nested and unreachable:** test it through the nearest public caller and say
  in `description` which inner path the case exercises.
- **Truly impractical** (UI event handlers, timing-dependent code, code that only runs on
  target hardware): do not fake a test. Add an entry to `test_harness/UNTESTED.md` with the
  target, the date, the reason, and what would make it testable. Mention it in your summary.

---

## 5. The bank only grows

- Never delete a case, and never edit a case's `input` or `expected` to make a failing case
  pass.
- If a case fails because the code is wrong, fix the code.
- If a case fails because the **intended behavior** has changed (and the user asked for that
  change), set the old case's `"status": "superseded"`, add `"superseded_by": "<new id>"`
  and `"superseded_reason"`, and add a new case with the new expected result. Superseded
  cases are kept for history and skipped by the runner.
- If you think an existing case is itself wrong, do not change it on your own. Report it to
  the user with your reasoning and wait for confirmation.
- Fixing a typo in `description` is fine.

---

## 6. Running the harness and committing

### 6.1 What the runner must do

The runner (`test_harness/run_harness.<ext>`, written in the project's language) must:

1. Find every `*.json` file under `test_harness/cases/`.
2. For each `active` or `needs_review` case: import or load the target, build an instance
   if needed, call it with the inputs, and compare against `expected` (honoring `tolerance`).
3. Keep going after a failure, so every case runs, and catch crashes per case.
4. Print one line per failure (`id`, target, expected vs. actual) and a summary of totals:
   passed / failed / needs_review / superseded / errors.
5. Write the full results to `test_harness/reports/latest.txt` (and optionally JUnit XML at
   `test_harness/reports/latest.xml` for CI).
6. Exit `0` only if no `active` case failed or errored, and exit non-zero otherwise.
7. Also exit non-zero if a case file is malformed or has duplicate ids.
8. Support `--target <path-or-substring>` to run a subset while you iterate.

If the project already uses a unit-test framework, the runner may be a plugin or
parametrized test inside that framework, as long as the case bank stays in the JSON format
above and the command in §0 runs it.

### 6.2 Required workflow for every code change

1. Make the code change.
2. Add or update case files as described in §3–§5.
3. Run the harness for the changed targets (`--target`) and fix anything that fails.
4. Run the **full** harness. Every earlier case must still pass.
5. Only then stage and commit. The pre-commit hook will run the harness again.
6. In your end-of-task summary, list: case ids added, cases superseded and why, any
   `needs_review` cases, and any new `UNTESTED.md` entries.

### 6.3 Never bypass the gate

- Do not use `git commit --no-verify`, do not edit or disable the pre-commit hook, and do
  not change `core.hooksPath` to get a commit through.
- Do not mark cases `needs_review` or `superseded` just to unblock a commit.
- If the harness cannot run at all (missing dependency, broken build), stop and tell the
  user instead of committing.

---

## 7. First-time setup (do this once if `test_harness/` is missing)

1. Create the layout in §2 and write `test_harness/README.md`.
2. Write the runner in the project's language to the specification in §6.1, with no
   dependencies beyond the language's standard library and the project's existing
   dependencies, unless the user approves more.
3. Add `test_harness/reports/` to `.gitignore`.
4. Create `.githooks/pre-commit` and make it executable:

   ```sh
   #!/bin/sh
   # Runs the test harness before every commit. Blocks the commit on failure.
   echo "pre-commit: running test harness..."
   <HARNESS RUN COMMAND FROM §0>
   status=$?
   if [ $status -ne 0 ]; then
     echo "pre-commit: test harness FAILED, so the commit was blocked."
     echo "See test_harness/reports/latest.txt for details."
     exit 1
   fi
   echo "pre-commit: test harness passed."
   ```

5. Point git at the tracked hooks folder:

   ```sh
   git config core.hooksPath .githooks
   ```

   This setting is per clone and is not committed, so add the command to
   `test_harness/README.md` and to the project README's setup steps.
6. Recommended: add a CI job (e.g. GitHub Actions on `push` and `pull_request`) that runs the
   same harness command, so commits made without the local hook are still checked.
7. Commit the empty harness together with the first case file in the same commit.

---

## 8. Quick checklist before you finish a task

- [ ] Every changed function or method has cases covering nominal, boundary, and invalid
      inputs, plus a regression case for each bug fix.
- [ ] Expected values come from the spec or a hand calculation, with `oracle` filled in.
- [ ] No existing case was deleted or had its input or expected value altered.
- [ ] The full harness passes locally.
- [ ] Untestable targets are recorded in `UNTESTED.md`.
- [ ] Summary lists added, superseded, and needs-review cases.
