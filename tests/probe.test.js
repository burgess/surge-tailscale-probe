const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '..', 'TailscaleProbe.js'), 'utf8');

function peer(i, overrides = {}) {
  return {name:'node-'+i,stableID:String(i),addresses:['100.64.0.'+i],online:true,expired:false,connectionType:'direct',directAddress:'1.2.3.4:41641',latencyMs:10,lastActivityAgo:1,...overrides};
}
function execute({trigger='button', mixed=false, invalid=false, peers=[peer(1,{addresses:['100.64.0.1','fd7a:115c:a1e0::1']}),peer(2),peer(3),peer(4),peer(5),peer(6),peer(7,{online:false})]}={}) {
  let requests=[],details=[],polls=0;
  return new Promise((resolve,reject)=>{
    const watchdog=setTimeout(()=>reject(new Error('script did not finish')),2000);
    const context={
      $trigger:trigger,
      $done:out=>{clearTimeout(watchdog);resolve({out,requests,details,polls});},
      $httpAPI:(method,url,body,cb)=>{
        if(url==='/v1/policies')return cb(invalid?{unexpected:[]}:{proxies:['ts-home'],'policy-groups':['group']});
        if(url.includes('/detail')){details.push(url);return cb({'ts-home':'ts-home = tailscale, section-name=Home'});}
        polls++;
        const data=mixed?peers.map(p=>p.stableID==='1'?{...p,expired:true}:p):peers;
        cb({result:{content:[{type:'text',text:JSON.stringify({tailscale:{state:'ready',peers:data}})}]}});
      },
      $httpClient:{head:(opts,cb)=>{requests.push(opts.url);cb(opts.url==='http://100.64.0.1/'||(mixed&&opts.url.includes('::1'))?'timeout':null,{status:200});}},
      setTimeout:(fn,ms)=>setTimeout(fn,ms===1200?0:ms),
      clearTimeout,console:{log:()=>{}}
    };
    try{vm.runInNewContext(source,context);}catch(e){clearTimeout(watchdog);reject(e);}
  });
}
test('manual refresh probes beyond five peers, falls back to IPv6 and exits early on direct paths',async()=>{
  const r=await execute();
  assert.equal(r.requests.length,7);
  assert.equal(r.details.length,1);
  assert.equal(r.polls,2);
  assert.ok(r.requests.includes('http://[fd7a:115c:a1e0::1]/'));
  assert.ok(!r.out.content.includes('探测失败'));
  assert.equal(r.out.icon,'circle.grid.3x3.fill');
});
test('passive refresh sends no probes',async()=>{
  const r=await execute({trigger:'auto-interval'});
  assert.equal(r.requests.length,0);
  assert.equal(r.polls,1);
  assert.ok(!r.out.content.includes('探测失败'));
});
test('failed requests without a valid path are shown after bounded polling',async()=>{
  const r=await execute({mixed:true});
  assert.equal(r.polls,4);
  assert.ok(r.out.content.includes('探测失败'));
});
test('malformed policy response is not mistaken for an empty configuration',async()=>{
  const r=await execute({invalid:true});
  assert.ok(r.out.content.includes('查询失败'));
  assert.ok(!r.out.content.includes('未发现 Tailscale 策略'));
});
test('relay, offline, expired, and unknown DERP states render safely',async()=>{
  const r=await execute({trigger:'auto-interval',peers:[
    peer(5,{online:false}),peer(4,{expired:true}),peer(3,{connectionType:'peer-relay'}),
    peer(2,{connectionType:'relay',derpRegionCode:'tok',derpRegionID:7}),
    peer(1,{connectionType:'relay',derpRegionCode:'constructor',derpRegionID:901})
  ]});
  for(const value of ['⚫','⚪','🔵','🟠','🇯🇵 东京','🌐 constructor'])assert.ok(r.out.content.includes(value));
  assert.ok(r.out.content.indexOf('node-1')<r.out.content.indexOf('node-5'));
  assert.ok(!r.out.content.includes('更新：'));
});
