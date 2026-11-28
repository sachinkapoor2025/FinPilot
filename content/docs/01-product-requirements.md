# FinPilot AI — Product Requirements Document (PRD)

## 1. Vision

FinPilot AI is an **AI operating system for financial services**: a governed multi-agent platform that plans, executes, and explains regulated work across risk, compliance, operations, customer servicing, and growth — deployable in **public cloud or on customer premises**.

**Outcome for buyers:** reduce cost-to-serve and cycle time while increasing control (auditability, policy enforcement, human approvals).

## 2. Problem

Financial institutions face:

- Fragmented tools (core banking, CRM, GRC, document stores, BI)
- High manual load in KYC/AML, credit, claims, reconciliations, reporting
- AI pilots that stall on **data residency, model governance, and audit**
- Vendor lock-in fears and hybrid estate realities (mainframe + cloud)

FinPilot addresses the gap between “chatbots” and **production-grade, policy-bound AI workers**.

## 3. Target customers

**Primary:** All FS companies with material regulated operations:

| Segment | Examples | Typical entry use cases |
|---|---|---|
| Retail / commercial banks | KYC refresh, credit memo, collections ops | |
| Insurers | Claims triage, underwriting assist, FNOL | |
| Asset / wealth managers | Research digest, suitability, ops breaks | |
| Capital markets / brokers | Trade ops exceptions, surveillance assist | |
| Payments / fintech | Fraud ops, dispute handling, merchant KYC | |
| FS shared services / BPO | Multi-tenant ops workbenches | |

**Buyers:** CRO/COO, CCO, CIO/CTO, Head of Digital, Head of Ops.  
**Users:** Ops analysts, risk/compliance officers, relationship managers, IT admins, model risk / AI governance.

## 4. Product principles

1. **Governed by default** — every agent action is policy-checked, logged, reversible where possible.  
2. **Human-in-the-loop for high risk** — approvals for customer impact, money movement, regulatory filings.  
3. **Deployment parity** — cloud and on-prem share one product surface; features aren’t cloud-only by design.  
4. **System of record stays authoritative** — FinPilot orchestrates; cores/CRM/GRC remain SoR.  
5. **Explainability** — citations to source docs/data for material outputs.  
6. **Least privilege** — agent tools scoped per role, tenant, and data domain.

## 5. Goals (12–18 months)

| Goal | Metric |
|---|---|
| Production deployments | ≥ 5 paying FS logos (mix of cloud + ≥1 on-prem/VPC) |
| Time-to-first-value | Pilot live in ≤ 6 weeks for a packaged use case |
| Control | 100% agent actions audit-logged; approval SLA measurable |
| Efficiency | 30–50% reduction in handle time for target workflows (customer-reported) |
| Trust | Pass customer security questionnaire + penetration test annually |

## 6. Non-goals (v1)

- Replacing core banking / policy admin systems  
- Fully autonomous credit decisioning without bank policy + human approval  
- Consumer-facing retail banking app brand  
- Training proprietary foundation models from scratch (use commercial/open models under governance)

## 7. Personas & jobs-to-be-done

### Ops analyst
- Triage queues, draft case notes, gather documents, escalate exceptions.

### Compliance / AML officer
- Case investigation assist, SAR narrative drafts, policy Q&A with evidence.

### Credit / underwriting officer
- Assemble packs, summarize financials, checklist completeness, draft memos.

### IT / platform admin
- Deploy, configure SSO, connectors, model endpoints, retention, DR.

### AI governance / model risk
- Inventory agents, prompts, tools, eval scores, change control.

## 8. Functional requirements (summary)

See [02-feature-breakdown.md](02-feature-breakdown.md) for detail. Must-haves:

- Multi-tenant org/workspace model (or single-tenant on-prem)  
- SSO (SAML/OIDC), RBAC/ABAC  
- Connector framework to FS systems + document stores  
- Multi-agent runtime with tools, memory, workflows  
- Approval / dual-control engine  
- Case/work object model linked to external IDs  
- Audit, eDiscovery export, retention policies  
- Evaluation harness + prompt/version registry  
- Admin console + analyst workbench UI  
- Cloud SaaS + on-prem install (Helm / appliance)

## 9. Non-functional requirements

| Area | Requirement |
|---|---|
| Security | Encryption in transit/at rest; secrets via vault; network isolation; WAF for SaaS |
| Identity | SSO + SCIM; session controls; break-glass admin |
| Availability | SaaS 99.9%; on-prem customer-defined HA |
| Performance | Interactive agent turn p95 &lt; 8s for standard tools; batch jobs async |
| Scalability | Horizontal workers; queue-backed tool execution |
| Residency | Region pin (SaaS); air-gap option (on-prem) |
| Observability | Traces per run, metrics, structured logs (PII redaction) |
| DR | RPO ≤ 1h / RTO ≤ 4h SaaS defaults; configurable on-prem |
| Accessibility | WCAG 2.1 AA for workbench |
| Localization | EN first; i18n-ready strings |

## 10. Compliance & risk posture

FinPilot is designed to **support** customer obligations under regimes such as:

- Data protection (GDPR, CCPA, local banking secrecy)  
- Operational resilience (DORA-aligned controls for EU FS)  
- Model risk / AI governance (SR 11-7-style inventory & change mgmt practices)  
- Audit trails suitable for internal audit / regulators  

**Note:** FinPilot does not “certify” the customer; it provides control evidence and configurable policies. Target certifications for the SaaS org: SOC 2 Type II, ISO 27001; roadmap ISO 42001.

## 11. Deployment requirements

### Cloud SaaS
- Multi-tenant control plane; dedicated data plane option for large banks  
- Customer-managed keys (CMK) option  

### On-premises / private
- Kubernetes (Helm) install  
- Support for customer LLM endpoints (vLLM, Azure OpenAI private, Bedrock VPC, on-prem GPU)  
- Offline model pack option for air-gapped  
- No mandatory phone-home; license check configurable (online / offline license file)

## 12. Success criteria for MVP

1. One vertical pack (e.g. **AML case assist** or **credit memo assist**) end-to-end  
2. SSO + RBAC + full audit of agent runs  
3. Connectors: document store + at least one case/CRM or CSV/SFTP landing  
4. Approval gate before external writeback  
5. Deployable via SaaS tenant **and** Helm on a reference K8s cluster  

## 13. Open decisions (post-blueprint)

- Primary cloud for SaaS control plane  
- Default model vendor + bring-your-own-model UX  
- First vertical pack for GTM (AML vs credit vs claims)
