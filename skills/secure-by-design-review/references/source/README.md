# Secure-by-Design source material

These are the upstream documents the runtime file `../sbd_principles.md` is
distilled from. They are kept here for provenance and are **not** loaded by the
`security_review` subagent or the `plan_exit` audit (only `sbd_principles.md` is,
via a static `import ... with { type: "text" }` so it survives bundling).

## cisa_sbd.pdf
"Shifting the Balance of Cybersecurity Risk: Principles and Approaches for
Secure by Design Software" — CISA, NSA, FBI, and international partners.
Work of the U.S. Government; in the public domain.

## owasp_sbd.pdf
"OWASP Secure-by-Design Framework", Draft v0.5.0 (Aug 2025) — OWASP Foundation.
Licensed CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/).

`sbd_principles.md` is an original synthesis of the security *principles* in these
works (facts/ideas, not their expression), written to avoid carrying the CC BY-SA
share-alike obligation into this repository. Both documents are credited there.
