/* Local device time; reuses the existing CRM timer. No APIs or frame loop. */
(function(window,document){
  'use strict';
  const root=document.getElementById('crm-header');
  if(!root) return;
  const $=id=>document.getElementById(id), pad=n=>String(n).padStart(2,'0');
  const periods=[
    {id:'madrugada',label:'Madrugada',start:0,end:5,sun:[32,44]},
    {id:'amanecer',label:'Amanecer',start:5,end:7,sun:[65,44]},
    {id:'manana',label:'Mañana',start:7,end:12,sun:[56,24]},
    {id:'mediodia',label:'Mediodía',start:12,end:15,sun:[80,14]},
    {id:'tarde',label:'Tarde',start:15,end:18,sun:[112,26]},
    {id:'atardecer',label:'Atardecer',start:18,end:20,sun:[130,44]},
    {id:'noche',label:'Noche',start:20,end:24,sun:[130,44]}
  ];
  const formatter=new Intl.DateTimeFormat('es-MX',{weekday:'long',day:'2-digit',month:'long',year:'numeric'});
  const time=$('clock'), dateNode=$('clock-date'), hours=$('ih-hours'), minutes=$('ih-minutes'), seconds=$('ih-seconds');
  let lastDate='',lastPeriod='',lastMinute='',lastHeight=0;
  function periodForHour(hour){return periods.find(p=>hour>=p.start&&hour<p.end)||periods[0];}
  function text(node,value){if(node.textContent!==value)node.textContent=value;}
  function update(date=new Date()){
    if(!date || !Number.isFinite(date.getTime()))return;
    const h=pad(date.getHours()),m=pad(date.getMinutes()),s=pad(date.getSeconds());
    text(hours,h);text(minutes,m);text(seconds,s);time.dateTime=h+':'+m+':'+s;
    if(lastMinute!==h+':'+m){time.setAttribute('aria-label','Hora local: '+h+':'+m);lastMinute=h+':'+m;}
    const key=date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
    if(lastDate!==key){text(dateNode,formatter.format(date));dateNode.dateTime=key;lastDate=key;}
    const p=periodForHour(date.getHours());
    if(lastPeriod!==p.id){
      root.dataset.period=p.id;text($('ih-period-label'),p.label);text($('ih-period-index'),pad(periods.indexOf(p)+1)+' / 07');
      $('ih-sun-position').setAttribute('transform','translate('+p.sun.join(' ')+')');
      $('ih-day-window').title=p.label+' · '+pad(p.start)+':00–'+pad(p.end)+':00 · Hora del dispositivo; escena ilustrativa, no clima real';
      lastPeriod=p.id;
    }
  }
  function syncHeight(height){const n=Math.ceil(height);if(n>0&&n!==lastHeight){document.documentElement.style.setProperty('--crm-header-height',n+'px');lastHeight=n;}}
  if('ResizeObserver' in window){new ResizeObserver(entries=>{const e=entries[0],b=e.borderBoxSize,s=b&&(b[0]||b);syncHeight(s?s.blockSize:root.getBoundingClientRect().height);}).observe(root);}
  else {const measure=()=>syncHeight(root.getBoundingClientRect().height);window.addEventListener('resize',measure,{passive:true});measure();document.fonts?.ready.then(measure);}
  // Presentation-only event: no writes, requests, or save detection by toast text.
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function clearFeedback(){root.removeAttribute('data-feedback');}
  function acknowledgeSave(){
    // Coalesce rapid saves; never queue a celebration for a hidden tab.
    if(document.hidden||reducedMotion.matches||root.hasAttribute('data-feedback'))return;
    root.dataset.feedback='saved';
  }
  document.addEventListener('intensity:product-saved',acknowledgeSave);
  function feedbackEnded(event){if(event.animationName==='ih-save-ack')clearFeedback();}
  root.addEventListener('animationend',feedbackEnded);
  root.addEventListener('animationcancel',feedbackEnded);
  reducedMotion.addEventListener?.('change',()=>{if(reducedMotion.matches)clearFeedback();});
  function visible(){root.toggleAttribute('data-motion-paused',document.hidden);if(document.hidden)clearFeedback();else update();}
  document.addEventListener('visibilitychange',visible);window.addEventListener('pageshow',visible);
  root.querySelector('.ih-home').addEventListener('click',()=>{if(typeof window.switchTab==='function')window.switchTab('hoy');});
  window.IntensityHeader={update,periodForHour,periods:periods.map(p=>({...p,sun:[...p.sun]}))};
  update();
})(window,document);
