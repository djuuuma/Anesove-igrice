/**
 * Klikeri od stakla: WebGL2, cijela slika su tri poziva crtanja (tlo, sjene, stakla), svi klikeri odjednom.
 * Kroz svako staklo se korača i skuplja boja šare, a pozadina se vidi izobličena kroz njega. Svjetlo dolazi
 * odozgo lijevo, i tako ga crta i view/tlo.ts.
 */
import { NAJVISE, type Crtac, type Crtani } from './crtac';

/** Po klikeru: mjesto, veličina i tip (4), okrenutost (9), dvije boje (6). */
const SK = 19;

const VS = `#version 300 es
layout(location=0) in vec2 q; layout(location=1) in vec4 pr; layout(location=2) in vec3 m0; layout(location=3) in vec3 m1; layout(location=4) in vec3 m2; layout(location=5) in vec3 ca; layout(location=6) in vec3 cb;
uniform vec2 res; uniform float sj; out vec2 p; flat out mat3 R; flat out vec3 A,B; flat out vec4 P;
void main(){ float s=mix(1.03,3.1,sj); p=q*s; R=mat3(m0,m1,m2); A=ca; B=cb; P=pr; vec2 w=pr.xy+q*s*pr.z; gl_Position=vec4(w.x/res.x*2.-1.,1.-w.y/res.y*2.,0,1); }`;

const FS_STAKLO = `#version 300 es
precision highp float; precision highp int;
in vec2 p; flat in mat3 R; flat in vec3 A,B; flat in vec4 P; uniform vec2 res; uniform int koraka; uniform sampler2D tlo; out vec4 o;
const vec3 L=vec3(-.52,-.60,.61);
float gl(float od,float doo,float x){ float t=clamp((x-od)/(doo-od),0.,1.); return t*t*(3.-2.*t); }
// koliki dio koraka od f0 do f1 je unutar lista debljine 2h oko nule i gdje je (s): tačno, pa šara nema pruga
float list(float f0,float f1,float h,out float s){ float lo=min(f0,f1)-5e-4, hi=max(f0,f1)+5e-4, a=max(lo,-h), b=min(hi,h), w=f1-f0; s=clamp(((a+b)*.5-f0)/(abs(w)<1e-5?1e-5:w),0.,1.); return max(b-a,0.)/(hi-lo); }
vec3 hes(vec3 c){ c=fract(c*vec3(.1031,.1030,.0973)); c+=dot(c,c.yxz+33.33); return fract((c.xxy+c.yxx)*c.zyx); }
void main(){
  float r2=dot(p,p), aa=fwidth(length(p)); float al=1.-gl(1.-aa,1.+aa*.2,length(p)); if(al<=0.) discard; r2=min(r2,.9999);
  float z=sqrt(1.-r2); vec3 n=vec3(p,z); int tip=int(P.w+.5); vec3 col; vec3 rf=reflect(vec3(0,0,-1),n);
  float fr=.045+.955*pow(1.-z,4.); vec3 env=mix(vec3(.30,.36,.44),vec3(1.,.93,.80),gl(-.3,.95,dot(rf,L)));
  float sp=pow(max(dot(rf,L),0.),260.)*2.4+pow(max(dot(rf,L),0.),26.)*.20, dif=max(dot(n,L),0.);
  if(tip==3){ // čelik: u sredini nebo, uz ivicu tamna crta krovova, po obodu tlo
    float v=rf.z+.42, az=atan(rf.y,rf.x), krov=.17+.07*sin(az*3.+.6)+.04*sin(az*7.+2.);
    vec3 nebo=mix(vec3(.30,.38,.47),vec3(1.16,1.12,1.04),gl(-.55,.85,dot(rf,L))); nebo=mix(vec3(.10,.12,.15),nebo,gl(krov-.13,krov+.13,v));
    vec3 g=texture(tlo,(P.xy+rf.xy*P.z*1.5)/res).rgb*mix(1.9,.55,gl(-.7,.7,dot(p,-normalize(L.xy))));
    col=mix(g,nebo,gl(-.10,.08,v))*A*1.05;
  } else if(tip==2){
    vec3 q=n*R; float s=sin(q.y*6.+sin(q.x*3.5+q.z*2.5)*1.5); float m=gl(.35,.62,s)*gl(.95,.7,abs(q.y));
    col=mix(A,B,m)*(.34+.78*dif+.16*z);
  } else {
    vec3 d=refract(vec3(0,0,-1),n,1./1.48); float len=-2.*dot(n,d); vec3 ac=vec3(0); float a=0.;
    float ds=len/float(koraka), h=P.z>34.?.045:.075, gust=P.z>34.?24.:15.; // veliki kliker (kesa, početak) ima tanje listove
    vec3 q0=n*R, dq=d*ds*R;
    if(tip==4||tip==5){
      float pomak=.25+.5*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      for(int i=0;i<koraka;i++){
        float t=float(i)+pomak; vec3 q=q0+dq*t, w=n+d*ds*t, b; float g;
        if(tip==4){ float s=0.; for(int j=0;j<7;j++){ float f=float(j); vec3 u=vec3(sin(f*2.4),cos(f*1.7),sin(f*3.9+1.))*.58; s=max(s,gl(.13,.09,length(q-u))); } g=s*.5; b=mix(B,vec3(1),.5); }
        else { vec3 c=floor(q*8.), z=hes(c+17.); float s=step(.62,z.x)*gl(.34,.10,length(fract(q*8.)-.5-(z-.5)*.4))*gl(.92,.84,length(q)); g=.10+s*(1.+z.y*2.6); b=mix(A,B*(.7+z.y*.8),min(1.,s*1.8)); }
        float sv=.52+.62*max(dot(normalize(w+1e-3),L)*.5+.5,0.), da=clamp(g*ds*10.,0.,1.)*(1.-a); ac+=b*sv*da; a+=da;
      }
    } else {
      float uv=tip==0?1.5:tip==1?3.4:0., br=tip==0?1.5:2., at=atan(q0.y,q0.x), u=at+q0.z*uv, f0, j0=length(q0.xy)-.25;
      if(tip==6) f0=cos(q0.z*2.1)*q0.y-sin(q0.z*2.1)*q0.x; else f0=sin(u*br)*length(q0.xy);
      for(int i=1;i<=koraka;i++){
        vec3 q=q0+dq*float(i), b; float f1, s, g, j1=0.;
        if(tip==6) f1=cos(q.z*2.1)*q.y-sin(q.z*2.1)*q.x;
        else { float r=length(q.xy), t=atan(q.y,q.x), k=t-at; u+=k-6.2831853*floor(k/6.2831853+.5)+dq.z*uv; at=t; f1=sin(u*br)*r; j1=r-.25; }
        g=list(f0,f1,h,s); vec3 m=q-dq*(1.-s); float dalj=length(m);
        if(tip==0){ g*=gl(.80,.70,dalj); b=mix(A,B,step(0.,sin(atan(m.y,m.x)+m.z*1.5-.5))*gl(.07,.20,length(m.xy))); }
        else if(tip==1){ g*=.75*gl(.80,.68,dalj)*gl(.18,.26,length(m.xy)); float lo=min(j0,j1)-5e-4, hi=max(j0,j1)+5e-4, j=clamp(-lo/(hi-lo),0.,1.)*gl(.88,.78,abs(q.z-dq.z*.5)); b=mix(A,B,j/max(j+g*(1.-j),1e-3)); g=max(g,j); j0=j1; }
        else { float c=cos(m.z*2.1), z=sin(m.z*2.1), x=c*m.x+z*m.y; g*=1.4*gl(.69,.64,abs(x))*gl(.86,.76,dalj); b=mix(mix(A,B,gl(-.02,.02,x)),vec3(1.),gl(.09,.06,abs(x))); }
        f0=f1;
        float sv=.52+.62*max(dot(normalize(n+d*ds*(float(i)-1.+s)+1e-3),L)*.5+.5,0.), da=(1.-exp(-g*ds*gust))*(1.-a); ac+=b*sv*da; a+=da;
      }
    }
    vec3 e=n+d*len; vec3 g=texture(tlo,(P.xy+e.xy*P.z*.95)/res).rgb; vec3 boja=mix(vec3(1),A,tip==4?.62:tip==5?.75:.30); g=g*boja*1.18+A*.05;
    float fok=pow(clamp(dot(p,-normalize(L.xy))*.5+.5,0.,1.),3.); g+=mix(vec3(1.,.95,.82),A,.5)*fok*.42*gl(1.,.55,length(p));
    col=mix(g,ac/max(a,1e-3),a); col*=mix(.50,1.,gl(0.,.52,z));
  }
  col=mix(col,env,fr*(tip==3?.12:.72))+sp*vec3(1.,.97,.9); o=vec4(col*al,al);
}`;

const FS_SJENA = `#version 300 es
precision highp float; in vec2 p; flat in mat3 R; flat in vec3 A,B; flat in vec4 P; out vec4 o;
float gl(float od,float doo,float x){ float t=clamp((x-od)/(doo-od),0.,1.); return t*t*(3.-2.*t); }
void main(){
  vec2 s=normalize(vec2(.52,.60)); vec2 u=vec2(dot(p,s),dot(p,vec2(-s.y,s.x))); u.x-=.78; float d=length(u*vec2(.72,1.));
  float a=max(gl(1.12,.42,d)*.58,gl(1.35,.75,length(p-s*.12))*.30);
  vec2 v=(u-vec2(.42,0.))*vec2(1.,1.7); float f=exp(-dot(v,v)*7.); int t=int(P.w+.5);
  vec3 k=(t==2||t==3)?vec3(0):mix(vec3(1.,.93,.75),A,.62)*f*.85; o=vec4(k,a*(1.-f*.4));
}`;

const VS_TLO = `#version 300 es
layout(location=0) in vec2 q; out vec2 p; void main(){ p=q; gl_Position=vec4(q,0,1); }`;
const FS_TLO = `#version 300 es
precision mediump float; in vec2 p; uniform sampler2D tlo; out vec4 o; void main(){ o=vec4(texture(tlo,vec2(p.x*.5+.5,.5-p.y*.5)).rgb,1); }`;

interface Program {
  p: WebGLProgram;
  res: WebGLUniformLocation | null;
  sj: WebGLUniformLocation | null;
  koraka: WebGLUniformLocation | null;
}

export class Staklo implements Crtac {
  koraka = 16;
  private readonly gl: WebGL2RenderingContext;
  private readonly podaci = new Float32Array(NAJVISE * SK);
  private readonly klikeri: Program;
  private readonly sjene: Program;
  private readonly podloga: Program;
  private readonly bafer: WebGLBuffer | null;
  private w = 1;
  private h = 1;

  /** Baca grešku kad telefon nema WebGL2; tada se koristi view/rezerva.ts. */
  constructor(private readonly platno: HTMLCanvasElement) {
    const gl = platno.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('nema WebGL2');
    this.gl = gl;
    this.klikeri = this.program(VS, FS_STAKLO);
    this.sjene = this.program(VS, FS_SJENA);
    this.podloga = this.program(VS_TLO, FS_TLO);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.bafer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bafer);
    gl.bufferData(gl.ARRAY_BUFFER, this.podaci.byteLength, gl.DYNAMIC_DRAW);
    let od = 0;
    [4, 3, 3, 3, 3, 3].forEach((n, i) => {
      gl.enableVertexAttribArray(i + 1);
      gl.vertexAttribPointer(i + 1, n, gl.FLOAT, false, SK * 4, od * 4);
      gl.vertexAttribDivisor(i + 1, 1);
      od += n;
    });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, a, b);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  private program(vs: string, fs: string): Program {
    const gl = this.gl, p = gl.createProgram();
    for (const [vrsta, izvor] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
      const s = gl.createShader(vrsta);
      if (!s) throw new Error('WebGL2 je izgubljen');
      gl.shaderSource(s, izvor);
      gl.compileShader(s);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Klikeri: shader nije preveden ${gl.getProgramInfoLog(p) ?? ''}`);
    const u = (ime: string) => gl.getUniformLocation(p, ime);
    return { p, res: u('res'), sj: u('sj'), koraka: u('koraka') };
  }

  velicina(w: number, h: number, gustina: number) {
    this.w = w;
    this.h = h;
    this.platno.width = Math.round(w * gustina);
    this.platno.height = Math.round(h * gustina);
  }

  tlo(slika: HTMLCanvasElement) {
    const gl = this.gl;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, slika);
  }

  crtaj(klikeri: readonly Crtani[]) {
    const gl = this.gl, d = this.podaci, n = Math.min(NAJVISE, klikeri.length);
    for (let k = 0; k < n; k++) {
      const m = klikeri[k]!, o = k * SK;
      d[o] = m.x; d[o + 1] = m.y; d[o + 2] = m.r; d[o + 3] = m.vrsta.tip;
      d.set(m.o, o + 4);
      d.set(m.vrsta.a, o + 13);
      d.set(m.vrsta.b, o + 16);
    }
    gl.viewport(0, 0, this.platno.width, this.platno.height);
    gl.disable(gl.BLEND);
    gl.useProgram(this.podloga.p);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bafer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d, 0, n * SK);
    gl.enable(gl.BLEND);
    for (const [P, sjena] of [[this.sjene, 1], [this.klikeri, 0]] as const) {
      gl.useProgram(P.p);
      gl.uniform2f(P.res, this.w, this.h);
      gl.uniform1f(P.sj, sjena);
      if (P.koraka) gl.uniform1i(P.koraka, this.koraka);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
    }
  }

  /** Telefon ima malo WebGL mjesta: vrati ga odmah, ne tek kad pregledač počisti memoriju. */
  unisti() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}
