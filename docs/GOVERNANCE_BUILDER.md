# Governance Builder (Agent 1)

Branch: `feature/ai-governance-builder-agent1`. Local development only; nothing is deployed.

## Decisions (approved)

1. Keep FinPilot's Drizzle + Hono stack (not Prisma or Next.js API routes; the web app is a static export).
2. Extend FinPilot on a branch, not a separate app.
3. Framework text must be sourced. Never invent clauses; mark our own advice as implementation recommendations.
4. Agent 1 must run without an LLM key (deterministic drafts).
5. Risk scores come from a deterministic engine, never from the LLM.

## Architecture

```
web/app/app/governance-builder/   UI
api/src/modules/governance-builder/
  routes.ts        authorisation + validation
  service.ts       business rules + audit
  repository.ts    database access, always tenant-scoped
  schemas.ts       zod schemas
  completeness.ts  missing-information rules
packages/db/       schema + migrations
```

Later milestones add `api/src/lib/ai/` (provider abstraction) and `api/src/lib/storage/` (local now, S3 later).

## Milestones

| | Scope | State |
|---|---|---|
| M1 | Organisation profile, AI system inventory, tenant isolation | Done |
| M2 | Versioned, sourced framework library | Done |
| M3 | Deterministic risk assessments | Done |
| M4 | Policies, controls, evidence upload | Done |
| M5 | Agent 1 assessment workflow | Done |
| M6 | Human approval and policy lifecycle | Done |
| M7 | Builder dashboard | Done |
| M8 | Interfaces for Agent 2 (challenger not built) | Done |

## Roles

| Spec role | FinPilot role key | Org profile | AI inventory |
|---|---|---|---|
| Super Admin | `platform_super_admin` | edit | edit |
| Organisation Admin | `tenant_admin` | edit | edit |
| Governance Manager | `ai_governance_officer` | edit | edit |
| Risk Manager | `risk_officer` | read | edit |
| Auditor | `auditor` | read | read |
| Read-only Viewer | `readonly` | read | read |

## API (`/api/v1/governance-builder`)

`GET|PATCH /organisation` · `GET /members` · `GET|POST /ai-systems` · `GET|PATCH /ai-systems/:id`

`GET /frameworks` · `GET /frameworks/:id` · `POST|DELETE /frameworks/:id/adoption` (Governance Manager or admin)

AI systems are not hard-deleted; set the lifecycle status to `retired`.

## Framework library

One JSON file per version in `data/governance-frameworks/`, read-only at runtime. The database records only which version each organisation adopted (one per framework).

| Entry | Stored content |
|---|---|
| NIST AI RMF 1.0 | 19 categories and 72 subcategories, official text |
| NIST SI RMF 2.0 draft | Publication facts only; cannot be adopted |
| OWASP LLM Top 10 2026 and 2025 | Risk names; 2026 has FinPilot summaries (CC BY-SA 4.0) |
| ISO/IEC 42001:2023 | Publication facts only. No clause text |

Recommendations are FinPilot advice and are labelled so in the UI.

ISO's terms bar using its content to prompt AI tools without written permission, so ISO has `aiPromptingAllowed: false`. M5 must honour that flag, and licensed ISO excerpts must not be sent to an LLM.

Regenerate with `python3 scripts/build-framework-catalog.py <saved AIRC core page>`.

## Risk, policy, control and evidence rules

- **Scoring:** inherent = likelihood × impact (1–25). Residual = inherent reduced by the declared control effectiveness (default weak 20%, partial 40%, strong 60%), rounded up. Levels: medium ≥ 5, high ≥ 10, critical ≥ 17. Configurable per organisation; computed on read, never by a model. A reduction with no linked implemented control is flagged.
- **Controls:** `implemented` requires accepted evidence. If that evidence is rejected, unlinked or replaced by a new version, the control drops to `needs_improvement`.
- **Policies:** one per type, from FinPilot templates. Every save creates an immutable version. 
- **Evidence:** 5 MB max, extension allow-list plus content signature, SHA-256, download as attachment. Stored in `api/.data/evidence` (override `EVIDENCE_DIR`). The interface is ready for S3; on Lambda uploads return 503 until it exists.
- **Not yet:** virus scanning.

API: `/risks`, `/risk-scoring`, `/controls`, `/controls/propose`, `/policies`, `/evidence`, `/evidence/:id/files[/:version]`.

## Agent 1 (AI Governance Architect)

Ten steps run in code (`agent-pipeline.ts`): organisation facts, system facts, adopted frameworks, gap analysis, risks, policies, controls, recommendations, evidence requirements, roadmap.

- Output is stored as an assessment plus **pending** recommendations. It changes nothing else; approval is M6.
- The LLM is optional and chosen per run. It can add a summary, assumptions, risks and recommendation text. It cannot set scores or gap status, and unknown references are dropped. A bad or failed reply falls back to rules.
- Sent to OpenAI when chosen: the listed organisation and system facts, and open requirement titles. Not sent: people, evidence files, ids, ISO content.
- Gap status `evidenced` means a mapped control has accepted evidence. It is not a compliance finding.
- Limit: 5 runs per organisation per minute.

API: `GET /agent/status` · `GET|POST /assessments` · `GET /assessments/:id`.

## Human approval

- Recommendations are approved or rejected by a person. Approval creates the risk, control or policy, or links to an equivalent one. Each decision records who, when and why.
- Risk Managers can decide risk and control recommendations; policy decisions need a Governance Manager or admin.
- Policy lifecycle: draft → under review → approved → published → archived. Only approved text can be published. Editing returns a policy to draft; the published version number and every version stay on record.
- **Second person:** you cannot approve a policy you wrote or submitted, or accept evidence you uploaded, while another active approver exists. A single-approver organisation can, and the audit entry records `selfApproved`. Approving agent recommendations is not restricted: the agent is the author.

API: `POST /recommendations/decide`, `POST /policies/:id/transition`.

## Dashboard

`GET /dashboard` counts the organisation's own records. Active assessments are those with pending recommendations. Controls awaiting evidence are applicable controls with no accepted evidence. Recent activity is shown to admins, auditors, compliance officers and Governance Managers, and contains only `governance.*` events.

## Agent 2 readiness (challenger not built)

- Contracts in `agent-contracts.ts`: execution, message, finding, control evaluation, remediation proposal, verification result, and the `ChallengerAgent` interface. The assessment is `gov_assessments`.
- Every Agent 1 run stores its input snapshot and SHA-256. Executions, messages, evaluations and verifications are append-only (database triggers).
- `takeChallengeSnapshot` reads the registers directly, so a challenger does not inherit Agent 1's conclusions.
- Findings cannot approve or change records. A remediation starts as `pending_approval`.
- **To build later:** the challenger, its own credentials and database role, endpoints and UI for findings, the human approval step for remediations, and retest.

## Rate limiting

Per client IP, per minute: 20 sign-in attempts (login, register, MFA) and 600 requests overall (`AUTH_RATE_LIMIT_PER_MINUTE`, `RATE_LIMIT_PER_MINUTE`). This applies to the whole FinPilot API. Counts are in memory, so each Lambda instance counts separately; use API Gateway throttling or WAF for a strict limit.

## Run locally

```bash
docker compose up -d          # or any Postgres; set DATABASE_URL
npm ci
npm run db:migrate
npm run dev:api
NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8787 npm run dev:web
```

Set `NEXT_PUBLIC_API_BASE_URL` for local work: without it the web app calls the **production** API.

Tests: `RUN_DB_TESTS=1 DATABASE_URL=... npm test`

## Known limits of M1

- Inventory facts are user-provided and not verified.
- The existing AI use-case register and this inventory are separate lists; `useCaseId` can link them through the API only.
