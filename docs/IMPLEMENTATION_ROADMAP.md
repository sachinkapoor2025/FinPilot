# FinPilot AI — Implementation Roadmap

Maps master-prompt features to current state and build plan.  
Statuses: **Existing** | **Missing** | priorities P0–P3.

Legend for columns: FE / BE / DB / INT / TEST

---

## Stage 1 — Audit (this document set)

| Item | Status |
|---|---|
| Repository audit | Done → `IMPLEMENTATION_AUDIT.md` |
| Roadmap | Done → this file |

---

## Stage 2 — Auth, tenancy, database foundation, core APIs (P0)

| Feature | Existing | Missing | FE | BE | DB | INT | TEST | Deps |
|---|---|---|---|---|---|---|---|---|
| PostgreSQL + migrations | None | Full schema core | — | ✓ | tenants,users,roles,permissions,user_roles,audit_logs | — | migration + isolation | — |
| Tenant registration / org setup | None | Full | ✓ | ✓ | tenants | — | API + e2e smoke | DB |
| Login / logout / session JWT | None | Full | ✓ | ✓ | users,sessions or JWT claims | — | auth tests | DB |
| Password hashing | None | Full | — | ✓ | users.password_hash | — | unit | — |
| RBAC roles (initial set) | None | Full | ✓ | ✓ | roles,permissions,user_roles | — | authz tests | Auth |
| GET /health (preserve) | Live | Keep stable | — | ✓ | — | — | smoke | — |
| /api/v1 versioning | None | Router | — | ✓ | — | — | contract | — |
| Audit log writes | None | Append-only | — | ✓ | audit_logs | — | unit | Auth |
| Preserve CloudFront landing | Live | Do not break | ✓ | — | — | CFN | deploy smoke | — |

**Acceptance:** Register tenant+admin, login, call authenticated `/api/v1/tenants/me`, tenant isolation test green; landing+health still 200.

---

## Stage 3 — Application intelligence (P0)

| Feature | Existing | Missing | FE | BE | DB | INT | TEST | Priority |
|---|---|---|---|---|---|---|---|---|
| Application CRUD inventory | None | Full | list/detail/forms | /applications | applications, owners, tech | manual register | CRUD + tenant | P0 |
| Search/filter/pagination/export | None | Full | ✓ | ✓ | indexes | — | API | P0 |
| Dependency mapping | None | Full | graph view | /dependencies | dependencies | — | API | P1 |
| Tech debt / EOL / 6R fields | None | Full | detail tabs | ✓ | columns + assessments | — | unit | P1 |
| Connector-based discovery | None | Framework + stubs | integrations UI | /integrations | integrations | AWS/etc pending creds | connector contract | P2 |
| Heatmap / roadmap views | None | Full | ✓ | aggregates | — | — | FE+API | P2 |

---

## Stage 4 — Cloud & infrastructure (P1)

AWS read-only first (IAM role). Azure/GCP later. Cost APIs, inventory, recommendations with approval — no auto-change.

| Feature | Status | Notes |
|---|---|---|
| Cloud accounts inventory | Missing | DB + API |
| Resource inventory | Missing | DB + API |
| AWS connector (read-only) | Missing | Pending credentials |
| Cost analytics | Missing | Pending billing access |
| Optimisation recommendations + approval | Missing | Depends Stage 11 |

---

## Stage 5 — Cybersecurity (P1)

Vuln + incident models, connector framework (Splunk, Sentinel, CrowdStrike, Tenable, Qualys, Wiz, Defender). Scheduled import first — label sync time; no false “real-time” claims.

---

## Stage 6 — AI gateway, RAG, agents (P0 after Stage 2)

| Feature | Status | Notes |
|---|---|---|
| Model gateway (multi-provider) | Missing | Keys in Secrets Manager |
| Agent registry/versions/tools | Missing | Per blueprint + master list |
| RAG tenant-aware | Missing | S3 docs + pgvector |
| Central assistant UI | Missing | Citations required |
| Eval harness | Missing | Promotion gates |

---

## Stage 7 — Risk & compliance (P1)

Risk register, frameworks (RBI, PCI, ISO, SOC2, NIST, DORA, GDPR) versioned, controls, evidence, findings. AI interpretations labelled suggestions.

---

## Stage 8 — IT operations (P1)

Incidents, correlation, SLA, runbooks. Connectors: ServiceNow, Jira, PagerDuty, Datadog, etc. — pending credentials.

---

## Stage 9 — Data governance + AI governance (P1)

Data catalogue/classification/lineage; AI model inventory and approvals.

---

## Stage 10 — Vertical packs (P0 after agents)

| Pack | Status | Constraint |
|---|---|---|
| AML/KYC | Missing | Human SAR control; AI assist only |
| Credit memo | Missing | Deterministic spreads; no AI approve/deny |
| Insurance claims | Missing | No binding AI denial |

---

## Stage 11 — Workflows & approvals (P0 with packs)

Levels 0–4, SoD, immutable audit, no self-escalation of agent permissions.

---

## Stage 12 — Packaging (P2)

SaaS (current path extended), private cloud, Helm on-prem, air-gap bundles, offline license.

---

## Stage 13 — Hardening & launch (P1)

Full test matrix, pen-test remediation, SOC2 evidence collection, performance.

---

## Module → Stage mapping (8 domains + packs)

| Module | Primary stage | Priority |
|---|---|---|
| Executive command centre | After Stages 3–8 have APIs | P1 (honest empty states until then) |
| Applications | 3 | P0 |
| Risk & compliance | 7 | P1 |
| Cybersecurity | 5 | P1 |
| Cloud & infra | 4 | P1 |
| Data governance | 9 | P1 |
| IT operations | 8 | P1 |
| AI governance | 9 | P1 |
| AML/KYC | 10 | P0 |
| Credit | 10 | P0 |
| Claims | 10 | P1 |
| AI Assistant | 6 | P0 |
| Integrations | 4–10 | P1 |
| Workflows/Approvals | 11 | P0 |
| Admin | 2 | P0 |

---

## Immediate build order (executing now)

1. ~~Audit + roadmap~~  
2. `packages/db` Drizzle schema + migrations (core)  
3. `api` Hono Lambda: health, auth, tenants, users, audit  
4. `web` preserve landing; add `/app` login + shell  
5. Docker Compose Postgres; tests for auth + tenant isolation  
6. Extend CFN/API Gateway carefully; CI deploy API zip  
7. Stage 3 applications CRUD vertical slice  

External credentials required later: LLM provider, AWS org read-only role, SIEM/vuln tools, ITSM, cloud billing.
