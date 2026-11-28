# FinPilot AI — Database Design

Primary store: **PostgreSQL**. Object blobs in S3-compatible storage. Vectors in **pgvector** (MVP) or external vector DB (GA).

## 1. Tenancy model

- `organizations` — customer contract boundary  
- `workspaces` — prod/test or brand/legal entity  
- All business tables carry `org_id` (+ `workspace_id` where needed)  
- On-prem single-tenant: still keep `org_id` for OEM/BPO multi-org installs  

## 2. Core ER overview

```
organizations 1──* workspaces
organizations 1──* users (via memberships)
workspaces 1──* cases
cases 1──* case_documents
cases 1──* agent_runs
agent_runs 1──* agent_steps
agent_runs 1──* approval_requests
agents 1──* agent_versions
agent_versions *──* tools
corpora 1──* documents 1──* chunks
connectors 1──* connector_jobs
```

## 3. Table definitions (logical)

### identity & access

**organizations**  
`id, name, slug, deploy_mode (saas|onprem), status, created_at`

**workspaces**  
`id, org_id, name, env (dev|test|prod), region, created_at`

**users**  
`id, email, display_name, status, external_idp_sub`

**memberships**  
`id, org_id, user_id, role, attributes jsonb`  
Roles: `admin|builder|analyst|approver|auditor|viewer`

**api_keys** (service)  
`id, org_id, name, hash, scopes[], expires_at`

### case / work

**cases**  
`id, org_id, workspace_id, external_ref, type, status, priority, sla_due_at, assignee_user_id, risk_tier, payload jsonb, created_at, updated_at`

**case_events**  
`id, case_id, actor_type (user|agent|system), actor_id, event_type, body jsonb, created_at`

**case_documents**  
`id, case_id, corpus_doc_id nullable, filename, content_type, storage_uri, sha256, classification, created_at`

### agents

**agents**  
`id, org_id, key, name, description, status`

**agent_versions**  
`id, agent_id, version, instructions, model_config jsonb, tool_keys[], knowledge_corpus_ids[], workflow_graph jsonb, created_by, created_at, immutable`

**tools**  
`id, org_id nullable (null=system), key, kind (http|sql|fn|connector), config jsonb, risk_level (low|medium|high|critical), requires_approval bool`

**agent_runs**  
`id, org_id, workspace_id, case_id, agent_version_id, status (queued|running|waiting_approval|succeeded|failed|cancelled), trigger, input jsonb, output jsonb, started_at, finished_at, token_usage jsonb`

**agent_steps**  
`id, run_id, seq, step_type (llm|tool|policy|approval), name, input jsonb, output jsonb, error, latency_ms, created_at`

### approvals

**approval_policies**  
`id, org_id, name, rules jsonb` (e.g. risk_level ≥ high → dual_control)

**approval_requests**  
`id, org_id, run_id, step_id, action, payload jsonb, status (pending|approved|rejected|expired), requested_at, decided_by, decided_at, reason`

### knowledge

**corpora**  
`id, org_id, workspace_id, name, acl jsonb`

**documents**  
`id, corpus_id, title, source_uri, status, classification, metadata jsonb`

**chunks**  
`id, document_id, ordinal, text, embedding vector, token_count, metadata jsonb`

### connectors

**connectors**  
`id, org_id, type, name, config_encrypted, status`

**connector_jobs**  
`id, connector_id, job_type, status, cursor jsonb, stats jsonb, created_at`

### governance & audit

**audit_log** (append-only, partitioned by month)  
`id, org_id, at, actor, action, resource_type, resource_id, ip, prev_hash, hash, detail jsonb`

**model_inventory**  
`id, org_id, provider, model_id, purpose, risk_tier, approved_version, owner`

**eval_suites / eval_runs / eval_results**  
Golden tests for agents (GA tables can start simpler in MVP).

### billing / entitlements (SaaS)

**subscriptions**, **entitlements**, **usage_meters** — SaaS only; disabled on-prem via license file.

## 4. Indexing (critical)

- `cases (org_id, status, sla_due_at)`  
- `cases (org_id, assignee_user_id, status)`  
- `agent_runs (case_id, started_at desc)`  
- `agent_steps (run_id, seq)`  
- `audit_log (org_id, at desc)`  
- `chunks` ANN index on `embedding`  
- Unique: `(org_id, external_ref)` on cases where set  

## 5. Data classification & retention

| Class | Examples | Default retention |
|---|---|---|
| Restricted | KYC docs, SAR drafts | Customer policy; often 5–7y |
| Confidential | Case notes | Customer policy |
| Internal | Agent configs | Life of tenant + 1y |
| Audit | audit_log | ≥ 7y configurable |

Legal hold flag on `cases` / `documents` blocks deletion.

## 6. Object storage layout

```
s3://finpilot-{env}/{org_id}/{workspace_id}/docs/{doc_id}/raw
s3://finpilot-{env}/{org_id}/exports/{export_id}
```

## 7. Migration & multi-store

- ORM migrations (Flyway/Liquibase/Drizzle)  
- On-prem values.yaml selects: Postgres URL, S3/MinIO, vector backend  
- No SQLite for production FS (optional edge demo only)

## 8. Privacy

- Minimize PII in `agent_steps` (hash/redact options)  
- Separate `case_pii` vault table optional (GA) for field-level encryption
