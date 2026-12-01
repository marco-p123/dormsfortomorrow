// Dorms for Tomorrow — browser-only prototype. All data below is fictional.
const dorms = [
  {id:'a', name:'Litchfield Tower A', residents:650},
  {id:'forbes', name:'Forbes Hall', residents:230},
  {id:'b', name:'Litchfield Tower B', residents:760},
  {id:'sutherland', name:'Sutherland Hall', residents:730},
  {id:'bruce', name:'Bruce Hall', residents:210},
  {id:'c', name:'Litchfield Tower C', residents:430},
  {id:'holland', name:'Holland Hall', residents:600},
  {id:'amos', name:'Amos Hall', residents:150},
  {id:'brackenridge', name:'Brackenridge Hall', residents:300},
  {id:'irvis', name:'Irvis Hall', residents:420},
  {id:'lothrop', name:'Lothrop Hall', residents:720},
  {id:'mccormick', name:'McCormick Hall', residents:230},
  {id:'nordenberg', name:'Nordenberg Hall', residents:550},
  {id:'panther', name:'Panther Hall', residents:510},
  {id:'university', name:'University Hall', residents:80},
  {id:'ruskin', name:'Ruskin Hall', residents:410},
  {id:'pennsylvania', name:'Pennsylvania Apartments', residents:190}
];
// Academic-year weeks start with fall classes, using Pittsburgh's local date.
const dayMs = 86400000;
const dateParts = new Intl.DateTimeFormat('en-US', {timeZone:'America/New_York', year:'numeric', month:'numeric', day:'numeric'}).formatToParts(new Date());
const part = type => Number(dateParts.find(p=>p.type===type).value);
const today = new Date(Date.UTC(part('year'),part('month')-1,part('day')));
function mondayOf(date){return new Date(date.getTime()-((date.getUTCDay()+6)%7)*dayMs);}
// Published Pitt Registrar fall start dates; update this list for future academic years.
const fallStarts = {2025:'2025-08-25',2026:'2026-08-24',2027:'2027-08-23'};
function fallStart(year){
  if(fallStarts[year])return new Date(fallStarts[year]+'T00:00:00Z');
  // For unpublished years, use the first Monday on or after August 22.
  const august22=new Date(Date.UTC(year,7,22));
  return new Date(august22.getTime()+((8-august22.getUTCDay())%7)*dayMs);
}
function academicStart(date){
  const year=date.getUTCFullYear(), start=fallStart(year);
  return date>=start?start:fallStart(year-1);
}
const dateKey = date=>date.toISOString().slice(0,10);
const dateFormat = new Intl.DateTimeFormat('en-US',{timeZone:'UTC',month:'short',day:'numeric'});
function dateRange(start,end){return `${dateFormat.format(start)} – ${dateFormat.format(end)}, ${end.getUTCFullYear()}`;}
const sampleRates = [
  [21,22.4,24,25.3,27,26,28,25.8,28.7,24.4,26.1,29.2,25.2,27.3,30.4,31.2,32.1],
  [20.8,20.1,23.4,24.1,26,26.8,27.1,24.3,27.2,23.9,25.7,27.6,26.1,26.9,29.3,30.7,31.4],
  [19.3,21.5,22.8,24.9,25.2,25.9,26.4,25.1,26.7,23.5,26.2,28.2,24.2,25.7,28.6,29.3,30.2],
  [17.5,21,22.75,26.6,28,29.1,30.3,24.1,27.2,25.3,26.9,28.7,25.8,27.4,29.5,30.1,31.7],
  [18.2,20.4,22.1,25.8,27.5,28.4,29.7,23.8,26.9,24.8,26.5,28.1,25.1,27,29,29.6,31.2]
];
const originalStart = new Date(Date.UTC(2026,10,2));
const currentMonday = mondayOf(today);
const storageKey = 'dorms-for-tomorrow-v3';
// Keep dates stable so saved readings belong to their original week.
const firstMonday = academicStart(currentMonday);
const academicYear = `${firstMonday.getUTCFullYear()}–${String(firstMonday.getUTCFullYear()+1).slice(-2)}`;
const weeks=[];
for(let time=firstMonday.getTime();time<=currentMonday.getTime();time+=7*dayMs){
  const start=new Date(time), end=new Date(time+6*dayMs), number=weeks.length+1;
  const offset=Math.round((time-originalStart.getTime())/(7*dayMs));
  weeks.push({key:dateKey(start),label:`Week ${number}`,shortLabel:`W${number}`,dates:dateRange(start,end),rates:sampleRates[((offset%sampleRates.length)+sampleRates.length)%sampleRates.length]});
}
const latest = weeks.length - 1;
const tipStorageKey = 'dorms-for-tomorrow-tip-controls';
const $ = id => document.getElementById(id);
const fmt = (value, digits=0) => Number(value).toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits});
function defaults(){return weeks.map(w=>dorms.map((d,i)=>({residents:d.residents,kwh:Math.round(d.residents*w.rates[i]*100)/100})));}
function validEntry(e){return e && Number.isInteger(e.residents) && e.residents>=1 && e.residents<=1000000 && Number.isFinite(e.kwh) && e.kwh>=0 && e.kwh<=1000000000;}
function load(){
  const result=defaults();
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey))||{};
    const legacy=JSON.parse(localStorage.getItem('dorms-for-tomorrow-v2'));
    const old=JSON.parse(localStorage.getItem('dorms-for-tomorrow-v1'));
    weeks.forEach((w,i)=>{
      const index=Math.round((Date.parse(w.key)-originalStart)/(7*dayMs));
      const entry=saved[w.key] || (Array.isArray(legacy)?legacy[index]:null) || (Array.isArray(old)?old[index]:null);
      if(Array.isArray(entry)&&entry.every(validEntry)){
        if(entry.length===dorms.length)result[i]=entry;
        else if(entry.length===7)result[i]=entry.concat(result[i].slice(7));
      }
    });
  }catch(e){}
  return result;
}
let displayMode=false;
let data=load(), showAll=false, activeTab='leaderboard', draft=null, editingWeek=latest, statusTimer;
function persist(){try{const saved=JSON.parse(localStorage.getItem(storageKey))||{};weeks.forEach((w,i)=>saved[w.key]=data[i]);localStorage.setItem(storageKey,JSON.stringify(saved));return true;}catch(e){return false;}}
function notify(message){$('status').textContent=message;$('status').hidden=false;clearTimeout(statusTimer);statusTimer=setTimeout(()=>$('status').hidden=true,3500);}
function weekLabel(i){return `${weeks[i].label} · ${weeks[i].dates}`;}
function rate(entry){return entry.kwh/entry.residents;}
// Exact rates are compared before rounding for display. Exact ties share the better rank and points.
function rankings(w){
  const rows=dorms.map((d,i)=>({...d,...data[w][i],index:i,per:rate(data[w][i])})).sort((a,b)=>a.per-b.per||a.name.localeCompare(b.name));
  rows.forEach((r,i)=>{r.rank=i&&r.per===rows[i-1].per?rows[i-1].rank:i+1;r.points=Math.max(0,6-r.rank);});
  return rows;
}
function totals(w){const t=data[w].reduce((acc,d)=>({kwh:acc.kwh+d.kwh,residents:acc.residents+d.residents}),{kwh:0,residents:0});return {...t,per:t.kwh/t.residents};}
function change(now,before){if(before===0)return now===0?0:null;return (now-before)/before*100;}
function changeHTML(now,before){if(before===undefined)return '<span title="No previous week">—</span>';const c=change(now,before);if(c===null)return '<span title="Previous use was zero">N/A</span>';const rounded=Math.round(Math.abs(c)*10)/10;if(rounded===0)return '0.0%';return `<span class="${c<0?'change-good':'change-bad'}">${c<0?'↓':'↑'} ${fmt(rounded,1)}%</span>`;}
function renderRows(target,w,topOnly=false){let rows=rankings(w).filter(r=>!topOnly||r.rank<=5);if(displayMode&&target==='current-rows')rows=rows.slice(0,5);$(target).innerHTML=rows.map(r=>`<tr class="${r.rank===1?'first-row':''}"><td class="rank">${r.rank}</td><td><span class="dorm-name">${r.name}</span></td><td class="numeric">${fmt(r.residents)}</td><td class="numeric">${fmt(r.kwh,2)}</td><td class="numeric metric">${fmt(r.per,2)}</td><td class="numeric">${changeHTML(r.per,w>0?rate(data[w-1][r.index]):undefined)}</td><td class="numeric points">${r.points?`+${r.points}`:'0'}</td></tr>`).join('');}
function renderStats(target,w){const t=totals(w);$(target).innerHTML=`<span>Total use: <strong>${fmt(t.kwh,0)} kWh</strong></span><span>Average: <strong>${fmt(t.per,2)} kWh / resident</strong></span>`;}
function renderSeason(){const scores=dorms.map(d=>({...d,points:0}));for(let w=0;w<latest;w++)rankings(w).forEach(r=>scores[r.index].points+=r.points);scores.sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));$('season-count').textContent=`${latest} completed weeks`;$('season-list').innerHTML=scores.map((s,i)=>{let rank=scores.findIndex(other=>other.points===s.points)+1;return `<div class="season-item"><span>${rank}. ${s.name}</span><strong>${s.points} pts</strong></div>`;}).join('');}
function renderCurrent(){$('current-week-label').textContent=`${weekLabel(latest)} · ${academicYear} academic year`;renderStats('stats',latest);renderRows('current-rows',latest,displayMode||!showAll);$('show-all').textContent=showAll?'Show top 5':'Show all dorms';$('show-all').setAttribute('aria-pressed',String(showAll));renderSeason();}
function renderHistory(){if(latest===0){$('history-stats').textContent='No completed weeks yet.';$('history-rows').innerHTML='';return;}const w=Number($('history-week').value);renderStats('history-stats',w);renderRows('history-rows',w);}
function fillWeeks(id,last,selected){$(id).innerHTML=weeks.slice(0,last+1).map((w,i)=>`<option value="${i}">${weekLabel(i)}${i===latest?' (current)':''}</option>`).join('');$(id).value=String(selected);}
// Daily meter data is not available; split each weekly total using sample weights.
// The final day absorbs rounding so all seven days add to the configured total.
function dailyValues(entry,index){const pattern=[14,15,15,14,16,13,13].map((n,i)=>n+((i+index*2)%3-1));const sum=pattern.reduce((a,b)=>a+b,0);let used=0;return pattern.map((n,i)=>{const v=i===6?entry.kwh-used:Math.floor(entry.kwh*n/sum*100)/100;used+=v;return v;});}
function niceMax(max){if(max<=0)return 1;const pow=10**Math.floor(Math.log10(max));return Math.ceil(max/pow*2)/2*pow;}
function renderGraph(){
  const dorm=$('graph-dorm').value, daily=$('graph-period').value==='daily', w=Number($('graph-week').value), per=$('graph-unit').value==='per';
  $('graph-week-control').hidden=!daily;
  const indices=dorm==='all'?dorms.map((_,i)=>i):[Number(dorm)];
  const label=dorm==='all'?'All residence halls':dorms[Number(dorm)].name;
  const unit=per?'kWh per resident':'total kWh';
  let labels, values;
  function selectedTotals(week){return indices.reduce((a,i)=>({kwh:a.kwh+data[week][i].kwh,residents:a.residents+data[week][i].residents}),{kwh:0,residents:0});}
  if(daily){labels=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];const selected=indices.map(i=>dailyValues(data[w][i],i));const residents=selectedTotals(w).residents;values=labels.map((_,i)=>selected.reduce((sum,arr)=>sum+arr[i],0)/(per?residents:1));}
  else{labels=weeks.map(week=>week.shortLabel);values=weeks.map((_,i)=>{const t=selectedTotals(i);return t.kwh/(per?t.residents:1);});}
  $('chart-title').textContent=`${label} — ${daily?'daily':'weekly'} consumption`;
  $('chart-description').textContent=`${daily?weekLabel(w):`${weeks[0].dates} to ${weeks[latest].dates}`} · ${unit}`;
  $('chart-unit-label').textContent=unit;$('chart-rows').innerHTML=labels.map((l,i)=>`<tr><td>${l}</td><td class="numeric">${fmt(values[i],2)}</td></tr>`).join('');
  const max=niceMax(Math.max(...values)), left=94, right=Math.max(880,left+labels.length*90), top=22, bottom=270, width=right-left, height=bottom-top;
  const y=v=>bottom-v/max*height;
  const x=i=>left+width/labels.length*(i+.5);
  let svg=`<svg viewBox="0 0 ${right+20} 310" style="min-width:${daily?480:Math.max(480,labels.length*90+100)}px" role="img" aria-label="${label}, ${daily?'daily':'weekly'} ${unit}; exact values in the table below" xmlns="http://www.w3.org/2000/svg">`;
  for(let i=0;i<=4;i++){const v=max*i/4, yy=y(v);svg+=`<line x1="${left}" y1="${yy}" x2="${right}" y2="${yy}" stroke="#e0e6ee"/><text x="${left-10}" y="${yy+4}" text-anchor="end" fill="#5f6b7c" font-size="12">${fmt(v,max<10?2:max<100?1:0)}</text>`;}
  if(daily){const bw=Math.min(72,width/labels.length*.56);values.forEach((v,i)=>{svg+=`<rect x="${x(i)-bw/2}" y="${y(v)}" width="${bw}" height="${Math.max(0,bottom-y(v))}" rx="3" fill="#003594"><title>${labels[i]}: ${fmt(v,2)} ${unit}</title></rect><text x="${x(i)}" y="${y(v)-7}" text-anchor="middle" fill="#152d51" font-size="12">${fmt(v,2)}</text>`;});}
  else{svg+=`<polyline points="${values.map((v,i)=>`${x(i)},${y(v)}`).join(' ')}" fill="none" stroke="#003594" stroke-width="3" stroke-linejoin="round"/>`;values.forEach((v,i)=>{svg+=`<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="#003594" stroke="white" stroke-width="2"><title>${labels[i]}: ${fmt(v,2)} ${unit}</title></circle><text x="${x(i)}" y="${y(v)-11}" text-anchor="middle" fill="#152d51" font-size="12">${fmt(v,2)}</text>`;});}
  labels.forEach((l,i)=>svg+=`<text x="${x(i)}" y="294" text-anchor="middle" fill="#5f6b7c" font-size="13">${l}</text>`);$('chart').innerHTML=svg+'</svg>';
}
function renderAll(){renderCurrent();renderHistory();renderGraph();}
function switchTab(tab){activeTab=tab;document.querySelectorAll('.tab').forEach(b=>{const yes=b.dataset.tab===tab;b.classList.toggle('active',yes);b.setAttribute('aria-pressed',String(yes));});document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==tab);}
// Configuration keeps edits in a temporary draft until Save is clicked.
const dialog=$('config-dialog');
const dormOrder=dorms.map((d,i)=>({...d,i})).sort((a,b)=>a.name.localeCompare(b.name));
function renderConfig(){ $('config-rows').innerHTML=dormOrder.map(d=>{const i=d.i;return `<tr><td>${d.name}</td><td><input type="number" min="1" max="1000000" step="1" required data-i="${i}" data-field="residents" aria-label="${d.name} residents" value="${draft[editingWeek][i].residents}"></td><td><input type="number" min="0" max="1000000000" step="0.01" required data-i="${i}" data-field="kwh" aria-label="${d.name} weekly kWh" value="${draft[editingWeek][i].kwh}"></td></tr>`;}).join('');$('config-error').hidden=true;}
function captureConfig(){const inputs=[...$('config-rows').querySelectorAll('input')];for(const input of inputs){if(!input.checkValidity()){input.reportValidity();return false;}}inputs.forEach(input=>draft[editingWeek][Number(input.dataset.i)][input.dataset.field]=Number(input.value));return true;}
function openConfig(){draft=JSON.parse(JSON.stringify(data));editingWeek=activeTab==='history'&&latest>0?Number($('history-week').value):activeTab==='graphs'&&$('graph-period').value==='daily'?Number($('graph-week').value):latest;$('config-week').value=String(editingWeek);$('show-tip-controls').checked=showTipControls;renderConfig();dialog.showModal();}
function closeConfig(){dialog.close();draft=null;}
$('config-button').addEventListener('click',openConfig);$('close-config').addEventListener('click',closeConfig);$('cancel-config').addEventListener('click',closeConfig);dialog.addEventListener('close',()=>{draft=null;});
$('config-week').addEventListener('change',()=>{const next=Number($('config-week').value);if(!captureConfig()){$('config-week').value=String(editingWeek);return;}editingWeek=next;renderConfig();});
$('config-form').addEventListener('submit',e=>{e.preventDefault();if(!captureConfig())return;if(!draft.every(w=>w.every(validEntry))){$('config-error').textContent='Check that every resident count and energy value is valid.';$('config-error').hidden=false;return;}data=draft;showTipControls=$('show-tip-controls').checked;applyTipControls();try{localStorage.setItem(tipStorageKey,String(showTipControls));}catch(e){}const saved=persist();closeConfig();renderAll();notify(saved?'Changes saved.':'Dashboard updated. Browser storage unavailable.');});
$('reset-data').addEventListener('click',()=>{if(!confirm('Reset all weeks in this academic year to their original values?'))return;data=defaults();const saved=persist();closeConfig();renderAll();notify(saved?'Data reset.':'Data reset for this session.');});
// Tip rotation, with manual controls and a pause option.
const tips=['Remember to turn your lights off when you leave your dorm.','Unplug chargers and electronics when you are not using them.','Open your blinds and use natural daylight instead of overhead lights.','Use a power strip to switch off idle electronics when it is safe to do so.','Put your computer to sleep when you step away, and shut it down overnight.','Wash full loads of laundry and use cold water when possible.'];
let tipIndex=0, tipPaused=false, tipTimer, showTipControls=false;
try{showTipControls=localStorage.getItem(tipStorageKey)==='true';}catch(e){}
function applyTipControls(){ $('tip-controls').hidden=displayMode||!showTipControls; if(!showTipControls){tipPaused=false;$('tip-pause').textContent='Pause';$('tip-pause').setAttribute('aria-label','Pause rotating tips');startTips();} }
function nextTip(){tipIndex=(tipIndex+1)%tips.length;$('tip-text').textContent=tips[tipIndex];$('tip-counter').textContent=`${tipIndex+1} / ${tips.length}`;}
function startTips(){clearInterval(tipTimer);if(!tipPaused)tipTimer=setInterval(nextTip,12000);}
$('tip-next').addEventListener('click',()=>{nextTip();startTips();});$('tip-pause').addEventListener('click',()=>{tipPaused=!tipPaused;$('tip-pause').textContent=tipPaused?'Resume':'Pause';$('tip-pause').setAttribute('aria-label',tipPaused?'Resume rotating tips':'Pause rotating tips');startTips();});
// Start dashboard.
fillWeeks('history-week',latest-1,latest-1);$('history-week').disabled=latest===0;fillWeeks('graph-week',latest,latest);fillWeeks('config-week',latest,latest);
$('graph-dorm').innerHTML='<option value="all">All residence halls</option>'+dormOrder.map(d=>`<option value="${d.i}">${d.name}</option>`).join('');
document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>switchTab(b.dataset.tab)));
$('show-all').addEventListener('click',()=>{showAll=!showAll;renderCurrent();});$('history-week').addEventListener('change',renderHistory);['graph-dorm','graph-period','graph-week','graph-unit'].forEach(id=>$(id).addEventListener('change',renderGraph));
renderAll();applyTipControls();startTips();

// TV / lobby display: reuse the live leaderboard, with no interactive controls.
let previousTab='leaderboard', previousTipPaused=false, enteredFullscreen=false;
// Use the deployed page's address, or a non-URL preview when opened as a local file.
function renderDisplayQR(pageLocation=location){
  const hosted=pageLocation.protocol==='https:'||pageLocation.protocol==='http:';
  const address=hosted?new URL(pageLocation.pathname,pageLocation.origin).href:'Dorms for Tomorrow - dashboard not published yet';
  const code=new DashboardQRCode(-1,0); // auto size, medium error correction
  code.addData(address);code.make();
  const n=code.getModuleCount(), size=n+8;
  let path='';
  for(let row=0;row<n;row++)for(let col=0;col<n;col++)if(code.isDark(row,col))path+=`M${col+4} ${row+4}h1v1h-1z`;
  const svg=$('qr-code');svg.setAttribute('viewBox',`0 0 ${size} ${size}`);
  svg.innerHTML=`<rect width="${size}" height="${size}" fill="white"/><path d="${path}" fill="black"/>`;
  svg.setAttribute('aria-label',hosted?'QR code for the interactive dashboard':'Placeholder QR code');
}
async function enterDisplay(){
  if(displayMode)return;
  previousTab=activeTab;previousTipPaused=tipPaused;
  displayMode=true;enteredFullscreen=false;
  document.body.classList.add('display-mode');
  renderDisplayQR();$('display-qr').hidden=false;
  switchTab('leaderboard');renderCurrent();
  tipPaused=false;applyTipControls();startTips();
  window.scrollTo(0,0);
  if(document.documentElement.requestFullscreen){
    try{await document.documentElement.requestFullscreen();enteredFullscreen=Boolean(document.fullscreenElement);}catch(e){/* Layout still works without fullscreen. */}
  }
}
function exitDisplay(){
  if(!displayMode)return;
  displayMode=false;enteredFullscreen=false;
  document.body.classList.remove('display-mode');
  $('display-qr').hidden=true;
  tipPaused=previousTipPaused&&showTipControls;
  $('tip-pause').textContent=tipPaused?'Resume':'Pause';
  $('tip-pause').setAttribute('aria-label',tipPaused?'Resume rotating tips':'Pause rotating tips');
  applyTipControls();startTips();renderCurrent();switchTab(previousTab);
  if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
  $('display-button').focus({preventScroll:true});
}
$('display-button').addEventListener('click',enterDisplay);
document.addEventListener('keydown',e=>{if(displayMode&&e.key==='Escape'){e.preventDefault();exitDisplay();}});
document.addEventListener('fullscreenchange',()=>{if(displayMode&&enteredFullscreen&&!document.fullscreenElement)exitDisplay();});
// Reflect edits from another tab when the browser shares local storage.
window.addEventListener('storage',e=>{if(displayMode&&e.key===storageKey){data=load();renderAll();}});
