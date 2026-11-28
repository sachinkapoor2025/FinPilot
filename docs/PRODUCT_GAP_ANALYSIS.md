# Product Gap Analysis

Compares directive vision vs **current FinPilot codebase** (post Stage 2/3 foundation).

## Implemented (working code + tests where noted)

| Area | Evidence |
|---|---|
| Marketing/blueprint site | CloudFront static site |
| Health API | `GET /health` |
| Tenant register / login / JWT | `/api/v1/auth/*` |
| RBAC role catalog seed | `api/src/services/roles.ts` |
| Audit log writes | `audit_logs` + writers |
| Applications CRUD + search | `/api/v1/applications` + `/app/applications` |
| Overview KPIs (partial, honest empty) | `/api/v1/dashboard/overview` |
| Problem library (research data) | `data/problem-library` (1008) — **not yet served as product playbooks** |
| Postgres migrations | `packages/db` |

## Partial

| Area | Gap |
|---|---|
| Executive command centre | Only app-derived KPIs; other domains empty |
| AI governance | Roles exist; no model/agent inventory runtime |
| Deploy profiles | SaaS preview only; no Helm/air-gap packaging yet |
| Competitive/docs strategy | Matrices created; not all registry APIs live |

## Missing (high level)

All of: full GRC, cyber connectors, cloud connectors, data governance, ITSM depth, AML/credit/claims packs, agent runtime/RAG, knowledge graph, predictive models, digital twin, regulatory intelligence service, remediation engine L0–L4, integration marketplace, MFA/SSO/SCIM, BYOK, on-prem.

## Priority mapping (directive §15)

| Priority | Focus | Gap severity |
|---|---|---|
| P1 Foundations | Identity, tenancy, audit, integration framework, workflow, AI gov skeleton, dashboards | **In progress** — workflow/integration/AI gov still thin |
| P2 Current FS requirements | Banking/AML/fraud/GRC/cyber/cloud/data/IT/insurance/credit | Mostly missing |
| P3 Differentiation | Graph, predictive, scenario library engine, twin, reg intel | Designed/researched |
| P4 Future | Quantum, CBDC, agentic threats, etc. | Research-only interfaces |

## Do-not-claim list

- FinPilot does **not** currently detect live fraud/AML or replace SIEM/core banking.  
- Problem library ≠ implemented playbooks.  
- Empty-state KPIs are intentional honesty, not “green” compliance.
