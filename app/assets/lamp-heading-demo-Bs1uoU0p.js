import{Ct as e,M as t,U as n,in as r,sn as i}from"./index-B7tnZmQv.js";import{t as a}from"./esm-BZZmEuox.js";import{t as o}from"./proxy--6q2WF7b.js";import{t as s}from"./copy-t4nQUg2V.js";import{t as c}from"./check-DvIcxiNC.js";var l=i(r(),1),u=e(),d={sm:`text-sm`,md:`text-base`,lg:`text-lg`,xl:`text-xl`,"2xl":`text-2xl`,"3xl":`text-3xl`,"4xl":`text-4xl`},f={sm:32,md:36,lg:40,xl:40,"2xl":44,"3xl":48,"4xl":52},p=({text:e,className:t,gradientColors:r={from:`#FF33C7`,via:`#CD35FF`,to:`#4533F7`},lineHeight:i=4,lampHeight:a=80,glowIntensity:s=1,glowSize:c=30,animationSpeed:p=4,direction:m=`below`,showParticles:h=!0,showLightRays:g=!1,interactive:_=!0,textSize:v=`4xl`,pulseEffect:y=!0,particleCount:b=8})=>{let x=(0,l.useRef)(null),[S,C]=(0,l.useState)([]),[w,T]=(0,l.useState)(!1),E=(0,l.useRef)(null),D=(0,l.useRef)(0),O=(0,l.useMemo)(()=>r.via?`linear-gradient(90deg, ${r.from}, ${r.via}, ${r.to})`:`linear-gradient(90deg, ${r.from}, ${r.to})`,[r]),k=m===`below`,A=(0,l.useCallback)(()=>h?Array.from({length:b},(e,t)=>{let n=Math.random()*.25+.35;return{id:t,x:Math.random()*100,y:Math.random()*100,size:Math.random()*1.2+.6,opacity:n,baseOpacity:n,phase:Math.random()*Math.PI*2,phaseMultiplier:Math.random()*.1+.05,speedMultiplier:Math.random()*.008+.004}}):[],[h,b]);(0,l.useEffect)(()=>{C(A())},[A]),(0,l.useEffect)(()=>{if(!h||S.length===0)return;let e=t=>{if(t-D.current<100){E.current=requestAnimationFrame(e);return}D.current=t;let n=t*5e-4;C(e=>e.map(e=>({...e,x:(e.x+e.speedMultiplier*100)%100,opacity:Math.max(.15,Math.min(.6,e.baseOpacity+Math.sin(n+e.phase)*e.phaseMultiplier))}))),E.current=requestAnimationFrame(e)};return E.current=requestAnimationFrame(e),()=>{E.current&&cancelAnimationFrame(E.current)}},[S.length,h]),(0,l.useEffect)(()=>{if(!h||b<=0)return;let e=document.createElement(`style`);return e.textContent=Array.from({length:b},(e,t)=>`
      @keyframes particleFloat-${t} {
        0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
        33% { transform: translate3d(${Math.sin(t)*3}px, ${k?-8:8}px, 0) scale(1.05); }
        66% { transform: translate3d(${Math.sin(t+1)*2}px, ${k?-4:4}px, 0) scale(0.95); }
      }
    `).join(``),document.head.appendChild(e),()=>{document.head.contains(e)&&document.head.removeChild(e)}},[h,b,k]);let j=(0,l.useCallback)((e,t=`120% 100%`)=>{let n=k?`center top`:`center bottom`,{from:i,via:a,to:o}=r;return`radial-gradient(ellipse ${t} at ${n}, ${e.map((e,t)=>`${t===0?i:t===1&&a?a:o}${e} ${t===0?0:t===1?10:t===2?25:t===3?45:t===4?65:t===5?80:t===6?90:100}%`).join(`, `)})`},[r,k]),M=(0,l.useMemo)(()=>({animate:{backgroundPosition:[`0% 50%`,`200% 50%`],transition:{duration:p,ease:`linear`,repeat:1/0}}}),[p]),N=(0,l.useMemo)(()=>y?{animate:{scale:[1,1.02,1],opacity:[.95,1,.95],transition:{duration:p*.6,ease:`easeInOut`,repeat:1/0}}}:{},[y,p]),P=(0,l.useMemo)(()=>({animate:{opacity:[.6,1,.6],scaleY:[.95,1.15,.95],scaleX:[1,1.05,1],transition:{duration:p*1.2,ease:`easeInOut`,repeat:1/0,staggerChildren:.1}}}),[p]),F=e=>({top:k&&e||!k&&!e?`${i}px`:`auto`,bottom:!k&&e||k&&!e?`${i}px`:`auto`,transform:`translate3d(0, 0, 0)`,willChange:`transform, opacity`}),I=()=>h?(0,u.jsx)(`div`,{className:`absolute pointer-events-none`,style:{width:`100%`,height:`${a+i+20}px`,top:k?`0`:`-${a+10}px`,transform:`translate3d(0, 0, 0)`,willChange:`contents`},children:S.map(e=>(0,u.jsx)(`div`,{className:`absolute rounded-full pointer-events-none`,style:{left:`${e.x}%`,top:`${e.y}%`,width:`${e.size}px`,height:`${e.size}px`,background:O,opacity:e.opacity,filter:`blur(0.3px)`,boxShadow:`0 0 ${e.size*1.5}px ${r.from}30`,transform:`translate3d(0, 0, 0)`,willChange:`transform, opacity`,animation:`particleFloat-${e.id} ${2.5+e.id*.2}s ease-in-out infinite`}},e.id))}):null,L=()=>{if(!g)return null;let e=k?`to bottom`:`to top`,t=t=>{let{from:n,via:i,to:a}=r,o=[`${n}${t[0]} 0%`,`${n}${t[1]} 8%`,`${i||n}${t[2]} 18%`,`${a}${t[3]} 30%`,`${a}${t[4]} 45%`,`${a}${t[5]} 65%`,`${a}${t[6]} 80%`,`${a}${t[7]} 90%`].join(`, `);return`linear-gradient(${e}, ${o}, transparent 100%)`};return(0,u.jsxs)(`div`,{className:`absolute inset-0 pointer-events-none`,children:[Array.from({length:8},(e,n)=>(0,u.jsx)(o.div,{variants:P,animate:`animate`,className:`absolute`,style:{left:`${3+n*12}%`,width:`${1.5+Math.sin(n*.5)*.8}px`,height:`${a*.6+Math.sin(n)*15}px`,background:t([`DD`,`BB`,`99`,`77`,`44`,`22`,`11`,`05`]),...F(!0),transformOrigin:k?`top`:`bottom`,borderRadius:`50px`,filter:`blur(${.4+Math.sin(n)*.2}px)`,opacity:.6+Math.sin(n*.3)*.15},transition:{delay:n*.04}},n)),Array.from({length:4},(e,n)=>(0,u.jsx)(o.div,{variants:P,animate:`animate`,className:`absolute`,style:{left:`${8+n*20}%`,width:`${2+Math.cos(n*.7)}px`,height:`${a*.4+Math.cos(n)*12}px`,background:t([`88`,`66`,`44`,`22`,`11`]),...F(!0),transformOrigin:k?`top`:`bottom`,borderRadius:`50px`,filter:`blur(${1.2+Math.cos(n)*.4}px)`,opacity:.3+Math.cos(n*.4)*.15},transition:{delay:n*.08,duration:p*1.2}},`soft-${n}`))]})},R=[{width:`100%`,height:a,left:`0`,opacity:.8,blur:c*1.2,opacities:[`BB`,`99`,`77`,`55`,`33`,`22`,`11`],duration:1,size:`120% 100%`},{width:`95%`,height:a*.8,left:`2.5%`,opacity:.9,blur:c*.8,opacities:[`DD`,`BB`,`99`,`66`,`44`,`22`],duration:.9,size:`110% 100%`},{width:`85%`,height:a*.6,left:`7.5%`,opacity:1,blur:c*.4,opacities:[`EE`,`DD`,`BB`,`88`,`55`],duration:1.1,size:`100% 100%`}];return(0,u.jsxs)(o.div,{ref:x,className:n(`flex flex-col items-start relative overflow-visible`,t),onMouseEnter:()=>_&&T(!0),onMouseLeave:()=>_&&T(!1),children:[(0,u.jsx)(`h2`,{className:n(`font-bold tracking-wide relative z-20 mb-3`,t,d[v]),children:e}),(0,u.jsxs)(`div`,{className:`w-full relative`,children:[I(),L(),R.map((e,t)=>(0,u.jsx)(o.div,{variants:M,animate:`animate`,style:{position:`absolute`,width:e.width,height:`${e.height}px`,left:e.left,background:j(e.opacities,e.size),...F(!0),filter:`blur(${e.blur}px)`,opacity:e.opacity*s*(w?t===0?1.4:t===1?1.3:1.2:1)},transition:{duration:p*e.duration}},t)),(0,u.jsx)(o.div,{variants:M,animate:`animate`,className:`hidden dark:block opacity-20`,style:{position:`absolute`,width:`70%`,height:`${a*.2}px`,left:`15%`,background:`linear-gradient(${k?`to bottom`:`to top`}, ${r.from}FF 0%, ${r.via||r.from}EE 10%, ${r.to}DD 25%, ${r.to}BB 45%, ${r.to}88 65%, ${r.to}44 85%, transparent 100%)`,...F(!0),filter:`blur(${c*.2}px)`,opacity:s*(w?1.1:1)},transition:{duration:p*1.3}}),(0,u.jsx)(o.div,{variants:M,animate:`animate`,...N,className:`w-full`,style:{height:`${i}px`,backgroundImage:O,backgroundSize:`200% 100%`,borderRadius:`50px`,boxShadow:`0 0 ${c}px ${r.from}80, 0 0 ${c*2}px ${r.to}40, 0 0 ${c*3}px ${r.from}20`,position:`relative`,zIndex:10,transform:`translate3d(0, 0, 0)`,willChange:`transform, opacity`}}),(0,u.jsx)(o.div,{variants:M,animate:`animate`,className:`bg-linear-to-b from-white via-white/50 to-transparent`,style:{height:`${Math.max(1,i*.1)}px`,width:`98%`,position:`absolute`,top:`0px`,left:`1%`,zIndex:15,borderRadius:`100px`,backgroundSize:`200% 100%`,transform:`translate3d(0, 0, 0)`,willChange:`transform`},transition:{duration:p*.8}})]}),(0,u.jsx)(`div`,{className:`absolute pointer-events-none`,style:{width:`100%`,height:`${a+i+60}px`,left:`0%`,top:k?`${f[v]}px`:`-${a+(f[v]-24)}px`,background:`radial-gradient(ellipse 100% 70% at center ${k?`${i}px`:`calc(100% - ${i+10}px)`}, ${r.from}25 0%, ${r.via||r.to}20 25%, ${r.to}15 50%, ${r.to}10 70%, ${r.to}05 85%, transparent 100%)`,opacity:w?.9:.6,transition:`opacity 0.4s ease`,transform:`translate3d(0, 0, 0)`,willChange:`opacity`}})]})},m=({children:e,onClick:t,isCopied:n})=>(0,u.jsxs)(`div`,{className:`border group relative border-gray-300 dark:border-zinc-800 hover:border-zinc-500 hover:dark:border-zinc-500 rounded-lg p-6 flex flex-col items-center justify-center h-60 cursor-pointer transition-all duration-300 bg-white dark:bg-black/50 backdrop-blur-sm`,onClick:t,children:[(0,u.jsx)(`div`,{className:`mb-4 w-full flex items-center justify-center`,children:e}),(0,u.jsx)(`div`,{className:`absolute top-3 right-3`,children:n?(0,u.jsx)(c,{className:`h-4 w-4 text-green-500 transition-all duration-200`}):(0,u.jsx)(s,{className:`h-4 w-4 text-zinc-300 dark:text-zinc-700 group-hover:text-zinc-500 group-hover:dark:text-zinc-500`})})]}),h=()=>{let[e,n]=(0,l.useState)(null),r=(e,t)=>{if(e.code){i(e.code,t);return}let n=a(e.component,{displayName:e=>typeof e==`object`&&e&&`type`in e&&e.type?.name===`LampHeading`?`LampHeading`:`UnknownComponent`,functionValue:e=>e.name||`function`});n&&i(n,t)},i=(e,r)=>{navigator.clipboard.writeText(e).then(()=>{console.log(`Text copied to clipboard:`,e),t.success(`Copied to clipboard`),n(r),setTimeout(()=>{n(null)},2e3)}).catch(e=>{console.error(`Error copying text to clipboard:`,e),t.error(`Error copying to clipboard`)})};return(0,u.jsx)(`div`,{className:`w-full`,children:(0,u.jsx)(`div`,{className:`max-w-7xl mx-auto`,children:(0,u.jsx)(`div`,{className:`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6`,children:g.map((t,n)=>(0,u.jsx)(m,{onClick:()=>r(t,n),isCopied:e===n,children:t.component},n))})})})},g=[{name:`Classic Neon`,description:`Classic pink to purple gradient with particles`,component:(0,u.jsx)(p,{text:`Blade Runner`,textSize:`2xl`,className:`bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent`,showParticles:!0,showLightRays:!0,gradientColors:{from:`#FF33C7`,via:`#CD35FF`,to:`#4533F7`}}),code:`<LampHeading
  text="Blade Runner"
  textSize="2xl"
  className="bg-gradient-to-r from-pink-600 via-purple-600 to-indigo-600 bg-clip-text text-transparent"
  showParticles={true}
  showLightRays={true}
  gradientColors={{
    from: "#FF33C7",
    via: "#CD35FF",
    to: "#4533F7",
  }}
/>`},{name:`Cyberpunk Blue`,description:`Electric blue cyberpunk theme with light rays`,component:(0,u.jsx)(p,{text:`Legacy`,textSize:`xl`,className:`bg-gradient-to-r from-cyan-400 via-blue-500 to-blue-600 bg-clip-text text-transparent`,direction:`below`,showLightRays:!0,showParticles:!0,glowIntensity:1.2,gradientColors:{from:`#00D4FF`,via:`#0099CC`,to:`#0066FF`},animationSpeed:3}),code:`<LampHeading
  text="Legacy"
  textSize="xl"
  className="bg-gradient-to-r from-cyan-400 via-blue-500 to-blue-600 bg-clip-text text-transparent"
  direction="below"
  showLightRays={true}
  showParticles={true}
  glowIntensity={1.2}
  gradientColors={{
    from: "#00D4FF",
    via: "#0099CC",
    to: "#0066FF",
  }}
  animationSpeed={3}
/>`},{name:`Fire Glow`,description:`Warm fire colors with intense glow`,component:(0,u.jsx)(p,{text:`Mad Max: Fury Road`,textSize:`lg`,className:`bg-gradient-to-r from-orange-600 via-red-500 to-yellow-500 bg-clip-text text-transparent`,glowIntensity:.8,glowSize:40,showParticles:!0,pulseEffect:!0,gradientColors:{from:`#FF4500`,via:`#FF6B00`,to:`#FFD700`},animationSpeed:2}),code:`<LampHeading
  text="Mad Max: Fury Road"
  textSize="lg"
  className="bg-gradient-to-r from-orange-600 via-red-500 to-yellow-500 bg-clip-text text-transparent"
  glowIntensity={0.8}
  glowSize={40}
  showParticles={true}
  pulseEffect={true}
  gradientColors={{
    from: "#FF4500",
    via: "#FF6B00",
    to: "#FFD700",
  }}
  animationSpeed={2}
/>`},{name:`Matrix Green`,description:`Classic matrix green with upward direction`,component:(0,u.jsx)(p,{text:`THE MATRIX`,textSize:`xl`,className:`text-green-700 dark:text-green-300`,direction:`above`,showLightRays:!0,showParticles:!1,gradientColors:{from:`#00FF41`,to:`#00AA00`},lampHeight:60,interactive:!0}),code:`<LampHeading
  text="THE MATRIX"
  textSize="xl"
  className="text-green-700 dark:text-green-300"
  direction="above"
  showLightRays={true}
  showParticles={false}
  gradientColors={{
    from: "#00FF41",
    to: "#00AA00",
  }}
  lampHeight={60}
  interactive={true}
/>`},{name:`Electric Mint`,description:`Fresh mint green with electric feel`,component:(0,u.jsx)(p,{text:`Ghost in the Shell`,textSize:`xl`,className:`text-teal-700 dark:text-teal-300`,direction:`above`,showLightRays:!1,showParticles:!0,gradientColors:{from:`#00FFFF`,via:`#00CED1`,to:`#20B2AA`},glowIntensity:1.3,lineHeight:6}),code:`<LampHeading
  text="Ghost in the Shell"
  textSize="xl"
  className="text-teal-700 dark:text-teal-300"
  direction="above"
  showLightRays={false}
  showParticles={true}
  gradientColors={{
    from: "#00FFFF",
    via: "#00CED1",
    to: "#20B2AA",
  }}
  glowIntensity={1.3}
  lineHeight={6}
/>`},{name:`Retro Wave`,description:`80s retro wave aesthetic with vibrant colors`,component:(0,u.jsx)(p,{text:`Stranger Things`,textSize:`xl`,className:`bg-gradient-to-r bg-pink-700 via-pink-200 to-pink-700 dark:from-pink-500 dark:via-pink-400 dark:to-purple-600 bg-clip-text text-transparent`,direction:`above`,showLightRays:!1,showParticles:!0,gradientColors:{from:`#FF0080`,via:`#FF4080`,to:`#8000FF`},lampHeight:70,glowIntensity:.7,animationSpeed:3,interactive:!0}),code:`<LampHeading
  text="Stranger Things"
  textSize="xl"
  className="bg-gradient-to-r bg-pink-700 via-pink-200 to-pink-700 dark:from-pink-300 dark:via-pink-300 dark:to-purple-300 bg-clip-text text-transparent"
  direction="above"
  showLightRays={true}
  showParticles={true}
  gradientColors={{
    from: "#FF0080",
    via: "#FF4080",
    to: "#8000FF",
  }}
  lampHeight={70}
  glowIntensity={0.7}
  animationSpeed={3}
  interactive={true}
/>`}];export{h as LampHeadingDemo,g as lampHeadings};