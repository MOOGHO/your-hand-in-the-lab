# The cloud server

One small ECS in Cairo, one public address, one private OBS bucket. About 7.34 USD per month before traffic
(list prices read on 30 December 2026: ECS `t7.large.1` 2.94, disk of 40 GB 4.40).

**Status: written from the documentation of provider 1.103.0, not yet applied on a real account.**
The files are parsed by `npm test`, and the server is tested in the same "behind a proxy" mode, but the first real
`terraform apply` may still need a correction.

```sh
cd infra
export HW_ACCESS_KEY=... HW_SECRET_KEY=...
terraform init
terraform plan -var key_pair=my-key -var admin_cidr=203.0.113.7/32 -var backup_bucket=my-unique-name
```

Then deploy the code, set the MaaS key and check:

```sh
S=../.codeartsdoer/skills/huawei-deploy-lab/scripts
$S/deploy.sh root@ADDRESS
$S/set-key.sh root@ADDRESS      # asks for the MaaS key and the teacher PIN, sends them by SSH only
node $S/check.mjs https://A-B-C-D.sslip.io
```

## A network of schools: RDS for MySQL

One school does not need it: SQLite holds the classes and the results. It would multiply the bill by 4.4 to 8.4. For a network of schools, one setting turns it on, and the same code uses it:

| | One school | `managed_data=true` |
| --- | --- | --- |
| Classes and results | SQLite file, copied to OBS | RDS for MySQL 8.0, 7 days of automatic backups |
| USD per month, Cairo | 7.34 | 61.31 |
| USD per month, Johannesburg | 7.90 | 40.86 |

The second column counts the smallest MySQL of the region and an ECS with 4 GB. It also costs during the holidays.

```sh
export TF_VAR_data_password=...   # 16 to 32 letters, digits, - and _
terraform plan -var managed_data=true -var flavor=t7.large.2 ...
$S/set-data.sh root@ADDRESS       # sends the address to the server by SSH only
```

Terraform writes this password in its state file: keep the state private. The classes already saved in SQLite are not copied.
`tests/cloud-data.test.js` compares MySQL with SQLite when `TEST_DATABASE_URL` gives it a real server.

## What we did not take, and why

| Service | Reason |
| --- | --- |
| TURN server | When two devices cannot talk directly, the poses already go through this server by WebSocket. |
| Load balancer | One server. |
