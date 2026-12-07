# AI Governance 2.0 — Feature acceptance matrix

Honesty rules: no fabricated evidence, discovery, or certifications. Built ≠ effective.

| Feature | Existing/New | Backend | Frontend | Security | Tests | Docs | Limitations | Readiness |
|---|---|---|---|---|---|---|---|---|
| Top-100 catalogue + guides | Existing | Operational | Operational | Tenant-scoped | Partial | Operational | Labels ≠ effectiveness | Operational |
| Use-case register / kill / SoD | Existing | Operational | Operational | SoD + roles | Partial | Operational | — | Operational |
| Board evidence HTML/JSON | Existing | Operational | Operational | Auth export | Partial | Operational | Not a certification | Operational |
| Control definitions + tests | New | Operational | Operational | Roles on seed/test | Unit (policy) | Operational | Manual test recording | Partially operational |
| Agent inventory / tools / execute | New | Operational | Operational | Deny-default, no self-approve, kill | Unit | Operational | No live LLM tool runtime | Operational |
| Discovery connectors / jobs | New | Operational | Operational | Tenant + admin seed | — | Operational | Declared connectors; empty ≠ clean | Partially operational |
| Security assessments | New | Operational | Operational | authorised:true required | — | Operational | Dry-run findings, no external exploit | Partially operational |
| Evaluation suites / runs | New | Operational | Operational | Tenant-scoped | — | Operational | Scores operator-supplied | Partially operational |
| Supply chain registry | New | Operational | Operational | Tenant-scoped | — | Operational | Manual intake | Partially operational |
| Regulatory frameworks | New | Operational | Operational | Admin seed | — | Operational | Not legal advice | Partially operational |
| Evidence graph | New | Operational | Operational | Verify roles | — | Operational | Manual linking | Partially operational |
| CI/CD gate API | New | Operational | Operational | Auditable decisions | Example workflow | Operational | Caller supplies eval/security flags | Operational |
| FinOps entries | New | Operational | Operational | Tenant-scoped | — | Operational | Mostly estimates | Partially operational |
| Incident forensics fields | Extended | Operational | Partial (API) | Tenant-scoped | — | Partial | UI still thin on hub | Partially operational |

## Infra constraint

No new AWS resource types in this release (reuse Aurora + existing API Lambda + CloudFront). Ask before SQS/Dynamo/new Lambdas.
