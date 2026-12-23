import { z } from "zod";

export const ORG_SIZES = ["1-49", "50-249", "250-999", "1000-4999", "5000+"] as const;
export const LIFECYCLE_STATUSES = [
  "planned",
  "development",
  "testing",
  "production",
  "suspended",
  "retired",
] as const;
export const PERSONAL_DATA_USAGE = ["unknown", "none", "personal", "special_category"] as const;
export const BUSINESS_IMPACT = ["unknown", "low", "medium", "high", "critical"] as const;
export const DEPLOYMENT_TYPES = [
  "unknown",
  "saas",
  "cloud_hosted",
  "on_premises",
  "embedded_vendor",
  "api_integration",
] as const;

const text = (max: number) => z.string().trim().max(max).nullable().optional();
const list = z.array(z.string().trim().min(1).max(200)).max(50).optional();

// No .default() here: these schemas are reused for partial updates, where a
// default would silently overwrite a stored value. Defaults live in the database.
export const orgProfileSchema = z
  .object({
    industry: text(120),
    sizeBand: z.enum(ORG_SIZES).nullable().optional(),
    operatingRegions: list,
    jurisdictions: list,
    description: text(4000),
  })
  .strict();

export const aiSystemCreateSchema = z
  .object({
    name: z.string().trim().min(2).max(200),
    description: text(4000),
    businessPurpose: text(4000),
    ownerUserId: z.uuid().nullable().optional(),
    department: text(200),
    modelProvider: text(120),
    modelName: text(200),
    modelVersion: text(120),
    deploymentType: z.enum(DEPLOYMENT_TYPES).optional(),
    dataSources: list,
    personalDataUsage: z.enum(PERSONAL_DATA_USAGE).optional(),
    personalDataDetails: text(4000),
    externalIntegrations: list,
    userGroups: list,
    geographies: list,
    businessImpact: z.enum(BUSINESS_IMPACT).optional(),
    humanOversight: text(4000),
    lifecycleStatus: z.enum(LIFECYCLE_STATUSES).optional(),
    useCaseId: z.uuid().nullable().optional(),
  })
  .strict();

export const aiSystemUpdateSchema = aiSystemCreateSchema.partial();

export const adoptionSchema = z.strictObject({
  applicabilityNote: z.string().trim().max(2000).nullish(),
});

export const listQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
  lifecycleStatus: z.enum(LIFECYCLE_STATUSES).optional(),
});

export type OrgProfileInput = z.infer<typeof orgProfileSchema>;
export type AiSystemCreate = z.infer<typeof aiSystemCreateSchema>;
export type AiSystemUpdate = z.infer<typeof aiSystemUpdateSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
