# FinPilot AI

Governed intelligence and operations platform for financial services.

**Live preview:** https://d39td0s11wesmw.cloudfront.net/  
**Health:** https://kwt9qxz2b7.execute-api.ap-south-1.amazonaws.com/health  
**App (after deploy):** https://d39td0s11wesmw.cloudfront.net/app/login/

## Honest status

| Area | Status |
|---|---|
| Landing + blueprint | Live |
| Auth, tenants, JWT, audit | Implemented (needs `DATABASE_URL`) |
| Application inventory CRUD | Implemented |
| Executive overview KPIs | Partial (apps live; other modules honest empty) |
| Remaining enterprise modules / packs / AI engine | Not started — see roadmap |

Read: [`docs/IMPLEMENTATION_AUDIT.md`](docs/IMPLEMENTATION_AUDIT.md), [`docs/IMPLEMENTATION_ROADMAP.md`](docs/IMPLEMENTATION_ROADMAP.md), [`docs/FEATURE_COMPLETION_MATRIX.md`](docs/FEATURE_COMPLETION_MATRIX.md).

## Monorepo

| Path | Role |
|---|---|
| `web/` | Next.js static UI |
| `api/` | Hono API (Lambda) |
| `packages/db/` | Drizzle schema + migrations |
| `infra/cloudformation.yml` | AWS SaaS stack |
| `.github/workflows/deploy.yml` | Test + deploy |

## GitHub secrets

| Secret | Required |
|---|---|
| `AWS_ACCESS_KEY_ID` | Yes |
| `AWS_SECRET_ACCESS_KEY` | Yes |
| `JWT_SECRET` | Yes (strong random) |
| `DATABASE_URL` | Only if using external DB (Neon). Not needed when Aurora Serverless is provisioned by the stack. |
| `JWT_SECRET` | Yes |

Optional variable: `PROVISION_SERVERLESS_DB` (`true` default = Aurora Serverless v2 scale-to-zero, no NAT; `false` = use Neon `DATABASE_URL`).

See [`docs/DATABASE_COSTING.md`](docs/DATABASE_COSTING.md).

Region default: `ap-south-1`.

## Local development

```bash
docker compose up -d
cp .env.example .env
npm ci
npm run db:generate
npm run db:migrate
npm run dev:api    # :8787
npm run dev:web    # Next dev — set NEXT_PUBLIC_API_BASE_URL=http://127.0.0.1:8787
npm test
```

## Locked product decisions

1. Customers: all financial services companies  
2. Product: complete FinPilot AI platform  
3. Deployment: SaaS, private cloud, on-premises, air-gap  
