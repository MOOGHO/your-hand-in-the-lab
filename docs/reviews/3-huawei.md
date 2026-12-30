# Review 3: Huawei Cloud, cost, reproducibility (30 December 2026)

`S` = `https://support.huaweicloud.com/intl/en-us`. `CALC` = public data behind Huawei's price calculator (list prices). `TF` = provider docs, `github.com/huaweicloud/terraform-provider-huaweicloud`.

## Flaws

| # | Severity | What breaks | Evidence | Exact fix |
| --- | --- | --- | --- | --- |
| 1 | **Fatal** | An individual (student) account cannot use MaaS, so no AI. | "Available only to enterprise accounts" [read: S/maas_faq/maas_faq_0014.html] | The university opens an **enterprise** account and gives the team an IAM user and an API key. Never declare a false company. Decide by 10 January. |
| 2 | **Fatal** | The jury has no key. Sheet reading has no fallback, and Ollama needs a big download. | Stack file: not reproducible = disqualified. | `AI_MODE=replay` by default: real MaaS answers saved with date and model id, labelled "recorded" on screen. Also `live` and `ollama`. |
| 3 | **Serious** | A phone on `http://192.168.x.x` gets no motion sensor. | Secure context needed [read: MDN, deviceorientation event] | Phone simulator on `http://localhost`; hosted HTTPS address for real phones. |
| 4 | **Serious** | GLM 5.3 always thinks (default effort `max`), so the prepared sentence will probably win [assumed, not timed]. | [read: S/model-list-maas/model_list_0001.html] | DeepSeek V4.1 Flash, thinking off, for all three tasks. |
| 5 | **Serious** | Model ids die: DeepSeek-V4.1-Flash `20260910` was retired on 30 November. | [read: S/bulletin-maas/bulletin-maas-0002.html] | Id in an environment variable; default `1214`, then `1017`; check at startup with `GET /v2/models`. |
| 6 | **Serious** | WebSocket fallback costs about one round trip to the server. Far regions are not playable. | Measured TCP connect from the team PC: Dublin 85-91 ms, Cairo 108-110, Istanbul 110-112, Johannesburg 215-254, Hong Kong 228-235. | Server in Cairo; only AI calls go to Hong Kong. Or run the server on the classroom PC. |
| 7 | **Serious** | RDS and Redis are over-engineering: one Node process holds the sockets. Full bill is 4.5 to 10.6 times the cheap one. | Prices below. | SQLite on the ECS, rooms in memory, backup to OBS. RDS and DCS behind `managed_data = false`. Honest reason: RDS for many schools and recovery; Redis only with two server processes. |
| 8 | Minor | An official Terraform skill exists (`huawei-cloud-terraform-generator`, MIT). | [read: github.com/huaweicloud/huaweicloud-skills] | Credit it; do not claim novelty. |
| 9 | Minor | `1214` is written in capitals on the OpenAI page, lowercase elsewhere. That page documents no `response_format`. | [read: S/model-call-maas/model-call-021.html] | Try lowercase first. Validate the JSON in code. |
| 10 | Minor | Sheet photos leave the country. | Not stored, not used for training [read: S/security-compliance-maas/security_0004.html] | Say so on screen; ask to hide names. |

## Facts to use

**MaaS**, CN-Hong Kong only [read: model-call-021, model-call-011, model_list_0001]

- Base URL: `https://api-ap-southeast-1.modelarts-maas.com/openai/v1` (reachable: 400 `ModelArts.81002` without a key).
- Header: `Authorization: Bearer <MaaS API key>`.
- Vision and text: `deepseek-v4.1-flash-1214`, `deepseek-v4.1-flash-1017`. Text only: `glm-5.3`.
- Limits: 100 requests, 2,000,000 tokens per minute.
- Images: JPEG, PNG, GIF, WebP; 8,192 px; Base64 request up to 48 MiB.
- USD per million tokens [read: S/price-maas/price-maas-0002.html]: DeepSeek 0.3 in, 1.2 out (half off-peak); GLM 1.4 in, 4.4 out.

```bash
# Text, thinking off
curl https://api-ap-southeast-1.modelarts-maas.com/openai/v1/chat/completions \
  -H "Authorization: Bearer $MAAS_API_KEY" -H "Content-Type: application/json" \
  -d '{"model":"deepseek-v4.1-flash-1214","reasoning_effort":"none","max_tokens":120,
       "messages":[{"role":"user","content":"Explain in one sentence: ..."}]}'
```

```json
{"model":"deepseek-v4.1-flash-1214","reasoning_effort":"none","messages":[{"role":"user","content":[
  {"type":"image_url","image_url":{"url":"data:image/jpeg;base64,<BASE64>"}},
  {"type":"text","text":"Return only JSON: volumes, concentrations, units exactly as printed."}]}]}
```

**Regions**: Cairo `af-north-1`, Johannesburg `af-south-1`, Istanbul `tr-west-1`, Hong Kong `ap-southeast-1`, Dublin `eu-west-101`.

**USD per month** [read: CALC], without traffic (0.153 USD/GB in Hong Kong):

| | Cairo | Johannesburg | Hong Kong |
| --- | --- | --- | --- |
| ECS `t7.large.1` (2 vCPU, 2 GB) | 2.94 | 2.94 | 2.94 |
| ECS `t7.large.2` (2 vCPU, 4 GB) | 5.06 | 5.06 | 5.06 |
| System disk 40 GB GPSSD | 4.40 | 4.96 | 5.00 |
| Smallest single MySQL | 42.65 | 21.60 | 16.00 |
| Database disk 40 GB (minimum) | 9.20 | 9.24 | 8.56 |
| Smallest single Redis | 16.48 (1 GB) | 0.91 (128 MB) | 0.90 (128 MB) |
| **Full** (`t7.large.2`) | **77.79** | **41.77** | **35.52** |
| **Cheap** (`t7.large.1`, disk) | **7.34** | **7.90** | **7.94** |

**CodeArts Agent**: any Huawei Cloud account; free package at first sign-in, 5 million tokens per month [read: S/price-codeartsagent/codeartsagent_billing_0005.html and quick-start PDF].

**HTTPS**: Caddy, `<ip-with-dashes>.sslip.io`, Let's Encrypt [read: sslip.io]. Only 5 identical certificates per 7 days: keep Caddy's data folder. No ELB.

**Terraform** v1.103.0, required arguments [read: TF]. Not run.

```hcl
terraform { required_providers { huaweicloud = { source = "huaweicloud/huaweicloud", version = "1.103.0" } } }
provider "huaweicloud" { region = "af-north-1" } # HW_ACCESS_KEY, HW_SECRET_KEY from the environment

# huaweicloud_vpc                     name, cidr
# huaweicloud_vpc_subnet              name, cidr, gateway_ip, vpc_id
# huaweicloud_networking_secgroup     name
# huaweicloud_networking_secgroup_rule  security_group_id, direction, ethertype (+ protocol, ports, remote_ip_prefix)
# huaweicloud_compute_instance        name, flavor_id, network { uuid } (+ image_id, security_group_ids, key_pair,
#                                     system_disk_type, system_disk_size, user_data)
# huaweicloud_vpc_eip                 publicip { type = "5_bgp" }, bandwidth { share_type = "PER", name, size, charge_mode = "traffic" }
# huaweicloud_compute_eip_associate   instance_id, public_ip
# huaweicloud_obs_bucket              bucket (+ acl = "private")
# optional, count = var.managed_data ? 1 : 0
# huaweicloud_rds_instance            name, flavor, vpc_id, subnet_id, security_group_id, availability_zone = [..],
#                                     db { type = "MySQL", version = "8.0", password }, volume { type = "CLOUDSSD", size = 40 }
# huaweicloud_dcs_instance            name, engine = "Redis", engine_version = "6.0", capacity, flavor, vpc_id, subnet_id,
#                                     availability_zones = [..], password (+ whitelists { group_name, ip_address })
```

Inbound: 443 and 80 from anywhere, 22 from your address, 3306 and 6379 from the subnet. Data channels need no server port. Never commit the Terraform state: it holds passwords.

**Jury, ten minutes, no account**: Node 24 and lockfile; `npm ci && npm start`; localhost with simulator, SQLite, replay; `npm test`; `npm run measure` against committed results; backup video.

**Agent skill** [format read: S/usermanual-codeartsagent/codeartsagent_ug_0024.html]: `.codeartsdoer/skills/huawei-deploy-lab/` with `SKILL.md` (`name` equal to the folder, `description` with triggers), `scripts/` (preflight, plan, health check, destroy), `references/` (regions, flavors, dated prices), `assets/` (Terraform). Rules: check stock, show the cost, wait for a yes before `apply` or `destroy`, keys from the environment only.

## What I could not verify

- Flaw 1 in the console: another FAQ page (`maas_faq_0012`) mentions "individual users" of MaaS.
- Enterprise real-name authentication for text models (written only for the video model).
- Sign-up from Morocco, card, competition vouchers.
- Stock of `t7`; traffic prices in Africa.
- Latency from sub-Saharan Africa; the PC is assumed to be in Morocco.
- MaaS speed and quality on French or Arabic sheets.
- Dublin with an international account.
