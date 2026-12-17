import{Ct as e,M as t,U as n,in as r,kt as i,sn as a}from"./index-D3dS--gs.js";import{t as o}from"./check-vcTD9l8K.js";import{t as s}from"./copy-C5MLWZo1.js";var c=a(r(),1),l=e(),u=`#version 300 es
in vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`,d=`#version 300 es
precision highp float;

uniform vec2  u_resolution;
uniform float u_time;
uniform float u_repetition;
uniform float u_softness;
uniform float u_shiftRed;
uniform float u_shiftBlue;
uniform float u_distortion;
uniform float u_angle;
uniform float u_scale;

out vec4 fragColor;

// a small, smooth 2D noise, for the stripes' wobble
vec2 hash(vec2 p) {
  p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return -1.0 + 2.0 * fract(sin(p) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dot(hash(i), f), dot(hash(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
    mix(dot(hash(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash(i + vec2(1, 1)), f - vec2(1, 1)), u.x),
    u.y
  );
}

// One stripe of reflected light, for a position x from 0 to 1 across it. It
// starts with a hard step up from dark to bright: a thin bright band, then a
// thin dark line with a glint inside it, then bright again, fading slowly to
// dark across the rest of the stripe, ready for the next hard step. e is how
// soft each edge is.
float stripe(float x, float e) {
  const float LIGHT = 1.0;
  const float DARK = 0.0;
  const float BAND = 0.055;  // the thin bright band
  const float LINE = 0.075;  // the thin dark line after it
  float v = mix(DARK, LIGHT, smoothstep(0.0, 2.0 * e, x));     // the hard step up
  v = mix(v, DARK, smoothstep(BAND, BAND + 2.0 * e, x));        // the dark line
  v = mix(v, LIGHT, smoothstep(BAND + 0.25 * LINE, BAND + 0.25 * LINE + 2.0 * e, x)); // a glint in it
  v = mix(v, DARK, smoothstep(BAND + 0.35 * LINE, BAND + 0.35 * LINE + 2.0 * e, x));
  // bright again, then the long slow fade down to dark
  float start = BAND + LINE;
  float fade = mix(LIGHT, DARK, smoothstep(0.0, 1.0, (x - start) / (1.0 - start)));
  v = mix(v, fade, smoothstep(start, start + 2.0 * e, x));
  return v;
}

void main() {
  // centred, measured in heights, then zoomed in, with a small offset so the
  // window doesn't sit dead centre
  vec2 p = (gl_FragCoord.xy - 0.5 * u_resolution) / u_resolution.y;
  p = p / u_scale + vec2(0.1, -0.1);

  float t = 0.3 * u_time;

  // The stripes are arcs of big circles around a point off to one side, the
  // way reflections curve over a rounded surface: zoomed in this far, they
  // run long and shallow across the button, bowing gently.
  float a = radians(u_angle - 30.0);
  vec2 n = vec2(sin(a), cos(a));
  vec2 centre = -0.6 * n;
  float across = length(p - centre);
  float along = dot(p, vec2(n.y, -n.x));

  // how near the middle of the surface a point is: 1 there, less further out
  float dome = clamp(1.0 - pow(1.8 * length(p), 1.2), 0.0, 1.0);

  // a slow wobble of noise through them, so they never sit still
  float wobble = noise(p * 2.0 - t);
  float phase = across + (0.02 + 0.25 * u_distortion) * wobble;
  // spaced so a band and most of its fade span the button
  phase = phase * 1.05 * u_repetition - t;

  // the prism: red reads a touch ahead, blue a touch behind, a little more
  // away from the middle
  float spread = 0.5 + 0.3 * (1.0 - dome);
  float pr = phase + spread * u_shiftRed / 20.0;
  float pb = phase - 1.3 * spread * u_shiftBlue / 20.0;

  // edge softness, plus a pixel's worth so hard edges don't alias
  float e = u_softness / 22.0 + 0.001;
  float r = stripe(fract(pr), e + fwidth(pr));
  float g = stripe(fract(phase), e + fwidth(phase));
  float b = stripe(fract(pb), e + fwidth(pb));

  // white-blue highlights, and shadows with some blue in them, more toward one end,
  // so the mid-tones of the fade read lavender-grey rather than neutral
  vec3 light = vec3(0.98, 0.98, 1.0);
  vec3 dark = vec3(0.10, 0.10, 0.14 + 0.10 * smoothstep(-0.3, 0.2, along));
  vec3 col = vec3(mix(dark.r, light.r, r), mix(dark.g, light.g, g), mix(dark.b, light.b, b));
  fragColor = vec4(col, 1.0);
}
`;function f(e,t,n){let r=document.createElement(`canvas`);r.style.cssText=`position:absolute;inset:0;width:100%;height:100%;display:block`;let i=r.getContext(`webgl2`,{premultipliedAlpha:!0,antialias:!1,powerPreference:`low-power`});if(!i)return null;let a=(e,t)=>{let n=i.createShader(e);return n?(i.shaderSource(n,t),i.compileShader(n),i.getShaderParameter(n,i.COMPILE_STATUS)?n:null):null},o=a(i.VERTEX_SHADER,u),s=a(i.FRAGMENT_SHADER,d),c=i.createProgram();if(!o||!s||!c||(i.attachShader(c,o),i.attachShader(c,s),i.linkProgram(c),!i.getProgramParameter(c,i.LINK_STATUS)))return null;i.useProgram(c);let l=i.createBuffer();i.bindBuffer(i.ARRAY_BUFFER,l),i.bufferData(i.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),i.STATIC_DRAW);let f=i.getAttribLocation(c,`a_pos`);i.enableVertexAttribArray(f),i.vertexAttribPointer(f,2,i.FLOAT,!1,0,0);let p=e=>i.getUniformLocation(c,e),m={resolution:p(`u_resolution`),time:p(`u_time`),repetition:p(`u_repetition`),softness:p(`u_softness`),shiftRed:p(`u_shiftRed`),shiftBlue:p(`u_shiftBlue`),distortion:p(`u_distortion`),angle:p(`u_angle`),scale:p(`u_scale`)},h=e=>{i.uniform1f(m.repetition,e.repetition),i.uniform1f(m.softness,e.softness),i.uniform1f(m.shiftRed,e.shiftRed),i.uniform1f(m.shiftBlue,e.shiftBlue),i.uniform1f(m.distortion,e.distortion),i.uniform1f(m.angle,e.angle),i.uniform1f(m.scale,e.scale)};h(t),e.appendChild(r);let g=()=>{let t=Math.min(window.devicePixelRatio||1,2);r.width=Math.max(1,Math.round(e.clientWidth*t)),r.height=Math.max(1,Math.round(e.clientHeight*t)),i.viewport(0,0,r.width,r.height),i.uniform2f(m.resolution,r.width,r.height)};g();let _=new ResizeObserver(g);_.observe(e);let v=!0,y=new IntersectionObserver(([e])=>{v=e?.isIntersecting??!0});y.observe(e);let b=window.matchMedia(`(prefers-reduced-motion: reduce)`).matches,x=2.8,S=n,C=performance.now(),w=0,T=e=>{w=requestAnimationFrame(T);let t=Math.min((e-C)/1e3,.1);C=e,v&&(b||(x+=t*S),i.uniform1f(m.time,x),i.drawArrays(i.TRIANGLES,0,3))};return w=requestAnimationFrame(T),{canvas:r,setSpeed:e=>{S=e},setUniforms:h,dispose:()=>{cancelAnimationFrame(w),_.disconnect(),y.disconnect(),i.deleteBuffer(l),i.deleteProgram(c),i.deleteShader(o),i.deleteShader(s),r.remove()}}}function p({children:e,className:t,surfaceClassName:r,rimWidth:i=2,repetition:a=4,softness:o=.5,shiftRed:s=.3,shiftBlue:u=.3,distortion:d=0,angle:p=45,scale:m=8,speed:h=.6,disableRipple:g=!1,onClick:_,onMouseEnter:v,onMouseLeave:y,...b}){let x=(0,c.useRef)(null),S=(0,c.useRef)(null),C=(0,c.useRef)(null),w=(0,c.useRef)(h),T=(0,c.useRef)(!1),[E,D]=(0,c.useState)(!1),[O,k]=(0,c.useState)([]),A=(0,c.useRef)(0),j={repetition:a,softness:o,shiftRed:s,shiftBlue:u,distortion:d,angle:p,scale:m},M=(0,c.useRef)(j);M.current=j;let N=(0,c.useCallback)(e=>{w.current=e,C.current?.setSpeed(e)},[]);(0,c.useEffect)(()=>{N(T.current?h*1.7:h)},[h,N]),(0,c.useEffect)(()=>{let e=x.current;if(!e)return;let t=null;try{t=f(e,M.current,w.current)}catch{t=null}if(!t){D(!0);return}C.current=t;let n=e=>{e.preventDefault(),t?.dispose(),C.current=null,D(!0)};return t.canvas.addEventListener(`webglcontextlost`,n),()=>{t?.canvas.removeEventListener(`webglcontextlost`,n),t?.dispose(),C.current=null}},[]),(0,c.useEffect)(()=>{C.current?.setUniforms({repetition:a,softness:o,shiftRed:s,shiftBlue:u,distortion:d,angle:p,scale:m})},[a,o,s,u,d,p,m]);let P=(0,c.useCallback)(e=>{T.current=!0,N(h*1.7),v?.(e)},[h,N,v]),F=(0,c.useCallback)(e=>{T.current=!1,N(h),y?.(e)},[h,N,y]),I=(0,c.useCallback)(e=>{if(N(h*4),window.setTimeout(()=>{N(T.current?h*1.7:h)},300),!g&&S.current){let t=S.current.getBoundingClientRect(),n=A.current++;k(r=>[...r,{x:e.clientX-t.left,y:e.clientY-t.top,id:n}]),window.setTimeout(()=>{k(e=>e.filter(e=>e.id!==n))},600)}_?.(e)},[h,N,g,_]);return(0,l.jsxs)(`button`,{ref:S,onClick:I,onMouseEnter:P,onMouseLeave:F,className:n(`group relative isolate inline-flex items-center justify-center overflow-hidden rounded-full`,`px-6 py-3 text-sm font-medium outline-none transition-transform duration-150`,`text-neutral-700 dark:text-neutral-300`,`focus-visible:ring-2 focus-visible:ring-neutral-400 focus-visible:ring-offset-2`,`focus-visible:ring-offset-white dark:focus-visible:ring-offset-neutral-950`,`active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50`,`shadow-lg shadow-black/20 dark:shadow-black/50`,t),...b,children:[(0,l.jsxs)(`span`,{"aria-hidden":!0,className:`pointer-events-none absolute inset-0 -z-10 rounded-full`,children:[(0,l.jsx)(`span`,{ref:x,className:`relative block h-full w-full rounded-full [&>canvas]:rounded-full`}),E&&(0,l.jsx)(`span`,{className:`absolute inset-0 rounded-full bg-[linear-gradient(110deg,#2e2e33_0%,#d8d8e0_25%,#4a4a52_50%,#f2f2f7_70%,#2e2e33_100%)]`})]}),(0,l.jsx)(`span`,{"aria-hidden":!0,className:n(`pointer-events-none absolute -z-10 rounded-full`,`bg-gradient-to-b from-neutral-100 to-white`,`dark:from-neutral-800 dark:to-black`,r),style:{inset:i}}),(0,l.jsx)(`span`,{className:`relative z-10 inline-flex items-center gap-2`,children:e}),O.map(e=>(0,l.jsx)(`span`,{"aria-hidden":!0,className:`animate-liquid-metal-ripple pointer-events-none absolute z-20 h-5 w-5 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0)_70%)]`,style:{left:e.x,top:e.y}},e.id))]})}var m=({children:e,onClick:t,isCopied:n})=>(0,l.jsxs)(`div`,{className:`group relative flex h-52 cursor-pointer flex-col items-center justify-center rounded-lg border border-gray-300 p-3 transition-shadow duration-200 hover:border-zinc-500 dark:border-zinc-800 hover:dark:border-zinc-500`,onClick:t,children:[(0,l.jsx)(`div`,{className:`mb-4`,children:e}),(0,l.jsx)(`div`,{className:`absolute top-2 right-2`,children:n?(0,l.jsx)(o,{className:`h-3 w-3 text-green-500 transition-all duration-200`}):(0,l.jsx)(s,{className:`h-3 w-3 text-zinc-300 group-hover:text-zinc-500 dark:text-zinc-700 group-hover:dark:text-zinc-500`})})]}),h=()=>{let[e,n]=(0,c.useState)(null),r=(e,r)=>{navigator.clipboard.writeText(e.code).then(()=>{t.success(`Copied to clipboard`),n(r),setTimeout(()=>n(null),2e3)}).catch(()=>t.error(`Error copying to clipboard`))};return(0,l.jsx)(`div`,{className:`w-full px-4 pb-4`,children:(0,l.jsx)(`div`,{className:`mx-auto grid w-full max-w-7xl grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3`,children:g.map((t,n)=>(0,l.jsx)(m,{onClick:()=>r(t,n),isCopied:e===n,children:t.component},t.name))})})},g=[{name:`Steel`,description:`The stock settings: shallow arcs, crisp lines and a thin gold/blue fringe`,component:(0,l.jsx)(p,{children:`Steel`}),code:`<LiquidMetalButton>Steel</LiquidMetalButton>`},{name:`Chrome`,description:`No fringe at all: plain polished steel`,component:(0,l.jsx)(p,{shiftRed:0,shiftBlue:0,children:`Chrome`}),code:`<LiquidMetalButton shiftRed={0} shiftBlue={0}>Chrome</LiquidMetalButton>`},{name:`Prism`,description:`Red and blue pulled well apart for a wide rainbow edge`,component:(0,l.jsx)(p,{shiftRed:1,shiftBlue:1,children:`Prism`}),code:`<LiquidMetalButton shiftRed={1} shiftBlue={1}>Prism</LiquidMetalButton>`},{name:`Satin`,description:`Soft edges between light and dark`,component:(0,l.jsx)(p,{softness:1,children:`Satin`}),code:`<LiquidMetalButton softness={1}>Satin</LiquidMetalButton>`},{name:`Razor`,description:`Hard edges with no blur`,component:(0,l.jsx)(p,{softness:0,children:`Razor`}),code:`<LiquidMetalButton softness={0}>Razor</LiquidMetalButton>`},{name:`Busy`,description:`More stripes of light across the rim`,component:(0,l.jsx)(p,{repetition:8,children:`Busy`}),code:`<LiquidMetalButton repetition={8}>Busy</LiquidMetalButton>`},{name:`Broad`,description:`Fewer, wider bands`,component:(0,l.jsx)(p,{repetition:2,children:`Broad`}),code:`<LiquidMetalButton repetition={2}>Broad</LiquidMetalButton>`},{name:`Molten`,description:`Noise bends the stripes into a liquid wobble`,component:(0,l.jsx)(p,{distortion:.6,children:`Molten`}),code:`<LiquidMetalButton distortion={0.6}>Molten</LiquidMetalButton>`},{name:`Crosswind`,description:`Stripes running the other diagonal`,component:(0,l.jsx)(p,{angle:135,children:`Crosswind`}),code:`<LiquidMetalButton angle={135}>Crosswind</LiquidMetalButton>`},{name:`Rush`,description:`A faster flow`,component:(0,l.jsx)(p,{speed:1.8,children:`Rush`}),code:`<LiquidMetalButton speed={1.8}>Rush</LiquidMetalButton>`},{name:`Icon`,description:`Square, icon-only, with a label for screen readers`,component:(0,l.jsx)(p,{className:`aspect-square w-12 px-0 py-0`,"aria-label":`Sparkle`,children:(0,l.jsx)(i,{className:`size-4`,"aria-hidden":!0})}),code:`<LiquidMetalButton
  className="aspect-square w-12 px-0 py-0"
  aria-label="Sparkle"
>
  <Sparkles className="size-4" aria-hidden />
</LiquidMetalButton>`},{name:`Inverted`,description:`Metal rim over a light surface`,component:(0,l.jsx)(p,{surfaceClassName:`bg-gradient-to-b from-white to-neutral-200 dark:from-neutral-100 dark:to-neutral-300`,className:`text-neutral-800 dark:text-neutral-900`,children:`Inverted`}),code:`<LiquidMetalButton
  surfaceClassName="bg-gradient-to-b from-white to-neutral-200 dark:from-neutral-100 dark:to-neutral-300"
  className="text-neutral-800 dark:text-neutral-900"
>
  Inverted
</LiquidMetalButton>`}];export{h as LiquidMetalButtonDemo,g as liquidMetalButtons};