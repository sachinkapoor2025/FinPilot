# Database costing (usage-oriented)

## Goal
Pay mainly when the database is used — avoid always-on instance fees and avoid **NAT Gateway** (~$32/month fixed).

## Options

| Option | Idle compute | Fixed fees | Notes |
|---|---|---|---|
| **Neon Free / Launch** | Scales to $0 | $0 on Free | Best for true usage-only. Set GitHub `DATABASE_URL`. |
| **Aurora Serverless v2 (this stack)** | Scales to **0 ACU** when idle | **Storage** ~$0.10/GB-month + light I/O | AWS-native; no NAT in our template |
| RDS `db.t4g.micro` | Always on | ~$15–25/mo | **Not** usage-only — avoided |
| Aurora + NAT Gateway | — | +~$32/mo NAT | **Not used** — breaks usage-only goal |

## CloudFormation flag

`ProvisionServerlessDatabase=true` creates Aurora PostgreSQL Serverless v2:

- `MinCapacity: 0` (scale to zero)
- `MaxCapacity: 1` (cost cap)
- Private VPC, **no NAT / no IGW**
- Connection URL stored in Secrets Manager; Lambda reads it
- First request after idle may be slow (cold start)

`ProvisionServerlessDatabase=false` (default if you prefer Neon): pass `DatabaseUrl` from GitHub secret `DATABASE_URL`.

## Recommendation
- Lowest bill / simplest: **Neon Free** + `DATABASE_URL` secret  
- AWS-only: enable `ProvisionServerlessDatabase=true` and accept small storage charges when data exists
