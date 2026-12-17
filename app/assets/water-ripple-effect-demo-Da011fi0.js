import{Ct as e,in as t,sn as n}from"./index-D3dS--gs.js";import{A as r,E as i,L as a,N as o,T as s,_ as c,j as l,o as u,t as d,v as f,x as p}from"./three.module-AEXjuKIN.js";var m=n(t(),1),h=e();function g({imageSrc:e,width:t=920,height:n=955,waveIntensity:g=.006,rippleIntensity:_=.012,animationSpeed:v=1,hoverRippleMultiplier:y=4,transitionSpeed:b=.08,className:x=``,containerClassName:S=``,scale:C=1,waveFrequency:w=10,rippleFrequency:T=20,distortionAmount:E=.008,onHover:D,onLeave:O,...k}){let A=(0,m.useRef)(null),j=(0,m.useRef)(null),M=(0,m.useRef)(null),N=(0,m.useRef)(null),P=(0,m.useRef)({x:.5,y:.5}),F=(0,m.useRef)(0),I=(0,m.useRef)(!1);return(0,m.useEffect)(()=>{let m=A.current;if(!m)return;let h=new r,x=new s(75,t/n,.1,1e3),S=new d({antialias:!0,alpha:!0,powerPreference:`high-performance`,precision:`highp`});S.setSize(t,n),S.setPixelRatio(Math.min(window.devicePixelRatio,2)),S.setClearColor(0,0),m.appendChild(S.domElement);let C=new o().load(e,e=>{e.magFilter=c,e.minFilter=f,e.wrapS=u,e.wrapT=u,e.generateMipmaps=!0,e.needsUpdate=!0}),k=new l({uniforms:{texture1:{value:C},time:{value:0},mouse:{value:new a(.5,.5)},hoverIntensity:{value:.3},waveIntensity:{value:g},rippleIntensity:{value:_},animationSpeed:{value:v},waveFrequency:{value:w},rippleFrequency:{value:T},distortionAmount:{value:E}},vertexShader:`
      varying vec2 vUv;
      varying vec2 vPosition;

      void main() {
        vUv = uv;
        vPosition = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,fragmentShader:`
      uniform sampler2D texture1;
      uniform float time;
      uniform vec2 mouse;
      uniform float hoverIntensity;
      uniform float waveIntensity;
      uniform float rippleIntensity;
      uniform float animationSpeed;
      uniform float waveFrequency;
      uniform float rippleFrequency;
      uniform float distortionAmount;
      varying vec2 vUv;
      varying vec2 vPosition;

      // Improved smoothstep for better interpolation
      float smoothwave(float x) {
        return sin(x) * 0.5 + 0.5;
      }

      void main() {
        vec2 uv = vUv;
        
        // Reduced intensity for global waves to preserve image quality
        float waveScale = waveIntensity * 0.5; // Reduce default intensity
        
        // More subtle global wavy distortion
        float wave1 = sin(uv.x * waveFrequency + time * animationSpeed * 2.0) * waveScale;
        float wave2 = sin(uv.y * (waveFrequency * 0.8) + time * animationSpeed * 1.5) * (waveScale * 0.8);
        float wave3 = sin((uv.x + uv.y) * (waveFrequency * 1.2) + time * animationSpeed * 2.5) * (waveScale * 0.3);
        
        // Mouse-based ripples with falloff
        float dist = distance(uv, mouse);
        float rippleScale = rippleIntensity * 0.7; // Reduce ripple intensity
        
        // Improved falloff function for smoother transitions
        float falloff = exp(-dist * 4.0);
        
        float mouseWave1 = sin(dist * rippleFrequency - time * animationSpeed * 4.0) * 
                          falloff * hoverIntensity * rippleScale;
        float mouseWave2 = sin(dist * (rippleFrequency * 0.75) - time * animationSpeed * 3.0) * 
                          falloff * hoverIntensity * (rippleScale * 0.6);
        
        // More controlled expanding ripples
        float ripple1 = sin(length(uv - mouse) * (rippleFrequency * 1.25) - time * animationSpeed * 5.0) * 
                       exp(-length(uv - mouse) * 5.0) * hoverIntensity * (rippleScale * 0.8);
        float ripple2 = sin(length(uv - mouse) * (rippleFrequency * 0.9) - time * animationSpeed * 3.5) * 
                       exp(-length(uv - mouse) * 4.0) * hoverIntensity * (rippleScale * 0.6);
        
        // Combine waves with reduced intensity
        float totalWave = (wave1 + wave2 + wave3 + mouseWave1 + mouseWave2 + ripple1 + ripple2) * 0.5;
        
        // More subtle distortion
        float distortScale = distortionAmount * 0.6;
        vec2 distortion = vec2(
          sin(uv.x * (waveFrequency * 0.8) + time * animationSpeed * 1.8) * distortScale * 0.4 + 
          sin(uv.y * (waveFrequency * 0.6) + time * animationSpeed * 2.2) * distortScale * 0.3,
          sin(uv.y * (waveFrequency * 0.7) + time * animationSpeed * 1.6) * distortScale * 0.4 + 
          sin(uv.x * (waveFrequency * 0.9) + time * animationSpeed * 2.0) * distortScale * 0.3
        );
        
        // Reduced mouse-based radial distortion
        vec2 mouseDir = uv - mouse;
        float mouseDist = length(mouseDir);
        vec2 mouseDistortion = normalize(mouseDir) * sin(mouseDist * rippleFrequency - time * animationSpeed * 4.0) * 
                              exp(-mouseDist * 4.0) * hoverIntensity * distortScale * 0.5;
        
        // Combine distortions with reduced intensity
        vec2 finalDistortion = (distortion + mouseDistortion) * 0.7 + vec2(totalWave * 0.2, totalWave * 0.2);
        
        // Apply distortion to UV coordinates
        vec2 distortedUv = uv + finalDistortion;
        
        // Clamp UV coordinates to prevent sampling outside texture bounds
        distortedUv = clamp(distortedUv, 0.0, 1.0);
        
        // Sample texture with distorted coordinates
        vec4 color = texture2D(texture1, distortedUv);
        
        gl_FragColor = color;
      }
    `,transparent:!0}),L=t/n,R=new i(4*L,4,64,64),z=new p(R,k);h.add(z),x.position.z=3,j.current=h,M.current=S,N.current=k;let B=e=>{let t=S.domElement.getBoundingClientRect(),n=(e.clientX-t.left)/t.width,r=1-(e.clientY-t.top)/t.height;P.current={x:n,y:r}},V=()=>{I.current=!0,D?.()},H=()=>{I.current=!1,O?.()};S.domElement.addEventListener(`mousemove`,B),S.domElement.addEventListener(`mouseenter`,V),S.domElement.addEventListener(`mouseleave`,H);let U=()=>{if(F.current+=.016,N.current){N.current.uniforms.time.value=F.current,N.current.uniforms.mouse.value.set(P.current.x,P.current.y);let e=I.current?y:.3,t=N.current.uniforms.hoverIntensity.value;N.current.uniforms.hoverIntensity.value+=(e-t)*b}M.current&&j.current&&M.current.render(j.current,x),requestAnimationFrame(U)};return U(),()=>{S.domElement.removeEventListener(`mousemove`,B),S.domElement.removeEventListener(`mouseenter`,V),S.domElement.removeEventListener(`mouseleave`,H),m&&S.domElement&&m.contains(S.domElement)&&m.removeChild(S.domElement),S.dispose(),R.dispose(),k.dispose(),C.dispose()}},[e,t,n,g,_,v,y,b,w,T,E,D,O]),(0,h.jsx)(`div`,{className:`w-full flex justify-center items-center ${S}`,children:(0,h.jsx)(`div`,{className:`relative`,children:(0,h.jsx)(`div`,{ref:A,className:`transition-transform duration-300 ${x}`,style:{transform:`scale(${C})`}})})})}function _(){return(0,h.jsx)(`div`,{children:(0,h.jsx)(g,{imageSrc:`/assets/images/water-ripple-effect/art.jpg`,height:620,width:600})})}export{_ as default};