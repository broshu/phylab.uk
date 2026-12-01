export const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>stats.phylab.uk · who opens the sites</title>
<meta name="description" content="Live visit counts for phylab.uk and its sister sites.">
<style>
:root{color-scheme:light dark;--bg:#faf8f4;--fg:#22252b;--mute:#6b7280;--line:#e4e0d8;--card:#fff;--hot:#1b6b4a;--hotbg:#e3f2ea}
@media(prefers-color-scheme:dark){:root{--bg:#16181c;--fg:#e8e6e1;--mute:#9aa0a8;--line:#2c3036;--card:#1e2126;--hot:#6fd1a2;--hotbg:#1c3328}}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 -apple-system,"Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--fg)}
main{max-width:980px;margin:0 auto;padding:20px 16px 60px}h1{font-size:22px;margin:0 0 2px}h1 span{color:var(--mute);font-weight:400}
.sub{color:var(--mute);margin:0 0 18px}
.bar{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}
select,button{font:inherit;color:inherit;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:7px 10px}
button{cursor:pointer}button.on{border-color:var(--hot);color:var(--hot);background:var(--hotbg)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin:0 0 18px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.card b{display:block;font-size:13px;color:var(--mute);font-weight:500}.card i{font-style:normal;font-size:26px;font-weight:650}.card small{color:var(--mute)}
table{width:100%;border-collapse:collapse;background:var(--card);border:1px solid var(--line);border-radius:12px;overflow:hidden}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid var(--line);white-space:nowrap}th{font-size:12px;color:var(--mute);font-weight:500}
tr:last-child td{border-bottom:0}td.p{white-space:normal;word-break:break-all}
.note{color:var(--mute);margin:14px 0 0;font-size:13px}.err{color:#b42318;white-space:pre-wrap}
.wrap{overflow-x:auto}
</style></head><body><main>
<h1>stats<span>.phylab.uk</span></h1>
<p class="sub" id="sub">Loading…</p>
<div class="bar">
  <select id="site"><option value="">All sites</option></select>
  <select id="country"><option value="">All countries</option></select>
  <span id="days"></span>
</div>
<div class="cards" id="cards"></div>
<div class="wrap"><table><thead><tr><th>Time (UTC)</th><th>Site</th><th>Page</th><th>Country</th><th>City</th><th>Device</th><th>Network</th></tr></thead><tbody id="rows"></tbody></table></div>
<p class="note">One line is recorded each time a page is opened: site, page, country, city and the kind of device (headset, phone, tablet or computer). No IP address is stored and no cookies are used. Data is kept for about 90 days.</p>
</main>
<script>
const $=(i)=>document.getElementById(i);
let all=[],days=7;
const names=new Intl.DisplayNames(["en"],{type:"region"});
const cn=(c)=>{try{return c?names.of(c):"Unknown"}catch(e){return c||"Unknown"}};
const fmt=(t)=>new Date(t).toLocaleString("en-GB",{hour12:false,timeZone:"UTC",day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit"});
for(const d of [1,7,30,90]){const b=document.createElement("button");b.textContent=d===1?"Last 24 hours":"Last "+d+" days";b.dataset.d=d;b.onclick=()=>{days=d;load()};$("days").appendChild(b)}
$("site").onchange=$("country").onchange=draw;
const esc=(s)=>String(s??"").replace(/[&<>]/g,(c)=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]));
function fill(sel,values,label,show){const cur=sel.value;sel.innerHTML='<option value="">'+label+'</option>'+[...values].sort().map((v)=>'<option value="'+esc(v)+'">'+esc(show?show(v):v)+'</option>').join("");sel.value=values.has(cur)?cur:""}
function draw(){
  const s=$("site").value,c=$("country").value;
  const list=all.filter((v)=>(!s||v.site===s)&&(!c||v.country===c));
  document.querySelectorAll("#days button").forEach((b)=>b.classList.toggle("on",+b.dataset.d===days));
  const per={};for(const v of all.filter((v)=>!c||v.country===c)){(per[v.site]??={n:0,last:v.t}).n++}
  $("cards").innerHTML=Object.entries(per).sort((a,b)=>b[1].n-a[1].n).map(([k,v])=>'<div class="card"><b>'+esc(k)+'</b><i>'+v.n+'</i> <small>opened · latest '+fmt(v.last)+'</small></div>').join("")||'<div class="card"><b>No visits yet</b><small>Nobody has opened the sites in this period.</small></div>';
  $("rows").innerHTML=list.slice(0,500).map((v)=>'<tr><td>'+fmt(v.t)+'</td><td>'+esc(v.site)+'</td><td class="p">'+esc(v.path)+'</td><td>'+esc(cn(v.country))+'</td><td>'+esc(v.city||"—")+'</td><td>'+({headset:"Headset",phone:"Phone",tablet:"Tablet",desktop:"Computer"}[v.device]||"Other")+'</td><td>'+esc(v.network||"—")+'</td></tr>').join("");
  $("sub").textContent=list.length+" visits"+(list.length>500?" (the newest 500 are listed)":"");
}
async function load(){
  $("sub").textContent="Loading…";
  try{
    const r=await fetch("/api/visits?days="+days),j=await r.json();
    if(!r.ok)throw new Error(j.error||r.status);
    all=j.visits;
    fill($("site"),new Set(all.map((v)=>v.site)),"All sites");
    fill($("country"),new Set(all.map((v)=>v.country).filter(Boolean)),"All countries",cn);
    draw();
  }catch(e){$("sub").innerHTML='<span class="err">Could not load: '+esc(e.message)+'</span>'}
}
load();
</script></body></html>`;
