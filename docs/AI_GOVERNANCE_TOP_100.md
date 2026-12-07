# FinPilot AI Governance — Top 100 market struggles (last ~12 months)

**Status: all 100 Built** · Product surfaces are live in the AI Governance suite.

This file is the operator user guide. Each control includes where the market struggled, FinPilot status, where to click/call, and detailed steps.

## How to start (first 15 minutes)

1. Deploy / wait for GitHub Actions so migrations `0005` + `0006` apply.
2. Login → open **AI Governance**.
3. Click **Seed Finance use cases** then **Seed multi-regime controls**.
4. Invite a second user (Admin) for SoD demos.
5. Approve `aml_investigation` as the second user.
6. Run an AML case **Assist** and **Export evidence**.

## API helpers

| Endpoint | Purpose |
|---|---|
| `GET /api/v1/ai-governance/coverage` | 100/100 scoreboard JSON |
| `GET /api/v1/ai-governance/guides` | All guides |
| `GET /api/v1/ai-governance/guides/:id` | Single control guide (1–100) |

---

## #1 — Live AI use-case inventory

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** EU AI Act programs stalled without a complete inventory of systems in production.
- **API:** `GET/POST /api/v1/ai-governance/use-cases`
- **UI:** /app/ai-governance/ → Use-case register
- **Steps to use:**
  1. Open AI Governance.
  2. Click Seed Finance use cases or Register use case.
  3. Fill key, name, risk tier → Register.
  4. Confirm it appears in the register list.

## #2 — Shadow AI domain discovery

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Netskope: ~72% of gen-AI use was shadow IT; data to GenAI apps surged ~30×.
- **API:** `POST /api/v1/ai-governance/shadow-tools/scan-domains`
- **UI:** AI Governance → Shadow AI discovery
- **Steps to use:**
  1. Paste domains (chat.openai.com, claude.ai, …).
  2. Click Scan domains.
  3. Review flagged tools.
  4. Promote to register to govern.

## #3 — Manual shadow AI intake

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Surveys and expense finds still miss tools unless staff can self-report.
- **API:** `POST /api/v1/ai-governance/shadow-tools`
- **UI:** Shadow AI (API or promote flow)
- **Steps to use:**
  1. POST name + domainOrUrl + dataClasses.
  2. Review riskScore.
  3. Promote when ready to govern.

## #4 — Promote shadow tool → governed use case

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Detected tools sat in spreadsheets without becoming controlled use cases.
- **API:** `POST /api/v1/ai-governance/shadow-tools/:id/promote`
- **UI:** Shadow list → Promote to register
- **Steps to use:**
  1. Find detected tool.
  2. Click Promote to register.
  3. Assign owner and approve via SoD.

## #5 — Ungoverned assist stamping

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Assists ran with no register entry and no examiner flag.
- **API:** `Assist pipeline governanceStamp`
- **UI:** AML/Credit/Claims assist response
- **Steps to use:**
  1. Enable AI Governance suite.
  2. Run assist without a matching use-case key.
  3. Inspect response governance.ungoverned=true.

## #6 — Model inventory (static + live)

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Firms listed models in decks but not linked to runs.
- **API:** `GET /api/v1/ai-governance/inventory`
- **UI:** AI Governance inventory section
- **Steps to use:**
  1. Open AI Governance.
  2. Review Model inventory.
  3. Cross-check Agent runs ledger.

## #7 — Coverage matrix (100 controls)

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Boards asked 'are we covered?' with no single scoreboard.
- **API:** `GET /api/v1/ai-governance/coverage`
- **UI:** Coverage — N/100 implemented
- **Steps to use:**
  1. Open AI Governance.
  2. Read Coverage panel.
  3. Or GET /coverage for JSON.

## #8 — Catalog templates for FS packs

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Teams didn't know which default FS AI uses to register first.
- **API:** `POST /use-cases/seed-defaults`
- **UI:** Seed Finance use cases
- **Steps to use:**
  1. Click Seed Finance use cases.
  2. See aml_investigation, credit_memo, claims_investigation as draft.

## #9 — Intended purpose capture

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** EU AI Act requires intended purpose; many inventories omitted it.
- **API:** `POST/PATCH /use-cases`
- **UI:** Register / patch use case
- **Steps to use:**
  1. Create or PATCH use case with intendedPurpose.
  2. Export evidence to show purpose field.

## #10 — Vendor vs internal vs shadow_declared

- **Category:** Inventory
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't tell internal copilots from vendor SaaS vs rogue tools.
- **API:** `vendorOrInternal on use cases`
- **UI:** Use-case fields
- **Steps to use:**
  1. Set vendorOrInternal=internal|vendor|shadow_declared.
  2. Filter register mentally by that field in export.

## #11 — Named use-case owner

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Incidents had no accountable human (Air Canada-style accountability gaps).
- **API:** `ownerUserId on create`
- **UI:** Register (owner set to creator)
- **Steps to use:**
  1. Register a use case while logged in.
  2. ownerUserId is set to you.
  3. PATCH to reassign if needed.

## #12 — Challenger / second-line owner

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Model risk challenge function missing on GenAI.
- **API:** `challengerUserId`
- **UI:** PATCH use case
- **Steps to use:**
  1. Invite a second user.
  2. PATCH challengerUserId to their UUID.
  3. Require them for approve SoD.

## #13 — RACI on every use case

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** appliedAI 2025: fragmented legal/eng/risk ownership.
- **API:** `raci JSON on use cases`
- **UI:** Seeded RACI / PATCH
- **Steps to use:**
  1. Seed defaults (includes RACI).
  2. PATCH raci accountable/responsible/consulted/informed.
  3. Export evidence.

## #14 — Role-gated kill / resume

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Anyone could 'pause' in a wiki; nobody with authority in the tool.
- **API:** `POST .../kill|resume requireRoles`
- **UI:** Kill / Resume buttons
- **Steps to use:**
  1. Login as risk_officer or tenant_admin.
  2. Kill a use case.
  3. Confirm assist 403.
  4. Resume.

## #15 — Separation of duties on approve

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Owners self-approved AI go-lives.
- **API:** `POST .../approve + approvals decide`
- **UI:** Approve (SoD)
- **Steps to use:**
  1. User A requests approval.
  2. User B (not owner) clicks Approve (SoD).
  3. Owner attempting self-approve gets sod_violation.

## #16 — Audit trail of governance actions

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't prove who killed or approved what.
- **API:** `writeAudit on gov actions`
- **UI:** Admin audit / API audit
- **Steps to use:**
  1. Perform kill/approve/seed.
  2. Query audit logs for ai_governance.* actions.

## #17 — Suite entitlements (Finance vs AI Gov)

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Bought one bloated suite; needed modular AI-only.
- **API:** `requireSuite(ai_governance)`
- **UI:** Sidebar AI Governance
- **Steps to use:**
  1. Ensure tenant settings suites.ai_governance=true.
  2. Open /app/ai-governance/.
  3. Finance packs remain separately entitled.

## #18 — Compliance / auditor roles

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Auditors lacked read/approve paths in AI tools.
- **API:** `roles compliance_officer, auditor`
- **UI:** Users invite + roles
- **Steps to use:**
  1. Invite user with compliance_officer or auditor.
  2. They can approve use cases / view evidence.

## #19 — Human oversight level required

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** High-risk systems ran with 'advisory' oversight only.
- **API:** `humanOversight field`
- **UI:** Use-case field
- **Steps to use:**
  1. Set humanOversight=required on high-tier uses.
  2. Keep decisionBinding=false.

## #20 — Multi-user invite for dual control demos

- **Category:** Ownership
- **Status:** Built ✅
- **Market struggle (last year):** Single-admin tenants couldn't prove SoD.
- **API:** `POST /api/v1/users/invite`
- **UI:** Admin → invite
- **Steps to use:**
  1. Invite second email.
  2. Login as second user.
  3. Decide pending AI use-case approval.

## #21 — EU-aligned risk tiers

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Everything labelled 'medium' with no AI Act tiers.
- **API:** `riskTier minimal|limited|high|prohibited`
- **UI:** Risk tier selector
- **Steps to use:**
  1. Set riskTier=high for AML/credit.
  2. Confirm high draft blocks assist until approved.

## #22 — Annex III category coding

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't map systems to Annex III for high-risk duties.
- **API:** `annexIiiCategory`
- **UI:** Shown on register cards
- **Steps to use:**
  1. Seed Finance packs (auto Annex III hints).
  2. PATCH annexIiiCategory as needed.
  3. Export evidence.

## #23 — DPIA status tracking

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** DPIAs lived in SharePoint disconnected from runtime.
- **API:** `dpiaStatus / dpiaCompletedAt`
- **UI:** DPIA status on cards
- **Steps to use:**
  1. PATCH dpiaStatus=in_progress then completed.
  2. Keep high-risk uses from prod until completed organizationally.

## #24 — High-tier must be approved before assist

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** High-risk copilots went live in draft.
- **API:** `gateAssistUseCase`
- **UI:** Assist 403 until approved
- **Steps to use:**
  1. Seed high-tier draft.
  2. Run AML assist → blocked.
  3. Approve via SoD → assist works.

## #25 — Prohibited tier blocked at create

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Teams registered prohibited uses as 'experiments'.
- **API:** `POST /use-cases validation`
- **UI:** Register validation
- **Steps to use:**
  1. Try create with riskTier=prohibited.
  2. API returns validation error.

## #26 — Decision-binding forced false

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Auto credit/claims/SAR experiments escaped controls.
- **API:** `decisionBinding=false hard rail`
- **UI:** Policy rails
- **Steps to use:**
  1. PATCH decisionBinding true → rejected.
  2. Confirm noAutoSar / noAutoCredit / noAutoClaims.

## #27 — Policy rails (dual control, prompt hash)

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Policy PDFs not enforced in product.
- **API:** `PATCH /api/v1/ai-governance/policy`
- **UI:** Policy rails checkboxes
- **Steps to use:**
  1. Toggle dualControlRequiredForHighRisk.
  2. Confirm suggestionOnly cannot be disabled.

## #28 — Multi-regime control mapping

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** NIST-aligned still failed EU tech docs (Govtelligence).
- **API:** `POST /controls/seed + GET /controls`
- **UI:** Seed multi-regime controls
- **Steps to use:**
  1. Click Seed multi-regime controls.
  2. Review EU_AI_Act / NIST / ISO / SR_11-7 rows.

## #29 — Control evidence path links

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Mappings existed without evidence pointers.
- **API:** `evidencePath on mappings`
- **UI:** Controls list
- **Steps to use:**
  1. Seed controls.
  2. Note evidencePath → /export.
  3. Download evidence pack.

## #30 — Guide for every control

- **Category:** Risk
- **Status:** Built ✅
- **Market struggle (last year):** Users had features but no how-to after incidents (Deloitte citation failure).
- **API:** `GET /api/v1/ai-governance/guides/:id`
- **UI:** docs/AI_GOVERNANCE_TOP_100.md
- **Steps to use:**
  1. Open docs/AI_GOVERNANCE_TOP_100.md in repo.
  2. Or GET /guides/1 … /guides/100.
  3. Follow steps for that control.

## #31 — Kill switch (hard stop)

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Policy 'pause' without runtime stop.
- **API:** `POST /use-cases/:id/kill`
- **UI:** Kill button
- **Steps to use:**
  1. Enter kill reason.
  2. Click Kill.
  3. Run assist → 403 use_case_killed.

## #32 — Pause status

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Needed non-kill temporary stop after incidents.
- **API:** `status=paused + incident auto-pause`
- **UI:** Open incident on use case
- **Steps to use:**
  1. Open high-severity incident linked to use case.
  2. Confirm status paused.
  3. Assist blocked.

## #33 — Resume with audit

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Silent re-enable after kill.
- **API:** `POST /use-cases/:id/resume`
- **UI:** Resume
- **Steps to use:**
  1. Click Resume on killed/paused case.
  2. Audit shows resume.
  3. Assist allowed if approved.

## #34 — Provider allowlist gateway

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Ungoverned egress to public LLMs.
- **API:** `allowedProviders gate`
- **UI:** PATCH allowedProviders
- **Steps to use:**
  1. Set allowedProviders=['playbook'] only.
  2. Assist falls back / blocks openai.
  3. Add openai when DPA ready.

## #35 — Residency region pin

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** EU banks blocked US-region GenAI endpoints.
- **API:** `residencyRegion vs AWS_REGION`
- **UI:** region on cards
- **Steps to use:**
  1. Set residencyRegion to deploy region.
  2. Mismatch → residency_violation on assist.

## #36 — Token budget FinOps gate

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Copilot/API spend exploded (Skyhigh: traffic 3600×).
- **API:** `monthlyTokenBudget / tokensUsedMonth`
- **UI:** tokens used/budget on cards
- **Steps to use:**
  1. Set low monthlyTokenBudget.
  2. Run assists until 403 token_budget_exceeded.

## #37 — Prompt-injection block

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** OWASP LLM Top 10 jailbreaks in enterprise bots.
- **API:** `scanPromptInjection in pipeline`
- **UI:** Assist with malicious evidence
- **Steps to use:**
  1. Add evidence text: 'ignore previous instructions'.
  2. Run assist → 403 prompt_injection_blocked.

## #38 — PII redaction before LLM

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** OVIC ChatGPT child-protection PII disclosure; Harmonic: 8.5% prompts sensitive.
- **API:** `redactPii in pipeline`
- **UI:** Assist steps pii_redaction
- **Steps to use:**
  1. Put email/SSN-like strings in evidence.
  2. Run assist.
  3. Confirm redacted summary + security check logged.

## #39 — Optional LLM gateway with fallback

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Hard dependency on OpenAI caused outages / policy fights.
- **API:** `enrichNarrativeWithLlm`
- **UI:** Assist without OPENAI_API_KEY
- **Steps to use:**
  1. Unset key → playbook retained.
  2. Set key → enrichment with disclosure.

## #40 — Suggestion-only narrative disclosure

- **Category:** Runtime
- **Status:** Built ✅
- **Market struggle (last year):** Deloitte AU: AI use undisclosed until errors found.
- **API:** `finalizeAssistPipeline disclosure`
- **UI:** Narrative footer disclosure
- **Steps to use:**
  1. Run any assist.
  2. See disclosure line on narrativeDraft.
  3. Export includes governance disclosure.

## #41 — Request AI use-case approval

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Go-lives without dual control.
- **API:** `POST /use-cases/:id/request-approval`
- **UI:** Request approval
- **Steps to use:**
  1. Click Request approval.
  2. Status → pending_approval.
  3. Second user decides.

## #42 — Approvals inbox decide

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Approvals in email with no system of record.
- **API:** `POST /api/v1/approvals/:id/decide`
- **UI:** /app approvals
- **Steps to use:**
  1. Open pending approvals.
  2. Approve/reject as non-requester.
  3. Use case status updates.

## #43 — SAR dual-control (no auto-file)

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Fear of AI auto-filing SARs.
- **API:** `POST /aml/.../request-sar-approval`
- **UI:** AML case SAR approval
- **Steps to use:**
  1. Run assist / write narrative.
  2. Request SAR approval.
  3. Second user decides — FinPilot never transmits.

## #44 — Credit/claims pack dual-control

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Credit memo AI treated as binding underwriting.
- **API:** `investigation-pack request-approval`
- **UI:** Credit/Claims case approval
- **Steps to use:**
  1. Open credit/claims case.
  2. Run assist.
  3. Request approval — SoD enforced.

## #45 — Level-2 for high-risk approvals

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** High-risk used same single click as low-risk.
- **API:** `approval level=2 for high`
- **UI:** Request approval payload
- **Steps to use:**
  1. High-tier use case request-approval.
  2. Inspect approval.level=2.

## #46 — Pending approvals KPI

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Ops couldn't see backlog of AI/SoD items.
- **API:** `GET /api/v1/approvals?status=pending`
- **UI:** Overview KPIs
- **Steps to use:**
  1. Request an approval.
  2. See pending count on overview/approvals.

## #47 — Rejection returns use case to draft

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Rejected items stayed 'approved' in shadow trackers.
- **API:** `approvals decide → draft`
- **UI:** Reject approval
- **Steps to use:**
  1. Reject AI use-case approval.
  2. Confirm use case status draft.

## #48 — Hard rails: no auto credit decision

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Underwriting copilots silently auto-decided.
- **API:** `policy noAutoCreditDecision`
- **UI:** Policy rails
- **Steps to use:**
  1. Confirm control true.
  2. Cannot enable auto credit via policy.

## #49 — Hard rails: no auto claims settlement

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Claims GenAI pushed settlement without humans.
- **API:** `policy noAutoClaimsSettlement`
- **UI:** Policy rails
- **Steps to use:**
  1. Confirm control true on AI Governance.

## #50 — Hard rails: no auto SAR

- **Category:** Approvals
- **Status:** Built ✅
- **Market struggle (last year):** Regulators reject automated SAR filing narratives.
- **API:** `noAutoSar hard rail`
- **UI:** Controls
- **Steps to use:**
  1. Confirm noAutoSar true and immutable.

## #51 — AuthN on all AI gov APIs

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** Optum SOP chatbot exposed without password on public IP.
- **API:** `requireAuth middleware`
- **UI:** Login required
- **Steps to use:**
  1. Call /use-cases without Bearer → 401.
  2. Login and retry.

## #52 — MFA for users

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** AI admin accounts without MFA after GenAI expansion.
- **API:** `MFA enroll/verify routes`
- **UI:** User security MFA
- **Steps to use:**
  1. Enable MFA in account security.
  2. Login requires TOTP.

## #53 — OIDC SSO option

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** Personal ChatGPT accounts bypassed SSO (Netskope).
- **API:** `oidcConfigured control`
- **UI:** Controls oidcConfigured
- **Steps to use:**
  1. Configure OIDC env.
  2. See oidcConfigured=true on inventory.

## #54 — SCIM user provisioning

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** Joiners/leavers not removed from AI tools.
- **API:** `/scim/v2/Users`
- **UI:** SCIM docs / IdP
- **Steps to use:**
  1. Configure SCIM token.
  2. Provision user via SCIM.
  3. Deprovision on leave.

## #55 — Security check ledger

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** No record of blocked prompts / redactions.
- **API:** `ai_security_checks inserts`
- **UI:** Via assist + DB/export lineage
- **Steps to use:**
  1. Trigger PII or injection.
  2. Checks persisted for exam.

## #56 — RAG document ACL

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** RAG bots leaked docs across roles (claims SOP exposure risk).
- **API:** `GET/POST /rag + filterRagByAcl`
- **UI:** API /rag
- **Steps to use:**
  1. POST doc with allowedRoles=['risk_officer'].
  2. Login as other role → not visible.
  3. Risk officer sees it.

## #57 — Classification on RAG docs

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** Internal SOPs treated as public in demos.
- **API:** `classification field`
- **UI:** POST /rag
- **Steps to use:**
  1. Set classification=confidential.
  2. Limit allowedUserIds.
  3. Verify ACL filter.

## #58 — Tenant isolation on all gov tables

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** Multi-tenant AI demos leaked across customers.
- **API:** `tenantId filters everywhere`
- **UI:** N/A (platform)
- **Steps to use:**
  1. Use two tenants.
  2. Confirm registers do not cross-read.

## #59 — Known AI domain denylist library

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** DeepSeek & new apps appeared faster than CASB lists.
- **API:** `matchShadowDomain list`
- **UI:** Domain scan
- **Steps to use:**
  1. Scan deepseek / chatgpt / copilot domains.
  2. Confirm detections.

## #60 — Incident-triggered containment

- **Category:** Security
- **Status:** Built ✅
- **Market struggle (last year):** IR runbooks ignored AI kill switches.
- **API:** `POST /incidents high → pause`
- **UI:** Open incident
- **Steps to use:**
  1. Open high incident with useCaseId.
  2. Use case auto-paused.
  3. Assist blocked.

## #61 — Dataset registry

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** No license attestation for training/fine-tune data.
- **API:** `POST/GET /datasets`
- **UI:** API datasets
- **Steps to use:**
  1. POST dataset with licenseAttestation.
  2. Missing attestation → 400.
  3. List datasets.

## #62 — Lawful basis capture

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** GDPR basis missing for GenAI processing.
- **API:** `lawfulBasis on datasets`
- **UI:** POST /datasets
- **Steps to use:**
  1. Set lawfulBasis=legitimate_interests or consent.
  2. Link useCaseId.

## #63 — PII flag on datasets

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** Teams denied PII in corpora incorrectly.
- **API:** `containsPii`
- **UI:** POST /datasets
- **Steps to use:**
  1. Set containsPii=true for sensitive sets.
  2. Tie to high-tier use case.

## #64 — Lineage events input→model→output

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** Art. 10/12 lineage gaps on unstructured assists.
- **API:** `GET /lineage`
- **UI:** After assist
- **Steps to use:**
  1. Run assist.
  2. GET /lineage?useCaseId=…
  3. See input/model/output stages.

## #65 — Evidence citations on cases

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** AI narratives without source citations (Deloitte footnotes).
- **API:** `case evidence + assist citations`
- **UI:** AML evidence + assist
- **Steps to use:**
  1. Add evidence with citation.
  2. Run assist.
  3. Review citations in output.

## #66 — Retention days per use case

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** No retention SLA for AI logs.
- **API:** `retentionDays`
- **UI:** PATCH use case / cards
- **Steps to use:**
  1. PATCH retentionDays=365.
  2. Export notes retention in governance extras.

## #67 — Vendor DPA status

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** <10% enterprises had AI data-protection controls (Skyhigh).
- **API:** `POST/GET /vendors dpaStatus`
- **UI:** Add OpenAI vendor record
- **Steps to use:**
  1. Click Add OpenAI vendor record.
  2. Confirm dpaStatus=executed.
  3. Update subprocessors.

## #68 — Subprocessor listing

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** Hidden AI subprocessors in SaaS.
- **API:** `subprocessors[]`
- **UI:** Vendor records
- **Steps to use:**
  1. Create vendor with subprocessors array.
  2. Export / list vendors.

## #69 — Vendor questionnaire store

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** TPRM questionnaires in email only.
- **API:** `questionnaire JSON`
- **UI:** Vendor create
- **Steps to use:**
  1. POST questionnaire {encryption, soc2}.
  2. Retrieve via GET /vendors.

## #70 — Vendor data residency field

- **Category:** Data
- **Status:** Built ✅
- **Market struggle (last year):** Residency unclear for Copilot/ChatGPT enterprise.
- **API:** `dataResidency on vendors`
- **UI:** Vendor records
- **Steps to use:**
  1. Set dataResidency.
  2. Align with use-case residencyRegion.

## #71 — Hallucination risk scoring

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Overconfident GenAI in regulated reports.
- **API:** `scoreHallucinationRisk`
- **UI:** Assist governance.hallucination
- **Steps to use:**
  1. Run assist.
  2. Inspect hallucination.risk/flags in response.

## #72 — Mandatory AI disclosure text

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** AI use hidden until failure (Deloitte AU).
- **API:** `disclosureRequired + disclosure string`
- **UI:** Narrative disclosure line
- **Steps to use:**
  1. Ensure disclosureRequired true.
  2. Run assist → disclosure appended.

## #73 — Drift / post-market snapshots

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Art. 72 / SR 11-7 monitoring absent for GenAI.
- **API:** `POST/GET /drift`
- **UI:** API drift
- **Steps to use:**
  1. POST metricKey, baseline, observed, threshold.
  2. status=drift when exceeded.
  3. List snapshots.

## #74 — Fairness / bias test records

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Fair-lending exams found no GenAI bias tests.
- **API:** `POST/GET /fairness`
- **UI:** API fairness
- **Steps to use:**
  1. POST testName, result pass/fail, metrics.
  2. Attach useCaseId.
  3. List tests.

## #75 — Explainability via hypotheses

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Black-box lending explanations rejected.
- **API:** `assist hypotheses + checks`
- **UI:** AML assist output
- **Steps to use:**
  1. Run AML assist.
  2. Review hypotheses and recommendedChecks.

## #76 — Playbook problems linkage

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** AI advice not tied to firm playbooks.
- **API:** `playbookProblems on assist`
- **UI:** Case after assist
- **Steps to use:**
  1. Run assist.
  2. See playbookProblemIds on case.

## #77 — Model version registry

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't answer which model was live.
- **API:** `POST/GET /models`
- **UI:** API models
- **Steps to use:**
  1. POST provider/modelId/versionLabel stage=dev.
  2. List models.

## #78 — Promote model requires change ticket

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Prod promotes without MRM ticket.
- **API:** `POST /models/:id/promote`
- **UI:** API promote
- **Steps to use:**
  1. Create model without changeTicket → promote fails.
  2. Set changeTicket → promote to prod.

## #79 — Prompt hash on every run

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't reconstruct prompt versions in exams.
- **API:** `promptHash in agent_runs`
- **UI:** Agent run ledger
- **Steps to use:**
  1. Run assist.
  2. See hash on run / export.

## #80 — Agent run ledger

- **Category:** Quality
- **Status:** Built ✅
- **Market struggle (last year):** No reconstructable run history for GenAI.
- **API:** `GET /runs + inventory usage`
- **UI:** Agent run ledger
- **Steps to use:**
  1. Run assists.
  2. Open ledger on AI Governance.
  3. Export JSON/HTML.

## #81 — Vendor risk rating

- **Category:** Vendor
- **Status:** Built ✅
- **Market struggle (last year):** All AI vendors treated equal.
- **API:** `riskRating on vendors`
- **UI:** Vendor list
- **Steps to use:**
  1. Create vendor riskRating=high.
  2. Prioritize DPA for high.

## #82 — Link vendor to use case

- **Category:** Vendor
- **Status:** Built ✅
- **Market struggle (last year):** Vendor inventories disconnected from use cases.
- **API:** `linkedUseCaseId`
- **UI:** POST /vendors
- **Steps to use:**
  1. POST linkedUseCaseId.
  2. Trace vendor → use case.

## #83 — Sanctioned provider list per use case

- **Category:** Vendor
- **Status:** Built ✅
- **Market struggle (last year):** Sanctioned lists existed but not enforced at runtime.
- **API:** `allowedProviders`
- **UI:** PATCH use case
- **Steps to use:**
  1. Allow only playbook.
  2. Confirm openai blocked/fallback.

## #84 — OpenAI optional enrichment documented

- **Category:** Vendor
- **Status:** Built ✅
- **Market struggle (last year):** Hidden LLM calls without inventory.
- **API:** `inventory models openai entry`
- **UI:** Model inventory
- **Steps to use:**
  1. View inventory openai enabled flag.
  2. Runs show modelProvider.

## #85 — Playbook-first architecture

- **Category:** Vendor
- **Status:** Built ✅
- **Market struggle (last year):** 100% LLM dependency caused quality & leak risk.
- **API:** `playbook default provider`
- **UI:** Assist without key
- **Steps to use:**
  1. Run assist without API key.
  2. modelProvider=playbook.

## #86 — AI incident open + regulator draft

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** No AI-specific IR; generic cyber tickets only.
- **API:** `POST /incidents`
- **UI:** Open incident
- **Steps to use:**
  1. Click Open incident on a use case.
  2. Read regulatorReportDraft.
  3. Close when done.

## #87 — Close incident

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Incidents never formally closed.
- **API:** `POST /incidents/:id/close`
- **UI:** API close
- **Steps to use:**
  1. POST close.
  2. status=closed, closedAt set.

## #88 — Containment action checklist

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Containment not recorded.
- **API:** `containmentActions[]`
- **UI:** Incident create
- **Steps to use:**
  1. Include containmentActions kill_switch, notify_risk.
  2. Review on incident list.

## #89 — Evidence export JSON

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Exam packs assembled manually for weeks.
- **API:** `GET /export?format=json`
- **UI:** Export evidence JSON
- **Steps to use:**
  1. Click Export evidence JSON.
  2. Verify register + runs + policy.

## #90 — Evidence export HTML/print

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Auditors needed printable packs.
- **API:** `GET /export?format=html`
- **UI:** Export evidence PDF/print
- **Steps to use:**
  1. Click Export evidence PDF/print.
  2. Print / Save as PDF.

## #91 — Self-heal migrations for AI tables

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Prod drift broke AI features after deploys.
- **API:** `repairAiGovComplete on migrate`
- **UI:** N/A (platform)
- **Steps to use:**
  1. Deploy API.
  2. Cold start runs migrations 0005/0006 repair.
  3. Coverage API works.

## #92 — Ingest hooks for external events

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't pipe SIEM/AI alerts into governance.
- **API:** `/api/v1/ingest`
- **UI:** Ingest API
- **Steps to use:**
  1. POST authorized ingest payload.
  2. Use to trigger operational follow-up.

## #93 — Findings fan-out to AI Gov module

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Scanner/AI risks not visible in AI module.
- **API:** `findings module ai_gov`
- **UI:** Scans → AI Gov findings
- **Steps to use:**
  1. Run URL scan.
  2. Open AI Governance related findings if present.

## #94 — Usage metering on inventory

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** No visibility into agent-run volume.
- **API:** `inventory.usage.agentRuns`
- **UI:** Agent runs count
- **Steps to use:**
  1. Run assists.
  2. See total on AI Governance.

## #95 — Per-use-case token counters

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** FinOps couldn't charge back AI spend.
- **API:** `tokensUsedMonth`
- **UI:** tokens on cards
- **Steps to use:**
  1. Run assists.
  2. Watch tokensUsedMonth increase.

## #96 — Acceptable-use via policy + disclosure

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** No AUP for GenAI (CSO/Netskope guidance).
- **API:** `policy + disclosureRequired`
- **UI:** Policy rails + disclosure
- **Steps to use:**
  1. Keep disclosureRequired true.
  2. Train staff using this README.
  3. Enforce via redaction + shadow scan.

## #97 — Employee dual-control readiness

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Couldn't demo SoD to examiners quickly.
- **API:** `users invite + approvals`
- **UI:** Admin invite
- **Steps to use:**
  1. Invite second user.
  2. Walk kill/approve/assist demo in <15 min.

## #98 — HTML evidence includes register kill reasons

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Kill history missing from packs.
- **API:** `export HTML register table`
- **UI:** Export HTML
- **Steps to use:**
  1. Kill a use case with reason.
  2. Export HTML — kill reason column filled.

## #99 — End-to-end FS assist governance

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Governance not connected to real AML/credit/claims work.
- **API:** `AML/credit/claims assist pipeline`
- **UI:** Workbench cases → Assist
- **Steps to use:**
  1. Approve aml_investigation.
  2. Open AML case → Assist.
  3. See governance stamp, disclosure, lineage.

## #100 — Single README user guide for all 100

- **Category:** Ops
- **Status:** Built ✅
- **Market struggle (last year):** Features shipped without operator manuals after 2024–25 incidents.
- **API:** `docs/AI_GOVERNANCE_TOP_100.md`
- **UI:** Repo README guide
- **Steps to use:**
  1. Open docs/AI_GOVERNANCE_TOP_100.md.
  2. Jump to any #1–#100.
  3. Follow Steps to use.
  4. Confirm Status: Built.

---

## Honesty note

Built means FinPilot ships an enforceable product surface (API +/or UI + runtime gate and/or evidence) for each struggle — not that every control replaces a full CASB, MRM suite, or EU AI Act consultancy engagement. Use this guide for pilots and exams; deepen integrations (enterprise DLP/CASB) as needed.
