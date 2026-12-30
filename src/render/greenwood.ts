import {
  AmbientLight,
  BackSide,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  SphereGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { addLandscape } from './greenwood-landscape';

function sky() {
  const geometry = new SphereGeometry(140, 40, 24);
  const positions = geometry.getAttribute('position');
  const horizon = new Color('#f2dfbe');
  const zenith = new Color('#719ab7');
  const colours: number[] = [];
  for (let i = 0; i < positions.count; i++) {
    const height = Math.max(0, positions.getY(i) / 140);
    const colour = horizon.clone().lerp(zenith, Math.sqrt(height));
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return new Mesh(
    geometry,
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }),
  );
}

function water() {
  const geometry = new PlaneGeometry(150, 142, 40, 36);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0.018, -45);
  const positions = geometry.getAttribute('position');
  const colours: number[] = [];
  const near = new Color('#306d71');
  const far = new Color('#83b0ac');
  const tint = new Color('#c1cdb8');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const colour = near.clone().lerp(far, Math.min(1, Math.max(0, (-z + 5) / 95)));
    colour.lerp(tint, Math.abs(Math.sin(z * 1.45 + Math.sin(x * 0.65))) * 0.12);
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true }));
}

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

export function createGreenwood(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const scene = new Scene();
  scene.fog = new Fog('#e0d8bb', 36, 125);
  const camera = new PerspectiveCamera(58, 1, 0.05, 180);
  camera.position.set(0, 2.1, 6.7);
  camera.lookAt(0, -0.75, -15);
  scene.add(camera, sky(), water(), new AmbientLight('#e3edff', 1.35));
  const sun = new DirectionalLight('#ffdfb5', 1.75);
  sun.position.set(-35, 24, -20);
  scene.add(sun);
  const sunDisc = new Mesh(
    new SphereGeometry(3.3, 20, 12),
    new MeshBasicMaterial({ color: '#fff5cd', fog: false }),
  );
  sunDisc.position.set(-22, 19, -123);
  scene.add(sunDisc);
  addLandscape(scene);
  addRod(camera);

  // Reset once for the entire frame, including future additional rendering passes.
  renderer.info.autoReset = false;
  return () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!height || !width) return;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setSize(width, height, false);
    renderer.info.reset();
    renderer.render(scene, camera);
    const { calls, triangles } = renderer.info.render;
    return { calls, triangles };
  };
}
