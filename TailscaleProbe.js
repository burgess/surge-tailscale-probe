// Surge Tailscale Probe — local status and on-demand probing.
const CONCURRENCY = 5;
const REQUEST_MS = 3500;
const API_MS = 4000;
const RUN_MS = 48000;
const PASSIVE_MS = 12000;
const POLL_MS = 1200;
const PATH_TYPES = ["direct", "relay", "peer-relay"];
const REGIONS = {
  // https://controlplane.tailscale.com/derpmap/default (2026-12-06)
  nyc: "🇺🇸 纽约", sfo: "🇺🇸 旧金山", sin: "🇸🇬 新加坡",
  fra: "🇩🇪 法兰克福", syd: "🇦🇺 悉尼", bom: "🇮🇳 孟买",
  tok: "🇯🇵 东京", lhr: "🇬🇧 伦敦", dfw: "🇺🇸 达拉斯",
  sea: "🇺🇸 西雅图", sao: "🇧🇷 圣保罗", ord: "🇺🇸 芝加哥",
  den: "🇺🇸 丹佛", ams: "🇳🇱 阿姆斯特丹", jnb: "🇿🇦 约翰内斯堡",
  mia: "🇺🇸 迈阿密", lax: "🇺🇸 洛杉矶", par: "🇫🇷 巴黎",
  mad: "🇪🇸 马德里", hkg: "🇭🇰 香港", tor: "🇨🇦 多伦多",
  waw: "🇵🇱 华沙", dbi: "🇦🇪 迪拜", nai: "🇰🇪 内罗毕",
  nue: "🇩🇪 纽伦堡", iad: "🇺🇸 阿什本", hel: "🇫🇮 赫尔辛基"
};

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const log = (where, error) => console.log("[Tailscale Probe] " + where + ": " + String(error && (error.message || error) || "unknown"));
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const byName = (a, b) => compare(a.toLowerCase(), b.toLowerCase()) || compare(a, b);
const nameOf = p => String(p.name || "未知节点").split(".")[0];
const nodeLine = (p, mark) => { const name = nameOf(p), ip = displayIP(p); return name.length + ip.length > 35 ? [mark + " " + name, ip] : [mark + " " + name + " · " + ip]; };
const keyOf = p => p.stableID || p.name || displayIP(p);

function bounded(ms, invoke) {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => finish(new Error("timeout")), Math.max(1, ms));
    function finish(error, value) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve(value);
    }
    try { invoke(finish); } catch (error) { finish(error); }
  });
}

function api(method, path, body = null, ms = API_MS) {
  return bounded(ms, done => {
    $httpAPI(method, path, body, response => {
      if (!response || response.error) {
        done(new Error("API error: " + JSON.stringify(response && response.error)));
      } else {
        done(null, response);
      }
    });
  });
}

async function rpc(name, args, ms) {
  const response = await api("POST", "/v1/mcp", {
    jsonrpc: "2.0", id: 1, method: "tools/call",
    params: { name, arguments: args }
  }, ms);
  if (!response.result || response.result.isError) throw new Error("MCP call failed");
  const item = (response.result.content || []).find(x => x.type === "text");
  if (!item) throw new Error("MCP text result missing");
  return JSON.parse(item.text);
}

async function status(policy, ms = API_MS) {
  const result = await rpc("get_proxy_runtime_status", { policy }, ms);
  const ts = result.tailscale;
  if (!ts || !Array.isArray(ts.peers) || ts.peers.some(p => !p || typeof p !== "object" || Array.isArray(p))) throw new Error("peer list missing");
  return ts;
}

// Accept only Tailscale CGNAT IPv4 or Tailscale ULA IPv6 addresses.
// The endpoint is the peer's virtual address, never its public endpoint.
function addressesOf(p) {
  const addresses = Array.isArray(p.addresses) ? p.addresses.filter(x => typeof x === "string") : [];
  const v4 = addresses.find(x => {
    if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(x)) return false;
    const octets = x.split(".").map(Number);
    return octets.every(n => n <= 255) && octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127;
  });
  const v6 = addresses.find(x => /^fd7a:115c:a1e0:[0-9a-f:]+$/i.test(x));
  return [v4, v6].filter(Boolean);
}
const ipOf = p => addressesOf(p)[0];
const displayIP = p => ipOf(p) || (Array.isArray(p.addresses) && p.addresses[0]) || "-";

async function probe(policy, ip, deadline) {
  const host = ip.includes(":") ? "[" + ip + "]" : ip;
  try {
    await bounded(Math.min(REQUEST_MS, Math.max(1, deadline - Date.now())), done => {
      $httpClient.head({
        url: "http://" + host + "/", policy, timeout: 3, "auto-redirect": false
      }, (error, response) => {
        if (error || !response) done(new Error(String(error && (error.message || error) || "no response")));
        else done(null, response);
      });
    });
    return true;
  } catch (error) {
    log("probe " + policy + "/" + ip, error);
    return false;
  }
}

async function probePeer(policy, peer, deadline) {
  for (const ip of addressesOf(peer)) {
    if (Date.now() >= deadline) break;
    if (await probe(policy, ip, deadline)) return true;
  }
  return false;
}

// Bounded concurrency across all policies, not just the first five peers.
async function pool(items, worker, deadline = Infinity) {
  let next = 0;
  async function run() {
    while (next < items.length && Date.now() < deadline) {
      const item = items[next++];
      await worker(item);
    }
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, run));
}

async function discover(deadline) {
  const raw = await api("GET", "/v1/policies", null, Math.min(API_MS, Math.max(1, deadline - Date.now())));
  // Official response: { proxies: [...], "policy-groups": [...] }.
  // Keep support for the previously tested plain array form.
  const list = Array.isArray(raw) ? raw : raw && raw.proxies;
  if (!Array.isArray(list) || list.some(x => typeof x !== "string" || !x.trim())) {
    throw new Error("invalid proxy policy list");
  }
  const names = new Set(list);
  const found = [];
  let errors = 0, checked = 0;
  await pool(Array.from(names), async policy => {
    try {
      const detail = await api("GET", "/v1/policies/detail?policy_name=" + encodeURIComponent(policy), null, Math.min(API_MS, Math.max(1, deadline - Date.now())));
      if (typeof detail[policy] !== "string") throw new Error("policy detail missing");
      if (typeof detail[policy] === "string" && /=\s*tailscale\s*(,|$)/i.test(detail[policy])) found.push(policy);
    } catch (error) {
      errors++;
      log("policy discovery " + policy, error);
    } finally { checked++; }
  }, deadline);
  return { policies: found.sort(byName), incomplete: errors > 0 || checked < names.size };
}

const hasPath = p => p.online === true && p.expired === false && PATH_TYPES.includes(p.connectionType);

function regionOf(p) {
  const code = String(p.derpRegionCode || "").toLowerCase();
  // Custom regions can reuse a known region code.
  if (Number(p.derpRegionID) >= 900 && Number(p.derpRegionID) <= 999) return "🌐 " + (code || p.derpRegionID);
  return Object.prototype.hasOwnProperty.call(REGIONS, code) ? REGIONS[code] : "🌐 " + (code || p.derpRegionID || "未知");
}

function pathOf(p) {
  if (p.online === false) return ["⚫", "离线"];
  if (p.online !== true) return ["⚪", "在线状态未知"];
  if (p.expired === true) return ["⚪", "在线 · 路径过期"];
  if (!hasPath(p)) return ["⚪", "未确认"];
  const latency = Number.isFinite(p.latencyMs) && p.latencyMs >= 0
    ? " · " + p.latencyMs + " ms" : " · 延迟未知";
  if (p.connectionType === "direct") {
    const endpoint = String(p.directAddress || "");
    const family = endpoint.startsWith("[") ? "IPv6 " : /^\d+\.\d+\.\d+\.\d+:\d+$/.test(endpoint) ? "IPv4 " : "";
    return ["🟢", family + "直连" + latency];
  }
  if (p.connectionType === "relay") return ["🟠", "DERP " + regionOf(p) + latency];
  return ["🔵", "Peer Relay" + latency];
}

function ageOf(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "未知";
  if (seconds < 60) return Math.floor(seconds) + "秒前";
  if (seconds < 3600) return Math.floor(seconds / 60) + "分钟前";
  if (seconds < 86400) return Math.floor(seconds / 3600) + "小时前";
  return Math.floor(seconds / 86400) + "天前";
}

function panel(content) {
  return {
    title: "Tailscale 探测",
    content: content + "\n\n点击 ↻ 主动探测",
    icon: "circle.grid.3x3.fill",
    "icon-color": "#64748B"
  };
}

async function main() {
  const manual = typeof $trigger !== "undefined" && $trigger === "button";
  const deadline = Date.now() + (manual ? RUN_MS : PASSIVE_MS);
  const discovery = await discover(deadline - (manual ? 10000 : 4500));
  const groups = discovery.policies.map(policy => ({ policy, results: new Map() }));
  await pool(groups, async group => {
    try { group.ts = await status(group.policy, Math.min(API_MS, Math.max(1, deadline - Date.now()))); }
    catch (error) { log("status " + group.policy, error); }
  }, deadline - (manual ? 8000 : 250));

  if (manual) {
    const jobs = [];
    // Round-robin across policies so large tailnets do not starve other policies.
    const queues = groups.map(group => ({
      group,
      peers: group.ts ? group.ts.peers.filter(p => p.online === true && ipOf(p)).sort((a,b) => byName(nameOf(a),nameOf(b))) : []
    }));
    let index = 0;
    while (queues.some(q => index < q.peers.length)) {
      for (const q of queues) if (index < q.peers.length) jobs.push({ group: q.group, peer: q.peers[index] });
      index++;
    }
    await pool(jobs, async ({group, peer}) => {
      group.results.set(keyOf(peer), await probePeer(group.policy, peer, deadline - 11000));
    }, deadline - 11000);

    const active = groups.filter(g => g.results.size);
    if (active.length) {
      // Read several snapshots to allow discovery to move from relay to direct.
      // Always render the latest successful snapshot, not the best historical path.
      for (let round = 0; round < 3 && Date.now() < deadline - API_MS - 1500; round++) {
        await sleep(POLL_MS);
        await pool(active, async group => {
          try {
            group.ts = await status(group.policy, Math.min(API_MS, Math.max(1, deadline - Date.now() - 500)));
            group.refreshFailed = false;
            group.refreshed = true;
          } catch (error) {
            group.refreshFailed = true;
            log("post-probe status " + group.policy, error);
          }
        }, deadline - 1000);
        if (active.every(g => g.refreshed && !g.refreshFailed && [...g.results.keys()].every(key => g.ts.peers.some(p => keyOf(p) === key && hasPath(p) && p.connectionType === "direct")))) break;
      }
    }
  }

  const sections = [];
  if (discovery.incomplete) sections.push("🔴 部分策略查询失败");
  if (!groups.length && !discovery.incomplete) sections.push("未发现 Tailscale 策略");
  for (const group of groups) {
    const lines = ["【" + group.policy + "】"];
    if (!group.ts) {
      lines.push("🔴 查询失败");
    } else {
      const ts = group.ts;
      const stale = group.results.size > 0 && (!group.refreshed || group.refreshFailed);
      if (ts.state !== "ready") lines.push("策略状态：" + (ts.state || "未知"));
      if (stale) lines.push("🔴 查询失败（以下为最近一次状态）");
      if (!ts.peers.length) lines.push("暂无可见节点");
      const peers = ts.peers.slice().sort((a, b) => byName(nameOf(a), nameOf(b)) || compare(String(keyOf(a)), String(keyOf(b))));
      for (const p of peers) {
        let [mark, detail] = pathOf(p);
        const attempted = group.results.has(keyOf(p));
        const failed = !stale && attempted && group.results.get(keyOf(p)) === false && !hasPath(p) && p.online !== false;
        if (failed) mark = "🔴";
        lines.push("", ...nodeLine(p, mark), detail, "最近活动：" + ageOf(p.lastActivityAgo));
        if (failed) lines.push("探测失败");
        if (manual && p.online === true && !attempted) lines.push("本次未探测");
      }
    }
    sections.push(lines.join("\n"));
  }
  return panel(sections.join("\n\n"));
}

main().then(result => $done(result)).catch(error => {
  log("main", error);
  $done(panel("🔴 查询失败\n请刷新重试"));
});
