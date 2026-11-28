export type BlueprintDoc = {
  slug: string;
  title: string;
  summary: string;
  sections: { heading: string; body: string }[];
};

export const blueprintDocs: BlueprintDoc[] = [
  {
    slug: "prd",
    title: "Product requirements",
    summary:
      "FinPilot is a governed multi-agent OS for financial services — cloud SaaS and on-premises.",
    sections: [
      {
        heading: "Vision",
        body: "Reduce cost-to-serve and cycle time while increasing control through auditability, policy enforcement, and human approvals.",
      },
      {
        heading: "Customers",
        body: "Banks, insurers, asset/wealth managers, capital markets, payments/fintech, and FS BPOs. Buyers: CRO/COO, CCO, CIO/CTO.",
      },
      {
        heading: "MVP success",
        body: "AML pack end-to-end, SSO + RBAC + audit, document + REST/SFTP connectors, approval before writeback, SaaS tenant and Helm deploy.",
      },
      {
        heading: "Non-goals (v1)",
        body: "No core banking replacement, no fully autonomous credit decisioning, no consumer retail app, no training foundation models from scratch.",
      },
    ],
  },
  {
    slug: "features",
    title: "Feature breakdown",
    summary: "Modules spanning workbench, agent studio, connectors, knowledge, governance, and dual deploy.",
    sections: [
      {
        heading: "MVP cut",
        body: "FinPilot Core + AML Investigation Pack: tenancy, SSO/RBAC, case workbench, agent runtime, RAG, approvals, S3/SFTP/REST connectors, Helm + SaaS profiles.",
      },
      {
        heading: "GA packs",
        body: "Credit memo assist, claims/FNOL, reconciliations, dual-control, SCIM, Salesforce/ServiceNow, Slack/Teams.",
      },
      {
        heading: "Later",
        body: "Marketplace packs, mainframe/MQ adapters, multi-region SaaS, white-label OEM.",
      },
    ],
  },
  {
    slug: "architecture",
    title: "System architecture",
    summary: "One codebase, saas and onprem profiles, control plane vs data plane, policy + approval around side effects.",
    sections: [
      {
        heading: "Services",
        body: "Workbench BFF/UI, admin API, agent orchestrator, tool workers, ingestion, approval, audit, eval, LLM gateway, knowledge/RAG.",
      },
      {
        heading: "Cloud",
        body: "API Gateway/WAF, Kubernetes or managed compute, Postgres, object storage, Redis, queue, vector store, KMS/vault, OpenTelemetry.",
      },
      {
        heading: "On-prem",
        body: "Helm release, customer IdP/Postgres/MinIO/LLM, optional air-gap with signed image bundle and offline license.",
      },
    ],
  },
  {
    slug: "database",
    title: "Database design",
    summary: "PostgreSQL primary store, S3-compatible blobs, pgvector for MVP embeddings.",
    sections: [
      {
        heading: "Core entities",
        body: "organizations, workspaces, memberships, cases, case_documents, agents/agent_versions, agent_runs/steps, approvals, corpora/chunks, connectors, audit_log.",
      },
      {
        heading: "Tenancy",
        body: "All business tables carry org_id. On-prem single-tenant still keeps org_id for OEM/BPO multi-org installs.",
      },
      {
        heading: "Audit",
        body: "Append-only audit_log with hash chaining, partitioned by month, retention typically ≥ 7 years configurable.",
      },
    ],
  },
  {
    slug: "agents",
    title: "AI agent design",
    summary: "Supervised digital workers with versioned instructions, allowlisted tools, and approval escalations.",
    sections: [
      {
        heading: "Platform agents",
        body: "Intake, Document, Research, Drafting, QA, and Orchestrator (COO) agents available to all customers.",
      },
      {
        heading: "AML pack (MVP)",
        body: "KYC Gatherer, Transaction Pattern Analyst, Adverse Media Assistant, SAR Narrative Drafter (never auto-file).",
      },
      {
        heading: "Guardrails",
        body: "Tool allowlists, output filters, citation requirements, spend limits, kill switches, eval gates before promotion.",
      },
    ],
  },
  {
    slug: "milestones",
    title: "Development milestones",
    summary: "Phased delivery from foundation through GA and ecosystem scale.",
    sections: [
      {
        heading: "M0–M2 (weeks 0–16)",
        body: "Foundation, case workbench + runtime MVP, then approvals/policy/connectors.",
      },
      {
        heading: "M3–M4 (weeks 14–24)",
        body: "AML investigation pack for design partners; dual-deploy hardening and air-gap.",
      },
      {
        heading: "M5–M6",
        body: "GA with second pack + enterprise admin; then marketplace, multi-region, more vertical packs.",
      },
    ],
  },
  {
    slug: "gtm",
    title: "Go-to-market",
    summary: "Land with AML pilots across FS ICP; expand packs; dual-deploy for regulated buyers.",
    sections: [
      {
        heading: "Positioning",
        body: "Governed AI workbench for FS — not a generic chatbot and not a single-point AML vendor.",
      },
      {
        heading: "Packaging",
        body: "Pilot → Platform → Enterprise; platform fee + consumption; on-prem higher platform fee with customer infra/LLM.",
      },
      {
        heading: "Motion",
        body: "Workshop → time-boxed pilot → paid conversion → pack expand; SI and cloud marketplace for large deals.",
      },
    ],
  },
];

export function getBlueprint(slug: string) {
  return blueprintDocs.find((d) => d.slug === slug);
}
