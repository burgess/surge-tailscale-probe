# Surge Tailscale Probe

[简体中文](README_CN.md) · [MIT License](LICENSE)

A Tailscale peer connectivity diagnostic tool for Surge. Inspect P2P direct paths, DERP relays and latency, and attempt path discovery on demand. No Tailscale API token, additional server or manually entered policy name is required.

Unlike a device availability dashboard, this project focuses on the paths between the local Surge engine and its visible peers rather than cloud device-management data.

## Usage

- Ordinary refresh: read the current connection state without probing.
- Manual refresh: attempt peer connections and read the paths again (pending on-device validation).
- Expired or unknown paths do not mean a peer cannot connect directly.

## Features

- Discover Tailscale proxy policies automatically and display visible peers for each policy.
- Show online/offline state, IPv4/IPv6 direct paths, DERP region, RTT, expired paths and recent activity.
- Display the local node and home DERP region.
- Passive refresh by default; manual refresh attempts to trigger path discovery.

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

## Probe results

Each peer has its own outcome: observed path update, existing path without a confirmed update, request timeout, request failure, unconfirmed path or skipped. HTTP request failures are only highlighted as peer errors when no valid path is reported. Failed policy queries are isolated. If the post-probe query fails, the previous snapshot is explicitly labeled. The panel reports counts and elapsed time; its main icon remains fixed.

## Validation and limitations

Local MCP retrieval, automatic policy discovery, module installation and peer status display have been tested on Surge iOS. Manual trigger detection and active probing still require on-device validation. Peer Relay naming is not implemented; macOS and other clients are unverified. Only peers visible to Surge are listed. Panel data is text, not a live dashboard. The script uses Chinese panel labels for now.

The runtime query is local; manual probing sends traffic to your own visible peers. Installing the remote module downloads its script from GitHub. No telemetry is implemented. The module enables a powerful management API, so review the code and disable the module when not needed.

## License

MIT. Independent project, not affiliated with Surge or Tailscale.
