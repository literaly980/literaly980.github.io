(()=>{
 const reel=document.querySelector('.workReel')
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.className='orbit';reel.append(canvas)
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let px=.5,py=.5,w,h,active=false,last=0,frame
 const dots=Array.from({length:200},(_,i)=>[Math.random(),Math.random(),Math.random(),i%9])
 function resize(){
  w=canvas.width=reel.clientWidth;h=canvas.height=reel.clientHeight
 }
 new ResizeObserver(resize).observe(reel)
 function paint(t){
 if(!active||document.hidden||reduce.matches)return
 frame=requestAnimationFrame(paint)
 if(t-last<32)return
 last=t;ctx.clearRect(0,0,w,h)
 for(const [a,b,z,k] of dots){
 const f=t/1000,x=((a+f*.013*(z+.35))%1)*w,y=h*(.52+.16*Math.sin(x/w*6+f*.68+z*.65)+.36*(b-.5)+.1*(py-.5))
 const dx=x-px*w,dy=y-py*h,g=Math.max(0,1-Math.hypot(dx,dy)/145)
 const radius=(1+6*z*z)*(w<600?.6:1)*(1+g)
 ctx.save();ctx.translate(x+dx*g*.6,y+dy*g*.6);ctx.rotate(f*.42+a*9)
 ctx.strokeStyle=k?'#fff5dc':'#ff4126';ctx.globalAlpha=.16+z*.56;ctx.lineWidth=radius*.29;ctx.beginPath()
 for(let j=0;j<3;j++){ctx.moveTo(-radius,0);ctx.lineTo(radius,0);ctx.rotate(Math.PI/3)}
 ctx.stroke();ctx.restore()
 }
 }
 function resume(){cancelAnimationFrame(frame);paint(performance.now())}
 new IntersectionObserver(([e])=>{active=e.isIntersecting;resume()}).observe(reel)
 document.addEventListener('visibilitychange',resume);reduce.addEventListener('change',resume)
 reel.addEventListener('pointermove',e=>{const r=reel.getBoundingClientRect();px=(e.clientX-r.left)/r.width;py=(e.clientY-r.top)/r.height})
 const cards=document.querySelectorAll('#projects .poster,#projects .campusCover,#projects .coverNight,#projects .comparison')
 const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('inView');io.unobserve(e.target)}}),{threshold:.12})
 for(const c of cards){
 c.classList.add('depth');io.observe(c)
 c.onpointermove=e=>{if(e.pointerType!=='mouse'||reduce.matches)return
 const r=c.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height
 c.style.setProperty('--tilt','rotateY('+(x-.5)*16+'deg) rotateX('+(y-.5)*-13+'deg)')
 c.style.setProperty('--light',100*x+'% '+100*y+'%')}
 c.onpointerleave=()=>c.style.removeProperty('--tilt')
 }
})()
