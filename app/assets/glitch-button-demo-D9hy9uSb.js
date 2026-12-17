import{Ct as e,Jt as t,M as n,U as r,Vt as i,Xt as a,in as o,sn as s}from"./index-D3dS--gs.js";import{t as c}from"./esm-CrrR0sQn.js";import{t as l}from"./download-BLwC-wDc.js";import{t as u}from"./mail-D-01hOBu.js";import{t as d}from"./copy-C5MLWZo1.js";import{t as f}from"./check-vcTD9l8K.js";import{t as p}from"./react-icons.esm-lYYXmg8r.js";var m={name:`power`,size:24,node:[[`path`,{d:`M12 2v10`,key:`mnfbl`}],[`path`,{d:`M18.4 6.6a9 9 0 1 1-12.77.04`,key:`obofu9`}]]};m.node;var h=a(m),g={name:`shield-check`,size:24,node:[[`path`,{d:`M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z`,key:`oel41y`}],[`path`,{d:`m9 12 2 2 4-4`,key:`dzmm74`}]]};g.node;var _=a(g),v=s(o(),1),y=e();function b({children:e,className:t=``,glitchOnHover:n=!0,glitchAlways:i=!1,glitchColors:a={primary:`#ef00ef`,secondary:`#00ffff`},borderColor:o=`white`,bgClassName:s=`bg-gray-900`,textClassName:c=`text-white`,...l}){let[u,d]=(0,v.useState)(!1),[f,p]=(0,v.useState)(!1),m=i||n&&u||f,h=/rounded(-[a-z]+)?/.test(t),g={boxShadow:`inset ${o} 5px 5px 0px, inset ${o} -5px 5px 0px, inset ${o} 5px -5px 0px, inset ${o} -5px -5px 0px`},_={textShadow:`
      -1.5px -1.5px 0 ${a.primary}, 
      1.5px 1.5px 0 ${a.secondary}
    `},b=()=>d(!0),x=()=>d(!1),S=()=>{p(!0),setTimeout(()=>p(!1),500)},C=r(`relative cursor-pointer font-mono overflow-hidden`,`text-4xl`,`bg-gray-900`,`text-white`,`p-4 m-1.5`,`group`,`hover:shadow-none`,`hover:bg-gradient-to-r hover:from-fuchsia-600 hover:via-white hover:to-cyan-400`,f?`click-glitch`:``,t);return(0,y.jsxs)(`button`,{onClick:S,onMouseEnter:b,onMouseLeave:x,className:C,style:g,...l,children:[(0,y.jsx)(`span`,{className:`
        block
        ${m?`opacity-0`:`opacity-100`} 
        transition-opacity
        ${i?`flicker-animation`:``}
      `,children:e}),m&&(0,y.jsxs)(`div`,{className:`
          absolute inset-0 
          overflow-hidden 
          ${f?`glitch-skew`:``}
        `,children:[(0,y.jsx)(`div`,{className:`
            absolute left-0 w-full h-1/3 top-0
            ${s}
            ${h?`rounded-t-lg`:``}
            overflow-hidden
            glitch-layer-1
          `,style:{boxShadow:`inset ${o} 5px 5px 0px, inset ${o} -5px 0px 0px`},children:(0,y.jsx)(`div`,{className:`
                absolute w-full ${c}
                top-0 left-0 right-0
                flex items-center justify-center
                h-full
              `,style:_,children:(0,y.jsx)(`div`,{className:`transform translate-y-0 mt-[45px]`,children:e})})}),(0,y.jsx)(`div`,{className:`
            absolute left-0 w-full h-1/3 top-1/3
            ${s}
            overflow-hidden
            glitch-layer-2
          `,style:{boxShadow:`inset ${o} 5px 0px 0px, inset ${o} -5px 0px 0px`},children:(0,y.jsx)(`div`,{className:`
                absolute w-full ${c}
                top-0 left-0 right-0
                flex items-center justify-center
                h-[300%] -translate-y-1/3
              `,style:_,children:(0,y.jsx)(`div`,{children:e})})}),(0,y.jsx)(`div`,{className:`
            absolute left-0 w-full h-1/3 top-2/3
            ${s}
            ${h?`rounded-b-lg`:``}
            overflow-hidden
            glitch-layer-3
          `,style:{boxShadow:`inset ${o} 5px -5px 0px, inset ${o} -5px 0px 0px`},children:(0,y.jsx)(`div`,{className:`
                absolute w-full ${c}
                top-0 left-0 right-0
                flex items-center justify-center
                h-[300%] -translate-y-2/3
              `,style:_,children:(0,y.jsx)(`div`,{children:e})})})]})]})}var x=({children:e,onClick:t,isCopied:n})=>(0,y.jsxs)(`div`,{className:`border group relative border-gray-300 dark:border-zinc-800 hover:border-zinc-500 hover:dark:border-zinc-500 rounded-lg p-3 flex flex-col items-center justify-center h-52 cursor-pointer transition-shadow duration-200`,onClick:t,children:[(0,y.jsx)(`div`,{className:`mb-4`,children:e}),(0,y.jsx)(`div`,{className:`absolute top-2 right-2`,children:n?(0,y.jsx)(f,{className:`h-3 w-3 text-green-500 transition-all duration-200`}):(0,y.jsx)(d,{className:`h-3 w-3 text-zinc-300 dark:text-zinc-700 group-hover:text-zinc-500 group-hover:dark:text-zinc-500`})})]}),S=()=>{let[e,t]=(0,v.useState)(null),r=(e,t)=>{if(e.code){i(e.code,t);return}let n=c(e.component,{displayName:e=>typeof e==`object`&&e&&`type`in e&&e.type?.name===`GlitchButton`?`GlitchButton`:typeof e==`object`&&e&&`type`in e&&e.type?.displayName?e.type.displayName:typeof e==`object`&&e&&`type`in e&&e.type?.name?e.type.name:`UnknownComponent`,functionValue:e=>e.name||`function`});n&&i(n,t)},i=(e,r)=>{navigator.clipboard.writeText(e).then(()=>{console.log(`Text copied to clipboard:`,e),n.success(`Copied to clipboard`),t(r),setTimeout(()=>{t(null)},2e3)}).catch(e=>{console.error(`Error copying text to clipboard:`,e),n.error(`Error copying to clipboard`)})};return(0,y.jsx)(`div`,{className:`pb-4 px-4 w-full`,children:(0,y.jsx)(`div`,{className:`grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 w-full max-w-7xl mx-auto gap-6`,children:C.map((t,n)=>(0,y.jsx)(x,{onClick:()=>r(t,n),isCopied:e===n,children:t.component},n))})})},C=[{name:`Always Glitch`,description:`Button with constant glitch effect`,component:(0,y.jsx)(b,{glitchAlways:!0,className:`text-sm sm:text-base`,children:(0,y.jsxs)(`div`,{className:`flex items-center`,children:[(0,y.jsx)(h,{className:`mr-2 h-5 w-5`}),(0,y.jsx)(`span`,{children:`Always Glitch`})]})}),code:`<GlitchButton glitchAlways={true} className="text-sm sm:text-base">
  <div className="flex items-center">
    <Power className="mr-2 h-5 w-5" />
    <span>Always Glitch</span>
  </div>
</GlitchButton>`},{name:`Download`,description:`Green download button with hover glitch`,component:(0,y.jsx)(b,{glitchOnHover:!0,className:`text-sm sm:text-base bg-black text-green-400`,bgClassName:`bg-black`,textClassName:`text-green-400`,children:(0,y.jsxs)(`div`,{className:`flex items-center`,children:[(0,y.jsx)(l,{className:`mr-2 h-5 w-5`}),(0,y.jsx)(`span`,{children:`DOWNLOAD`})]})}),code:`<GlitchButton
  glitchOnHover={true}
  borderColor="#05DF72"
  className="text-sm sm:text-base bg-black text-green-400 rounded-sm"
>
  <div className="flex items-center">
    <Download className="mr-2 h-5 w-5" />
    <span>DOWNLOAD</span>
  </div>
</GlitchButton>`},{name:`Warning`,description:`Warning button with custom red/yellow glitch colors`,component:(0,y.jsx)(b,{glitchOnHover:!0,glitchColors:{primary:`#ff3e00`,secondary:`#ffcc00`},className:`text-sm sm:text-base bg-red-900 text-yellow-300 rounded-lg`,bgClassName:`bg-red-900`,textClassName:`text-yellow-300`,children:(0,y.jsxs)(`div`,{className:`flex items-center`,children:[(0,y.jsx)(_,{className:`mr-2 h-5 w-5`}),(0,y.jsx)(`span`,{children:`WARNING`})]})}),code:`<GlitchButton
  glitchOnHover={true}
  glitchColors={{ primary: "#ff3e00", secondary: "#ffcc00" }}
  className="text-sm sm:text-base bg-red-900 text-yellow-300 rounded-lg" bgClassName="bg-red-900" textClassName="text-yellow-300"
>
  <div className="flex items-center">
    <ShieldCheck className="mr-2 h-5 w-5" />
    <span>WARNING</span>
  </div>
</GlitchButton>`},{name:`Subscribe`,description:`Blue subscribe button with hover glitch`,component:(0,y.jsx)(b,{glitchOnHover:!0,glitchColors:{primary:`#00aaff`,secondary:`#0044ff`},className:`text-sm sm:text-base bg-blue-950 text-blue-300`,bgClassName:`bg-blue-950`,textClassName:`text-blue-300`,children:(0,y.jsxs)(`div`,{className:`flex items-center`,children:[(0,y.jsx)(u,{className:`mr-2 h-5 w-5`}),(0,y.jsx)(`span`,{children:`SUBSCRIBE`})]})}),code:`<GlitchButton
  glitchOnHover={true}
  glitchColors={{ primary: "#00aaff", secondary: "#0044ff" }}
  className="text-sm sm:text-base bg-blue-950 text-blue-300" bgClassName="bg-blue-950" textClassName="text-blue-300"
>
  <div className="flex items-center">
    <Mail className="mr-2 h-5 w-5" />
    <span>SUBSCRIBE</span>
  </div>
</GlitchButton>`},{name:`Nyx UI`,description:`Purple themed button with cyan glitch`,component:(0,y.jsx)(b,{glitchColors:{primary:`#be21ed`,secondary:`#00ffcc`},className:`text-sm sm:text-base bg-purple-950`,bgClassName:`bg-purple-950`,children:(0,y.jsxs)(`div`,{className:`flex items-center`,children:[(0,y.jsx)(p,{className:`mr-1 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5`}),(0,y.jsx)(`span`,{children:`Nyx UI`})]})}),code:`<GlitchButton
  glitchColors={{ primary: "#be21ed", secondary: "#00ffcc" }}
  className="text-sm sm:text-base bg-purple-950" bgClassName="bg-purple-950"
>
  <div className="flex items-center">
    <MoonIcon className="mr-1 sm:mr-2 h-4 w-4 sm:h-5 sm:w-5" />
    <span>Nyx UI</span>
  </div>
</GlitchButton>`},{name:`More Info`,description:`Indigo info button with custom glitch colors`,component:(0,y.jsx)(b,{glitchOnHover:!0,glitchColors:{primary:`#5500ff`,secondary:`#00ddff`},className:`text-sm sm:text-base bg-indigo-800 text-indigo-100 rounded-lg`,bgClassName:`bg-indigo-800`,textClassName:`text-indigo-100`,children:(0,y.jsxs)(`div`,{className:`flex items-center`,children:[(0,y.jsx)(i,{className:`mr-2 h-5 w-5`}),(0,y.jsx)(`span`,{children:`MORE INFO`})]})}),code:`<GlitchButton
  glitchOnHover={true}
  glitchColors={{ primary: "#5500ff", secondary: "#00ddff" }}
  className="text-sm sm:text-base bg-indigo-800 text-indigo-100 rounded-lg" bgClassName="bg-indigo-800" textClassName="text-indigo-100"
>
  <div className="flex items-center">
    <Info className="mr-2 h-5 w-5" />
    <span>MORE INFO</span>
  </div>
</GlitchButton>`},{name:`Enter The Void`,description:`Dark themed button with arrow and hover glitch`,component:(0,y.jsx)(b,{glitchOnHover:!0,className:`text-sm sm:text-base bg-slate-900 text-white`,bgClassName:`bg-slate-900`,textClassName:`text-white`,children:(0,y.jsxs)(`div`,{className:`flex items-center gap-2`,children:[(0,y.jsx)(`span`,{children:`ENTER THE VOID`}),(0,y.jsx)(t,{className:`h-5 w-5`})]})}),code:`<GlitchButton
  glitchOnHover={true}
  className="text-sm sm:text-base bg-slate-900 text-white" bgClassName="bg-slate-900" textClassName="text-white"
>
  <div className="flex items-center gap-2">
    <span>ENTER THE VOID</span>
    <ArrowRight className="h-5 w-5" />
  </div>
</GlitchButton>`},{name:`The Matrix`,description:`Matrix themed green button`,component:(0,y.jsx)(b,{className:`text-sm sm:text-base bg-green-600 text-black font-extrabold rounded-lg`,bgClassName:`bg-green-600`,textClassName:`text-black`,children:`The Matrix`}),code:`<GlitchButton className="text-sm sm:text-base bg-green-600 text-black font-extrabold rounded-lg" bgClassName="bg-green-600" textClassName="text-black">
  The Matrix
</GlitchButton>`},{name:`Hacker Man`,description:`Hacker themed button with red/blue glitch`,component:(0,y.jsx)(b,{glitchColors:{primary:`#FF0000`,secondary:`#0000FF`},className:`text-sm sm:text-base bg-black text-white rounded-lg`,bgClassName:`bg-black`,textClassName:`text-white`,children:`Hacker Man`}),code:`<GlitchButton
  glitchColors={{ primary: "#FF0000", secondary: "#0000FF" }}
  className="text-sm sm:text-base bg-black text-white rounded-lg" bgClassName="bg-black" textClassName="text-white"
>
  Hacker Man
</GlitchButton>`}];export{S as GlitchButtonDemo,C as glitchButtons};