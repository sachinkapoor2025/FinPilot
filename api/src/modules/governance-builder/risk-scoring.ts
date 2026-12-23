/** Deterministic risk scoring. No model is involved. */
import { z } from "zod";

export const EFFECTIVENESS = ["none", "weak", "partial", "strong"] as const;
export type Effectiveness = (typeof EFFECTIVENESS)[number];

/** Levels start at these inherent/residual scores (1-25); reductions are whole percentages. */
export const scoringConfigSchema = z
  .strictObject({
    mediumFrom: z.number().int().min(2).max(25),
    highFrom: z.number().int().min(2).max(25),
    criticalFrom: z.number().int().min(2).max(25),
    weakReductionPct: z.number().int().min(0).max(90),
    partialReductionPct: z.number().int().min(0).max(90),
    strongReductionPct: z.number().int().min(0).max(90),
  })
  .refine((c) => c.mediumFrom < c.highFrom && c.highFrom < c.criticalFrom, "Level thresholds must increase")
  .refine(
    (c) => c.weakReductionPct <= c.partialReductionPct && c.partialReductionPct <= c.strongReductionPct,
    "Stronger controls cannot reduce risk less",
  );

export type ScoringConfig = z.infer<typeof scoringConfigSchema>;

export const DEFAULT_SCORING: ScoringConfig = {
  mediumFrom: 5,
  highFrom: 10,
  criticalFrom: 17,
  weakReductionPct: 20,
  partialReductionPct: 40,
  strongReductionPct: 60,
};

export function level(score: number, c: ScoringConfig) {
  if (score >= c.criticalFrom) return "critical";
  if (score >= c.highFrom) return "high";
  if (score >= c.mediumFrom) return "medium";
  return "low";
}

export function scoreRisk(
  input: { likelihood: number; impact: number; controlEffectiveness: string },
  c: ScoringConfig,
) {
  const inherent = input.likelihood * input.impact;
  const pct =
    { none: 0, weak: c.weakReductionPct, partial: c.partialReductionPct, strong: c.strongReductionPct }[
      input.controlEffectiveness as Effectiveness
    ] ?? 0;
  const residual = Math.max(1, Math.ceil((inherent * (100 - pct)) / 100));
  return { inherent, inherentLevel: level(inherent, c), residual, residualLevel: level(residual, c) };
}
