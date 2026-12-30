import './style.css';
import { createGreenwood } from './render/greenwood';

const canvas = document.querySelector('canvas')!;
const output = document.querySelector('output')!;
const button = document.querySelector('button')!;

function start() {
  const draw = createGreenwood(canvas);
  let showDetails = false;
  let lost = false;
  function render() {
    if (lost) return;
    const result = draw();
    if (!result) return;
    output.value = showDetails
      ? `${result.calls} draw calls · ${result.triangles} triangles`
      : 'Scene ready';
  }
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    lost = true;
    output.value = 'Restoring graphics…';
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    render();
  });
  button.hidden = false;
  button.onclick = () => {
    showDetails = !showDetails;
    button.textContent = showDetails ? 'Hide details' : 'Show details';
    render();
  };
  new ResizeObserver(render).observe(canvas);
  render();
}

try {
  start();
} catch {
  output.value = 'Unable to load the scene. Please check WebGL 2 support.';
}
