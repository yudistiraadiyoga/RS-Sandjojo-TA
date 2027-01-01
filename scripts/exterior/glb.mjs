/** Writes meshes to a .glb with Draco compression, with the encoder that comes with three.js. */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { compileFunction } from 'node:vm';

// The encoder is a classic script inside a package of modules, so it cannot be imported or required.
const path = fileURLToPath(import.meta.resolve('three/examples/jsm/libs/draco/draco_encoder.js'));
const script = { exports: {} };
compileFunction(readFileSync(path, 'utf8'), ['module', 'exports', '__filename', '__dirname'], { filename: path })(script, script.exports, path, '');
// Ready at once. Never await it: the object answers to `then` with itself, which would wait for ever.
const draco = script.exports();

const align = (n) => (n + 3) & ~3;
/** Bits per number: positions to 2.5 mm over the whole site, normals to half a degree. */
const BITS = { POSITION: 16, NORMAL: 8, GENERIC: 14, TEX_COORD: 12 };
const TYPES = {
  position: ['POSITION', 5126], normal: ['NORMAL', 5126], float: ['GENERIC', 5126], uv: ['TEX_COORD', 5126], byte: ['GENERIC', 5121], unit: ['COLOR', 5121],
};

/** One mesh as Draco bytes, with the number Draco gave to each attribute. */
function encode({ index, count, attributes }) {
  const builder = new draco.MeshBuilder();
  const mesh = new draco.Mesh();
  const encoder = new draco.Encoder();
  builder.AddFacesToMesh(mesh, index.length / 3, index);
  const ids = Object.fromEntries(Object.entries(attributes).map(([name, { array, size, as }]) => {
    const [type, component] = TYPES[as];
    if (component === 5126) return [name, builder.AddFloatAttributeToMesh(mesh, draco[type], count, size, Float32Array.from(array))];
    const bytes = Uint8Array.from(array, (v) => Math.round(as === 'unit' ? Math.max(0, Math.min(1, v)) * 255 : v));
    return [name, builder.AddUInt8Attribute(mesh, draco[type], count, size, bytes)];
  }));
  Object.entries(BITS).forEach(([type, bits]) => encoder.SetAttributeQuantization(draco[type], bits));
  encoder.SetSpeedOptions(3, 5);
  encoder.SetEncodingMethod(draco.MESH_EDGEBREAKER_ENCODING);
  const out = new draco.DracoInt8Array();
  const length = encoder.EncodeMeshToDracoBuffer(mesh, out);
  if (!length) throw new Error('Draco gagal memampatkan mesh');
  const bytes = Uint8Array.from({ length }, (_, i) => out.GetValue(i) & 255);
  [out, encoder, mesh, builder].forEach((o) => draco.destroy(o));
  return { bytes, ids };
}

/**
 * @param {{name: string, parent?: string, index: Uint32Array, count: number, attributes: Record<string, {array: ArrayLike<number>, size: number, as: keyof typeof TYPES}>}[]} meshes
 * @param {object[]} nodes extra nodes of the scene, such as the floors
 */
export function writeGlb(meshes, nodes = [], extras = {}) {
  const json = {
    asset: { version: '2.0', generator: 'scripts/exterior/build.mjs' },
    extensionsUsed: ['KHR_draco_mesh_compression'],
    extensionsRequired: ['KHR_draco_mesh_compression'],
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [], extras,
  };
  const chunks = [];
  const sizes = {};
  let offset = 0;
  const accessor = (a) => json.accessors.push(a) - 1;

  meshes.forEach((mesh) => {
    const { bytes, ids } = encode(mesh);
    sizes[mesh.name] = bytes.length;
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
    const chunk = new Uint8Array(align(bytes.length));
    chunk.set(bytes);
    chunks.push(chunk);
    offset += chunk.length;
    const attributes = Object.fromEntries(Object.entries(mesh.attributes).map(([name, { array, size, as }]) => {
      const a = { componentType: TYPES[as][1], count: mesh.count, type: `VEC${size}`.replace('VEC1', 'SCALAR'), ...(as === 'unit' && { normalized: true }) };
      if (as === 'position') {
        a.min = [Infinity, Infinity, Infinity];
        a.max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < mesh.count * 3; i += 1) {
          a.min[i % 3] = Math.min(a.min[i % 3], array[i]);
          a.max[i % 3] = Math.max(a.max[i % 3], array[i]);
        }
      }
      return [name, accessor(a)];
    }));
    const indices = accessor({ componentType: 5125, count: mesh.index.length, type: 'SCALAR' });
    json.meshes.push({
      name: mesh.name,
      primitives: [{ attributes, indices, mode: 4, extensions: { KHR_draco_mesh_compression: { bufferView: json.bufferViews.length - 1, attributes: ids } } }],
    });
    const node = json.nodes.push({ name: mesh.name, mesh: json.meshes.length - 1 }) - 1;
    if (mesh.parent) nodes.find((n) => n.name === mesh.parent).children.push(node);
    else json.scenes[0].nodes.push(node);
  });
  nodes.forEach(({ name, children, extras: more }) => json.scenes[0].nodes.push(json.nodes.push({ name, ...(children.length && { children }), ...(more && { extras: more }) }) - 1));

  json.buffers = [{ byteLength: offset }];
  const text = new TextEncoder().encode(JSON.stringify(json));
  const head = new Uint8Array(align(text.length)).fill(32);
  head.set(text);
  const total = 12 + 8 + head.length + 8 + offset;
  const file = new Uint8Array(total);
  const dv = new DataView(file.buffer);
  [0x46546c67, 2, total, head.length, 0x4e4f534a].forEach((v, i) => dv.setUint32(i * 4, v, true));
  file.set(head, 20);
  dv.setUint32(20 + head.length, offset, true);
  dv.setUint32(24 + head.length, 0x004e4942, true);
  let at = 28 + head.length;
  chunks.forEach((c) => {
    file.set(c, at);
    at += c.length;
  });
  return { file, sizes };
}
