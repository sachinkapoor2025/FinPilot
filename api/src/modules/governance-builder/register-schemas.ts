/** Validation for risks, policies, controls and evidence. No defaults: partial() would keep them. */
import { z } from "zod";
import { EFFECTIVENESS } from "./risk-scoring.js";

export const RISK_CATEGORIES = [
  "privacy", "security", "bias", "transparency", "human_oversight",
  "reliability", "accountability", "third_party", "data_governance", "operational",
] as const;
export const RISK_STATUSES = ["open", "mitigating", "accepted", "closed"] as const;
export const CONTROL_STATUSES = [
  "not_started", "in_progress", "implemented", "needs_improvement", "not_applicable",
] as const;
export const EVIDENCE_STATUSES = ["submitted", "accepted", "rejected"] as const;
export const POLICY_TYPES = [
  "acceptable_use", "data_governance", "privacy", "human_oversight",
  "incident_management", "security", "model_management", "third_party_risk",
] as const;
export const SECTION_KEYS = [
  "purpose", "scope", "definitions", "responsibilities", "requirements", "procedures", "evidenceRequirements",
] as const;

const longText = z.string().trim().max(5000).nullable();
const date = z.iso.date().nullable();
const ids = z.array(z.uuid()).max(100);
const score = z.number().int().min(1).max(5);

export const riskCreateSchema = z.strictObject({
  aiSystemId: z.uuid(),
  category: z.enum(RISK_CATEGORIES),
  description: z.string().trim().min(5).max(5000),
  likelihood: score,
  impact: score,
  controlEffectiveness: z.enum(EFFECTIVENESS).optional(),
  existingControls: longText.optional(),
  controlIds: ids.optional(),
  ownerUserId: z.uuid().nullable().optional(),
  mitigation: longText.optional(),
  status: z.enum(RISK_STATUSES).optional(),
});
export const riskUpdateSchema = riskCreateSchema.partial();

export const controlCreateSchema = z.strictObject({
  name: z.string().trim().min(2).max(200),
  description: longText.optional(),
  objective: longText.optional(),
  mappings: z.array(z.strictObject({ frameworkId: z.string().max(96), ref: z.string().max(64) })).max(100).optional(),
  aiSystemIds: ids.optional(),
  status: z.enum(CONTROL_STATUSES).optional(),
  ownerUserId: z.uuid().nullable().optional(),
  evidenceRequirements: z.array(z.string().trim().min(1).max(500)).max(50).optional(),
  testingProcedure: longText.optional(),
  lastReviewedOn: date.optional(),
  nextReviewOn: date.optional(),
});
export const controlUpdateSchema = controlCreateSchema.partial();

export const policyCreateSchema = z.strictObject({ type: z.enum(POLICY_TYPES) });
const section = z.string().trim().max(20000);
export const policyUpdateSchema = z.strictObject({
  title: z.string().trim().min(2).max(200).optional(),
  sections: z.strictObject(Object.fromEntries(SECTION_KEYS.map((k) => [k, section.optional()]))).optional(),
  reviewFrequency: z.string().trim().min(1).max(64).optional(),
  ownerUserId: z.uuid().nullable().optional(),
});

export const evidenceCreateSchema = z.strictObject({
  title: z.string().trim().min(2).max(200),
  description: longText.optional(),
  evidenceDate: date.optional(),
  controlIds: ids.optional(),
  ownerUserId: z.uuid().nullable().optional(),
});
export const evidenceUpdateSchema = evidenceCreateSchema.partial().extend({
  status: z.enum(EVIDENCE_STATUSES).optional(),
});

export type RiskCreate = z.infer<typeof riskCreateSchema>;
export type RiskUpdate = z.infer<typeof riskUpdateSchema>;
export type ControlCreate = z.infer<typeof controlCreateSchema>;
export type ControlUpdate = z.infer<typeof controlUpdateSchema>;
export type PolicyType = (typeof POLICY_TYPES)[number];
export type PolicyUpdate = z.infer<typeof policyUpdateSchema>;
export type EvidenceCreate = z.infer<typeof evidenceCreateSchema>;
export type EvidenceUpdate = z.infer<typeof evidenceUpdateSchema>;
