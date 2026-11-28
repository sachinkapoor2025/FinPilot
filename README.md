# FinPilot AI

Governed multi-agent platform for financial services — **cloud SaaS and on-premises**.

This repo contains the product blueprint plus a serverless AWS preview site.

## Repo layout

| Path | Purpose |
|---|---|
| `docs/`, `architecture/`, `agents/`, `gtm/` | Product blueprint |
| `web/` | Next.js static marketing + blueprint site |
| `infra/cloudformation.yml` | S3 + CloudFront + API Gateway + Lambda |
| `.github/workflows/deploy.yml` | CI/CD deploy to AWS |
| `lambda/health/` | Health Lambda source (also inlined in CFN) |

## GitHub Actions secrets (required)

Add these under **Settings → Secrets and variables → Actions**:

| Name | Value |
|---|---|
| `AWS_ACCESS_KEY_ID` | IAM user access key |
| `AWS_SECRET_ACCESS_KEY` | IAM user secret |

Optional repository variable:

| Name | Default |
|---|---|
| `AWS_REGION` | `ap-south-1` (Mumbai) |

### IAM permissions for the deploy user

Enough rights to create/update the FinPilot stack: CloudFormation, S3, CloudFront, Lambda, API Gateway, and IAM role create/pass for the health function — or use `AdministratorAccess` for the first deploy.

## Deploy

1. Add the AWS secrets above  
2. Push to `main` (or **Actions → Deploy FinPilot to AWS → Run workflow**)

The workflow will:

1. Build `web/` (`output: "export"` → `web/out`)
2. Deploy/update CloudFormation stack `finpilot-prod`
3. Sync static files to S3
4. Invalidate CloudFront

Website + Health API URLs appear in the workflow summary.

## Local

```bash
cd web
npm ci
npm run dev
```

## Locked product decisions

1. Customers: all financial services companies  
2. Product: complete FinPilot AI platform  
3. Deployment: SaaS **and** on-premises / air-gap  
