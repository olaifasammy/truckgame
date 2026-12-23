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

        // Physically calibrated solar elevation / twilight calculations (sin of elevation = ndotl)
        // Civil twilight: 0°..-6° (-0.105), Nautical: -6°..-12° (-0.208), Astronomical: -12°..-18° (-0.309)
        float ndotl = dot(N, L);
        float dayMask = smoothstep(-0.14, 0.16, ndotl);
        float civilTwilight = smoothstep(-0.12, 0.02, ndotl) * (1.0 - smoothstep(0.02, 0.18, ndotl));
        float nauticalTwilight = smoothstep(-0.26, -0.09, ndotl) * (1.0 - smoothstep(-0.09, 0.04, ndotl));
        float goldenRim = smoothstep(-0.03, 0.12, ndotl) * (1.0 - smoothstep(0.12, 0.36, ndotl));
        float terminatorCusp = exp(-pow(ndotl / 0.13, 2.0));
        float diffuse = max(ndotl, 0.0);

        // Ocean sun specular glint (crisp white-cyan at noon, warm amber-gold near sunset/sunrise)
        vec3 H = normalize(L + V_world);
        float specMask = isOcean * smoothstep(-0.02, 0.24, ndotl);
        float specTight = pow(max(dot(N, H), 0.0), 48.0) * specMask;
        float specBroad = pow(max(dot(N, H), 0.0), 12.0) * specMask * goldenRim;
        vec3 specCol = mix(vec3(0.55, 0.86, 1.0), vec3(1.0, 0.68, 0.36), goldenRim * 0.85);

        // Rayleigh-scattered sunlight shifts warm peach-amber as sun grazes the terminator
        vec3 noonSun = vec3(1.06, 1.04, 1.00);
        vec3 lowSun = vec3(1.18, 0.72, 0.42);
        vec3 sunColor = mix(noonSun, lowSun, goldenRim * 0.62);
        vec3 sunIrradiance = sunColor * (0.34 + 0.88 * pow(diffuse, 0.68));
        vec3 dayLit = dayAlbedo * sunIrradiance + specCol * (specTight * 0.38 + specBroad * 0.22);

        // Subtle sunlit horizon warmth directly across terminator edge
        dayLit += vec3(0.24, 0.11, 0.03) * civilTwilight * (1.0 - isOcean * 0.35);

        // Authentic deep sapphire-indigo moonlit night hemisphere (continents softly readable)
        vec3 nightOcean = vec3(0.018, 0.020, 0.072);
        vec3 nightLand = max(texel * 0.095, vec3(0.024, 0.024, 0.068));
        vec3 nightBase = mix(nightLand, nightOcean, isOcean);
        // Smooth transition from warm rose-coral civil twilight -> cobalt nautical dusk
        vec3 twilightGlow =
          vec3(0.20, 0.08, 0.12) * civilTwilight * 0.58 +
          vec3(0.04, 0.07, 0.24) * nauticalTwilight * 0.72;

        // Sparkling pinpoint city lights turn on naturally through civil twilight into full night
        float nightFactor = 1.0 - smoothstep(-0.15, 0.03, ndotl);
        float cityMask = texture2D(uNightMap, vUv).r;
        float citySparkle = smoothstep(0.16, 0.86, cityMask) * (1.0 - isOcean * 0.92) * nightFactor;
        vec3 cityGlow = vec3(1.0, 0.89, 0.58) * citySparkle * 1.28;

        vec3 surface = mix(nightBase + twilightGlow, dayLit, dayMask) + cityGlow;

        // Atmospheric inner limb scattering: bright cyan (day), warm coral-gold (terminator cusp), deep blue (night)
        float fresnel = pow(clamp(1.0 - max(dot(N_view, V_view), 0.0), 0.0, 1.0), 3.6);
        vec3 rimBase = mix(vec3(0.10, 0.42, 0.88), vec3(0.26, 0.90, 1.0), dayMask);
        vec3 rimCol = mix(rimBase, vec3(1.0, 0.58, 0.30), terminatorCusp * 0.48);
        surface += rimCol * fresnel * mix(0.42, 0.84, dayMask);

        gl_FragColor = vec4(surface, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Outer atmospheric halo rendered on BackSide with real-time terminator scattering.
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

        float ndotl = dot(normalize(vWorldNormal), normalize(uSunDir));
        float sunAlign = smoothstep(-0.35, 0.45, ndotl);
        float cusp = exp(-pow(ndotl / 0.18, 2.0));
        vec3 dayGlow = vec3(0.24, 0.90, 1.0);
        vec3 nightGlow = vec3(0.08, 0.38, 0.84);
        vec3 sunsetGlow = vec3(1.0, 0.56, 0.28);
        vec3 col = mix(mix(nightGlow, dayGlow, sunAlign), sunsetGlow, cusp * 0.42);

        gl_FragColor = vec4(col, rimGlow * mix(0.36, 0.74, sunAlign));
      }
    `,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
  });
}
