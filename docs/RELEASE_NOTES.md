# Release notes

## 0.2.0 — Platform foundation (Stage 2 + Applications slice)

### Implemented
- Repository audit + roadmap + feature matrix
- PostgreSQL schema/migrations (tenants, users, roles, permissions, applications, audit)
- API: `/health` (preserved contract), `/api/v1/auth/*`, `/api/v1/tenants/me`, `/api/v1/applications`, `/api/v1/dashboard/overview`
- Web: preserved landing; `/app/login`, overview, applications list/detail
- Tenant isolation test (cross-tenant application access → 404)
- CI test job with Postgres service; deploy uploads API Lambda zip

### Not complete (do not claim done)
- Remaining enterprise modules, vertical packs, AI engine, workflows, on-prem packaging
- MFA/SSO
- Production Postgres must be supplied via `DATABASE_URL` GitHub secret

### Required secrets for full app login in AWS
- `DATABASE_URL` — managed PostgreSQL URL reachable from Lambda
- `JWT_SECRET` — strong random string
