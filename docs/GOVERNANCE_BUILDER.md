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
| M3 | Deterministic risk assessments | Next |
| M4 | Policies, controls, evidence upload | Planned |
| M5 | Agent 1 assessment workflow | Planned |
| M6 | Human approval and policy lifecycle | Planned |
| M7 | Builder dashboard | Planned |
| M8 | Interfaces for Agent 2 (challenger not built) | Planned |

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

- No API rate limiting yet (required by the spec; not present anywhere in FinPilot today).
- Inventory facts are user-provided and not verified.
- The existing AI use-case register and this inventory are separate lists; `useCaseId` can link them through the API only.
