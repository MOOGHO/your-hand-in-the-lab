# Costs

List prices read on 30 December 2026 in the public data of the price calculator, in USD per month, without traffic.

| | Cairo `af-north-1` | Johannesburg `af-south-1` | Hong Kong `ap-southeast-1` |
| --- | --- | --- | --- |
| ECS `t7.large.1`, 2 vCPU, 2 GB | 2.94 | 2.94 | 2.94 |
| System disk 40 GB, GPSSD | 4.40 | 4.96 | 5.00 |
| **Total, one school** | **7.34** | **7.90** | **7.94** |

With `managed_data=true`, for a network of schools:

| | Cairo | Johannesburg | Hong Kong |
| --- | --- | --- | --- |
| ECS `t7.large.2`, 2 vCPU, 4 GB | 5.06 | 5.06 | 5.06 |
| System disk 40 GB, GPSSD | 4.40 | 4.96 | 5.00 |
| Smallest single MySQL | 42.65 | 21.60 | 16.00 |
| Its disk, 40 GB | 9.20 | 9.24 | 8.56 |
| Smallest single Redis | 16.48 (1 GB) | 0.91 (128 MB) | 0.90 (128 MB) |
| **Total, many schools** | **77.79** | **41.77** | **35.52** |

Delay measured from Morocco the same day: Dublin 85 to 91 ms, Cairo 108 to 110 ms, Istanbul 110 to 112 ms, Johannesburg 215 to 254 ms, Hong Kong 228 to 235 ms. We have no measure from other countries.

MaaS exists only in Hong Kong. DeepSeek V4.1 Flash: 0.3 USD per million tokens read, 1.2 USD per million tokens written. The cost of one lab is in `measure/results/cost.json`.

Not known: prices of traffic in Africa, stock of `t7` in each region.
