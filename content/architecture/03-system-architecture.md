# FinPilot AI — System Architecture

## 1. Design goals

- **One codebase**, two deploy profiles: `saas` and `onprem`
- Clear split: **control plane** (config, identity, agent defs) vs **data plane** (docs, embeddings, run state)
- Side-effecting actions isolated behind **policy + approval**
- Swap LLMs and vector stores without rewriting agents

## 2. Logical architecture

```
                    ┌──────────────┐
   Users/IdP ──────►│ API Gateway  │
                    │  + WAF/SSO   │
                    └──────┬───────┘
           ┌───────────────┼───────────────┐
           ▼               ▼               ▼
    ┌────────────┐  ┌────────────┐  ┌────────────┐
    │ Workbench  │  │ Admin API  │  │ Connector   │
    │ BFF / UI   │  │            │  │ Workers     │
    └─────┬──────┘  └─────┬──────┘  └─────┬──────┘
          │               │               │
          └───────────────┼───────────────┘
                          ▼
                 ┌────────────────┐
                 │ Agent Runtime  │◄── Policy Engine
                 │ Orchestrator   │◄── Approval Service
                 └───────┬────────┘
          ┌──────────────┼──────────────┐
          ▼              ▼              ▼
   ┌────────────┐ ┌────────────┐ ┌────────────┐
   │ LLM Gateway│ │ Tool Bus   │ │ Knowledge  │
   │ (BYO/SaaS) │ │            │ │ (RAG)      │
   └────────────┘ └─────┬──────┘ └────────────┘
                        ▼
                 External systems
                 (cores, CRM, files)
```

## 3. Cloud SaaS topology

- **Edge:** CloudFront / API GW, WAF, bot protection  
- **Compute:** Kubernetes (EKS/AKS/GKE) or equivalent  
- **Services:**  
  - `api-gateway` / BFF  
  - `identity-service`  
  - `case-service`  
  - `agent-orchestrator`  
  - `tool-workers` (queue consumers)  
  - `ingestion-workers`  
  - `approval-service`  
  - `audit-service` (append-only)  
  - `eval-service`  
- **Data:** Postgres (primary), object storage, Redis, queue (SQS/Kafka), vector DB  
- **Secrets:** cloud KMS + vault  
- **Observability:** OpenTelemetry → customer-optional export  

**Large-bank option:** dedicated data plane account/subscription; shared control plane.

## 4. On-premises topology

```
Customer DC / Private Cloud
┌──────────────────────────────────────────┐
│ Ingress (Istio/NGINX) + mTLS             │
│ FinPilot Helm release                    │
│  - same microservices as SaaS            │
│ Customer IdP (SAML/OIDC)                 │
│ Customer Postgres / Redis / MinIO/S3     │
│ Customer vector DB (or bundled)          │
│ Customer LLM (vLLM / Azure OpenAI priv.) │
│ Optional: no egress (air-gap)            │
└──────────────────────────────────────────┘
```

**Packaging:** Helm charts + container images; air-gap = signed image bundle + SBOM + offline license.

## 5. Agent runtime

1. **Run** created with case context + agent version  
2. Orchestrator plans steps (fixed workflow graph for MVP; planner later)  
3. Each tool call: authz → policy → execute → sanitize → log  
4. High-risk tools enqueue **approval**; run pauses  
5. On approve, resume; on reject, record reason  
6. Final artifacts stored as case objects with citations  

## 6. LLM gateway

- Unified API: chat, embed, rerank  
- Providers: OpenAI, Azure OpenAI, Anthropic, Bedrock, vLLM, Azure ML  
- Per-tenant routing, spend caps, PII scrubbing hooks  
- Prompt templates versioned; no secrets in prompts  

## 7. Security architecture

- Zero-trust service mesh optional on-prem  
- Network policies: workers cannot reach internet except allowlisted endpoints  
- Data classification tags on corpora and tools  
- Field-level encryption for sensitive case fields (GA)  
- Customer-managed keys (CMK) for SaaS enterprise tier  

## 8. Integration patterns

| Pattern | Use |
|---|---|
| Pull sync | Nightly/ hourly entity sync |
| Event webhook | Near-real-time case updates |
| File drop | Legacy batch |
| Human copy-out | When write API unavailable (MVP escape hatch) |

## 9. Reference tech stack (suggested)

| Layer | Choice |
|---|---|
| UI | React/Next or React SPA |
| API | TypeScript/Node or Go |
| Orchestration | Temporal / custom workflow engine |
| DB | PostgreSQL |
| Queue | Kafka or cloud queue |
| Vector | pgvector (MVP) → dedicated vector GA |
| Policy | OPA / Cedar |
| IaC | Terraform + Helm |
| Identity | Keycloak (on-prem option) or cloud IdP |

## 10. Environment strategy

`dev` → `test` → `staging` → `prod` with promotion of **agent versions** and **connector configs** via change tickets (GA governance).
