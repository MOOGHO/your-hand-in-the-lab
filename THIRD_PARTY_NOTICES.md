# Third-party software

| Package | Version | License | Used for |
| --- | --- | --- | --- |
| three.js, github.com/mrdoob/three.js | 0.188.0 | MIT | 3D drawing of the bench. The only library sent to the browser. |
| ws, github.com/websockets/ws | 8.23.4 | MIT | WebSocket on the server |
| qrcode, github.com/soldair/node-qrcode | 1.5.4 | MIT | QR code on the screen |
| selfsigned, github.com/jfromaniello/selfsigned | 5.5.0 | MIT | HTTPS certificate of the classroom PC |
| mysql2, github.com/sidorares/node-mysql2 | 3.27.0 | MIT | Option for many schools: RDS for MySQL |
| redis, github.com/redis/node-redis | 6.4.0 | MIT | Option for many schools: DCS for Redis |
| @cdktf/hcl2json, github.com/hashicorp/terraform-cdk | 0.21.0 | MPL-2.0 | Tests only: reads the Terraform files |

The full texts are in `node_modules/<package>/LICENSE` after `npm ci`.

Data: `measure/real-hands.json` comes from "WISDM Smartphone and Smartwatch Activity and Biometrics Dataset", Gary Weiss, 2019, UCI Machine Learning Repository, https://doi.org/10.24432/C5HK59, licence [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We changed it: one minute of five activities for each person, watch only, turned into speeds of the forearm. The program is `measure/real-hands-extract.js`.

The aiming filter in `shared/gesture.js` follows the published method "1 Euro Filter" (Casiez, Roussel and Vogel, CHI 2012). The code is ours.

Models called over the network are not part of this repository: DeepSeek V4.1 Flash on Huawei Cloud MaaS, and Qwen 3.5 9B through Ollama during development. The answers in `server/recorded.json` come from Qwen 3.5 9B.
