/** Miljacka: talasi, tok, pjena uz obalu, odsjaj neba, sunca i fenjera. */
import * as THREE from 'three';
import { U } from './materijal';

/** Širina trake vode u koordinatama teksture (`ribbon` s uS = 26, vS = 30). */
export function materijalVode(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vU; varying vec3 vW; void main() { vU = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `
      varying vec2 vU; varying vec3 vW;
      uniform float uT, uNoc, uSnijeg; uniform vec3 uSunce, uNebo, uMagla; uniform sampler2D uSjaj; uniform vec4 uOkvir, uVidljivo;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float val(vec2 p) { return n(p * vec2(1.6, .5) + vec2(0., uT * .9)) * .6 + n(p * vec2(3.1, 1.2) - vec2(uT * .3, -uT * 1.5)) * .4; }
      void main() {
        vec2 p = vec2(vU.x * 26., mod(vU.y, 40.) * 30.); float e = .35;
        float a = val(p * .55), b = val((p + vec2(e, 0.)) * .55), c = val((p + vec2(0., e)) * .55);
        vec3 nn = normalize(vec3((a - b) * 2.6, 1., (a - c) * 2.6)), v = normalize(cameraPosition - vW);
        float fr = pow(1. - max(dot(nn, v), 0.), 3.), kraj = abs(vU.x) * 26.;
        vec3 dub = mix(vec3(.045, .22, .23), vec3(.15, .42, .37), a);
        dub = mix(dub * 1.25, dub, smoothstep(12.5, 8., kraj)) * mix(1., .28, uNoc);
        vec3 col = mix(dub, uNebo, .1 + fr * .5);
        col += pow(max(dot(reflect(-uSunce, nn), v), 0.), 60.) * uNebo * 1.6;
        col += smoothstep(.7, .8, a) * uNebo * .14;
        float pj = smoothstep(11.2, 12.4, kraj + a * 1.5 - .9 + sin(uT * 1.2 + p.y * .4) * .25);
        col = mix(col, mix(uNebo, vec3(1.), .5) * mix(.95, .5, uNoc), pj * .6);
        col += texture2D(uSjaj, (vW.xz + nn.xz * 9. - uOkvir.xy) * uOkvir.zw).rgb * uNoc * .55;
        col = mix(col, vec3(.8, .9, .97) * mix(1., .5, uNoc), uSnijeg * .35 * smoothstep(.35, .6, a));
        vec2 izv = max(uVidljivo.xy - vW.xz, vW.xz - uVidljivo.zw);
        col = mix(col, uMagla, smoothstep(30., 230., max(izv.x, izv.y)) * .8);
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
