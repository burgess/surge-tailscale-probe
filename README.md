# Surge Tailscale Probe

[简体中文](README_CN.md) · [MIT License](LICENSE)

<img src="docs/peer-status.svg" width="340" alt="Tailscale peer status panel preview">

## Features

A Tailscale connectivity diagnostic panel for Surge. No API token, additional server or manually entered policy name required.

- Automatically discover Tailscale policies and group visible peers by policy.
- Display peer name, IP, connection path, latency and last activity.
- Show IPv4 / IPv6 direct paths, DERP region and flag, Peer Relay, expired paths, offline and unconfirmed states.
- Read current status when opened; attempt active probing on manual refresh, with concise per-peer failure notices.
- Local status queries, no stored history, statistics or scheduled background probing.

## Module URL

```
https://fastly.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

Import and enable the module in Surge, then open the information panel on the policy selection page. Requires a Surge version and feature entitlement supporting MCP and information panels. MCP is enabled by the module automatically.

> Notes: Manual refresh uses HTTP HEAD to attempt path discovery for eligible online IPv4 / IPv6 peers in batches, with up to five concurrent peers across policies and a bounded total runtime. IPv6 is tried if an IPv4 request fails and an eligible IPv6 address is available. Polling ends early when all attempted peers have valid direct paths. Online peers not attempted due to time limits or unavailable addresses are marked as not probed. Request failure does not prove direct connectivity is impossible. Peer Relay server names are not yet available. Basic functionality has been verified on Surge iOS; v0.3.1 includes mocked regression tests (`node --test tests/probe.test.js`), not end-to-end network tests; other platforms and probing reliability across different peers remain unverified. Do not expose the MCP management interface to untrusted networks.

## License

MIT. Independent project, not affiliated with Surge or Tailscale.
