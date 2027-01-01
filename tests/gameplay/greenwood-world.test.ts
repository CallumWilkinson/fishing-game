import {
  BufferGeometry,
  Color,
  DirectionalLight,
  InstancedMesh,
  Mesh,
  ShaderMaterial,
  type Scene,
} from 'three';
import { expect, test } from 'vitest';
import { createGreenwoodWorld } from '../../src/render/greenwood';

function instances(scene: Scene, name: string) {
  const mesh = scene.getObjectByName(name);
  if (!(mesh instanceof InstancedMesh)) throw new Error('Missing ' + name);
  return Array.from(mesh.instanceMatrix.array);
}

function uniform(scene: Scene, meshName: string, name: string): unknown {
  const mesh = scene.getObjectByName(meshName);
  if (!(mesh instanceof Mesh) || !(mesh.material instanceof ShaderMaterial)) {
    throw new Error('Missing shader mesh ' + meshName);
  }
  const value: unknown = mesh.material.uniforms[name]?.value;
  return value;
}

function daylight(scene: Scene) {
  const sun = scene.getObjectByName('Daylight');
  if (!(sun instanceof DirectionalLight)) throw new Error('Missing daylight');
  return { colour: sun.color.getHexString(), intensity: sun.intensity };
}

test('Given_TheProductionWorld_When_AdvancingTime_Then_WaterAndVegetationMoveButDockStaysFixed', () => {
  // Given
  const world = createGreenwoodWorld();
  world.update(0, false);
  const trees = instances(world.scene, 'Tree crowns');
  const reeds = instances(world.scene, 'Reeds');
  const dock = instances(world.scene, 'Dock');
  // When
  world.update(4, false);
  const actual = {
    waterTime: uniform(world.scene, 'Lake water', 'time'),
    treesMoved: instances(world.scene, 'Tree crowns').some((value, i) => value !== trees[i]),
    reedsMoved: instances(world.scene, 'Reeds').some((value, i) => value !== reeds[i]),
    dockMoved: instances(world.scene, 'Dock').some((value, i) => value !== dock[i]),
  };
  world.dispose();
  // Then
  expect(actual).toEqual({ waterTime: 4, treesMoved: true, reedsMoved: true, dockMoved: false });
});

test('Given_ReducedMotion_When_ChangingTime_Then_VegetationAndWaterRemainStillWhileLightChanges', () => {
  // Given
  const world = createGreenwoodWorld();
  world.update(0, true);
  const trees = instances(world.scene, 'Tree crowns');
  const reeds = instances(world.scene, 'Reeds');
  // When
  world.update(2700, true);
  const actual = {
    waterTime: uniform(world.scene, 'Lake water', 'time'),
    amplitude: uniform(world.scene, 'Lake water', 'amplitude'),
    stillTrees: instances(world.scene, 'Tree crowns').every((value, i) => value === trees[i]),
    stillReeds: instances(world.scene, 'Reeds').every((value, i) => value === reeds[i]),
    sun: daylight(world.scene),
  };
  world.dispose();
  // Then
  expect(actual).toEqual({
    waterTime: 0,
    amplitude: 0,
    stillTrees: true,
    stillReeds: true,
    sun: { colour: 'a4caff', intensity: 0.65 },
  });
});

test('Given_TheSameWorld_When_AdvancingOneDay_Then_TheLightingHasTheSameFourPhasesAndWrap', () => {
  // Given
  const world = createGreenwoodWorld();
  // When
  const actual = [0, 900, 1800, 2700, 3600].map((second) => {
    world.update(second, true);
    const horizon = uniform(world.scene, 'Sky', 'horizon');
    const water = uniform(world.scene, 'Lake water', 'nearColour');
    if (!(horizon instanceof Color) || !(water instanceof Color))
      throw new Error('Missing colours');
    return {
      horizon: horizon.getHexString(),
      water: water.getHexString(),
      sun: daylight(world.scene),
    };
  });
  world.dispose();
  // Then
  expect(actual).toEqual([
    { horizon: 'f2dfbe', water: '306d71', sun: { colour: 'ffdfb5', intensity: 1.6 } },
    { horizon: 'd7ebe4', water: '2e8592', sun: { colour: 'fff3d6', intensity: 1.9 } },
    { horizon: 'f1b48b', water: '3d6975', sun: { colour: 'ffc38c', intensity: 1.4 } },
    { horizon: '263e59', water: '142e42', sun: { colour: 'a4caff', intensity: 0.65 } },
    { horizon: 'f2dfbe', water: '306d71', sun: { colour: 'ffdfb5', intensity: 1.6 } },
  ]);
});

test('Given_RenderResources_When_DisposingTheWorldTwice_Then_EachGeometryIsDisposedOnce', () => {
  // Given
  const world = createGreenwoodWorld();
  const events: number[] = [];
  world.scene.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const index = events.push(0) - 1;
    (object.geometry as BufferGeometry).addEventListener('dispose', () => {
      events[index] = events[index]! + 1;
    });
  });
  const expected = events.map(() => 1);
  // When
  world.dispose();
  world.dispose();
  // Then
  expect(events).toEqual(expected);
});
