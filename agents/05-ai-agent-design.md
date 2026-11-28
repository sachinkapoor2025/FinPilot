# FinPilot AI — AI Agent Design

## 1. Philosophy

Agents are **supervised digital workers**, not unrestricted chatbots.

- Bound to a **versioned instruction set** + **allowlisted tools**  
- Operate on a **case** (or workspace task) with explicit context  
- Escalate via **approvals** when risk ≥ threshold  
- Every step is **traceable** with citations where material  

## 2. Agent roster (platform)

### Platform agents (all customers)

| Agent | Job | Risk |
|---|---|---|
| **Intake Agent** | Classify inbound item, create/enrich case, route | Low–Med |
| **Document Agent** | OCR/classify/extract fields, cite spans | Med |
| **Research Agent** | Policy/KB Q&A, internal knowledge retrieval | Med |
| **Drafting Agent** | Narratives, memos, customer emails (draft only) | Med–High |
| **QA Agent** | Checklist completeness, contradiction flags | Low–Med |
| **Orchestrator (COO) Agent** | Runs workflow graphs across specialists | Med |

### Vertical packs

#### AML / KYC Investigation Pack (MVP)

| Agent | Job |
|---|---|
| **KYC Gatherer** | Collect missing docs/data against checklist |
| **Transaction Pattern Analyst** | Summarize txn anomalies (read-only analytics tool) |
| **Adverse Media Assistant** | Query configured screening tools; summarize hits |
| **SAR Narrative Drafter** | Draft investigation narrative; **never auto-file** |

#### Credit / Underwriting Pack (GA)

| Agent | Job |
|---|---|
| **Financial Spread Assistant** | Extract statements → structured spreads |
| **Credit Memo Drafter** | Draft memo sections with citations |
| **Policy Fit Checker** | Compare pack vs credit policy rules |

#### Insurance Claims Pack (GA)

| Agent | Job |
|---|---|
| **FNOL Triage** | Classify claim, urgency, leakage risk flags |
| **Coverage Reader** | Policy wording Q&A with citations |
| **Reserve Note Drafter** | Draft notes for adjuster approval |

## 3. Agent definition schema

```yaml
key: aml.sar_narrative
version: 3
model:
  primary: customer-default
  temperature: 0.2
instructions: |
  You assist investigators. Draft only. Do not assert facts without citations.
tools:
  - case.read
  - docs.search
  - docs.extract
  - screening.query
  - draft.save
  - approval.request
knowledge:
  - corpus: aml-policies
  - corpus: typologies
risk_default: high
writebacks: []   # none without approval tool
evals:
  - suite: sar_narrative_v1
```

## 4. Tool catalog (MVP)

| Tool | Risk | Approval | Description |
|---|---|---|---|
| `case.read` | Low | No | Read case payload + events |
| `case.update_fields` | Med | Policy | Update non-critical fields |
| `docs.search` | Low | No | Semantic + keyword search |
| `docs.extract` | Med | No | Structured extraction |
| `draft.save` | Med | No | Save draft artifact to case |
| `approval.request` | Low | N/A | Pause for human |
| `connector.http` | High | Yes | Generic external call (allowlisted URLs) |
| `notify.user` | Low | No | In-app/email |
| `export.bundle` | Med | Yes | Package evidence |

**Forbidden by default:** raw SQL to core DBs, uncontrolled web browse, email send to customers, payment instructions.

## 5. Orchestration patterns

### A. Fixed workflow (MVP default)

```
Intake → Document → Research → Draft → QA → Approval → (optional writeback)
```

Deterministic, easier to validate for FS.

### B. Supervisor + specialists (GA)

COO agent delegates to specialists with budget (max steps/tokens).

### C. Human-led chat (always)

Analyst invokes a single agent inside a case with the same tool/policy constraints.

## 6. Memory

| Type | Scope | Retention |
|---|---|---|
| Working | Single run | Run lifetime |
| Case memory | Case | Case retention |
| User prefs | User | Until cleared |
| Org playbooks | Workspace | Versioned |

No cross-tenant memory. No training on customer data by default.

## 7. Guardrails

1. **System policy prompt** (non-overridable): no advice that violates law; no fabrication  
2. **Tool allowlist** per agent version  
3. **Output filters**: secrets, primary account numbers patterns, toxic content  
4. **Grounding**: require citations for policy claims in regulated packs  
5. **Rate/spend limits** per org and per agent  
6. **Kill switch**: disable agent/tool globally or per tenant  

## 8. Evaluation

- **Offline:** golden cases (precision of extraction, rubric scores for drafts)  
- **Online:** thumbs, override rate, approval reject reasons  
- **Gate:** promote agent_version only if eval suite passes threshold  

## 9. Human–AI responsibility matrix

| Action | Agent | Human |
|---|---|---|
| Draft SAR / credit memo | Produces draft | Owns filing / decision |
| Update CRM note | May propose | Approves writeback |
| Customer email | Draft only (MVP/GA) | Sends / approves send |
| Model change | — | Governance approves version |

## 10. Observability for agents

Per run: trace ID, step waterfall, tool latency, token cost, policy decisions, approval wait time.  
Dashboards: queue SLA, approval bottleneck, eval regressions.
