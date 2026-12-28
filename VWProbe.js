// Surge iOS 6.0+ | Only local API reads. No credentials or report uploads.
(function(){
const start=Date.now(),url='http://www.gstatic.com/generate_204';
const groups=['✈️ 98K机场','🌐 地区选择','🤖 98K日常','日常AI六','车用四','车用六','车用AI四','车用AI六'];
const labels=['日常 98K','日常 V6','AI 98K','AI V6','车载 98K','车载 V6','车载 AI 98K','车载 AI V6'];
let completed=false,ctx='';
function done(title,content){
 if(completed)return;completed=true;
 $done({title,content,style:'info'});
}
function read(path,args,next){
 $httpAPI('GET',path,args,function(r){
 try{next(r||{})}catch(e){done('诊断中止','本机 API 返回异常，请检查版本及订阅。')}
 });
}
function describe(){
 let net=$network||{},wifi=net.wifi||{},c=net['cellular-data']||{};
 let inf=[(net.v4||{}).primaryInterface,(net.v6||{}).primaryInterface].filter(Boolean);
 let mobile=inf.some(x=>/^pdp_ip/.test(x));
 let w=wifi.ssid||inf.indexOf('en0')!==-1;
 return (w?'Wi-Fi 或混合网络':mobile?'蜂窝网络':'接口未确认')+' '+(c.radio||'制式未知')+' '+Array.from(new Set(inf)).join('/');
}
function run(r){
 const list=r['external-policies'];
 if(!Array.isArray(list)||!list.length)return done('没有读到订阅节点','请用 Surge iOS 6.0+，更新外部策略组后重试。');
 const notice=/官[网網](?:最新)?(?:地址|域名|入口)?|最新(?:地址|域名|网址)|机场公告|機場公告|公告|订阅地址|訂閱地址|流量重置|剩[余餘]流量|套餐到期|到期时间|有效期至|客服[群号]|导航页|距离下次重置|如遇问题|https?:[\/][\/]|t[.]me\/|traffic left|expire date/i;
 let queue=[],skipped=0,filtered=0;
 list.forEach(p=>{
  if(notice.test(p.name||"")){filtered++;return}
  let i=groups.indexOf(p.group);
  if(i<0||!p.identifier){skipped++;return}
  queue.push({i,id:p.identifier,name:String(p.name||'未命名').replace(/[\r\n]/g,' ')});
 });
 if(!queue.length)return done('没有匹配的节点 · 过滤 '+filtered+'','请确认使用配套配置并完成订阅更新。');
 let index=0,running=0,results=[];
 function finish(){
 let misses=results.filter(x=>x.error),un=queue.length-results.length;
 const count=a=>a.filter(x=>!x.error).length+'/'+a.length;
 const lines=groups.map((g,i)=>{
 let a=results.filter(x=>x.i===i);
 return labels[i]+' '+(a.length?count(a):'未测或为空');
 });
 let rescued=results.filter(x=>x.retry&&!x.error).length;
 let stats='301 复测通过 '+rescued+'/'+results.filter(x=>x.retry).length+' · 过滤 '+filtered;
 let header=stats+'\n'+new Date().toISOString()+' UTC\n'+ctx+'\nHTTP 204 成功/已测 '+count(results)+'，未测 '+un+'，未识别 '+skipped;
 let detail=[header,...lines,'按订阅副本计数，接口版本为配置要求。'].concat(results.sort((a,b)=>a.i-b.i).map(x=>labels[x.i]+' | '+x.name+' | '+(x.retry?'HTTP 301 ('+x.first+' ms) → HTTPS ':'')+(x.error||x.ms+' ms'))).join('\n');
 let title='V7 通过 '+count(results)+' · 失败 '+misses.length+(un?' · 未测 '+un:'');
 let missing=groups.filter((g,i)=>!results.some(x=>x.i===i));
 if(missing.length||skipped)title+=' · 覆盖不全';
 let preview=misses.slice(0,4).map(x=>x.name+' '+x.error);
 let saved=false;
 try{saved=$persistentStore.write(detail,'VWProbeReport');}catch(e){}
 try{$notification.post('Surge 节点测速',title,'点通知确认复制完整报告',{action:'clipboard',text:detail});}catch(e){}
 console.log(detail);
 done(title,[ctx,stats,...lines,...preview,'点通知复制报告'+(saved?' · 已本机保存':'')].join('\n'));
 }
 function pump(){
 if(completed)return;
 while(running<4&&index<queue.length&&Date.now()-start<560000){
 let x=queue[index++],t=Date.now();running++;
 function reply(err,res){
 let msg=String(err||'');
 x.ms=Date.now()-t;
 if(!err&&res&&Number(res.status)===301&&!x.retry){
  x.retry=true;x.first=x.ms;t=Date.now();
  // Never follow an untrusted Location. Recheck the same policy over TLS.
  request('https://www.gstatic.com/generate_204');
  return;
 }
 if(err)x.error=/dns|resolv|lookup/i.test(msg)?'解析异常':/timed? ?out|timeout|超时/i.test(msg)?'超时':'请求失败';
 else if(!res||Number(res.status)!==204)x.error='HTTP '+(res&&res.status||'无响应');
 results.push(x);running--;pump();
 }
 function request(target){
 try{$httpClient.get({url:target,policy:x.id,timeout:10,'auto-redirect':false,'auto-cookie':false},reply)}
 catch(e){reply('request failed')}
 }
 request(url);
 }
 if(!running&&!completed)finish();
 }
 pump();
}
if(typeof $trigger!=='undefined'&&$trigger==='auto-interval')return done('双机场节点测速','请手动刷新');
read('/v1/outbound',{},m=>{
 ctx=describe()+' · '+({proxy:'全局代理',rule:'规则模式',direct:'直连'}[m.mode]||'模式未知');
 function begin(){read('/v1/policies',{include_external:true},run)}
 if(m.mode==='proxy')read('/v1/outbound/global',{},g=>{ctx+=' · '+(g.policy||'未识别');begin()});
 else begin();
});
})();
