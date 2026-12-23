/**
 * Which profile facts are still missing. Agent 1 must report these as
 * "missing information" rather than filling them with assumptions.
 */
const REQUIRED_FACTS: Array<[key: string, label: string]> = [
  ["description", "Description"],
  ["businessPurpose", "Business purpose"],
  ["ownerUserId", "Owner"],
  ["department", "Department"],
  ["modelProvider", "Model provider"],
  ["modelVersion", "Model version"],
  ["deploymentType", "Deployment type"],
  ["dataSources", "Data sources"],
  ["personalDataUsage", "Personal data usage"],
  ["userGroups", "User groups"],
  ["geographies", "Geographic deployment"],
  ["businessImpact", "Business impact"],
  ["humanOversight", "Human oversight arrangements"],
];

export function missingInformation(system: Record<string, unknown>): string[] {
  return REQUIRED_FACTS.filter(([key]) => {
    const value = system[key];
    if (value === null || value === undefined || value === "" || value === "unknown") return true;
    return Array.isArray(value) && value.length === 0;
  }).map(([, label]) => label);
}
