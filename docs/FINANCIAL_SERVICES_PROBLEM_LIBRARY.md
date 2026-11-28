# Financial Services Problem Library

**Version:** 0.3.0-research  
**Count:** **1008** distinct problems across **42** domains (24 per domain).  
**Machine-readable source of truth:** [`data/problem-library/`](../data/problem-library/)

| File | Contents |
|---|---|
| `index.json` | Totals, domain counts, disclaimer |
| `problems.json` | Full inventory + structured scenario per problem |
| `inventory.json` | Compact ID/name/severity/module mapping |

Regenerate: `node scripts/generate-problem-library.mjs`

## Design rules

1. Each problem is an independently meaningful FS challenge (not a renamed clone).  
2. Every record includes: ID, category, description, impact, stakeholders, severity, likelihood, signals, solution, data, integrations, dependencies, automation level, verification.  
3. Every record includes a structured **scenario** with fact-class separation: confirmed facts, observed signals, AI hypotheses, recommended actions, approved actions, verified outcomes.  
4. Maturity of library entries is **`researched`** until a playbook is implemented and tested in product code.  
5. Library content is **not** live customer findings.

## Domains covered

Banking ops, retail, CIB, NBFC, credit risk, origination, servicing, fraud, AML/KYC, screening, payments, cards, digital/fintech, insurance ops/UW/claims, wealth, capital markets, treasury, market/counterparty risk, credit risk, operational risk, ERM, regulatory compliance, audit, data governance, privacy, cyber, IAM, cloud, ITSM, APM, legacy modernisation, BCP/DR, TPRM, AI/MRM, CX/complaints, revenue leakage, financial reporting, ESG, regtech, emerging tech/future risks.

## Module mapping

Problems map to FinPilot modules (`moduleMapping` field): `enterprise_intelligence`, `banking_lending`, `financial_crime`, `grc`, `cyber`, `cloud_infra`, `data`, `it_ops`, `ai_governance`, `insurance`, `future_risk`.

## Scenario simulation engine (status)

**Designed / Planned** — configuration UI and engine not production-ready. Simulations must label assumptions and must not claim guaranteed predictive accuracy. See `FUTURE_PRODUCT_ROADMAP.md` and Priority 3.

## Next enrichment (content quality)

- Attach authoritative regulatory source citations per jurisdiction pack.  
- Expand full narrative depth for top 100 P0 scenarios used in demos.  
- Link each problem ID to capability registry IDs and automated tests as playbooks ship.
