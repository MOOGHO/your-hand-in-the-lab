# Review 1: WebRTC and network

Paper review: no phone or network was tested. `[read: n]` = page n below, opened with a reading tool that summarises (12 and 13: full text). `[assumed]` = my knowledge, to be tested.

## Flaws

| # | Severity | What breaks, and when | Evidence | Fix |
| --- | --- | --- | --- | --- |
| 1 | Fatal | Jury runs the code on a laptop. Phone opens `http://192.168.x.x`: no sensors. With a self-signed certificate, Safari's default WebSocket refuses WSS. | [read: 1, 2] | Cloud mode: real domain and certificate. Local mode: `npm start` makes a certificate with the LAN IP; signalling also works by HTTPS `fetch` polling. Promise only Android locally until an iPhone passes. |
| 2 | Fatal | Server only in the cloud, Internet drops: no page, no pairing, no fallback. | [assumed], from the design | Same Node server on the teacher's PC, with the PC's hotspot. Engine, mistake rules and prepared sentences run in the screen browser. |
| 3 | Serious | Phone locks while pouring: last tilt stays, liquid keeps flowing, student is blamed for a false mistake. | Events stop when page is hidden [read: 1] | No new pose for 250 ms: flow = 0, hand frozen, engine paused, nothing logged. |
| 4 | Serious | Cloud page: Chrome asks permission for local WebRTC. If refused, no direct link. | Microsoft: from Chrome 146 [read: 12]. No Google confirmation found. | Never depend on the direct link. Managed PCs: policy `LocalNetworkAccessAllowedForUrls`. |
| 5 | Serious | The 4 s wait is lost in each blocked school, and does not cover a drop during a lab: consent expires only after 30 s. | [read: 3, 4] | Start on WebSocket at once. Move to WebRTC after `open` and one ping reply. Go back after 300 ms of silence. Same packet and `seq` on both. |
| 6 | Serious | Without camera permission, only `.local` candidates. If multicast is filtered, direct link fails. | [read: 5, 6] | Local mode: server replaces `.local` by the sender's LAN IP. Managed PCs: policy `WebRtcLocalIpsAllowedUrls` [read: 13]. |
| 7 | Serious | Client isolation blocks phone to PC. STUN cannot repair it. | [read: 7]; STUN [assumed] | Relay is mandatory: WebSocket first. Add coturn (UDP 3478, TLS 443, short-lived credentials) only if test 1 shows jerks. |
| 8 | Serious | Grab and pose use two channels, with no common order. A late release leaves the glass stuck. | Separate streams [read: 8] | Put `buttons` and `grabCount` in every pose. |
| 9 | Serious | WebSocket on weak Internet: one lost TCP packet blocks later poses, then old ones arrive in a burst. | [assumed] | 30 Hz, `setNoDelay(true)`, phone and server keep only the newest pose when `bufferedAmount > 0`. |
| 10 | Serious | After background, a new WebSocket can hang in Safari 26.3 until reload. | Open bug, seen with `ws://` [read: 9] | Wake lock on first tap, again on `visibilitychange`. On return: new socket, 3 s limit, then reload. Token in `sessionStorage` gives back the same hand. |
| 11 | Serious | Wi-Fi without Internet: Android may prefer mobile data, so the Wi-Fi address is not offered. | Default route [read: 10]; Android [assumed] | Join page: "stay connected", mobile data off. |
| 12 | Minor | `maxRetransmits` with `maxPacketLifeTime` throws. Old poses still queue locally. | [read: 11]; queue [assumed] | Code below. |
| 13 | Minor | A 6-character code can be guessed. | [assumed] | 128-bit secret in the QR after `#`, rate limit, 4 phones maximum. |

```js
pc.createDataChannel('pose', { ordered: false, maxRetransmits: 0 });
if (dc.bufferedAmount === 0) dc.send(latestPose);  // phone, 60 Hz timer
if (((seq - last) << 16 >> 16) > 0) apply(pose);   // screen, uint16 seq
// local server; open the screen by LAN IP, not localhost
cand = cand.replace(/ \S+\.local /, ` ${lanIpOf(sender)} `);
```

## What I could not break

- Unordered, zero retransmission: a UDP-like service [read: 8].
- Four phones: about 50 kbit/s each at 60 Hz with a 20-byte pose (calculated).
- A direct link already open should survive an Internet cut [assumed].

## Three tests

1. **Networks.** Android and iPhone on normal Wi-Fi, isolated Wi-Fi, phone hotspot, PC hotspot, UDP blocked. Record join time, path (`getStats()`), longest gap between poses.
2. **Cuts while pouring.** Lock phone, change tab, cut Internet, cut Wi-Fi. Pass: flow stops within 300 ms, no false mistake, same hand back within 5 s.
3. **Honest latency.** Screen echoes `seq` after drawing; phone measures the round trip with its own clock. Publish p50 and p95 per path. Half of it is only an estimate. True delay: film phone and screen together at 240 images per second and count images.

## Pages

1. https://www.w3.org/TR/orientation-event/
2. https://cockpit-project.org/running/safari
3. https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/iceConnectionState
4. https://www.rfc-editor.org/rfc/rfc7675.txt
5. https://groups.google.com/g/discuss-webrtc/c/6stQXi72BEU
6. https://datatracker.ietf.org/doc/html/draft-ietf-mmusic-mdns-ice-candidates
7. https://documentation.meraki.com/MR/Firewall_and_Traffic_Shaping/Wireless_Client_Isolation
8. https://www.rfc-editor.org/rfc/rfc8831.txt
9. https://bugs.webkit.org/show_bug.cgi?id=308073
10. https://www.rfc-editor.org/rfc/rfc8828.txt
11. https://developer.mozilla.org/en-US/docs/Web/API/RTCPeerConnection/createDataChannel
12. https://learn.microsoft.com/en-us/ecdn/how-to/configure-local-network-access-policy
13. https://learn.microsoft.com/en-us/ecdn/how-to/disable-mdns
