---
name: secure-by-design-review
description: Use when planning or reviewing a design, architecture or implementation plan, before presenting a plan as ready, or when the user asks for a security or Secure by Design review. Reports alignment with CISA and OWASP Secure by Design principles, with severity and a concrete remediation for each gap.
---

# Secure by Design review

Assess a plan or design against the principles in `references/sbd-principles.md` (a condensed synthesis of the CISA/NSA/FBI Secure by Design guidance and the OWASP Secure-by-Design Framework). Provenance is in `references/source/`.

## When to use
- A plan, design doc or implementation approach exists and has not been security-reviewed.
- The user asks for a security review, SbD review or threat-focused plan review.
- Skip for trivial edits with no new input, trust boundary, data store, dependency or privilege.

## Procedure
1. Read `references/sbd-principles.md`. Use its bold heading names verbatim as the "Principle" in every finding.
2. Judge only what the plan says. Do not invent requirements. Benign uses of scary words are not findings (public status endpoint, publishable client key, plain HTTP on loopback, logging a user ID).
3. Read at most two repository files, and only to confirm a control the plan relies on. Otherwise do not explore.
4. Write the result in exactly this shape, under 350 words:

```
## Security by Design Alignment
**Overall:** ALIGNED | ALIGNED WITH GAPS | MISALIGNED — one sentence.
**Aligned with:** principle names the plan already satisfies.

| Finding | Severity | Principle | Remediation |
|---|---|---|---|
| what and where, and the attack it enables | Critical/High/Medium/Low | heading name | smallest change that keeps the user's goal |
```
   Order Critical to Low, max 8 rows. Write "No findings." instead of a table when clean. Remediation is mandatory and must preserve the user's functional goal.
5. Add `**Residual risk:**` only for what cannot be fixed at design time.

## After the review
For each finding, change the plan or carry the risk forward and say why. If a Critical or High finding conflicts with an explicit user requirement, ask the user (proceed and accept risk / fix Critical only / fix all), using your question tool if you have one instead of silently rewriting their requirements.
