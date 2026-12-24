/** Writes meshes to a .glb with small integer attributes and meshopt compression. */

import { MeshoptEncoder } from 'meshoptimizer';



const align = (n) => (n + 3) & ~3;

/** Copies the listed components of every vertex into one padded buffer of the given type. */
function packed(array, size, count, Type, scale, normalise) {
  const stride = align(size * Type.BYTES_PER_ELEMENT) / Type.BYTES_PER_ELEMENT;
  const out = new Type(count * stride);
  for (let i = 0; i < count; i += 1) for (let k = 0; k < size; k += 1) {
    const v = array[i * size + k] * (scale ?? 1);
    out[i * stride + k] = Type === Float32Array ? v : Math.round(normalise ? Math.max(-1, Math.min(1, v)) * normalise : v);
  }
  return { out, stride: stride * Type.BYTES_PER_ELEMENT };
}

/**
 * @param {{name: string, index?: Uint32Array, count: number, attributes: Record<string, {array: ArrayLike<number>, size: number, as: 'position'|'normal'|'unit'|'byte'|'float'}>}[]} meshes
 * @param {object[]} nodes extra nodes of the scene, such as the floors
 */
export async function writeGlb(meshes, nodes = [], extras = {}) {
  await MeshoptEncoder.ready;
  const json = {
    asset: { version: '2.0', generator: 'scripts/exterior/build.mjs' },
    extensionsUsed: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
    extensionsRequired: ['KHR_mesh_quantization', 'EXT_meshopt_compression'],
    scene: 0, scenes: [{ nodes: [] }], nodes: [], meshes: [], accessors: [], bufferViews: [], buffers: [], extras,
  };
  const chunks = [];
  let offset = 0;
  let plain = 0;
  const view = (bytes, stride, count, mode) => {
    const source = new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const small = mode === 'ATTRIBUTES' ? MeshoptEncoder.encodeVertexBuffer(source, count, stride) : MeshoptEncoder.encodeIndexBuffer(source, count, stride);
    const pad = align(small.length);
    const chunk = new Uint8Array(pad);
    chunk.set(small);
    chunks.push(chunk);
    json.bufferViews.push({
      buffer: 1, byteOffset: plain, byteLength: source.length, ...(mode === 'ATTRIBUTES' && { byteStride: stride }),
      extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: small.length, byteStride: stride, count, mode } },
    });
    offset += pad;
    plain += align(source.length);
    return json.bufferViews.length - 1;
  };
  const accessor = (a) => json.accessors.push(a) - 1;

  meshes.forEach((mesh) => {
    let { index, count, attributes } = mesh;
    if (index) {
      // Neighbouring triangles next to each other: smaller on the wire and quicker to draw.
      const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true);
      attributes = Object.fromEntries(Object.entries(attributes).map(([name, a]) => {
        const array = new Float32Array(unique * a.size);
        for (let i = 0; i < count; i += 1) if (remap[i] !== 0xffffffff) for (let k = 0; k < a.size; k += 1) array[remap[i] * a.size + k] = a.array[i * a.size + k];
        return [name, { ...a, array }];
      }));
      count = unique;
    }
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    const { array: p } = attributes.POSITION;
    for (let i = 0; i < count * 3; i += 1) {
      lo[i % 3] = Math.min(lo[i % 3], p[i]);
      hi[i % 3] = Math.max(hi[i % 3], p[i]);
    }
    const centre = lo.map((v, k) => (v + hi[k]) / 2);
    const scale = Math.max(...hi.map((v, k) => v - lo[k])) / 2 || 1;
    const out = {};
    Object.entries(attributes).forEach(([name, { array, size, as }]) => {
      let a = array;
      if (as === 'position') a = Float32Array.from({ length: count * 3 }, (_, i) => (array[i] - centre[i % 3]) / scale);
      const [Type, componentType, norm] = {
        position: [Int16Array, 5122, 32767], normal: [Int8Array, 5120, 127], unit: [Uint8Array, 5121, 255],
        short: [Uint16Array, 5123, 65535], byte: [Uint8Array, 5121, 0], float: [Float32Array, 5126, 0],
      }[as];
      const { out: data, stride } = packed(a, size, count, Type, 1, norm);
      const acc = { bufferView: view(data, stride, count, 'ATTRIBUTES'), componentType, count, type: `VEC${size}`.replace('VEC1', 'SCALAR'), ...(norm && { normalized: true }) };
      if (as === 'position') {
        // In stored integers, as the glTF format asks; the loader derives the bounds for picking from these.
        acc.min = lo.map((v, k) => Math.round(((v - centre[k]) / scale) * norm));
        acc.max = hi.map((v, k) => Math.round(((v - centre[k]) / scale) * norm));
      }
      out[name] = accessor(acc);
    });
    const primitive = { attributes: out, mode: 4 };
    if (index) primitive.indices = accessor({ bufferView: view(index, 4, index.length, 'TRIANGLES'), componentType: 5125, count: index.length, type: 'SCALAR' });
    json.meshes.push({ name: mesh.name, primitives: [primitive] });
    const node = json.nodes.push({ name: mesh.name, mesh: json.meshes.length - 1, translation: centre, scale: [scale, scale, scale] }) - 1;
    if (mesh.parent) nodes.find((n) => n.name === mesh.parent).children.push(node);
    else json.scenes[0].nodes.push(node);
  });
  nodes.forEach(({ name, children, extras: more }) => json.scenes[0].nodes.push(json.nodes.push({ name, ...(children.length && { children }), ...(more && { extras: more }) }) - 1));

  json.buffers = [{ byteLength: offset }, { byteLength: plain, extensions: { EXT_meshopt_compression: { fallback: true } } }];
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
  return file;
}
