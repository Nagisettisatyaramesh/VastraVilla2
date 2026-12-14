/**
 * Silk, as GLSL. Two shapes share one weave:
 *  - DRAPE: the hero cloth, a pleated length drawn across the photograph
 *  - RIBBON: the six-yard installation, a long saree hanging in space
 *
 * Fold geometry is evaluated three times per vertex so normals and thread directions are exact,
 * then lit per pixel as satin: highlights stretch across the floating threads instead of forming
 * round plastic spots, and the colour shifts with the viewing angle the way shot silk does.
 */
const noise = /* glsl */ `
vec3 hash3(vec2 p){ vec3 q = vec3(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3)), dot(p,vec2(419.2,371.9))); return fract(sin(q)*43758.5453); }
float vnoise(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash3(i).x, hash3(i+vec2(1,0)).x, f.x), mix(hash3(i+vec2(0,1)).x, hash3(i+vec2(1,1)).x, f.x), f.y)*2.-1.;
}
`;

export const drapeShape = /* glsl */ `
uniform float uTime, uAspect, uIn, uClose, uPortrait;
uniform vec2 uPointer;
uniform float uStir;
${noise}
// leading edge of the cloth, 0..1 across the frame, at height v
float drapeEdge(float v){
  float sway = .010*sin(uTime*.42+v*3.2) + .006*sin(uTime*.71+v*6.1);
  float rest = mix(.465 + .155*pow(1.-v,1.7) - .10*v + .035*sin(v*4.2+.6), .60 + .045*sin(v*3.3+.4) - .05*v, uPortrait);
  float shut = 1.16 + .05*sin(v*5.);
#ifdef VEIL
  rest += mix(.022 + .06*pow(1.-v,1.5) + .012*sin(v*6.+1.3+uTime*.21), .065 + .03*sin(v*5.+2.+uTime*.2), uPortrait);
  sway *= 1.5;
#endif
  return mix(-.12, mix(rest, shut, uClose), uIn) + sway*(1.-uClose*.7);
}
vec3 drapeAt(vec2 uv){
  float u = uv.x, v = uv.y;
  float e = drapeEdge(v);
  float slack = 1. - .62*uClose;                       // pleats open as the cloth is drawn across
  float drift = .05*vnoise(vec2(v*1.6, uTime*.09)) + .035*vnoise(vec2(v*3.4+7., uTime*.13));
  float w = u + drift + .16*(1.-v)*(u-.15);             // pleats fan out towards the floor
  float depth = mix(.55, 1., smoothstep(0.,.75,1.-v));
  float p1 = w*31.4 + .9*vnoise(vec2(w*3.1, v*.7));
  float p2 = w*52.7 + 1.7 + 1.3*vnoise(vec2(w*2.3+9., v*1.1 + uTime*.03));
  float a1 = .074*depth*slack*(.65+.5*vnoise(vec2(w*4.3, 2.)));
  float a2 = .030*depth*slack;
  float z = a1*sin(p1) + a2*sin(p2);
  float x = u - (.55*a1*cos(p1) + .45*a2*cos(p2))*.62;  // trochoidal: ridges tighten, valleys stay broad
  // slow diagonal tension across the pleats
  z += .030*slack*vnoise(vec2(u*5.+v*3.4, v*2.6-u*2.+uTime*.05));
#ifdef VEIL
  z = z*.62 + .03*sin(u*17. + v*4. + uTime*.4) - .10;       // a lighter cloth: broader, softer folds, hanging behind
#endif
  z += .020*sin(v*5.5 + u*7. - uTime*.55)*(1.-v*.6);
  vec2 d = vec2(x*e, v) - mix(uPointer, uPointer.yx, uPortrait);
  d.x *= mix(uAspect, 1./uAspect, uPortrait);
  float g = exp(-dot(d,d)*16.);
  z += uStir*g*(.10 + .05*sin(length(d)*26. - uTime*5.));
  x = x*e;
  vec2 land = vec2(((x*1.06-.06)*2.-1.)*uAspect, v*2.3-1.15);
  vec2 port = vec2((v*2.-1.)*uAspect*1.25, (x*1.06-.06)*2.-1.);
  return vec3(mix(land, port, uPortrait), z*mix(1.5,1.15,uPortrait));
}
`;

export const drapeVertex = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vT, vB, vP; varying float vZ;
${drapeShape}
void main(){
  vUv = uv;
  vec3 p = drapeAt(uv);
  float h = .0016;
  vec3 du = drapeAt(uv+vec2(h,0.)) - p, dv = drapeAt(uv+vec2(0.,h*2.)) - p;
  vT = normalize(du); vB = normalize(dv);
  vN = normalize(cross(du,dv)) * mix(1.,-1.,uPortrait);
  vP = p; vZ = p.z;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}
`;

/** The second layer: sheer champagne organza. It is nearly clear face-on and gathers colour where the cloth turns away. */
export const veilFragment = /* glsl */ `
precision highp float;
varying vec2 vUv; varying vec3 vN, vT, vB, vP; varying float vZ;
uniform vec3 uGold; uniform vec2 uKey; uniform float uIn, uClose;
void main(){
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if(dot(N,V)<0.) N = -N;
  vec3 L = normalize(vec3(.62+uKey.x,.50+uKey.y,.66)), H = normalize(L+V);
  float turn = pow(1.-max(0.,dot(N,V)),1.35), t = dot(normalize(vT),H);
  float sheen = pow(max(0.,1.-t*t),48.)*max(0.,dot(N,L));
  vec2 c = vUv*vec2(1150.,760.); float px = max(fwidth(c.x),fwidth(c.y));
  float net = mix(1., .72+.56*(sin(c.x*3.1416)*.5+.5)*(sin(c.y*3.1416)*.5+.5), 1.-smoothstep(.4,1.2,px));
  float edge = (1.-vUv.x)/.008, hem = 1.-smoothstep(.8,1.,edge);
  vec3 col = mix(vec3(.62,.45,.36), vec3(.98,.86,.70), .35+.65*max(0.,dot(N,L))) + sheen*vec3(1.,.9,.74)*.55;
  col = mix(col, uGold*(.55+1.3*max(0.,dot(N,L))+sheen), hem);
  float a = (.10 + .50*turn + .22*sheen)*net;
  a = mix(a, .92, hem)*smoothstep(0.,.25,uIn)*(1.-smoothstep(.55,.95,uClose));
  gl_FragColor = vec4(col, a);
  #include <colorspace_fragment>
}
`;

/** Soft contact shadow the cloth throws on the photograph behind it. */
export const shadowVertex = /* glsl */ `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy*2.,.9,1.); }`;
export const shadowFragment = /* glsl */ `
varying vec2 vUv;
${drapeShape}
void main(){
  vec2 p = mix(vUv, vUv.yx, uPortrait);
  float d = p.x - (drapeEdge(p.y)*1.06-.06);
  float a = .62*exp(-max(d,0.)*9.) + .25*exp(-max(d,0.)*32.);
  gl_FragColor = vec4(.055,.012,.026, a*uIn*(1.-uClose));
}
`;

export const ribbonShape = /* glsl */ `
uniform float uTime, uSpread, uStir;
uniform vec3 uTouch;
${noise}
const float LEN = 11.;
vec3 ribbonAt(vec2 uv){
  float s = uv.x, w = uv.y - .5;
  float t = uTime;
  float x = (s-.5)*LEN;
  float br = .22*sin(t*.23);
  vec3 c = vec3(x, .40*sin(x*.62+br) + .08*sin(x*1.5+.8*sin(t*.2)), .62*cos(x*.48+.3+br));
  float th = .60*sin(x*.55+1.9+br) + .22*sin(x*1.15+.9*sin(t*.17));
  float width = 2.15*(1.-.16*(.5+.5*sin(x*.8+.7)));
  vec3 across = vec3(.10*sin(x*.7), cos(th), sin(th));
  vec3 face = normalize(cross(vec3(1.,.21*cos(x*.62+.5),-.3*sin(x*.48+.3)), across));
  // gathers run along the length and loosen towards the free end (the pallu)
  float loose = mix(1., .42, smoothstep(.36,.06,s));
  float q = w + .05*vnoise(vec2(x*.7, t*.10)) ;
  float p1 = q*17. + 1.5*vnoise(vec2(x*.42, q*1.3+t*.04));
  float p2 = q*33. + 2.1*vnoise(vec2(x*.8+4., q*2.));
  float a1 = .125*loose*(1.-uSpread*.45), a2 = .036*loose;
  float z = a1*sin(p1) + a2*sin(p2);
  float y = w - (.6*a1*cos(p1) + .4*a2*cos(p2))*.34;
  // wind: a travelling swell, strongest at the free end
  float wind = mix(.035,.16, smoothstep(.45,0.,s));
  z += wind*sin(x*1.9 + w*1.4 + t*.95) + .5*wind*vnoise(vec2(x*1.3+t*.35, w*2.4));
  vec3 p = c + across*(y*width) + face*z;
  vec2 d = p.xy - uTouch.xy;
  float g = exp(-dot(d,d)*2.6);
  p.z -= uStir*g*(.42 + .09*sin(length(d)*9. - t*4.5));
  return p;
}
`;

export const ribbonVertex = /* glsl */ `
varying vec2 vUv; varying vec3 vN, vT, vB, vP; varying float vZ;
${ribbonShape}
void main(){
  vUv = uv;
  vec3 p = ribbonAt(uv);
  vec3 du = ribbonAt(uv+vec2(.0009,0.)) - p, dv = ribbonAt(uv+vec2(0.,.003)) - p;
  vT = normalize(du); vB = normalize(dv);
  vN = normalize(cross(du,dv));
  vP = p; vZ = 0.;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p,1.);
}
`;

/** Shared satin lighting + weave. MODE 0 = drape, 1 = ribbon. */
export const silkFragment = (mode: 0 | 1) => /* glsl */ `
precision highp float;
varying vec2 vUv; varying vec3 vN, vT, vB, vP; varying float vZ;
uniform vec3 uSilk, uShot, uEdge, uGold;
uniform sampler2D uBorderTex, uBodyTex, uPalluTex;
uniform float uTimeF, uFade;
uniform vec2 uKey;                                         // moves the window: the sweep of light as the cloth arrives, then the pointer

float satin(vec3 T, vec3 H, float n){ float d = dot(T,H); return pow(max(0.,1.-d*d), n); }
float h21(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float sn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float grain(vec2 p){ return fract(sin(dot(floor(p),vec2(12.9898,78.233)))*43758.5453); }

void main(){
  vec3 V = normalize(cameraPosition - vP);
  vec3 N = normalize(vN); if(dot(N,V)<0.) N = -N;
  vec3 T = normalize(vT), B = normalize(vB);

  // ---- weave: where gold thread floats above the silk
  float gold = 0.; vec3 ground = uSilk; vec2 cell;
#if ${mode} == 0
  float along = vUv.y*4.2, depth = (1.-vUv.x)/.085;          // border on the leading edge
  if(depth < 1.){ gold = texture2D(uBorderTex, vec2(along, depth)).r; ground = mix(uEdge, uSilk, smoothstep(.62,1.,depth)); }
  cell = vUv*vec2(1500.,900.);
#else
  float s = vUv.x*11., w = vUv.y;
  float lower = w/.17, upper = (1.-w)/.10;
  gold = texture2D(uBodyTex, vec2(s*1.15, w*2.3)).r*.95;
  ground = uSilk;
  float pal = s/1.9;
  if(pal < 1.){ gold = texture2D(uPalluTex, vec2(pal, w*1.12)).r; ground = mix(uEdge, uSilk, smoothstep(.86,1.,pal)); }
  if(lower < 1.){ gold = texture2D(uBorderTex, vec2(s*.62, lower)).r; ground = mix(uEdge, uSilk, smoothstep(.66,1.,lower)*step(1.,pal)); }
  if(upper < 1.){ gold = texture2D(uBorderTex, vec2(s*1.05, upper)).r; ground = mix(uEdge, uSilk, smoothstep(.66,1.,upper)*step(1.,pal)); }
  cell = vec2(s*520., w*900.);
#endif
#if ${mode} == 0
  float roll = 1.-smoothstep(0.,.10,depth);                    // the hem is turned under, so its edge is round and casts inwards
  N = normalize(N + T*roll*.85);
#endif
  // individual threads: only resolved when close enough not to shimmer
  float px = max(fwidth(cell.x), fwidth(cell.y));
  float near = 1.-smoothstep(.35,1.1,px);
  float thread = (sin(cell.x*3.1416)*.5+.5)*(sin(cell.y*3.1416)*.5+.5);
  float jit = grain(cell)-.5;
  N = normalize(N + near*.10*(T*(sin(cell.x*3.1416)) + B*(sin(cell.y*3.1416))) + T*jit*.05*near);

  // slubs: the long uneven threads that tell handloom silk from satin print, plus fine hand creases
#if ${mode} == 0
  vec2 sl = vec2(vUv.x*620., vUv.y*9.); vec2 sw = vec2(vUv.x*14., vUv.y*420.); vec2 cr = vec2(vUv.x*38.+vUv.y*5., vUv.y*7.);
#else
  vec2 sl = vec2(vUv.x*70., vUv.y*330.); vec2 sw = vec2(vUv.x*1500., vUv.y*7.); vec2 cr = vec2(vUv.x*30., vUv.y*26.+vUv.x*9.);
#endif
  float slub = (sn(sl)-.5)*(1.-smoothstep(.5,1.4,max(fwidth(sl.x),fwidth(sl.y)))) + .6*(sn(sw)-.5)*(1.-smoothstep(.5,1.4,max(fwidth(sw.x),fwidth(sw.y))));
  N = normalize(N + (sn(cr)-.5)*.20*B + (sn(cr*2.3+7.)-.5)*.11*T + slub*.045*T);
  ground *= 1.+slub*.11;

  // ---- light: a tall warm window from the right, a soft rose bounce from the left
  vec3 L1 = normalize(vec3(.62+uKey.x,.50+uKey.y,.66)), L2 = normalize(vec3(-.80,.18,.50)), L3 = normalize(vec3(.05,-.75,.55));
  vec3 C1 = vec3(1.0,.93,.83)*1.75, C2 = vec3(.95,.66,.66)*.62, C3 = vec3(.75,.55,.62)*.22;
  float d1 = max(0.,dot(N,L1)), d2 = max(0.,dot(N,L2)), d3 = max(0.,dot(N,L3));
  vec3 H1 = normalize(L1+V), H2 = normalize(L2+V);
  float ndv = max(0.,dot(N,V));
  float fres = pow(1.-ndv,3.);

  // shot silk: warp and weft of different colour, traded by angle
  float shot = clamp(fres*1.15 + .30*pow(1.-abs(dot(T,V)),2.)*(1.-d1), 0., 1.);
  vec3 albedo = mix(ground, uShot, shot*.42);
  float occl = mix(.34, 1., smoothstep(.15,.95,ndv));
#if ${mode} == 0
  occl *= mix(.42,1.,smoothstep(-.11,.075,vZ));
#endif

  vec3 diff = albedo*(C1*pow(d1,1.25)*.85 + C2*d2*.8 + C3*d3 + vec3(.075,.055,.065));
  float s1 = satin(T,H1,70.)*smoothstep(0.,.35,d1), s1b = satin(B,H1,12.)*pow(d1,2.), s2 = satin(T,H2,30.)*d2;
  vec3 sheen = mix(albedo*2.5+.03, vec3(1.,.86,.78), .10);
  vec3 col = diff*occl + sheen*(C1*(s1*.40+s1b*.12)*(1.+slub*.5) + C2*s2*.26)*occl + uShot*fres*.10*occl;

  // ---- zari: metal-wrapped thread, brighter and tighter than silk, with a broken glint
  float glint = .72 + .5*grain(cell*.5) ;
  vec3 gcol = uGold*(C1*(pow(d1,1.4)*.62 + satin(B,H1,70.)*1.25*glint + satin(T,H1,24.)*.5) + C2*(d2*.5+satin(B,H2,40.)*.6) + vec3(.10,.075,.05));
  gcol += vec3(1.,.9,.68)*pow(max(0.,dot(N,H1)),90.)*.9*glint;
  col = mix(col, gcol*mix(.55,1.,occl)*mix(1.,.82+.36*thread,near), smoothstep(.25,.7,gold)*.94);

  col = col/(1.+col*.32);                                   // gentle shoulder, keeps burgundy saturated
  gl_FragColor = vec4(col, uFade);
  #include <colorspace_fragment>
}
`;
