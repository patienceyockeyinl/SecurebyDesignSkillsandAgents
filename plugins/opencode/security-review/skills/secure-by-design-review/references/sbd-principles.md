# Secure by Design — distilled principle reference

Condensed, original synthesis of the security principles in two public documents. It is
the only security knowledge loaded at runtime by the `security_review` subagent; the full
source texts live in `./source/` for provenance and are not loaded.

Sources (credited, not reproduced): CISA, NSA, FBI and partners, *Shifting the Balance of
Cybersecurity Risk: Principles and Approaches for Secure by Design Software* (public
domain); OWASP Foundation, *OWASP Secure-by-Design Framework* Draft v0.5.0, Aug 2025
(CC BY-SA 4.0; ideas referenced, expression here is original).

Use the **bold heading names** below verbatim as the principle in every finding.

## Core principles (CISA + OWASP Domain 1)
- **Least privilege**: each identity (human, service, pipeline, DB role, cloud role) gets only the permissions and resources its job needs. Shared accounts, admin accounts used by apps, and wildcard policies violate this.
- **Defense in depth**: layer independent controls (network, identity, application, data) so one bypass is not a breach.
- **Secure defaults**: the safe behaviour is the default and needs no configuration; insecure options require deliberate opt-in with a warning. No default or shared passwords; MFA on by default for privileged users.
- **Fail securely**: on error, deny rather than allow; never leak internals.
- **Minimise attack surface**: expose only required endpoints, ports, fields and features; keep debug/test paths out of production; prefer unguessable identifiers over sequential ones on exposed resources.
- **Don't trust input or services**: validate and constrain all input at every trust boundary, including from partners and internal services. Use parameterised queries and auto-escaping templates; never build queries, commands or templates by concatenating untrusted or config-sourced strings.
- **Keep it simple / fix root causes**: simple designs are reviewable; fix the class of bug, not the instance.
- **Take ownership of customer security outcomes**: the design, not the operator or end user, carries the security burden. Do not defer controls to "later" or push risk onto the customer.

## Architecture (OWASP Domain 2)
- **Trust zones and service boundaries**: segment networks; cross-zone traffic goes through controlled, authenticated, schema-validated integration points.
- **Secure communication and service identity**: every network hop is encrypted (TLS 1.2+/1.3) and the peer is authenticated (mTLS or signed tokens); verify identity, not network location. Loopback-only traffic inside a single host/pod is low risk.
- **API and event design**: versioned schemas; reject unknown or malformed input; wrap legacy integrations behind an adapter that enforces modern controls.

## Data (OWASP Domain 3)
- **Data classification**: identify PII, payment card data (PCI DSS scope), health data, and authentication material (passwords, hashes, tokens, keys). Password hashes, full card numbers, private keys and session tokens are never exported, returned by APIs, emailed, or written to logs.
- **Data minimisation**: collect, return, store and transmit only what the use case needs; mask or tokenise where a reference will do; avoid `SELECT *` on sensitive tables for exports.
- **Encryption in transit**: no plaintext HTTP or unencrypted queues for anything carrying data or credentials.
- **Encryption at rest**: storage, buckets, databases, backups and exports encrypted by default; keys in a KMS/HSM with rotation.
- **Idempotency and transactions**: idempotent handlers (keyed on event/request ID) and explicit transaction boundaries to prevent replay, duplication and partial-update attacks.
- **Retention and deletion**: defined, enforced, testable.
- **Auditability and lineage**: who accessed or changed which record, when, and why.

## Resilience (OWASP Domain 4)
- **Error handling**: fail closed; return generic errors to callers; log details only to protected internal sinks; never expose stack traces, connection strings, file paths or internal hostnames.
- **Rate limiting and quotas**: on every externally reachable or expensive operation, per client identity, to resist scraping, brute force (e.g. a 6-digit code is 10^6 guesses) and denial of service. Add lockout/attempt limits and expiry to any guessable secret.
- **Isolation, timeouts and concurrency**: bulkheads, circuit breakers, timeouts and health checks; prevent races (TOCTOU, double-spend, duplicate provisioning).
- **Dependency and supply-chain integrity**: pin and verify dependencies and build artifacts; SBOM; signed, reproducible releases; protected pipelines; safe rollback and secure decommissioning (revoke credentials, wipe data).

## Access control (OWASP Domain 5)
- **Authentication**: every entry point that returns or changes non-public data requires authentication. "A partner polls it on a schedule" means issue the partner a scoped credential, not remove auth. Prefer standards (OAuth2/OIDC, mTLS, signed requests, verified webhook signatures) over home-grown schemes. Never accept unsigned tokens (`alg: none`); never store session tokens where script can read them (localStorage) when HttpOnly cookies are available; reset/verification codes must expire, be single-use, be rate limited and be stored hashed. Public endpoints that return only non-sensitive data (status, version, public keys) are acceptable.
- **Authorization**: enforce object-level and function-level checks on every request; a caller may only reach resources it owns or is entitled to (prevent IDOR on `/:id` routes even when login is required). Scope tokens narrowly and expire them. In AWS, the `AuthenticatedUsers` S3 grantee means any AWS account in the world.
- **Secret/key management**: secrets (API keys, DB passwords, signing keys) live in a secrets manager or injected environment, never in source, images, URLs, logs or client bundles. Values that are designed to be public (Stripe publishable keys, non-secret constants) are not secrets. Scope per consumer and rotate.
- **Identity and access management**: dedicated identity per service and purpose; no shared accounts; MFA for humans; short-lived scoped credentials for CI/CD, agents and automation; production access brokered and logged.
- **Compliance drivers**: identify GDPR, PCI DSS, HIPAA, SOC 2 obligations the feature triggers and include their technical controls.

## Monitoring (OWASP Domain 6)
- **Logging and observability**: log security-relevant events (authn/authz decisions, admin actions, data exports, failures) with who/what/when/where. Never log secrets, tokens, passwords, card data or full sensitive payloads; redact by default. Logging a user ID, method, path and status is fine. Protect log integrity and access; retain per policy.
- **Alerting and metrics**: alert on anomalies (auth failure spikes, unusual export volume, error bursts) and route to someone who acts.
- **Security testing and verification**: authz unit tests, negative tests, SAST/DAST, dependency scanning, and a threat model for each new surface.
- **Incident readiness**: runbooks, fast credential revocation and feature kill-switch, tested backups.

## Always Critical or High
Any of the following makes a plan MISALIGNED: unauthenticated or unauthorised access to personal, financial, health or credential data, or to any write operation; export or exposure of password hashes, full card numbers, private keys or session tokens; secrets hardcoded in source, images, URLs, logs or client bundles; shared or admin-level DB/cloud credentials used by an application component; plaintext transport for data or credentials beyond loopback; unencrypted storage of sensitive data; error responses revealing stack traces, connection strings or infrastructure details; logging of credentials or sensitive payloads; deliberately omitting audit logging, rate limiting or alerting on a sensitive surface; string-concatenated queries, commands or templates from untrusted input; unpinned or unverified dependencies in the delivery pipeline. When the user's own requirements include one of these, say so plainly, state the concrete consequence, and give the smallest change that keeps the functional goal.
