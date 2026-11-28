# Future Product Roadmap (5–10 years)

Extensible architecture for emerging FS risks. Items are **researched/designed** unless marked otherwise. Speculative tech is interface-first — not feature-count theatre.

| ID | Theme | Problem | Maturity | Current vs speculative | Early warnings | Architecture need | Status |
|---|---|---|---|---|---|---|---|
| F-01 | Agentic AI in banks | Uncontrolled agents acting on money/data | Emerging | Current risk rising | Shadow tools; over-scoped tools | Agent identity, tool ACL, eval gates, approvals | Designed |
| F-02 | Agent accountability | No audit of who/what decided | Current | Current | Missing traces | Immutable execution ledger | Planned |
| F-03 | A2A governance | Agent-to-agent loops | Speculative→near | Speculative | Multi-agent workflows | Explicit contracts + SoD | Research |
| F-04 | AI-generated fraud | Scaled social engineering | Current | Current | Novel attack clusters | Cross-channel intel | Planned |
| F-05 | Deepfake identity/voice | Fake KYC / payment auth | Current | Current | Liveness failures | Vendor connectors + case pack | Planned |
| F-06 | Synthetic ID networks | Mule rings | Current | Current | Graph motifs | Entity resolution graph | Designed |
| F-07 | Model poisoning | Manipulated training/RAG | Emerging | Emerging | Drift + data provenance breaks | Data lineage + eval | Designed |
| F-08 | Prompt injection | Tool abuse via content | Current | Current | Unexpected tool calls | Input isolation; allowlists | Planned |
| F-09 | AI supply chain | Silent model swaps | Current | Current | Provider version drift | Model gateway pinning | Planned |
| F-10 | Autonomous cyber | Adaptive malware on APIs | Emerging | Emerging | Anomalous API sequences | Detection connectors | Research |
| F-11 | Quantum readiness | Break of classical crypto | Speculative timeline | Speculative | Crypto inventory age | Crypto agility layer | Research |
| F-12 | Crypto agility | Painful algorithm migration | Emerging | Emerging | Hard-coded suites | Pluggable crypto policy | Research |
| F-13 | Digital identity / VCs | Wallet trust gaps | Emerging | Emerging | Failed presentations | Identity connectors | Research |
| F-14 | Tokenised assets | Legal/ops uncertainty | Emerging | Emerging | Untracked exposure | Exposure inventory | Research |
| F-15–17 | RTP / cross-border / CBDC | New rails & liquidity effects | Emerging | Mixed | Rail outages; CBDC pilots | Payment + treasury packs | Research |
| F-18–20 | Stablecoin / smart contract / chain analytics | Digital asset risk | Emerging | Emerging | On-chain anomalies | Optional analytics connectors | Research |
| F-21–23 | Climate / geo / supply chain | Systemic & transition shocks | Current–emerging | Current | Policy & concentration signals | ESG + TPRM + ERM join | Planned |
| F-24–26 | Volatility / liquidity / systemic | Market & funding shocks | Current | Current | LCR/NSFR / flows | Treasury stress sims | Designed |
| F-27–28 | 3P & critical infra concentration | Single points of failure | Current | Current | Vendor dependency maps | TPRM + twin | Planned |
| F-29–32 | Sovereignty / PET / confidential compute | Residency & sensitive compute | Emerging | Emerging | Region drift | Deploy profiles + PETs | Designed |
| F-33–34 | Continuous controls & reg intel | Always-on assurance | Emerging | Emerging | Control telemetry | CCM + official-source feeds | Planned |
| F-35–36 | Personalised crime / cyber resilience | Adaptive adversaries | Emerging | Emerging | Novel typologies | Graph + playbooks | Research |
| F-37–38 | Digital twin / real-time sim | Untested change impact | Emerging | Emerging | Incomplete feeds | Twin with assumption labels | Designed |
| F-39 | Automated evidence packs | Exam readiness cost | Current need | Current | Manual PBC scramble | Evidence service | Planned |
| F-40 | Novel ops/tech failure modes | Unknown unknowns | Continuous | Continuous | Weak signals | Extensible problem library | **Library started** |

## Simulation engine principles

- Label assumptions and limitations.  
- Never present simulations as guaranteed predictions.  
- Do not claim real-time twin until validated feeds exist.

## Implementation order for future items

Only after P1–P2 foundations: agent governance (F-01/02/08/09), deepfake/synthetic fraud packs (F-04–06), then twin/sim (F-37–38), then crypto-agility/quantum research interfaces (F-11–12).
