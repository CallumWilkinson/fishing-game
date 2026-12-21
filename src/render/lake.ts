import {
  BufferGeometry,
  Float32BufferAttribute,
  OrthographicCamera,
  Scene,
  Mesh,
  MeshBasicMaterial,
  Color,
  WebGLRenderer,
} from 'three';

// One static mesh for the foundation rendering and context recovery tests.
function landscape() {
  const positions: number[] = [];
  const colours: number[] = [];
  function triangle(colour: string, ...points: number[]) {
    const rgb = new Color(colour);
    for (let i = 0; i < 6; i += 2) {
      positions.push(points[i]!, points[i + 1]!, 0);
      colours.push(rgb.r, rgb.g, rgb.b);
    }
  }
  function rectangle(colour: string, x: number, y: number, width: number, height: number) {
    triangle(colour, x, y, x + width, y, x, y + height);
    triangle(colour, x, y + height, x + width, y, x + width, y + height);
  }
  rectangle('#ffe0b4', -6, 0, 12, 2);
  for (let i = 0; i < 64; i++) {
    const a = (i * Math.PI) / 32;
    const b = ((i + 1) * Math.PI) / 32;
    triangle(
      '#fff9d2',
      0.16,
      0.32,
      0.16 + Math.cos(a) * 0.137,
      0.32 + Math.sin(a) * 0.137,
      0.16 + Math.cos(b) * 0.137,
      0.32 + Math.sin(b) * 0.137,
    );
  }
  for (let i = -25; i <= 25; i++) {
    const x = i * 0.24;
    const peak = 0.19 + 0.21 * Math.abs(Math.sin(2 * x - 0.4));
    triangle('#be8b77', x - 0.48, 0, x + 0.48, 0, x, peak);
    triangle('#946f70', x, peak, x + 0.13, 0, x + 0.48, 0);
  }
  for (let i = -110; i < 110; i++) {
    const x = i * 0.05;
    const height = 0.05 + 0.18 * Math.abs(Math.sin(x * 2.5));
    rectangle('#3d6260', x, 0, 0.053, height * 0.55);
    triangle('#3d6260', x - 0.04, 0, x + 0.08, 0, x, height * (1 + 0.25 * Math.sin(i * 5)));
  }
  for (let i = 0; i < 60; i++) {
    const y = i / 60;
    const water = new Color('#71a69a').lerp(new Color('#123f4a'), y);
    rectangle('#' + water.getHexString(), -6, -y - 0.018, 12, 0.018);
    const x = 0.16 + Math.sin(i * 37) * (0.02 + y * 0.14);
    const width = 0.03 + Math.abs(Math.cos(i * 5)) * 0.14;
    triangle(i % 3 ? '#eac18b' : '#ffe2a9', x - width, -y, x, -y - 0.009, x + width, -y);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colours, 3));
  return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, depthTest: false }));
}

export function createLake(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  camera.position.z = 1;
  scene.add(landscape());
  return () => {
    const { clientWidth: width, clientHeight: height } = canvas;
    if (!height || !width) return;
    camera.right = width / height;
    camera.left = -camera.right;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
    return renderer.info.render;
  };
}
