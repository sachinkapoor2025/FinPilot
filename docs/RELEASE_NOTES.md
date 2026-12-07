# Release notes

## 0.6.0 — AI Governance 2.0 (agent plane, discovery, gates)

### Added
- Migration `0007`: control definitions/tests, agents/tools/executions, discovery connectors/jobs/assets, security assessments/findings, eval suites/runs, supply components, regulatory frameworks/obligations, evidence graph, FinOps entries, CI/CD gate decisions, incident forensics columns
- APIs under `/api/v1/ai-governance/*` for overview KPIs, agents (deny-by-default execute, kill), discovery, security, eval, supply chain, regulatory, evidence, cicd, finops
- UI modules + AppShell nav + subnav for Agents, Discovery, Controls, Security, Eval, Supply, Regulatory, Evidence, CI/CD, FinOps
- Agent policy unit tests; GitHub Actions gate example (`docs/examples/github-actions-ai-gov-gate.yml`)
- Docs: `AI_GOVERNANCE_2_IMPLEMENTATION_MAP.md`, `AI_GOVERNANCE_2_ACCEPTANCE.md`

### Guards / honesty
- Sensitive agent tools denied unless human approval ticket ≠ actor
- Security assessments require `authorised: true` + scope
- Empty discovery ≠ “no shadow AI”; Built ≠ control Pass
- No new AWS resource types in this release

## 0.5.8 — Board-ready AI governance evidence report

### Changed
- HTML evidence export is now a full assurance report: cover KPIs, SVG charts (category bars, status donut, risk tiers, providers, run sparkline), policy rails, **all 100 controls scanned**, use-case register, agent-run ledger
- JSON export includes `coverage` (100 Built) + `summary` posture metrics

## 0.5.7 — Top 100 AI governance guide (all Built)

### Added
- `docs/AI_GOVERNANCE_TOP_100.md` — market struggles (last ~12 months) + **Status: Built** + detailed steps for each of 100 controls
- `GET /api/v1/ai-governance/coverage` now returns 100/100 implemented
- `GET /api/v1/ai-governance/guides` and `/guides/:id` for in-product operator guides
- Catalog source: `api/src/data/ai-gov-top100.ts`

## 0.5.6 — AI governance complete (all 25 controls)

### Added
- Migration `0006`: shadow tools, vendors, datasets, lineage, drift, fairness, model versions, incidents, control mappings, RAG ACL, security checks
- Use-case fields: Annex III, DPIA, residency, provider allowlist, RACI, retention, token budgets
- Assist pipeline: PII redaction, prompt-injection block, residency/provider/budget gates, lineage, disclosure, hallucination flags
- APIs + UI for coverage matrix and all control modules under `/api/v1/ai-governance/*`

## 0.5.5 — AI use-case register + kill switch

### Added
- `ai_use_cases` table (migration `0005`) — operational register: owners, risk tiers, kill switch
- AI Governance APIs: CRUD, seed defaults, request-approval, approve (SoD), kill, resume
- Runtime gate on AML / credit / claims assist when AI Governance suite is enabled
- Evidence export includes the live use-case register
- UI: register, seed, kill/resume, dual-control actions on `/app/ai-governance`
- GTM: `gtm/10-ai-governance-wedge.md`

### Guards
- High/prohibited-tier drafts cannot run assist until approved
- Killed / paused use cases return `403` on assist
- Ungoverned assists are allowed but stamped when no register entry exists

## 0.5.1 — Users invite, exports, LLM gateway stub, GTM pack

### Added
- Admin **invite user** API/UI for dual-control demos (`/api/v1/users/invite`)
- Print/PDF exports for AML cases and scan runs (`/api/v1/exports/*`)
- Optional `OPENAI_API_KEY` LLM enrichment on AML assist (falls back to playbook)
- CFN `DbAllowedCidr` (+ Actions var `DB_ALLOWED_CIDR`) to tighten Aurora SG
- GTM: `gtm/08-one-pager.md`, `gtm/09-pilot-sow.md`

## 0.5.0 — URL attack-surface scans + full module surfaces

### Added
- Scans hub: paste application/website URL → run all built-in serverless scanners
- Findings fan-out into Risk, Cyber, Cloud, Data, Ops, AI Gov, Credit, Claims, Admin
- DB migration `0003` (`scan_targets`, `scan_runs`, `findings`)
- SSRF guards; sidebar “soon” removed for these modules

### Infra / cost
- API + migrate Lambdas outside VPC (no NAT Gateway)
- Aurora Serverless v2 remains scale-to-zero; public reachability for Lambda egress without NAT

### Honesty
- Findings are scanner signals / confirmed header checks — not live SIEM/EDR/cloud inventory

## 0.4.0 — AML investigation beachhead (governed AI)

### Added
- AML/KYC case workbench (create, evidence, detail)
- Playbook-based investigation assist with labelled hypotheses + agent run traces
- SAR dual-control approvals with separation of duties (no self-approve)
- Overview KPIs for open AML cases and pending approvals
- DB migration `0002_aml_workbench`
- Docs: `docs/AML_WORKBENCH.md`

### Guards
- AI never auto-files SAR
- Approval does not transmit to any regulator

## 0.3.0-local — Future-proof expansion artifacts + P1 library/registry (unreleased)

**Not committed/pushed/deployed** until explicitly authorised.

### Added
- `docs/COMPETITIVE_CAPABILITY_MATRIX.md`
- `docs/FINANCIAL_SERVICES_PROBLEM_LIBRARY.md`
- `docs/PRODUCT_GAP_ANALYSIS.md`
- `docs/FUTURE_PRODUCT_ROADMAP.md`
- `data/problem-library/` — **1008** distinct problems × 42 domains with structured scenarios
- `data/capabilities/registry.json` — product capability registry
- APIs: `/api/v1/problems`, `/api/v1/capabilities`, `/api/v1/integrations`
- UI: `/app/problems`, `/app/capabilities`, `/app/integrations`
- DB migration `0001` — `integrations` table
- Tests: problem library size/auth + prior tenant isolation (5 passing locally)

### Honesty
- Problem library maturity = **researched** (not live detection).
- Integrations never report `connected` without implemented connector + credentials.
- No production deploy/push performed under the expansion directive.

## 0.2.0 — Platform foundation (Stage 2 + Applications slice)

### Implemented
- Repository audit + roadmap + feature matrix
- PostgreSQL schema/migrations (tenants, users, roles, permissions, applications, audit)
- API: `/health` (preserved contract), `/api/v1/auth/*`, `/api/v1/tenants/me`, `/api/v1/applications`, `/api/v1/dashboard/overview`
- Web: preserved landing; `/app/login`, overview, applications list/detail
- Tenant isolation test (cross-tenant application access → 404)
- CI test job with Postgres service; deploy uploads API Lambda zip

### Required secrets for full app login in AWS
- `DATABASE_URL` — managed PostgreSQL URL reachable from Lambda
- `JWT_SECRET` — strong random string
