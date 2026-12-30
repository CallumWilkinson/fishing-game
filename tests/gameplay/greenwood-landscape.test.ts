import { InstancedMesh, Matrix4, Raycaster, Scene, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { addLandscape } from '../../src/render/greenwood-landscape';

test('Given_GreenwoodForest_When_ComparingTreeBasesWithTheTerrain_Then_NoTrunksFloat', () => {
  // Given
  const scene = new Scene();
  addLandscape(scene);
  scene.updateMatrixWorld(true);
  const terrain = scene.getObjectByName('Terrain')!;
  const trunks = scene.getObjectByName('Tree trunks');
  if (!(trunks instanceof InstancedMesh)) throw new Error('Missing instanced tree trunks');
  const matrix = new Matrix4();
  const downward = new Vector3(0, -1, 0);
  // When
  const floating = Array.from({ length: trunks.count }, (_, index) => {
    trunks.getMatrixAt(index, matrix);
    const base = new Vector3(0, -0.5, 0).applyMatrix4(matrix);
    const ray = new Raycaster(new Vector3(base.x, 100, base.z), downward);
    const ground = ray.intersectObject(terrain)[0];
    return { index, floating: !ground || base.y > ground.point.y + 0.001 };
  }).filter((tree) => tree.floating);
  // Then
  expect(floating).toEqual([]);
});
