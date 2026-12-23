import * as THREE from 'three';

/**
 * Elevated north-east orbital sun angle creating a vivid sunlit hemisphere across
 * Europe/Africa/Asia and dramatic sweeping indigo night crescents across the Pacific/South Atlantic.
 */
export const DEFAULT_SUN_DIR = new THREE.Vector3(0.435, 0.788, -0.435).normalize();

/**
 * Custom planetary Earth shader tuned for the vivid AirlinesManager2 look:
 * - Rich sapphire-cerulean oceans with shallow turquoise reefs and crisp sun specular
 * - Lush olive-emerald forests, golden-ochre deserts, bright crisp polar ice caps
 * - Gentle micro-relief contrast derived from luminance slope on land
 * - Smooth deep-indigo/violet night crescent terminator
 * - Delicate sparkling golden-white city pinholes strictly inside the night hemisphere
 * - Sharp electric cyan-turquoise atmospheric rim scattering
 */
export function createEarthSurfaceMaterial(
  earthTex: THREE.Texture,
  nightLightsTex: THREE.Texture
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: earthTex },
      uNightMap: { value: nightLightsTex },
      uSunDir: { value: DEFAULT_SUN_DIR.clone() },
      uHasTex: { value: 0.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;

      void main() {
        vUv = uv;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPosition.xyz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mvPosition.xyz;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      uniform sampler2D uNightMap;
      uniform vec3 uSunDir;
      uniform float uHasTex;

      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V_world = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 N_view = normalize(vViewNormal);
        vec3 V_view = normalize(-vViewPos);

        // Sample texture (already decoded from sRGB -> linear by WebGL SRGBColorSpace)
        vec3 fallback = vec3(0.02, 0.14, 0.36);
        vec3 raw = uHasTex > 0.5 ? texture2D(uMap, vUv).rgb : fallback;

        // Lift dark NASA Blue Marble linear shadows cleanly while keeping ice crisp
        vec3 texel = pow(max(raw, vec3(0.0)), vec3(0.72));

        // Identify snow/ice first, then separate oceans cleanly via scale-invariant blue ratio
        float maxRG = max(texel.r, texel.g);
        float isIce = smoothstep(0.62, 0.84, min(min(texel.r, texel.g), texel.b));
        float blueRatio = texel.b / max(maxRG, 0.001);
        float isOcean = smoothstep(1.82, 2.18, blueRatio) * (1.0 - isIce);

        // Terrain micro-relief slope on land
        float epsU = 1.0 / 2048.0;
        float epsV = 1.0 / 1024.0;
        vec3 texR = uHasTex > 0.5 ? pow(max(texture2D(uMap, vUv + vec2(epsU, 0.0)).rgb, vec3(0.0)), vec3(0.72)) : fallback;
        vec3 texU = uHasTex > 0.5 ? pow(max(texture2D(uMap, vUv + vec2(0.0, epsV)).rgb, vec3(0.0)), vec3(0.72)) : fallback;
        float lumC = dot(texel, vec3(0.299, 0.587, 0.114));
        float lumR = dot(texR, vec3(0.299, 0.587, 0.114));
        float lumU = dot(texU, vec3(0.299, 0.587, 0.114));
        float relief = clamp(((lumC - lumR) + (lumC - lumU)) * 3.4, -0.14, 0.16) * (1.0 - isOcean) * (1.0 - isIce);

        // Enrich ocean blues (deep royal azure -> bright coastal cerulean)
        vec3 oceanBase = mix(vec3(0.025, 0.165, 0.44), vec3(0.055, 0.36, 0.72), smoothstep(0.16, 0.52, texel.b));
        vec3 oceanColor = mix(oceanBase, texel * vec3(0.85, 1.12, 1.35), 0.32);

        // Enrich landmass colors (lush olive-emerald forests, golden deserts, crisp white ice)
        float greenness = clamp((texel.g - texel.r * 0.90) * 3.2, 0.0, 1.0) * (1.0 - isIce);
        vec3 lushLand = mix(texel * vec3(1.06, 1.04, 0.92), texel * vec3(0.84, 1.26, 0.70), greenness * 0.55);
        // Lift dark forest interiors (Congo/Amazon/Europe) into vivid emerald-olive greens
        float isForestDark = smoothstep(0.42, 0.14, lumC) * (1.0 - isOcean) * (1.0 - isIce);
        lushLand = mix(lushLand, vec3(0.11, 0.28, 0.09) + texel * vec3(0.32, 0.52, 0.22), isForestDark * 0.62);
        vec3 landColor = clamp(lushLand * (1.0 + relief), vec3(0.0), vec3(1.0));
        landColor = mix(landColor, vec3(0.95, 0.97, 1.0), isIce * 0.88);

        vec3 dayAlbedo = mix(landColor, oceanColor, isOcean);

        // Sun terminator calculations
        float ndotl = dot(N, L);
        float dayMask = smoothstep(-0.22, 0.26, ndotl);
        float twilightBand = smoothstep(-0.32, -0.02, ndotl) * (1.0 - smoothstep(-0.02, 0.26, ndotl));
        float diffuse = max(ndotl, 0.0);

        // Ocean sun specular glint
        vec3 H = normalize(L + V_world);
        float spec = pow(max(dot(N, H), 0.0), 38.0) * isOcean * smoothstep(0.0, 0.30, ndotl);

        vec3 sunIrradiance = vec3(1.04, 1.02, 0.98) * (0.42 + 0.78 * pow(diffuse, 0.70));
        vec3 dayLit = dayAlbedo * sunIrradiance + vec3(0.42, 0.78, 1.0) * spec * 0.32;

        // Deep violet-indigo night hemisphere (matching reference screenshots)
        vec3 nightOcean = vec3(0.032, 0.022, 0.105);
        vec3 nightLand = max(texel * 0.12, vec3(0.038, 0.028, 0.095));
        vec3 nightBase = mix(nightLand, nightOcean, isOcean);
        vec3 twilightGlow = vec3(0.08, 0.10, 0.28) * twilightBand * 0.55;

        // Delicate sparkling pinpoint city lights ONLY on the night / twilight side
        float nightFactor = 1.0 - smoothstep(-0.26, 0.06, ndotl);
        float cityMask = texture2D(uNightMap, vUv).r;
        float citySparkle = smoothstep(0.18, 0.88, cityMask) * (1.0 - isOcean * 0.92) * nightFactor;
        vec3 cityGlow = vec3(1.0, 0.90, 0.62) * citySparkle * 1.15;

        vec3 surface = mix(nightBase + twilightGlow, dayLit, dayMask) + cityGlow;

        // Crisp electric cyan-turquoise atmospheric inner limb glow
        float fresnel = pow(clamp(1.0 - max(dot(N_view, V_view), 0.0), 0.0, 1.0), 3.6);
        vec3 rimCol = mix(vec3(0.14, 0.58, 0.96), vec3(0.26, 0.90, 1.0), dayMask);
        surface += rimCol * fresnel * mix(0.48, 0.82, dayMask);

        gl_FragColor = vec4(surface, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Outer cyan-turquoise atmospheric halo rendered on BackSide with safe clamped GLSL.
 */
export function createOuterAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: DEFAULT_SUN_DIR.clone() },
    },
    vertexShader: `
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;

      void main() {
        vViewNormal = normalize(normalMatrix * normal);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uSunDir;
      varying vec3 vViewNormal;
      varying vec3 vViewPos;
      varying vec3 vWorldNormal;

      void main() {
        vec3 V = normalize(-vViewPos);
        float edgeDot = clamp(-dot(normalize(vViewNormal), V), 0.0, 1.0);
        float rimGlow = pow(smoothstep(0.02, 0.36, edgeDot), 2.3);

        float sunAlign = smoothstep(-0.5, 0.6, dot(normalize(vWorldNormal), normalize(uSunDir)));
        vec3 dayGlow = vec3(0.22, 0.90, 1.0);
        vec3 nightGlow = vec3(0.12, 0.68, 0.96);
        vec3 col = mix(nightGlow, dayGlow, sunAlign);

        gl_FragColor = vec4(col, rimGlow * mix(0.45, 0.72, sunAlign));
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
}
