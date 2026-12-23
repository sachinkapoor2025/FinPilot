/** FinPilot starter text for draft policies. Not framework text and not legal advice. */
import type { PolicyType } from "./register-schemas.js";

type Template = { title: string; purpose: string; requirements: string[]; procedures: string[]; evidence: string[] };

export const POLICY_TEMPLATES: Record<PolicyType, Template> = {
  acceptable_use: {
    title: "AI Acceptable Use Policy",
    purpose: "Set out how staff may and may not use AI tools and systems.",
    requirements: ["Use only AI systems recorded in the inventory.", "Do not enter confidential or personal data into unapproved tools.", "Check AI output before relying on it."],
    procedures: ["Request a new AI tool through the system owner.", "Report suspected misuse as an incident."],
    evidence: ["Approved tool list", "Staff acknowledgement records"],
  },
  data_governance: {
    title: "AI Data Governance Policy",
    purpose: "Control the data used to build, test and run AI systems.",
    requirements: ["Record the source and permitted use of every dataset.", "Check data quality and representativeness before use.", "Restrict who can change training and retrieval data."],
    procedures: ["Review data sources when a system or its purpose changes."],
    evidence: ["Data source register", "Data quality check results"],
  },
  privacy: {
    title: "AI Privacy Policy",
    purpose: "Protect personal data processed by AI systems.",
    requirements: ["Identify the personal data each system processes and why.", "Minimise personal data in prompts, training data and logs.", "Assess privacy impact before processing sensitive data."],
    procedures: ["Run a privacy assessment before release.", "Handle data subject requests through the privacy owner."],
    evidence: ["Privacy assessments", "Retention settings"],
  },
  human_oversight: {
    title: "Human Oversight Policy",
    purpose: "Ensure people can understand, challenge and override AI output.",
    requirements: ["Name who reviews output for each higher-impact system.", "Require human approval for consequential decisions.", "Provide a way to stop or override the system."],
    procedures: ["Record overrides and review them on a schedule."],
    evidence: ["Oversight role assignments", "Override logs"],
  },
  incident_management: {
    title: "AI Incident Management Policy",
    purpose: "Detect, respond to and learn from AI incidents.",
    requirements: ["Report suspected AI incidents promptly.", "Assign severity and an owner to each incident.", "Notify affected parties where the law requires it."],
    procedures: ["Contain, investigate, fix, then review the incident."],
    evidence: ["Incident register", "Post-incident reviews"],
  },
  security: {
    title: "AI Security Policy",
    purpose: "Protect AI systems against misuse and attack.",
    requirements: ["Treat model input and retrieved content as untrusted.", "Give AI tools only the permissions they need.", "Test security before release and after major change."],
    procedures: ["Track security findings to closure."],
    evidence: ["Security test reports", "Access reviews"],
  },
  model_management: {
    title: "Model Management Policy",
    purpose: "Control how models are selected, evaluated, changed and retired.",
    requirements: ["Record provider, model and version for each system.", "Evaluate models before release and after version changes.", "Keep a rollback or retirement plan."],
    procedures: ["Approve model changes before deployment."],
    evidence: ["Evaluation results", "Change approvals"],
  },
  third_party_risk: {
    title: "Third-Party AI Risk Policy",
    purpose: "Manage risk from AI vendors, models, data and services.",
    requirements: ["Assess vendors before use.", "Cover data use, incident notice and change notice in contracts.", "Reassess critical vendors on a schedule."],
    procedures: ["Keep an exit plan for critical vendors."],
    evidence: ["Vendor assessments", "Contract clauses"],
  },
};

const bullets = (items: string[]) => items.map((i) => `- ${i}`).join("\n");

export function draftPolicy(type: PolicyType, organisation: string) {
  const t = POLICY_TEMPLATES[type];
  return {
    title: t.title,
    sections: {
      purpose: t.purpose,
      scope: `All AI systems that ${organisation} builds, buys or uses, and everyone who works with them.`,
      definitions: "AI system: software that uses a model to produce predictions, content, recommendations or decisions.\nOwner: the person accountable for a system or control.",
      responsibilities: "- Leadership approves this policy.\n- The Governance Manager maintains it.\n- System owners apply it and keep evidence.\n- Staff report concerns and incidents.",
      requirements: bullets(t.requirements),
      procedures: bullets(t.procedures),
      evidenceRequirements: bullets(t.evidence),
    },
  };
}
