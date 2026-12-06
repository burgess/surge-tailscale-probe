# Surge Tailscale Probe

[简体中文](README_CN.md) · [MIT License](LICENSE)

A Tailscale peer connectivity diagnostic tool for Surge. Inspect P2P direct paths, DERP relays and latency, and attempt path discovery on demand. No Tailscale API token, additional server or manually entered policy name is required.

Unlike a device availability dashboard, this project focuses on the paths between the local Surge engine and its visible peers rather than cloud device-management data.

## Panel previews

| Peer connection status | Peer probe failure | Policy query failure |
| :---: | :---: | :---: |
| <img src="docs/peer-status.svg" width="300" alt="Peer connection status"> | <img src="docs/probe-failure.svg" width="300" alt="Peer probe failure"> | <img src="docs/query-failure.svg" width="300" alt="Policy query failure"> |

## Usage

- Open the panel: read the current connection state without probing.
- Manual refresh: attempt peer connections and read the paths again.
- Expired or unknown paths do not mean a peer cannot connect directly.

## Features

- Discover Tailscale policies automatically and group visible peers by policy, without manual configuration.
- Show peer name, IP address, connection path, latency and last activity.
- Distinguish IPv4 / IPv6 direct paths, DERP relays (region and flag), Peer Relay, expired paths and offline peers.
- Attempt active probing on manual refresh; show a concise failure notice only when a request fails and no valid path is reported.
- Fixed nine-dot icon and consistent layout, without statistics, stored history or scheduled background probing.

## Installation

Import this remote module in Surge's module settings and enable it:

**GitHub Raw (recommended during development):**

```
https://raw.githubusercontent.com/burgess/surge-tailscale-probe/main/TailscaleProbe.sgmodule
```

During development, the module and script use GitHub Raw to reduce CDN caching delays. GitHub Raw and Surge may still cache resources; refresh external resources after updates.

**Fastly CDN (alternative):**

```
https://fastly.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

**Alternative URL (install only one):**

```
https://cdn.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

Open the policy selection information panel. Keep Surge running. A recent Surge version with MCP and information panel support (and applicable feature entitlement) is required. The module enables `http-api-mcp = true` itself. Do not expose the management API to untrusted networks; this module does not configure an external listener.

## How it works

The script discovers policies via the local HTTP API and calls the local MCP tool `get_proxy_runtime_status`. It uses the reported peer connection type rather than assuming a connected DERP means traffic is relayed.

Manual button refresh (when Surge reports the trigger as `button`) attempts an HTTP HEAD request through the corresponding policy to TCP port 80 of up to five visible online peers per policy, within a bounded probing window, then reads a fresh status snapshot. No redirects or request body are used. A failed HTTP request does not establish that a peer is unreachable or cannot connect directly. A reported path may predate the probe; this is not equivalent to native per-peer Tailscale ping. No permanent direct-connectability conclusion is made.

## Panel behavior

Opening the panel reads the current state (`update-interval=1`); manual refresh attempts connections before reading it again. Both use the same compact layout. A failed request with no valid path is labeled as a probe failure on that peer. No historical results or probe statistics are stored or displayed. The main icon remains fixed.

## Validation and limitations

Local MCP retrieval, automatic policy discovery, module installation and peer status display have been tested on Surge iOS. Manual refresh and path changes have been observed on Surge iOS; the compact v0.2.8 panel and IPv4 direct path display have also been verified on-device. Probing reliability across different nodes remains unverified. Peer Relay naming is not implemented; macOS and other clients are unverified. Only peers visible to Surge are listed. Panel data is text, not a live dashboard. The script uses Chinese panel labels for now.

The runtime query is local; manual probing sends traffic to your own visible peers. Installing the remote module downloads its script from GitHub. No telemetry is implemented. The module enables a powerful management API, so review the code and disable the module when not needed.

## License

MIT. Independent project, not affiliated with Surge or Tailscale.
