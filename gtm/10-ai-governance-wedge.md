# AI Governance wedge (market availability)

**Positioning:** Operational **AI use-case register** — who owns each AI use, risk tier, dual-control approval, and a **kill switch that actually blocks runtime assists** — not another model-card catalog.

## Who buys this first

- Risk / compliance officers who must answer: “What AI do we run in production, who owns it, and can we stop it?”
- Banks / insurers that already have copilots or investigation assists and need exam-ready evidence without buying a full GRC suite.

## What FinPilot ships

| Capability | Behavior |
|---|---|
| Use-case register | Key, owner, intended purpose, EU-aligned risk tier (`minimal` / `limited` / `high`) |
| Dual-control | Owner cannot self-approve; approvals flow updates status |
| Kill switch | Killed / paused use cases block AML, credit, and claims assists |
| Ungoverned flag | Missing register entry still runs but stamped `ungoverned` when AI Governance suite is on |
| Evidence pack | Export JSON/HTML: register + policy + model inventory + agent runs |

## Honest boundaries

- Not auto-discovery of shadow SaaS AI.
- Not decisioning engines — suggestion-only; no auto-SAR / auto credit / auto claims.
- Finance Workbench and AI Governance are independent suites (entitlement packs).

## Pilot ask

1. Seed Finance pack use cases (AML / credit / claims).
2. Assign owners; approve high-tier entries via SoD.
3. Run one assist; export evidence pack.
4. Kill a use case and prove assist is blocked.

## One-liner

**Know every AI use case that can touch a customer or case — approve it, audit it, kill it.**
