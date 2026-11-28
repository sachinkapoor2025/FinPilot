# Competitive Capability Matrix (benchmark)

**Purpose:** Publicly documented capability benchmarking against market categories — **not** a claim that FinPilot currently matches every vendor feature.  
**Rule:** Status reflects FinPilot implementation honesty (`FEATURE_COMPLETION_MATRIX.md` / capability registry).

Sources considered at category level (public capabilities only): ServiceNow, IBM, Microsoft, AWS, Google Cloud, Salesforce, SAP, Oracle, Workiva, MetricStream, RSA Archer-class GRC, Moody’s, NICE Actimize, FICO, SAS, Palantir, Databricks, Snowflake, CrowdStrike, Splunk, Wiz, Guidewire, and adjacent FS platforms.

| Capability | Industry problem | Target users | Market solutions (examples) | Common gaps | FinPilot opportunity | Integrations | Complexity | Differentiation | Acceptance criteria | FinPilot status |
|---|---|---|---|---|---|---|---|---|---|---|
| Application portfolio & dependency intel | Unknown critical apps / EOL risk | CIO/CTO/APM | ServiceNow, LeanIX-class, cloud CMDBs | Weak FS risk/reg linkage | Cross-link apps→risks→regs→incidents | CMDB, cloud, ITSM | M | Cross-domain impact | CRUD + deps + tenant isolation + drill-down | **In development** (CRUD live) |
| GRC / obligation–control mapping | Fragmented compliance evidence | CCO/CRO/Audit | MetricStream, Archer, Workiva | Slow change mgmt; weak tech telemetry join | Reg pack + control tests + IT evidence | GRC, ITSM, docs | H | Tech+ops+reg graph | Versioned obligations + human review | Researched / Planned |
| AML investigation workbench | Alert fatigue; weak narratives | AML officers | Actimize, SAS, FICO | Siloed from cyber/IT; limited explainability | Governed agents + evidence + HITL SAR | TM, screening, case | H | Cross-domain + approvals | No auto-SAR; citations; audit | Planned (pack) |
| Fraud / ATO detection assist | Fast payment & identity fraud | Fraud ops | FICO, SAS, Actimize, cloud AI | Channel silos | Cross-rail case graph | Cards, UPI, IAM | H | Graph + playbooks | Hypotheses labelled | Planned |
| Credit memo / underwriting assist | Manual packs; policy drift | Credit officers | Moody’s, FICO, bank cores | LLM arithmetic risk | Deterministic spreads + AI draft | Docs, bureau, policy | M | Calc vs LLM split | No auto approve/deny | Planned |
| Insurance claims assist | Leakage; fraud; TAT | Claims/SIU | Guidewire + analytics | Weak enterprise IT join | FNOL→evidence→approval | PAS, docs | M | Shared runtime | No binding AI denial | Planned |
| SIEM/vuln posture roll-up | Tool sprawl | CISO | Splunk, Sentinel, CrowdStrike, Wiz, Tenable | Not business-impact ranked | App/business exposure overlay | SIEM, EDR, CSPM | H | Impact graph | Sync time shown; not fake realtime | Planned |
| Cloud FinOps + inventory | Cost & misconfig | CTO/Cloud | AWS/Azure/GCP native, Wiz | Weak board risk narrative | Read-only + approval for change | Cloud APIs | M | Risk-linked FinOps | No auto infra change | Planned |
| Data catalog / privacy | Blind PII; weak lineage | CDO/DPO | Collibra-class, Snowflake/Databricks catalogs | FS secrecy + residency | Tenant RAG + classification | DB, lake | H | Retrieval ACLs | No cross-tenant RAG | Planned |
| ITSM / major incident | Slow restore; weak RCA | COO/IT Ops | ServiceNow, Jira, PagerDuty, Datadog | Not linked to FS risk register | Correlation + playbooks | ITSM, obs | M | Dual fact/hypothesis | Hypotheses ≠ root cause | Planned |
| AI / model risk inventory | Shadow AI; drift | MRM/CISO | MRM suites, cloud governance | Agents under-covered | Agent+model+tool registry | LLM gateway | M | Agent SoD | Eval gates | Foundation partial (roles) |
| Reg change intelligence | Missed circulars | Compliance | Regtech vendors | News≠law | Official-source registry + HITL | Reg sources | H | Jurisdiction packs | Human review mandatory | Researched |
| Executive command centre | Fragmented KPIs | C-suite | BI + GRC dashboards | Fake/hardcoded KPIs | API-backed honest empty states | All modules | M | Evidence drill-down | No fabricated KPIs | **Partial** (apps KPIs) |
| Knowledge graph cross-domain | Siloed impact | All risk owners | Palantir-class, custom graphs | Expensive; ACL hard | FS-shaped graph + ACL | All domains | H | FS ontology | ACL on every query | Designed |
| Scenario / digital twin sim | Untested resilience | CRO/CIO | BC tools, custom | Overclaimed accuracy | Assumption-labelled sims | CMDB, risk | H | Honesty on limits | Not “guaranteed prediction” | Designed |
| Workflow & approvals L0–L4 | Unsafe automation | All | ServiceNow, custom BPM | AI self-approval risk | Hard SoD + levels | ITSM, email | M | Agent cannot self-elevate | Policy enforced server-side | Planned |
| Connector SDK / marketplace | Slow integrations | IT/Partners | iPaaS, cloud marketplaces | FS control gaps | Certified connectors + health | Many | H | Sync status UX | Pending creds labelled | Planned |
| Multi-deploy (SaaS/private/on-prem/air-gap) | Residency & control | CIO/CISO | Mixed | Feature drift cloud-only | One codebase, deploy profiles | K8s, Helm | H | Parity by design | Helm path exists in blueprint | SaaS preview live; on-prem not started |

## Honest summary

FinPilot today: **SaaS preview + auth/tenancy + applications slice + research library**.  
Most competitive rows are **Researched/Planned/Designed**, not Production ready.
