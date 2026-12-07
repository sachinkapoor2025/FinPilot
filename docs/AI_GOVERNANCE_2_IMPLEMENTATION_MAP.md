# FinPilot AI Governance 2.0 — Implementation map

**Constraint:** No new AWS resource types (reuse Aurora Postgres, existing API Lambda, CloudFront web). Ask before provisioning SQS/Dynamo/new Lambdas/etc.

## Stack (existing)

| Layer | Tech |
|---|---|
| Frontend | Next.js App Router (`web/`), AppShell + AI Gov subnav |
| Backend | Hono on Lambda (`api/`) — `ai-gov-v2.ts` mounted under `/api/v1/ai-governance` |
| DB | Drizzle + Postgres — migration `0007_ai_gov_v2.sql` |
| Auth | JWT Bearer, MFA, optional OIDC, SCIM |
| Tenancy | `tenant_id` on all tables + suite entitlements |
| AI Gov 1.x | Use-case register, kill switch, 100 controls catalogue, evidence HTML report, assist pipeline |

## Status legend

- **Operational** — UI + API + persisted + gated
- **Partial** — exists but incomplete / not fully automated
- **Demonstration** — safe dry-run / declared capability
- **Planned** — deferred (often needs new infra or live harness)

## Map

| Area | Status | Notes |
|---|---|---|
| 100 controls catalogue | Operational | Preserved; definitions + tests add effectiveness |
| Control effectiveness | Partial | Operator-recorded tests; Built ≠ Pass |
| Evidence report | Operational | Board HTML/JSON retained |
| Use-case register | Operational | Linked from discovery promote |
| Agent control plane | Operational | Inventory, tools, deny-default execute, kill, ledger, FinOps write |
| Continuous discovery | Partial | Declared connectors + jobs; empty ≠ no shadow AI |
| Security / red team | Demonstration | Authorised assessments; informational findings; no external exploits |
| Evaluation / quality | Partial | Suites + runs + thresholds; human/sampling documented |
| Supply chain | Partial | Component registry with provenance fields |
| Regulatory intelligence | Partial | Versioned frameworks + obligations; not legal advice |
| CI/CD gates | Operational | REST gate + GitHub Actions example |
| Evidence graph | Partial | Nodes/edges + verify; manual linking |
| FinOps | Partial | Entries from agent runs; estimates flagged |
| Incident forensics | Partial | Schema + PATCH API; hub UI still light |
| Industry profiles | Planned | Configurable profiles (not FS-hardcoded rules engine yet) |

## Commercial differentiators shipped

1. Agent Control Plane (enforce, not only observe)
2. Continuous AI Discovery (honest connector declarations)
3. Governance CI/CD (API + example workflow)
4. AI Evidence Graph (integrity + verify)
5. AI Security & Evaluation (authorised / human-aware)

## Honesty

- Discovery connectors record **capability declarations**; empty scan ≠ “no shadow AI”.
- LLM-as-judge is never treated as ground truth.
- Reports are **assurance packs**, not certifications or legal filings.
- No new cloud resources without explicit approval.
