import type { Detail } from '../environment/quality';
import {
  BoxGeometry,
  Color,
  Float32BufferAttribute,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  InstancedMesh,
  Mesh,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  type BufferGeometry,
  type Scene,
} from 'three';

// Original procedural geometry. The layout is repeatable and never uses the fishing RNG.
function variation(x: number, z: number) {
  const value = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

function shoreDistance(x: number, z: number) {
  const edge = Math.hypot(x / 31, (z + 36) / 57);
  return (edge - 1) * 31 + Math.sin(z * 0.19) * 1.1 + Math.sin(x * 0.23) * 0.7;
}

function elevation(x: number, z: number) {
  const distance = shoreDistance(x, z);
  if (distance < 0) return Math.max(-1.2, distance * 0.48);
  const rolling = 1.7 + Math.sin(x * 0.15 + z * 0.12) * 0.65 + Math.cos(z * 0.18) * 0.5;
  const distant = Math.max(0, -z - 75) * 0.2;
  return Math.min(distance / 7, 1) * (rolling + distant);
}

function ground() {
  const geometry = new PlaneGeometry(160, 148, 64, 60);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, -45);
  const position = geometry.getAttribute('position');
  const colour = new Color();
  const sand = new Color('#bba787');
  const grass = new Color('#66865a');
  const darkGrass = new Color('#426a55');
  const colours: number[] = [];
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i);
    const z = position.getZ(i);
    const distance = shoreDistance(x, z);
    position.setY(i, elevation(x, z));
    colour.copy(sand).lerp(grass, Math.min(1, Math.max(0, (distance - 0.5) / 4)));
    colour.lerp(darkGrass, variation(x, z) * Math.min(0.48, Math.max(0, distance / 9)));
    colours.push(colour.r, colour.g, colour.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  geometry.computeVertexNormals();
  return new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true, flatShading: true }));
}

type Placement = {
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  angle?: number;
  colour: string;
};

function positionInstance(
  mesh: InstancedMesh,
  transform: Object3D,
  index: number,
  item: Placement,
) {
  transform.position.set(item.x, item.y, item.z);
  transform.scale.set(item.width, item.height, item.depth);
  transform.rotation.set(0, item.angle ?? 0, 0);
  transform.updateMatrix();
  mesh.setMatrixAt(index, transform.matrix);
}

function instances(geometry: BufferGeometry, placements: Placement[]) {
  const mesh = new InstancedMesh(
    geometry,
    new MeshLambertMaterial({ flatShading: true }),
    placements.length,
  );
  const transform = new Object3D();
  for (const [i, item] of placements.entries()) {
    positionInstance(mesh, transform, i, item);
    mesh.setColorAt(i, new Color(item.colour));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  // Calculate bounds while every instance is present, before density can change.
  mesh.computeBoundingSphere();
  return mesh;
}

function animateWind(mesh: InstancedMesh, placements: Placement[], reed = false) {
  // Keep the full authored bounds conservative for the maximum wind sway.
  if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.25;
  const transform = new Object3D();
  let lastTime: number | undefined;
  let lastCount = -1;
  return (seconds: number, reducedMotion: boolean) => {
    // NaN is not used as a sentinel: the reduced pose is exactly the authored pose.
    const time = reducedMotion ? undefined : seconds;
    if (time === lastTime && mesh.count === lastCount) return;
    lastTime = time;
    lastCount = mesh.count;
    for (let index = 0; index < mesh.count; index++) {
      const item = placements[index]!;
      if (time === undefined) {
        positionInstance(mesh, transform, index, item);
        continue;
      }
      const sway = Math.sin(time * 0.85 + item.x * 0.17 + item.z * 0.13);
      const bend = sway * (reed ? 0.14 : 0.025);
      transform.scale.set(item.width, item.height, item.depth);
      // Account for the rotation around a reed's base. Crowns sway subtly together.
      transform.position.set(
        item.x + (Math.sin(bend) * item.height) / 2,
        item.y + ((Math.cos(bend) - 1) * item.height) / 2,
        item.z,
      );
      transform.rotation.set(0, item.angle ?? 0, -bend);
      transform.updateMatrix();
      mesh.setMatrixAt(index, transform.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}

function forest(scene: Scene) {
  const trunks: Placement[] = [];
  const crowns: Placement[] = [];
  for (let z = -116; z < 18; z += 6) {
    for (let x = -70; x < 71; x += 6) {
      const px = x + 3 * variation(x, z);
      const pz = z + 3 * variation(z, x);
      if (shoreDistance(px, pz) < 3 || variation(px, pz) > 0.76) continue;
      const base = elevation(px, pz);
      const height = 3.8 + variation(px + 9, pz) * 4.8;
      const width = height * (0.21 + variation(px, pz + 3) * 0.1);
      const angle = variation(px, pz) * Math.PI;
      // The tessellated ground interpolates between height samples. Embed the trunk foot
      // so small differences from the analytic height cannot leave it floating.
      const embeddedDepth = 0.4;
      trunks.push({
        x: px,
        y: base + height * 0.34 - embeddedDepth / 2,
        z: pz,
        width: width * 0.15,
        height: height * 0.68 + embeddedDepth,
        depth: width * 0.15,
        angle,
        colour: '#655044',
      });
      for (const [level, colour] of ['#285d4e', '#376e58', '#4c8263'].entries()) {
        const size = width * (1 - level * 0.22);
        crowns.push({
          x: px,
          y: base + height * (0.49 + level * 0.2),
          z: pz,
          width: size,
          height: height * 0.48,
          depth: size,
          angle: angle + level * 0.25,
          colour,
        });
      }
    }
  }
  const order = trunks
    .map((_, i) => i)
    .sort((a, b) => variation(trunks[a]!.z, trunks[a]!.x) - variation(trunks[b]!.z, trunks[b]!.x));
  const orderedTrunks = order.map((i) => trunks[i]!);
  const orderedCrowns = order.flatMap((i) => crowns.slice(i * 3, i * 3 + 3));
  const treeTrunks = instances(new CylinderGeometry(0.65, 1, 1, 5), orderedTrunks);
  treeTrunks.name = 'Tree trunks';
  const treeCrowns = instances(new ConeGeometry(1, 1, 6), orderedCrowns);
  treeCrowns.name = 'Tree crowns';
  scene.add(treeTrunks, treeCrowns);
  const sway = animateWind(treeCrowns, orderedCrowns);
  return {
    setDensity(fraction: number) {
      treeTrunks.count = Math.ceil(trunks.length * fraction);
      treeCrowns.count = treeTrunks.count * 3;
    },
    sway,
  };
}

function stones(scene: Scene) {
  const placements: Placement[] = [];
  for (let i = 0; i < 56; i++) {
    const angle = (i / 56) * Math.PI * 2;
    const x = Math.cos(angle) * 33.6;
    const z = -36 + Math.sin(angle) * 60;
    const size = 0.4 + variation(x, z) * 1.2;
    placements.push({
      x,
      y: elevation(x, z) + size * 0.22,
      z,
      width: size,
      height: size * 0.65,
      depth: size * 0.85,
      angle,
      colour: variation(z, x) < 0.5 ? '#7a8277' : '#96958a',
    });
  }
  const mesh = instances(new IcosahedronGeometry(1, 0), placements);
  mesh.name = 'Shore rocks';
  scene.add(mesh);
  return mesh;
}

function reeds(scene: Scene) {
  const blades: Placement[] = [];
  for (let i = 0; i < 45; i++) {
    const angle = (i / 45) * Math.PI * 2;
    const x = Math.cos(angle) * 31.5;
    const z = -36 + Math.sin(angle) * 58;
    for (let j = 0; j < 5; j++) {
      const px = x + (variation(i, j) - 0.5) * 1.6;
      const pz = z + (variation(j, i) - 0.5) * 1.6;
      const height = 0.35 + variation(px, pz) * 0.8;
      blades.push({
        x: px,
        y: Math.max(0, elevation(px, pz)) + height / 2,
        z: pz,
        width: 0.045,
        height,
        depth: 0.065,
        colour: j % 2 ? '#9c9d57' : '#657f47',
      });
    }
  }
  const order = Array.from({ length: 45 }, (_, i) => i).sort(
    (a, b) => variation(a, 31) - variation(b, 31),
  );
  const ordered = order.flatMap((i) => blades.slice(i * 5, i * 5 + 5));
  const mesh = instances(new ConeGeometry(1, 1, 3), ordered);
  mesh.name = 'Reeds';
  scene.add(mesh);
  return {
    setDensity(fraction: number) {
      mesh.count = Math.ceil(45 * fraction) * 5;
    },
    sway: animateWind(mesh, ordered, true),
  };
}

function dock(scene: Scene) {
  const boards: Placement[] = [];
  for (let i = 0; i < 60; i++) {
    boards.push({
      x: 0,
      y: 0.45,
      z: 1 + i * 0.42,
      width: 2.8,
      height: 0.14,
      depth: 0.402,
      colour: i % 3 === 0 ? '#87664b' : i % 2 ? '#a07d59' : '#947050',
    });
  }
  const supports: Placement[] = [];
  for (const x of [-1.32, 1.32]) {
    for (const z of [1.35, 4.15, 7.5, 10.3, 13.5, 16.7, 19.9, 23.1]) {
      const base = elevation(x, z) - 0.4;
      const top = 1.38;
      supports.push({
        x,
        y: (top + base) / 2,
        z,
        width: 0.19,
        height: top - base,
        depth: 0.19,
        colour: '#71543e',
      });
    }
    supports.push({
      x,
      y: 0.27,
      z: 13.4,
      width: 0.17,
      height: 0.2,
      depth: 25,
      colour: '#71543e',
    });
  }
  const mesh = instances(new BoxGeometry(1, 1, 1), [...boards, ...supports]);
  mesh.name = 'Dock';
  scene.add(mesh);
  mesh.receiveShadow = true;
  return mesh;
}

export function addLandscape(scene: Scene) {
  const terrain = ground();
  terrain.name = 'Terrain';
  scene.add(terrain);
  terrain.receiveShadow = true;
  const trees = forest(scene);
  const rocks = stones(scene);
  const foliage = reeds(scene);
  const woodenDock = dock(scene);
  return {
    setDensity(detail: Detail) {
      const fraction = detail === 'low' ? 0.45 : detail === 'medium' ? 0.7 : 1;
      trees.setDensity(fraction);
      foliage.setDensity(fraction);
    },
    setShadows(enabled: boolean, high: boolean) {
      woodenDock.castShadow = enabled;
      rocks.castShadow = high;
    },
    sway(seconds: number, reducedMotion: boolean) {
      // Updates at 30Hz regardless of refresh rate, while water remains smooth.
      const time = Math.floor(seconds * 30) / 30;
      trees.sway(time, reducedMotion);
      foliage.sway(time, reducedMotion);
    },
  };
}
