# FinPilot AI — Development Milestones

Timeline assumes a focused product squad (≈ 8–14 engineers + design + solutions + security) after blueprint sign-off. Dates are relative.

---

## Milestone 0 — Foundation (Weeks 0–4)

**Goal:** Secure skeleton running in cloud and Kind/k3d on-prem profile.

- Monorepo, CI, IaC skeleton, Helm chart hello-world  
- Postgres schema v0 (orgs, users, memberships, audit_log)  
- SSO OIDC spike + RBAC middleware  
- LLM gateway stub + one provider  
- Observability (OTel) baseline  
- Threat model draft + secure SDLC checklist  

**Exit:** Deploy “empty” workbench with login; audit log writes.

---

## Milestone 1 — Case Workbench + Runtime MVP (Weeks 5–10)

**Goal:** Analyst can open a case, run an agent, see trace.

- Case CRUD + queue UI  
- Agent registry + versioned instructions  
- Orchestrator fixed-graph runner  
- Tools: `case.read`, `docs.search`, `docs.extract`, `draft.save`  
- Object storage + document upload  
- pgvector RAG pipeline  
- Agent run / step persistence  

**Exit:** Demo: upload PDFs → ask policy Q&A with citations → save draft.

---

## Milestone 2 — Approvals, Policy, Connectors (Weeks 11–16)

**Goal:** Production-shaped control for side effects.

- Approval service + UI (approve/reject/reason)  
- Policy engine hooks on tools  
- Connectors: S3/Blob, SFTP, generic REST (read + gated write)  
- Dual-control option  
- Entitlements / feature flags  
- Backup/restore runbooks  

**Exit:** Writeback to mock core API only after approval; full audit trail.

---

## Milestone 3 — AML Investigation Pack (Weeks 14–20, overlaps M2)

**Goal:** First sellable vertical pack.

- Case types + checklists for AML/KYC  
- Agents: Gatherer, Pattern Analyst (read), Adverse Media hook, SAR Drafter  
- Screening tool adapter (customer-provided API)  
- Eval suite for narrative quality + hallucination checks  
- Solutions playbook + sample dataset  

**Exit:** Design-partner pilot ready (cloud tenant).

---

## Milestone 4 — Dual Deployment Hardening (Weeks 18–24)

**Goal:** On-prem parity for MVP scope.

- Helm values for customer Postgres/MinIO/LLM  
- Air-gap image bake + docs  
- BYO LLM (vLLM / Azure OpenAI private) certified  
- License/entitlement offline mode  
- Security questionnaire pack + pen-test remediation  

**Exit:** Reference on-prem install on customer-like K8s; SaaS SOC2 evidence collection underway.

---

## Milestone 5 — GA Platform (Weeks 25–36)

**Goal:** Expand packs + enterprise admin.

- Credit memo pack **or** Claims pack (pick by pipeline)  
- SCIM, ABAC data domains  
- Slack/Teams, Salesforce/ServiceNow connectors  
- Eval gates in CI for agent promotion  
- Dedicated data plane option  
- Performance/load testing at target scale  
- ISO 27001 / SOC 2 Type II target window  

**Exit:** GA release notes; 2+ vertical packs; commercial price book live.

---

## Milestone 6 — Scale & Ecosystem (Months 9–18)

- Partner connector SDK + certification  
- Marketplace for playbooks  
- Multi-region SaaS  
- Advanced dual-control / SoD matrices  
- Additional packs: fraud ops, reconciliations, regulatory drafting  

---

## Team shape (indicative)

| Role | Focus |
|---|---|
| Platform eng | Tenancy, API, runtime |
| Data/ML eng | RAG, evals, LLM gateway |
| Frontend | Workbench + admin |
| Solutions | Packs, connectors |
| Security | Controls, tests, certs |
| Product/Design | UX for trust + speed |

## Risk register (build)

| Risk | Mitigation |
|---|---|
| FS sales cycles long | Design partners + packaged MVP ROI |
| On-prem support burden | Strict reference arch; paid onboarding |
| Model hallucinations | Citations + eval gates + approvals |
| Scope creep | Lock MVP to AML pack + core platform |
