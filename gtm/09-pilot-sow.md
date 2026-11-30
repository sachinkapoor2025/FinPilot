# FinPilot AI — Design partner pilot SOW (template)

## 1. Parties
**Provider:** [DGV / FinPilot]  
**Customer:** [Bank / NBFC / Fintech]

## 2. Scope
| Deliverable | Included |
|---|---|
| Tenant + admin users | Yes |
| AML investigation workbench | Yes |
| URL attack-surface scans → module findings | Yes |
| Dual-control approvals (SoD) | Yes |
| Export (print/PDF via browser) | Yes |
| MFA (TOTP) + audit export | Yes |
| OIDC SSO | Yes when IdP env configured |
| Invite email (Resend) | Optional when API keys set |
| Live TM / CrowdStrike / AWS inventory connectors | No (credentials phase-2) |
| Production on-prem Helm | No |

## 3. Success criteria (agree in writing)
- Median narrative draft time reduced by __% on sample cases  
- 100% of AI outputs labelled as suggestions with audit trail  
- ≥1 dual-control SAR approval demo with two distinct users  
- ≥1 production-like URL scanned with findings triaged  

## 4. Data & security
- Customer provides sanitized/non-production data unless otherwise agreed  
- No regulator transmission from FinPilot  
- JWT auth; optional `OPENAI_API_KEY` for narrative enrichment only  

## 5. Commercial
- Fixed pilot fee: __ for __ weeks  
- Convert to Platform ARR: seats + scan/agent usage  

## 6. Out of scope
Auto-remediation, pen-test exploitation, binding credit/claims decisions, SCIM (roadmap)

## Sign-off
Customer: __________ Date: __  
Provider: __________ Date: __
