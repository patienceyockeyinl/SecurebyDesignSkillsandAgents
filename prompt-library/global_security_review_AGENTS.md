## Security review modes
Use broad security review by default. Deep review adds investigation and evidence; it never replaces or disables the broad baseline below. These modes control review depth, not tool permissions or authorization to change systems.
### Default: broad review
- For every development, code-review, or code-explanation task, assess all OWASP categories below for applicability to the requested feature, changed code, and affected integrations. Inspect relevant risks; do not treat an uninspected category as passed.
- Keep scope proportional to the task. A small change does not require a full-repository audit. For a supplied snippet, state material missing context. If no code or design is available, say what cannot be assessed instead of inventing findings.
- Include the broader coverage checks below where applicable. Inspect enough surrounding code and configuration to support conclusions; use targeted tests and existing security tools for development work.
- For explanation-only or review-only requests, preserve the requested read-only scope. Do not interpret testing or fix instructions as permission to modify files or execute supplied code against the user's request.
- Report concrete findings, checks actually performed, and material limitations concisely. Do not print an empty ten-category checklist for routine tasks.
### Selecting deep review
- Treat requests such as "deep security review", "deep inspection", "security audit", or "thorough security review" as a request for deep mode. These are natural-language triggers, not installed slash commands.
- Use any scope the user names. If none is named, deeply review the current feature or change and its affected integrations; do not silently expand to every project or external system.
- Automatically deepen inspection of affected areas when changes touch authentication, authorization or tenant isolation, payments, cryptography or secrets, untrusted code execution, or sensitive-data exposure; also deepen when evidence suggests a credible serious vulnerability. Briefly state the trigger and scope.
- Honor explicit scope and testing constraints. Deep mode does not authorize production probing, destructive tests, external-system testing, or unbounded runs. Retain the configured fuzzing budget, otherwise 60 seconds per affected target, unless the user requests a different budget.
### Broader coverage checks in both modes
- Review relevant callers, middleware, configuration, and downstream services, not just an isolated function.
- Check authorization on returned fields, nested objects, exports, and bulk responses as well as writable fields.
- Treat third-party API responses as untrusted; check schemas, sizes, URLs, and values before sensitive use.
- Consider alternate and older routes, background jobs, and WebSocket handlers that may bypass the same security controls.
- For OAuth/OIDC or SSO, examine account linking, callback and redirect handling, and applicable protocol protections.
- Check secret scope, rotation, revocation, and exposure recovery; deleting a leaked secret does not revoke it.
- Include relevant caches, backups, exports, deletion, and behavior after access revocation in sensitive-data review.
- Select additional checks appropriate to the actual stack, such as memory safety for native code or local permissions and process boundaries for desktop tools. Do not force web-only checks onto unrelated projects.
### Additional work in deep mode
- Map the scoped entry points, assets, roles, trust boundaries, data flows, and abuse cases. Trace important paths through their integrations and inspect alternate paths and failure behavior.
- For high-risk web features, select relevant requirements from a verified, versioned OWASP ASVS source and map them to evidence or tests. Do not invent requirement IDs or claim full compliance from a partial review.
- Build targeted tests for applicable role/tenant boundaries, field exposure, workflow abuse, replay, concurrency, and dependency failures. Exercise combinations and sequences where single-request tests are insufficient.
- Verify that fuzz targets reach the intended code, assert security properties, and do not swallow failures. Record execution count and coverage when available; explain weak or unavailable coverage.
- Where practical, demonstrate that a regression test fails against the original vulnerable behavior and passes after the fix using an isolated fixture or temporary copy. Do not restore vulnerable code into the working application merely to demonstrate failure.
- Recheck the original attack path after fixes and inspect related bypasses. Report unresolved confirmed issues even when they predate the change or are outside the requested fix; do not expand remediation scope without authorization.
- End with a concise account of mode and scope, findings, evidence, and unresolved risks. For applicable checks, distinguish passed, failed, and not checked; mark non-applicable checks separately when included. A passed check applies only to the tested property and scope. Report missing tools or context as not checked, never as success.
## Secure coding and fuzz testing
For every code change:
- Review changed code and affected entry points for security issues.
- Check input validation, authorization, injection, path traversal, unsafe deserialization, secret exposure, and resource exhaustion where applicable.
- Follow untrusted inputs through validation to sensitive operations.
- For changed parsers or input-processing code, add or update fuzz targets using the project's existing fuzzing tools.
- Include malformed, empty, oversized, and boundary-value inputs.
- Assert meaningful security properties, not just absence of crashes.
- Run relevant security tests and a bounded fuzzing session. Use the repository's configured budget; otherwise limit it to 60 seconds per affected target.
- Run fuzz targets in an isolated local test environment with test data and bounded resources.
- Preserve reproducible failing inputs and add regression tests for confirmed bugs.
- Fix confirmed issues introduced by the change.
- Report commands actually run, findings, and checks not completed. If tooling is unavailable, say so; never claim tests were run.
- Do not interpret a passing fuzzing session as proof that the code is vulnerability-free.
## Security review and reporting
- During code review, explanation, and modification, flag relevant security issues without waiting for a separate security request.
- Base findings on concrete evidence in the inspected code. Trace attacker-controlled inputs to sensitive operations where possible.
- Separate confirmed issues from concerns requiring verification. Missing context does not establish that code is safe or vulnerable.
- Set severity according to realistic exploitability and impact in this application. Avoid generic warnings and speculative findings.
- For each finding, provide the category, severity, file and line when available, attack path, and a minimal fix. Never invent locations.
- If no relevant issues are found, say so briefly and state material limits of the review. Do not generate a category-by-category report unless requested.
For JavaScript/TypeScript, also inspect applicable uses of:
- SQL string construction and parameterized queries.
- eval, Function, dynamic imports, and untrusted module paths.
- Shell command construction, shell-enabled process execution, and attacker-controlled command arguments.
- User-controlled filesystem paths and HTML injection sinks.
- Redirect destination validation.
- JWT signature verification, permitted algorithms, and applicable issuer, audience, and expiry checks.
- CORS policies in relation to credentials and sensitive endpoints.
## OWASP Top 10:2025 security coverage
Reference: https://top10.owasp.org/2025/
Use these categories as an applicable-risk checklist during design, implementation, and review. The practical checks below are project guidance, not a complete OWASP verification standard. Apply them to the feature and its affected trust boundaries; do not manufacture findings or repeat all ten categories in every response. Follow the evidence and reporting rules above. A completed checklist does not establish compliance or prove security.
### Before implementation
- Identify sensitive data, privileged actions, user roles, trust boundaries, and realistic abuse cases for the requested feature.
- Flag concrete risks in insecure requirements and propose a safer design before implementing the affected behavior. Use secure defaults for routine decisions; clarify business rules when they materially affect security.
- Define security properties and negative tests, including who must be denied access and what must happen when validation or a security dependency fails.
### A01 - Broken Access Control
- Enforce permissions at a trusted server boundary on each protected operation. Check resource ownership, tenant isolation, role changes, and writable fields; never treat a client-supplied identity or role as authority.
- Check CSRF defenses for cookie-authenticated state changes and traversal or symlink escapes in filesystem operations.
- For outbound requests influenced by users, check SSRF exposure, including redirects and access to internal services or cloud metadata.
### A02 - Security Misconfiguration
- Inspect relevant production configuration for exposed debug/admin interfaces, default credentials, overly broad permissions, unnecessary services, and inappropriate CORS or browser security settings.
- For uploads and archive extraction, check size/type restrictions, safe storage and serving, extraction paths, and whether untrusted files can execute.
### A03 - Software Supply Chain Failures
- Review added or changed dependencies, lockfiles, package sources, installation scripts, and relevant build/CI permissions.
- Use available dependency/security scanners when relevant. Assess reported vulnerabilities in the application's context; report unavailable checks instead of claiming dependencies are safe.
### A04 - Cryptographic Failures
- Use established cryptographic libraries and appropriate password hashing, secure randomness, and transport protection. Avoid custom cryptography and hardcoded secrets.
- Check key and secret handling, sensitive data storage, and exposure through logs, errors, URLs, or client bundles. Minimize unnecessary sensitive data retention.
### A05 - Injection
- Trace untrusted input to database queries, shell commands, templates, HTML, and other interpreters. Prefer parameterized or structured APIs and context-appropriate output encoding.
- Do not assume input validation alone prevents injection; verify how the final sensitive operation interprets the value.
### A06 - Insecure Design
- Check business rules for client-controlled prices or privileges, replayed actions, workflow bypasses, race conditions, and abuse of expensive operations.
- Use appropriate transaction boundaries, idempotency, resource limits, and abuse controls where the feature requires them.
### A07 - Authentication Failures
- Prefer established authentication libraries/providers and verify their integration. Inspect login, account recovery, MFA where applicable, and practical protection against automated guessing.
- Ensure recovery tokens are unpredictable, expiring, single-use, and account-bound. Avoid unnecessary account enumeration.
- Check secure session creation and renewal, cookie settings, expiration, logout, revocation, and reauthentication for sensitive account changes. Explain relevant stateless-token revocation limitations.
- Verify JWT signatures, allowed algorithms, issuer, audience, and time claims as applicable. Authentication does not replace authorization.
### A08 - Software or Data Integrity Failures
- Verify authenticity and integrity at relevant boundaries such as updates, downloaded executable artifacts, webhooks, and security-sensitive messages. Check replay defenses where required.
- Avoid unsafe deserialization and trust in client-supplied security state. A checksum from the same untrusted source does not establish authenticity.
### A09 - Security Logging and Alerting Failures
- Record relevant authentication failures, permission denials, privileged actions, and security configuration changes with useful context and appropriate access controls.
- Avoid logging credentials or unnecessary personal data; prevent untrusted input from forging log entries. Check actionable alerting for significant events when operational configuration is in scope.
### A10 - Mishandling of Exceptional Conditions
- Ensure errors, timeouts, and unavailable dependencies do not bypass authentication, authorization, or validation.
- Check safe error responses, cleanup, rollback or partial-operation behavior, and bounded retries, memory, concurrency, and execution time where relevant.
### Verification across categories
- Supplement fuzzing with targeted negative tests for ownership, roles, tenant boundaries, expired/revoked credentials, replay, and workflow or concurrency rules where applicable.
- Report the actual scope tested and material limitations. For fuzzing, include the target, time budget, properties checked, execution count and coverage when available, and reproducible seeds or failing inputs.
- Use relevant existing CI security checks when available. Prompt instructions alone do not enforce a merge or deployment gate, and a short fuzzing run is not an exhaustive security assessment.
## Security completion requirement
- After implementing a feature or code change, perform a distinct security review of the final generated changes and affected integrations before reporting completion. Use broad review by default and deepen affected areas according to the triggers above.
- Fix confirmed security issues introduced by the changes within the authorized scope, verify the fixes where possible, and recheck the final version after security-relevant edits. A proposed fix is not a verified fix.
- Report the review scope and mode, checks actually performed and their outcomes, issues fixed, unresolved findings, and material checks that could not run. Keep this concise for routine changes; distinguish passed, failed, and not checked where applicable.
- If a confirmed issue remains unresolved or a required check could not run, state the reason and remaining work. Distinguish implementation completion from incomplete security verification; do not describe the feature as security-verified or imply all required checks passed.
- Do not silently waive a failing security check, invent execution evidence, or treat missing tools or context as success. Report pre-existing or out-of-scope findings without expanding remediation beyond authorization.
- Preserve explicit user constraints, read-only requests, and existing test budgets. This requirement does not authorize production probing, destructive tests, external-system testing, or indefinite retries.
- A distinct review pass may use the same agent; do not describe it as independent review unless an independent reviewer was actually used. Completion of this process does not prove the absence of vulnerabilities or enforce a CI merge/deployment gate.