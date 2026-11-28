# FinPilot Architecture (as implemented + target)

## Current runtime (SaaS preview → product)

- **Web:** Next.js static export on S3 + CloudFront (landing preserved; `/app` product UI).
- **API:** Hono on AWS Lambda behind API Gateway HTTP API (`/health` stable; `/api/v1/*` product).
- **DB:** PostgreSQL via `DATABASE_URL` (local Docker Compose; production managed Postgres).
- **Docs objects:** S3 `DocsBucket` (wired in IAM; upload APIs forthcoming).

## Request path

Browser (CloudFront) → static UI → `NEXT_PUBLIC_API_BASE_URL` → API Gateway → Lambda → PostgreSQL

## Tenancy

Every business row carries `tenant_id`. JWT claims include `tenantId`. Queries always filter by token tenant.

## Target (see also architecture/03-system-architecture.md)

Agent runtime, RAG, connectors, workflows, private cloud / on-prem Helm — Stages 6–12 in IMPLEMENTATION_ROADMAP.md.
