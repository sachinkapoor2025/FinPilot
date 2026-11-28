# FinPilot AI — Implementation Audit

**Audit date:** 2026-11-29  
**Live frontend:** https://d39td0s11wesmw.cloudfront.net/  
**Live health:** https://kwt9qxz2b7.execute-api.ap-south-1.amazonaws.com/health  
**Repo:** https://github.com/sachinkapoor2025/FinPilot  

---

## 1. Executive summary

The repository today is a **product blueprint + marketing/preview site**, not an enterprise application platform.

| Layer | Reality |
|---|---|
| Frontend | Next.js 16 static export: landing + blueprint pages only |
| Backend | Single Lambda returning JSON health |
| Database | **None** (no Postgres, no migrations, no schemas in code) |
| AuthN/AuthZ | **None** |
| AI / agents / RAG | Documented only |
| Integrations | Documented only |
| Tests | **None** |
| CI/CD | GitHub Actions deploys static `web/out` + CloudFormation |

Health `{"ok":true,"service":"finpilot-api"}` means the Lambda is reachable — **not** that a product API exists.

---

## 2. Existing architecture

```
GitHub main
  └─ Actions deploy.yml
       ├─ npm ci && next build (output: export → web/out)
       ├─ cloudformation deploy (finpilot-prod, ap-south-1)
       ├─ s3 sync web/out → SiteBucket
       └─ CloudFront invalidation

Browser → CloudFront (OAC) → S3 (static HTML/CSS/JS)
Browser → API Gateway HTTP API → Lambda (inline ZipFile health only)
```

**Stack name:** `finpilot-prod`  
**Region:** `ap-south-1`  
**Resources:** S3 site bucket, CloudFront+OAC, HTTP API, one Node 20 Lambda, IAM execution role.

---

## 3. Frontend architecture

| Item | Finding |
|---|---|
| Framework | Next.js 16.4.6, React 19, Tailwind 4 |
| Config | `output: "export"` — **no SSR, no Route Handlers** |
| Routes | `/`, `/blueprint/[slug]/` (7 blueprint summaries) |
| Design | Custom CSS variables (dark navy + teal); Fraunces + Source Sans 3 |
| Components | No shared component library; pages are self-contained |
| State / data fetching | None (static content from `web/lib/blueprint.ts`) |
| Auth UI | None |
| App shell / nav for modules | None |

**Reusable:** Brand colors/typography in `globals.css`, layout fonts, blueprint content model.

---

## 4. Backend / API

| Item | Finding |
|---|---|
| Endpoints | `GET /health` only |
| OpenAPI | None |
| Validation | None |
| Auth | None |
| Versioning (`/api/v1`) | None |
| Rate limiting / tracing | None |
| Source of truth for Lambda | **Inline ZipFile in CloudFormation** (repo `lambda/health/index.js` is duplicate / unused by deploy) |

---

## 5. Database

| Item | Finding |
|---|---|
| Engine | Not provisioned |
| Migrations | None |
| Tables | None in code |
| Blueprint | Logical model in `architecture/04-database-design.md` (cases/agents oriented) — **not applied** |

---

## 6. Authentication & authorisation

Missing entirely: tenants, users, sessions, MFA, SSO, RBAC, ABAC, API auth middleware.

---

## 7. AWS infrastructure (as coded)

Present and working:

- S3 (encrypted, private) + CloudFront OAC  
- API Gateway HTTP API + CORS `*` (GET/OPTIONS only)  
- Lambda health (128 MB, 10s)  
- GitHub secrets: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`  

Absent:

- VPC, RDS/Aurora PostgreSQL, Secrets Manager wiring for app secrets  
- Cognito / IdP  
- Document object bucket (separate from site bucket)  
- Queues, EventBridge, Step Functions  
- WAF, CloudWatch dashboards/alarms as code  
- On-prem Helm charts  

---

## 8. Deployment pipelines

`.github/workflows/deploy.yml`:

- Triggers: push `main`, `workflow_dispatch`  
- Builds static site only  
- Deploys CFN with `CAPABILITY_NAMED_IAM`  
- No test job, no lint gate, no security scan  

**Risk:** Expanding CFN incorrectly can disrupt CloudFront/S3. Health route must stay stable.

---

## 9. Environment variables

| Where | Vars |
|---|---|
| Lambda | `APP_VERSION` |
| GitHub Actions | `AWS_REGION` (default `ap-south-1`), stack names |
| Web | None |

Missing for product: `DATABASE_URL`, `JWT_SECRET`, LLM keys, Cognito IDs, etc.

---

## 10. AI functionality

Blueprint only (`agents/05-ai-agent-design.md`, product docs). No runtime, tools, RAG, gateway, or eval harness in code.

---

## 11. Blueprint documentation (source of truth in repo)

| Path | Role |
|---|---|
| `docs/01-product-requirements.md` | PRD |
| `docs/02-feature-breakdown.md` | Feature priorities |
| `docs/06-development-milestones.md` | Delivery phases |
| `architecture/03-system-architecture.md` | Target architecture |
| `architecture/04-database-design.md` | Target data model |
| `agents/05-ai-agent-design.md` | Agent design |
| `gtm/07-go-to-market.md` | GTM |
| `content/**` | Duplicate copies of the above |

Master prompt expands scope beyond original AML-first MVP (8 enterprise domains + 3 vertical packs). Roadmap reconciles both.

---

## 12. Tests & quality

No unit, integration, e2e, or smoke tests. No test runner configured beyond Next/ESLint deps.

---

## 13. Security gaps

1. API CORS allow-all origins.  
2. No authentication on any API.  
3. Admin AWS keys in GitHub Actions (works; prefer OIDC later).  
4. No WAF on CloudFront/API.  
5. Health Lambda claims `finpilot-api` without product surface.  
6. No secrets manager for application credentials.  
7. No tenant isolation layer (N/A until multi-tenant data exists).

---

## 14. Deployment gaps

1. Static-only frontend cannot host authenticated SSR APIs in-process.  
2. No PostgreSQL.  
3. No document storage bucket for evidence/uploads.  
4. No packaging for private cloud / on-prem / air-gap.  
5. Lambda code deployed via CFN ZipFile — poor fit for growing API (need artifact zip from CI).

---

## 15. Code quality issues

1. Duplicated blueprint under `content/` and top-level docs.  
2. `lambda/health` not what CloudFormation deploys (drift risk).  
3. SPA-style 404→`index.html` rewrite can mask missing routes.  
4. Marketing “packs” on landing imply product capability that is not implemented.

---

## 16. Reusable components / assets

- Visual identity (colors, fonts, tone) — **preserve**  
- CloudFront + S3 hosting pattern — **preserve**  
- HTTP API + Lambda pattern — **extend**, do not replace  
- Blueprint markdown — product reference  
- GitHub Actions AWS credential flow — **reuse**

---

## 17. Recommended implementation changes

1. **Do not** replace CloudFront landing; add `/app` product UI beside it.  
2. Introduce monorepo: `web/` (static UI), `api/` (Hono on Lambda), `packages/db` (Drizzle + Postgres migrations).  
3. Extend API Gateway: keep `GET /health`; add `ANY /api/v1/{proxy+}`.  
4. Provision PostgreSQL via `DATABASE_URL` (Secrets Manager) — local Docker Compose first.  
5. JWT session auth + RBAC middleware before any domain CRUD.  
6. Ship **vertical slices** (Stage 2 core → Stage 3 Applications) rather than empty nav shells.  
7. Deploy API as CI-built zip; stop growing inline ZipFile.  
8. Mark integrations `Pending external credentials` until real connectors configured.  
9. Add test gates to Actions before sync/invalidation.  
10. Maintain FEATURE_COMPLETION_MATRIX with honest statuses.

---

## 18. Feature completeness (current)

| Domain | Status |
|---|---|
| Marketing / blueprint site | Implemented (preview) |
| Health API | Implemented |
| Auth / tenancy / RBAC | Not started |
| All 8 core modules | Not started |
| Vertical packs AML/Credit/Claims | Not started |
| Agent engine / RAG | Not started |
| Workflows / approvals | Not started |
| On-prem / air-gap packaging | Not started |

**Nothing in Parts 3–10 of the master prompt is implemented in code.**
