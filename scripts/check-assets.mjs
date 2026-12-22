import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import validator from 'gltf-validator';
import { z } from 'zod';

// Only original assets have been cleared for this repository. Revisit the
// allowed licences and attribution checks before introducing third-party art.
const manifest = z.array(
  z.strictObject({
    files: z.array(z.string().min(1)).nonempty(),
    origin: z.string().trim().min(1),
    licence: z.literal('project-original'),
    attribution: z.string().trim().min(1),
  }),
);
const assets = manifest.parse(JSON.parse(readFileSync('assets.json', 'utf8')));
const listed = assets.flatMap((asset) => asset.files);
const inventory = new Set(listed);
if (inventory.size !== listed.length) throw new Error('Duplicate asset entry');

const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  { encoding: 'utf8' },
)
  .split('\0')
  .filter(Boolean);
const media =
  /\.(gltf|glb|bin|obj|fbx|png|jpg|jpeg|webp|avif|gif|ico|svg|ktx2|basis|hdr|mp3|mp4|webm|ogg|opus|wav|flac|aac|m4a|woff2?|ttf|otf)$/i;
for (const file of files) {
  if (
    !inventory.delete(file) &&
    (media.test(file) || file.startsWith('public/') || file === 'src/render/lake.ts')
  ) {
    throw new Error('Missing origin and licence for ' + file);
  }
  if (!/\.(gltf|glb)$/i.test(file)) continue;
  const bytes = readFileSync(file);
  const report = await validator.validateBytes(new Uint8Array(bytes), {
    uri: file,
    externalResourceFunction: async () => {
      throw new Error('Models must be self-contained');
    },
  });
  if (report.issues.numErrors || !report.info?.totalTriangleCount) {
    throw new Error('Invalid or empty model ' + file + ' ' + JSON.stringify(report.issues));
  }
  // The tiny synthetic model exercises the validator without shipping an asset.
  if (file !== 'tests/assets/triangle.gltf') {
    // GLB starts with a 12-byte header and an 8-byte JSON chunk header.
    const json =
      bytes.toString('ascii', 0, 4) === 'glTF'
        ? bytes.subarray(20, 20 + bytes.readUInt32LE(12))
        : bytes;
    const model = JSON.parse(json.toString('utf8'));
    for (const mesh of model.meshes) {
      for (const primitive of mesh.primitives) {
        const draco = primitive.extensions?.KHR_draco_mesh_compression;
        const position = model.accessors[primitive.attributes.POSITION];
        const meshopt =
          model.bufferViews?.[position.bufferView]?.extensions?.EXT_meshopt_compression;
        const dracoView = model.bufferViews?.[draco?.bufferView];
        const hasDraco = dracoView?.byteLength > 0 && Number.isInteger(draco?.attributes?.POSITION);
        if (!hasDraco && !(meshopt?.byteLength > 0 && model.buffers[meshopt.buffer])) {
          throw new Error('Check mesh compression for ' + file);
        }
      }
    }
    for (const texture of model.textures ?? []) {
      const image = model.images?.[texture.extensions?.KHR_texture_basisu?.source];
      if (image?.mimeType !== 'image/ktx2' && !image?.uri?.startsWith('data:image/ktx2;')) {
        throw new Error('Check texture compression for ' + file);
      }
    }
  }
  console.log(file, report.info.totalTriangleCount, 'triangles');
}
if (inventory.size) throw new Error('Asset files missing: ' + [...inventory].join(', '));
if (!listed.includes('tests/assets/triangle.gltf')) throw new Error('Validation fixture missing');
console.log('Asset records checked:', listed.length);
