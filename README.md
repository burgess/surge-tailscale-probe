# Tailscale Panel

[简体中文](README_CN.md) · [MIT License](LICENSE)

A local Tailscale peer status panel for Surge, with experimental on-demand connection probing. No Tailscale API token, additional server or manually entered policy name is required.

## Features

- Discover Tailscale proxy policies automatically and display visible peers for each policy.
- Show online/offline state, IPv4/IPv6 direct paths, DERP region, RTT, expired paths and recent activity.
- Display the local node and connected DERP regions.
- Passive refresh by default; experimental manual refresh attempts to trigger path discovery.

## Installation

Import this remote module in Surge's module settings and enable it:

```
https://fastly.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
https://cdn.jsdelivr.net/gh/burgess/surge-tailscale-probe@main/TailscaleProbe.sgmodule
```

Open the policy selection information panel. Keep Surge running. A recent Surge version with MCP and information panel support (and applicable feature entitlement) is required. The module enables `http-api-mcp = true` itself. Do not expose the management API to untrusted networks; this module does not configure an external listener.

## How it works

The script discovers policies via the local HTTP API and calls the local MCP tool `get_proxy_runtime_status`. It uses the reported peer connection type rather than assuming a connected DERP means traffic is relayed.

Manual button refresh (when Surge reports the trigger as `button`) attempts an HTTP HEAD request through the corresponding policy to TCP port 80 of up to five visible online peers per policy, within a bounded probing window, then reads a fresh status snapshot. No redirects or request body are used. A failed HTTP request does not establish that a peer is unreachable or cannot connect directly. A reported path may predate the probe; this is not equivalent to native per-peer Tailscale ping. No permanent direct-connectability conclusion is made.

## Validation and limitations

Early single-policy local MCP retrieval and direct/DERP formatting were tested on Surge iOS. This repository version, automatic discovery, module installation, trigger detection, and active probing have not yet been tested on-device. Peer Relay naming is not implemented; macOS and other clients are unverified. Only peers visible to Surge are listed. Panel data is text, not a live dashboard. The script uses Chinese panel labels for now.

The runtime query is local; manual probing sends traffic to your own visible peers. Installing the remote module downloads its script from GitHub. No telemetry is implemented. The module enables a powerful management API, so review the code and disable the module when not needed.

## License

MIT. Independent project, not affiliated with Surge or Tailscale.
