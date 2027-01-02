import {
  AmbientLight,
  CylinderGeometry,
  DirectionalLight,
  Fog,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
  type Material,
} from 'three';
import type { VisualQuality } from '../environment/quality';
import { addLandscape } from './greenwood-landscape';
import { createDaylight } from './greenwood-light';
import { createSky, createWater } from './greenwood-surfaces';

// The stationary rod is an original visual reference, not a fishing mechanic.
function rodSegment(start: Vector3, end: Vector3, radius: number, colour: string) {
  const difference = end.clone().sub(start);
  const mesh = new Mesh(
    new CylinderGeometry(radius * 0.7, radius, difference.length(), 8),
    new MeshLambertMaterial({ color: colour }),
  );
  mesh.position.copy(start.clone().add(end).multiplyScalar(0.5));
  mesh.quaternion.copy(
    new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), difference.normalize()),
  );
  return mesh;
}

function addRod(camera: PerspectiveCamera) {
  const grip = new Vector3(0.47, -0.52, -0.85);
  const handle = new Vector3(0.33, -0.32, -1.42);
  const middle = new Vector3(0.25, -0.17, -2.75);
  const tip = new Vector3(0.19, 0.09, -4.2);
  camera.add(
    rodSegment(grip, handle, 0.055, '#a58a65'),
    rodSegment(handle, middle, 0.025, '#3b4139'),
    rodSegment(middle, tip, 0.013, '#4c5342'),
  );
}

export function createGreenwoodWorld() {
  const scene = new Scene();
  const fog = new Fog('#e0d8bb', 36, 125);
  scene.fog = fog;
  const camera = new PerspectiveCamera(58, 1, 0.05, 180);
  camera.position.set(0, 2.1, 6.7);
  camera.lookAt(0, -0.75, -15);
  const sky = createSky();
  const water = createWater();
  const ambient = new AmbientLight('#e3edff', 1.35);
  const sun = new DirectionalLight('#ffdfb5', 1.75);
  const disc = new Mesh(
    new SphereGeometry(3.3, 20, 12),
    new MeshBasicMaterial({ color: '#fff5cd', fog: false }),
  );
  sun.name = 'Daylight';
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 18;
  sun.shadow.camera.bottom = -18;
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 150;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.normalBias = 0.035;
  sun.shadow.bias = -0.0002;
  sun.shadow.intensity = 0.55;
  disc.name = 'Sky disc';
  scene.add(camera, sky.mesh, water.mesh, ambient, sun, disc);
  const landscape = addLandscape(scene);
  addRod(camera);
  const daylight = createDaylight();
  let disposed = false;
  let quality: VisualQuality = {
    shadows: 'off',
    reflections: 'high',
    vegetation: 'high',
    water: 'high',
  };

  function setQuality(next: VisualQuality) {
    quality = { ...next };
    landscape.setDensity(next.vegetation);
    landscape.setShadows(next.shadows !== 'off', next.shadows === 'high');
    sun.castShadow = next.shadows !== 'off';
    const size = next.shadows === 'high' ? 1024 : 512;
    if (sun.shadow.mapSize.x !== size || !sun.castShadow) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.set(size, size);
      sun.shadow.needsUpdate = true;
    }
    water.uniforms.reflectionStrength.value =
      next.reflections === 'off' ? 0 : next.reflections === 'low' ? 0.45 : 1;
    water.uniforms.detail.value = next.water === 'low' ? 0 : next.water === 'medium' ? 1 : 2;
  }

  function update(seconds: number, reducedMotion: boolean) {
    const light = daylight(seconds);
    sky.uniforms.horizon.value.copy(light.horizon);
    sky.uniforms.zenith.value.copy(light.zenith);
    fog.color.copy(light.horizon);
    water.uniforms.nearColour.value.copy(light.lakeNear);
    water.uniforms.farColour.value.copy(light.lakeFar);
    water.uniforms.reflectionColour.value.copy(light.reflection);
    water.uniforms.reflectionX.value = light.discX;
    water.uniforms.time.value = reducedMotion ? 0 : seconds;
    water.uniforms.amplitude.value = reducedMotion ? 0 : quality.water === 'low' ? 0.004 : 0.012;
    ambient.color.copy(light.ambient);
    ambient.intensity = light.ambientIntensity;
    sun.color.copy(light.sun);
    sun.intensity = light.sunIntensity;
    sun.position.set(light.discX, light.discY, -20);
    disc.material.color.copy(light.disc);
    disc.position.set(light.discX, light.discY, -123);
    landscape.sway(seconds, reducedMotion);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    scene.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      geometries.add(object.geometry as BufferGeometry);
      for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
        materials.add(material as Material);
      }
      if (object instanceof InstancedMesh) object.dispose();
    });
    sun.shadow.dispose();
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
  }

  update(0, false);
  return { scene, camera, update, setQuality, dispose };
}

export function createGreenwood(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const world = createGreenwoodWorld();
  let previousWidth = 0;
  let previousHeight = 0;
  let previousRatio = 0;

  // Reset once for the entire frame, including future additional rendering passes.
  renderer.info.autoReset = false;
  renderer.shadowMap.type = PCFShadowMap;
  function setQuality(quality: VisualQuality) {
    renderer.shadowMap.enabled = quality.shadows !== 'off';
    world.setQuality(quality);
  }
  function draw(seconds: number, reducedMotion: boolean, ratio: number) {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!height || !width) return;
    if (width !== previousWidth || height !== previousHeight || ratio !== previousRatio) {
      world.camera.aspect = width / height;
      world.camera.updateProjectionMatrix();
      if (ratio !== previousRatio) renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      previousWidth = width;
      previousHeight = height;
      previousRatio = ratio;
    }
    world.update(seconds, reducedMotion);
    renderer.info.reset();
    renderer.render(world.scene, world.camera);
    const { calls, triangles } = renderer.info.render;
    return {
      calls,
      triangles,
      ...renderer.info.memory,
      programs: renderer.info.programs?.length ?? 0,
    };
  }

  function invalidateSize() {
    previousWidth = previousHeight = previousRatio = 0;
  }

  function dispose() {
    world.dispose();
    renderer.dispose();
  }

  return { draw, setQuality, invalidateSize, dispose };
}
