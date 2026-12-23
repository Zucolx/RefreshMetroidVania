// Aspecto toon: sombra en dos tonos, luz de contorno y línea exterior.
import * as THREE from 'three';
import { CONFIG as C } from '../data/config.ts';

let ramp: THREE.DataTexture | null = null;
function gradient(): THREE.DataTexture {
  if (ramp) return ramp;
  ramp = new THREE.DataTexture(new Uint8Array([140, 140, 185, 255, 255, 255, 255, 255]), 8, 1, THREE.RedFormat);
  ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
  ramp.needsUpdate = true;
  return ramp;
}

export interface ToonOptions { color?: THREE.ColorRepresentation; vertexColors?: boolean; map?: THREE.Texture; side?: THREE.Side; rim?: number; transparent?: boolean; grid?: boolean;
  /** Retoque propio del sombreador (terreno, hierba, copas…); `key` lo distingue en la caché. */
  patch?: (s: THREE.WebGLProgramParametersWithUniforms) => void; key?: string }

export function toon(o: ToonOptions = {}): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({
    color: o.color ?? 0xffffff, vertexColors: !!o.vertexColors, gradientMap: gradient(), side: o.side ?? THREE.FrontSide,
    ...(o.map ? { map: o.map } : {}), transparent: !!o.transparent,
  });
  const rim = o.rim ?? 0.35, grid = !!o.grid;
  m.onBeforeCompile = (s) => {
    s.uniforms.uRim = { value: rim };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uRim;\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;')
      .replace('#include <opaque_fragment>', `
        float rimK = 1.0 - max(dot(normalize(vViewPosition), normal), 0.0);
        outgoingLight += uRim * smoothstep(0.62, 0.74, rimK) * diffuseColor.rgb * (0.6 + 0.4 * normal.y);
        #include <opaque_fragment>`);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorldP;\nvarying vec3 vWorldN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWorldP = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWorldN = normalize(mat3(modelMatrix) * objectNormal);');
    // Cuadrícula de 1 m (y 5 m más marcada): da escala y velocidad al terreno gris.
    if (grid) s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 an = abs(vWorldN);
        vec2 gp = an.y > 0.6 ? vWorldP.xz : (an.x > an.z ? vWorldP.zy : vWorldP.xy);
        vec2 gw = fwidth(gp) * 1.2;
        vec2 g1 = smoothstep(gw + 0.012, vec2(0.0), abs(fract(gp + 0.5) - 0.5));
        vec2 g5 = smoothstep(gw + 0.03, vec2(0.0), abs(fract(gp / 5.0 + 0.5) - 0.5) * 5.0);
        float fade = 1.0 - smoothstep(18.0, 70.0, length(vViewPosition));
        diffuseColor.rgb *= 1.0 - max(max(g1.x, g1.y) * 0.10 * fade, max(g5.x, g5.y) * 0.2 * (0.35 + 0.65 * fade));`);
    o.patch?.(s);
  };
  m.customProgramCacheKey = () => `toon${grid ? 'g' : ''}${o.key ?? ''}`;
  return m;
}

/** Personaje a la vista: lo que se interpone entre él y la cámara se vuelve de trama. */
export const heroU = { value: new THREE.Vector3() };
export function seeThrough(s: THREE.WebGLProgramParametersWithUniforms, after: string): void {
  s.uniforms.uHero = heroU;
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHero;').replace(after, `${after}
    { vec3 hv = -(viewMatrix * vec4(uHero, 1.0)).xyz; float dz = hv.z - vViewPosition.z; float off = length((vViewPosition.xy / vViewPosition.z - hv.xy / hv.z) * vec2(1.0, 0.72)) * hv.z;
      float keep = max(smoothstep(0.75, 1.5, off), 1.0 - smoothstep(0.7, 1.4, dz)); if (keep < 0.99 && fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) > max(keep, 0.16)) discard; }`);
}

/** Línea exterior: la misma malla, inflada y vista por dentro. */
export function outlineMaterial(k = 1, color: THREE.ColorRepresentation = 0x1a1420): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uT = { value: C.render.outline * k };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat od = clamp(length((modelViewMatrix * vec4(position, 1.0)).xyz) / 8.0, 0.22, 2.2);\ntransformed += normalize(normal) * uT * od;');
  };
  m.customProgramCacheKey = () => 'outline';
  return m;
}

/** Añade la línea exterior a una malla normal. */
export function withOutline(mesh: THREE.Mesh, k = 1): THREE.Mesh {
  const o = new THREE.Mesh(mesh.geometry, outlineMaterial(k));
  o.raycast = () => {}; o.userData.line = true;
  mesh.add(o);
  return mesh;
}
