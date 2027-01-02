import { BackSide, Color, Mesh, PlaneGeometry, ShaderMaterial, SphereGeometry } from 'three';

export function createSky() {
  const uniforms = { horizon: { value: new Color() }, zenith: { value: new Color() } };
  const material = new ShaderMaterial({
    uniforms,
    side: BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying float vHeight;
      void main() {
        vHeight = max(0.0, position.y / 140.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 horizon;
      uniform vec3 zenith;
      varying float vHeight;
      void main() {
        gl_FragColor = vec4(mix(horizon, zenith, sqrt(vHeight)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(new SphereGeometry(140, 40, 24), material);
  mesh.name = 'Sky';
  return { mesh, uniforms };
}

// Original inexpensive lake shader. It shades the same world-space surface at
// every quality level, without a second reflection scene or texture download.
export function createWater() {
  const geometry = new PlaneGeometry(150, 142, 40, 36);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0.018, -45);
  const uniforms = {
    time: { value: 0 },
    amplitude: { value: 0.012 },
    nearColour: { value: new Color() },
    farColour: { value: new Color() },
    reflectionColour: { value: new Color() },
    reflectionX: { value: 0 },
    reflectionStrength: { value: 1 },
    detail: { value: 2 },
    fogColor: { value: new Color() },
    fogNear: { value: 55 },
    fogFar: { value: 165 },
  };
  const material = new ShaderMaterial({
    uniforms,
    fog: true,
    vertexShader: `
      uniform float time;
      uniform float amplitude;
      uniform float detail;
      varying vec2 vLake;
      #include <fog_pars_vertex>
      void main() {
        vLake = position.xz;
        vec3 wave = position;
        wave.y += amplitude * sin(position.z * 1.4 + position.x * 0.29 + time * 1.15);
        if (detail > 1.5) wave.y += amplitude * 0.4 * sin(position.x * 1.6 + position.z * 0.23 - time * 0.7);
        vec4 mvPosition = modelViewMatrix * vec4(wave, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      uniform float time;
      uniform vec3 nearColour;
      uniform vec3 farColour;
      uniform vec3 reflectionColour;
      uniform float reflectionX;
      uniform float reflectionStrength;
      uniform float detail;
      varying vec2 vLake;
      #include <fog_pars_fragment>
      void main() {
        float distanceBlend = clamp((-vLake.y + 5.0) / 95.0, 0.0, 1.0);
        vec3 colour = mix(nearColour, farColour, distanceBlend);
        float bands = sin(vLake.y * 1.85 + sin(vLake.x * 0.55 + time * 0.32) * 1.4 + time * 1.3);
        float ripple = smoothstep(0.72, 0.98, bands);
        // Irregular highlights avoid a field of parallel painted stripes.
        float highlightMask = smoothstep(-0.45, 0.85, sin(vLake.x * 0.72 + vLake.y * 0.23 + time * 0.19));
        ripple *= 0.25 + highlightMask * 0.75;
        if (detail > 1.5) {
          float crossRipple = sin(vLake.x * 2.1 + vLake.y * 0.7 - time * 0.85);
          ripple = mix(ripple, smoothstep(0.7, 1.0, crossRipple), 0.22);
        }
        colour *= 1.0 + ripple * 0.025;
        if (reflectionStrength > 0.0) {
          float lightPath = reflectionX * clamp((-vLake.y + 5.0) / 120.0, 0.0, 1.0);
          float glint = 1.0 - smoothstep(1.0, 12.0, abs(vLake.x - lightPath));
          colour = mix(colour, reflectionColour, ripple * reflectionStrength * (0.045 + glint * 0.20));
        }
        gl_FragColor = vec4(colour, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Lake water';
  return { mesh, uniforms };
}
