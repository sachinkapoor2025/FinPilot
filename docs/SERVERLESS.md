# Serverless cost posture

FinPilot AWS footprint is intentionally serverless:

| Service | Role | Idle cost posture |
|---|---|---|
| Lambda (API + migrate + health) | Compute | Pay per invoke |
| API Gateway HTTP | Edge API | Pay per request |
| S3 + CloudFront | Web | Storage + transfer |
| Aurora Serverless v2 (optional) | Postgres | Min ACU 0; storage billed |
| Neon (optional external) | Postgres | Free tier / usage |

**No NAT Gateway** (~$32/mo avoided). API Lambda runs **outside VPC** so URL scanners have internet egress. Aurora (if provisioned) is publicly reachable with SSL; tighten with CloudFormation parameter `DbAllowedCidr` or GitHub Actions variable `DB_ALLOWED_CIDR`.
