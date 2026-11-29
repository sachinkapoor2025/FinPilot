# AML / KYC investigation workbench (v0.4)

Market beachhead: governed AI assist for AML investigation — not a TM engine replacement.

## What shipped

- Case create / list / detail (tenant-scoped Postgres)
- Evidence capture with citations
- AI investigation assist via **playbook engine** (problem library AML domain)
- Agent run traces persisted (`agent_runs`)
- SAR dual-control approval requests
- Approvals queue with **separation of duties** (requester ≠ approver)
- Overview KPIs: open AML cases + pending approvals

## Hard guards

- AI output labelled as hypotheses / suggestions
- **No auto-SAR** and **no regulator transmission**
- Approval of SAR request records human intent only

## APIs

- `GET/POST /api/v1/aml/cases`
- `GET/PATCH /api/v1/aml/cases/:id`
- `POST /api/v1/aml/cases/:id/evidence`
- `POST /api/v1/aml/cases/:id/assist`
- `POST /api/v1/aml/cases/:id/request-sar-approval`
- `GET /api/v1/approvals`
- `POST /api/v1/approvals/:id/decide`

## Next

- Second user / role for realistic dual-control demos
- Optional external LLM gateway behind the same assist contract
- TM / screening connectors (credentials required)
