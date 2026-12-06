// Surge Tailscale Probe — local status and experimental on-demand probing.
const rpc = (name, args = {}) => new Promise((resolve,reject) => {
  $httpAPI("POST","/v1/mcp",{jsonrpc:"2.0",id:1,method:"tools/call",params:{name,arguments:args}},r=>{
    try {
      if (!r || r.error || !r.result || r.result.isError) throw Error(JSON.stringify(r && (r.error || r.result)));
      resolve(JSON.parse(r.result.content.find(x=>x.type==="text").text));
    } catch(e){reject(e);}
  });
});
const api = (path) => new Promise(resolve=>$httpAPI("GET",path,null,resolve));
const sleep = ms => new Promise(resolve=>setTimeout(resolve,ms));
const status = async policy => (await rpc("get_proxy_runtime_status",{policy})).tailscale;
const regions={tok:"🇯🇵 东京",hkg:"🇭🇰 香港",sin:"🇸🇬 新加坡",syd:"🇦🇺 悉尼",sfo:"🇺🇸 旧金山",lax:"🇺🇸 洛杉矶",sea:"🇺🇸 西雅图",fra:"🇩🇪 法兰克福",lhr:"🇬🇧 伦敦",nyc:"🇺🇸 纽约",ord:"🇺🇸 芝加哥",dfw:"🇺🇸 达拉斯",ams:"🇳🇱 阿姆斯特丹",par:"🇫🇷 巴黎",blr:"🇮🇳 班加罗尔",bom:"🇮🇳 孟买",dub:"🇮🇪 都柏林",mad:"🇪🇸 马德里",waw:"🇵🇱 华沙",tor:"🇨🇦 多伦多",gru:"🇧🇷 圣保罗",jnb:"🇿🇦 约翰内斯堡"};
const region = code => regions[code] || (code ? "🌐 "+code : "🌐 未知");
const nameOf = p => (p.name || "未知节点").split(".")[0];
const ipOf = p => (p.addresses || []).find(x=>/^100\./.test(x));
const displayIP = p => ipOf(p) || (p.addresses || [])[0] || "-";
const probe = (policy,ip) => new Promise(resolve=>{
  $httpClient.head({url:"http://"+ip+"/",policy,timeout:3,"auto-redirect":false},()=>resolve());
});
async function discover(){
  const raw=await api("/v1/policies");
  if(!raw || typeof raw!=="object" || raw.error) throw Error("无法读取策略列表");
  // Accept policy maps, arrays of names, and named records.
  const names=new Set();
  function collect(v){
    if(Array.isArray(v)) {v.forEach(x=>{if(typeof x==="string")names.add(x);else collect(x);});return;}
    if(!v || typeof v!=="object")return;
    if(typeof v.name==="string"){names.add(v.name);return;}
    if(typeof v.policy==="string"){names.add(v.policy);return;}
    for(const [k,x] of Object.entries(v)){
      if(typeof x==="string") names.add(k);
      else if(Array.isArray(x)) collect(x);
      else if(x && typeof x==="object"){if(x.type || x.lineHash || x.hash)names.add(k);else collect(x);}
    }
  }
  collect(raw);
  const found=[];
  for(const policy of names){
    const detail=await api("/v1/policies/detail?policy_name="+encodeURIComponent(policy));
    const line=detail && detail[policy];
    if(typeof line==="string" && /=\s*tailscale\s*(,|$)/i.test(line))found.push(policy);
  }
  if(!found.length)throw Error("未发现 Tailscale 策略；请确认策略列表接口格式");
  return found;
}
function pathOf(p){
  if(p.online===false)return "⚫ 离线";
  if(p.online!==true)return "⚪ 在线状态未知";
  if(p.expired)return "⚪ 路径过期";
  const latency=Number.isFinite(p.latencyMs)?" · "+p.latencyMs+" ms":"";
  if(p.connectionType==="direct")return "🟢 "+(p.directAddress ? (p.directAddress.startsWith("[")?"IPv6 ":"IPv4 "):"")+"直连"+latency;
  if(p.connectionType==="relay")return "🟠 DERP "+region(p.derpRegionCode)+latency;
  if(p.connectionType==="peer-relay")return "🟡 Peer Relay"+latency;
  return "⚪ 未确认";
}
async function main(){
  const policies=await discover();
  // Only a manually requested panel refresh should generate traffic.
  const manual=typeof $trigger!=="undefined" && $trigger==="button";
  const lines=[];let total=0,direct=0,relay=0,online=0,offline=0,unknown=0,errors=0,attemptedCount=0;
  const started=Date.now();
  for(const policy of policies){
    try{
      let ts=await status(policy);
      if(!ts || !Array.isArray(ts.peers))throw Error("无节点数据");
      const attempted=new Set();
      // Bounded experimental probe: at most five visible online peers per policy,
      // only TCP port 80; no redirects, no request body.
      if(manual && Date.now()-started<10000){
        const targets=ts.peers.filter(p=>p.online===true && ipOf(p)).slice(0,5);
        attemptedCount+=targets.length;
        await Promise.all(targets.map(async p=>{attempted.add(p.stableID || p.name);await probe(policy,ipOf(p));}));
        await sleep(1500);
        ts=await status(policy);
      }
      lines.push("【"+policy+"】"+(ts.state==="ready"?"":" · "+(ts.state||"未知")),"本机 "+(ts.selfIPv4||"-"),"主 DERP "+region(ts.homeDERPRegionCode));
      for(const p of ts.peers){
        total++; if(p.online===true)online++; else if(p.online===false)offline++;
        if(p.online===true && !p.expired){if(p.connectionType==="direct")direct++;else if(["relay","peer-relay"].includes(p.connectionType))relay++;}
        if(p.online!==false && (p.online!==true || p.expired || !["direct","relay","peer-relay"].includes(p.connectionType)))unknown++;
        const path=pathOf(p);
        const mark=path.split(" ")[0];
        const detail=path.slice(mark.length).trim();
        const seconds=p.lastActivityAgo;
        const age=!Number.isFinite(seconds)||seconds<0?"未知":seconds<60?Math.floor(seconds)+"秒前":seconds<3600?Math.floor(seconds/60)+"分钟前":seconds<86400?Math.floor(seconds/3600)+"小时前":Math.floor(seconds/86400)+"天前";
        lines.push("",mark+" "+nameOf(p)+" · "+displayIP(p),detail,"最近活动："+age);
        if(manual)lines.push(attempted.has(p.stableID||p.name)?"已尝试 · 当前路径":"本轮未探测");
      }
      lines.push("");
    }catch(e){errors++;lines.push("【"+policy+"】 "+String(e.message||e),"");}
  }
  lines.push(manual?"已尝试 "+attemptedCount+" 节点（实验性）":"↻ 手动刷新尝试探测", "更新 "+new Date().toLocaleTimeString());
  const summary=["节点 "+total+" 个","在线 "+online+" · 离线 "+offline+(total-online-offline?" · 未知 "+(total-online-offline):""),"直连 "+direct+" · 中继 "+relay+(unknown?" · 待确认 "+unknown:"")];
  return {title:"Tailscale Probe",content:summary.join("\n")+"\n\n"+lines.join("\n"),...(errors?{style:"error"}:{icon:"circle.grid.3x3.fill","icon-color":"#64748B"})};
}
main().then(r=>$done(r)).catch(e=>$done({title:"Tailscale Probe",content:String(e.message||e),style:"error"}));
