// A view needs two continuous seconds in the viewport. No vacancy data leaves the device.
(() => {
 const source = new URLSearchParams(location.search).get('via');
 const channels = ['qa','py','web','data','android','edu','support','other','resume','resume_py','resume_edu','pdf'];
 if(location.hostname !== 'literaly980.github.io' || source==='preview' ||
    navigator.doNotTrack==='1' || navigator.globalPrivacyControl) return;
 const channel = channels.includes(source) ? source : 'direct';
 const seen = new Set();
 let active, visible=false, timer;
 function update(){
   clearTimeout(timer);
   if(!visible || document.hidden || !active || seen.has(active)) return;
   timer=setTimeout(()=>{
     const id=active;
     if(!visible || document.hidden || seen.has(id)) return;
     seen.add(id);
     const key='bm27f37_'+channel+'_'+id;
     try {
       if(Date.now()-Number(sessionStorage.getItem(key))<1800000) return;
       sessionStorage.setItem(key,String(Date.now()));
     }catch{}
     for(const group of ['all',channel]){
       fetch('https://countapi.mileshilliard.com/api/v1/hit/bm27f37_'+group+'_'+id,
         {credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{});
     }
   },2000);
 }
 const host=document.getElementById('project');
 function watch(){
   active=document.querySelector('[data-demo][aria-pressed=true]')?.dataset.demo;
   visible=false;update();
   observer.disconnect();
   if(host.querySelector('h3')) observer.observe(host.querySelector('h3'));
 }
 const observer=new IntersectionObserver(entries=>{
   visible=entries.at(-1).isIntersecting;update();
 });
 new MutationObserver(watch).observe(host,{childList:true});
 document.addEventListener('visibilitychange',update);
 watch();
})();
