# FinPilot AI — Feature Breakdown

Legend: **MVP** · **GA** · **Later**

## Module map

```
┌─────────────────────────────────────────────────────────────┐
│ Workbench (Analyst)     │ Admin Console     │ Governance    │
├─────────────────────────────────────────────────────────────┤
│ Agent Runtime │ Workflows │ Approvals │ Knowledge │ Eval    │
├─────────────────────────────────────────────────────────────┤
│ Connectors │ Case Store │ Identity │ Audit │ Observability  │
├─────────────────────────────────────────────────────────────┤
│ Deploy: SaaS multi-tenant │ On-prem Helm │ Air-gap pack     │
└─────────────────────────────────────────────────────────────┘
```

---

## 1. Platform foundation

| Feature | Priority | Description |
|---|---|---|
| Organizations & workspaces | MVP | Tenant, brands/legal entities, environments (dev/test/prod) |
| SSO SAML/OIDC | MVP | Enterprise IdP |
| RBAC | MVP | Roles: Admin, Builder, Analyst, Approver, Auditor, Viewer |
| ABAC / data domains | GA | Attributes: jurisdiction, segment, data classification |
| SCIM provisioning | GA | User/group sync |
| Feature flags / entitlements | MVP | License packs by module |
| White-label basics | Later | Logo, colors for BPO/OEM |

## 2. Workbench (end-user)

| Feature | Priority | Description |
|---|---|---|
| Unified inbox / queues | MVP | Cases assigned by skill, SLA, risk tier |
| Case workspace | MVP | Timeline, docs, agent runs, comments |
| Chat with agents | MVP | Scoped to case + tools |
| Structured forms | MVP | Agent-filled fields with confidence |
| Human approval UI | MVP | Approve / reject / amend with reason |
| Dual control | GA | Maker-checker for writebacks |
| Notifications | MVP | In-app + email; Slack/Teams GA |
| Mobile responsive | GA | Read + approve |

## 3. Agent studio (builders)

| Feature | Priority | Description |
|---|---|---|
| Agent catalog | MVP | Prebuilt FS agents + custom |
| Prompt / instruction versions | MVP | Immutable versions, rollback |
| Tool binding | MVP | Allowlist tools per agent |
| Knowledge binding | MVP | Corpora / collections per agent |
| Workflow graphs | MVP | Sequential / parallel / conditional steps |
| Simulation / dry-run | MVP | No external side effects |
| Eval suites | GA | Golden sets, regression gates |
| Marketplace packs | Later | Partner-published vertical packs |

## 4. AI capabilities (productized)

| Pack / capability | Priority | Notes |
|---|---|---|
| Document intelligence | MVP | OCR, classify, extract, cite |
| Policy / procedure Q&A | MVP | RAG with citations |
| Case summarization | MVP | Consistent templates |
| AML / KYC investigation assist | MVP (first pack) | Evidence gathering + narrative draft |
| Credit memo / underwriting assist | GA | Financial spread assist |
| Claims triage / FNOL assist | GA | Insurance pack |
| Reconciliation / breaks assist | GA | Ops pack |
| Regulatory report drafting | Later | Highly reviewed |
| Customer comms drafting | GA | Tone + approval required |
| Fraud ops assist | Later | Real-time constraints |

## 5. Connectors

| Connector | Priority |
|---|---|
| S3 / Azure Blob / NFS document stores | MVP |
| SFTP / file drop | MVP |
| REST/GraphQL generic connector | MVP |
| Salesforce / Dynamics | GA |
| ServiceNow | GA |
| Core banking / PAS via customer API | GA (professional services) |
| Email (Graph / IMAP) | GA |
| Slack / Teams | GA |
| Snowflake / BigQuery / Redshift (read) | GA |
| Mainframe / MQ adapters | Later |

**Writeback policy:** all mutating connectors require approval policy binding (MVP).

## 6. Knowledge & data

| Feature | Priority |
|---|---|
| Corpus management | MVP | Upload, ACL, retention |
| Chunking + embeddings pipeline | MVP |
| PII detection / redaction options | MVP |
| Lineage (doc → chunk → citation) | GA |
| Customer-hosted vector DB | MVP (on-prem) / GA (SaaS BYO) |

## 7. Governance, risk, audit

| Feature | Priority |
|---|---|
| Immutable audit log | MVP |
| Agent run traces (steps, tools, tokens) | MVP |
| Export for eDiscovery | MVP |
| Retention & legal hold | GA |
| Model / agent inventory | MVP |
| Change management workflow | GA |
| Policy engine (OPA-style rules) | MVP |
| Adverse media / sanctions tool hooks | GA |

## 8. Admin & operations

| Feature | Priority |
|---|---|
| Environment health | MVP |
| Secret / vault integration | MVP |
| Quota & cost controls | MVP |
| Backup / restore guides | MVP |
| Multi-region (SaaS) | Later |
| Dedicated VPC / private SaaS | GA |

## 9. Deployment features

| Feature | Priority |
|---|---|
| SaaS signup + tenant provisioning | MVP |
| Helm chart + values reference | MVP |
| Air-gap image bundle + offline license | GA |
| BYO LLM endpoint config | MVP |
| GPU operator notes | GA |

## 10. MVP cut (recommended)

**Ship as MVP “FinPilot Core + AML Investigation Pack”:**

1. Foundation (SSO, RBAC, tenancy, audit)  
2. Workbench case + agent chat  
3. Agent runtime + 4–6 tools (search docs, extract, summarize, create draft, request approval, read case)  
4. Document corpus + RAG  
5. Approvals before writeback  
6. Generic REST + S3/SFTP connectors  
7. Helm + SaaS deploy profiles  
8. One reference AML workflow (intake → research → narrative → approve)

Everything else is GA / Later per tables above.
