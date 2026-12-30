---
name: huawei-deploy-lab
description: Deploy, check, update or remove the "Your Hand in the Lab" server on Huawei Cloud. Use when the user asks to put the lab online, to deploy on ECS, to add RDS for MySQL or DCS for Redis, to estimate its monthly cost, to change its MaaS key, or to destroy the server.
---

# Deploy the lab on Huawei Cloud

The Terraform files are in `infra/` at the root of the repository. The scripts of this skill are in `scripts/`.

## Rules

1. Read `references/costs.md` and tell the user the monthly cost before any change. Say that the prices are list prices with a date.
2. Show the full `terraform plan`. Wait for a clear "yes" before `terraform apply` and before `terraform destroy`. An older "yes" does not count.
3. Never write a key in a file, in a command line, in the chat or in Terraform. `HW_ACCESS_KEY` and `HW_SECRET_KEY` come from the environment. The MaaS key goes through `scripts/set-key.sh`, which asks for it without showing it.
4. Never commit `*.tfstate`, `*.tfvars` or `.env`.
5. Never open port 22 to everybody.

## Steps

1. `scripts/preflight.sh`: tools, environment, clean repository, tests.
2. In `infra/`: `terraform init`, then `terraform plan -out plan.bin` with `key_pair`, `admin_cidr` and `backup_bucket`.
3. Show the plan and the cost. Wait for the "yes". Then `terraform apply plan.bin`.
4. Wait for the first start: `ssh root@ADDRESS cloud-init status --wait`.
5. `scripts/deploy.sh root@ADDRESS` sends the committed code and starts the service.
6. `scripts/set-key.sh root@ADDRESS` when a MaaS key exists. Without it the lab runs with recorded answers.
7. Only for a network of schools: plan again with `managed_data=true`, show the new price, wait for a new "yes", then `scripts/set-data.sh root@ADDRESS`. The server moves from SQLite and memory to RDS and Redis. Never propose it for one school.
8. `node scripts/check.mjs https://NAME`: health, headers, room, WebSocket relay and its delay.
9. Give the user the address and the result of the check, including what failed.

## When something fails

- `t7` out of stock: list the flavors of the region, propose the nearest one with its price, ask again.
- No certificate: ports 80 and 443 must be open. Let's Encrypt gives 5 identical certificates per 7 days: do not delete the data folder of Caddy.
- MaaS answers 401 or 403: the account may be a personal one. MaaS asks for an enterprise account.
- MaaS answers 404 on the model: models are retired. Set `MAAS_MODEL` to one that the console lists.

## Credit

For general Terraform on Huawei Cloud, see the official skill `huawei-cloud-terraform-generator` (github.com/huaweicloud/huaweicloud-skills). This one only knows this project.
