import fs from "node:fs";
import { MeshoptEncoder as encoder } from "meshoptimizer";
await encoder.ready;
const raw = fs.readFileSync(".tmp/model.glb");
const end = 20 + raw.readUInt32LE(12);
const gltf = JSON.parse(raw.toString("utf8", 20, end));
const ext = "EXT_meshopt_compression";
gltf.extensionsRequired = gltf.extensionsUsed = [ext];
const chunks = [];
let offset = 0;
for (const [i, v] of gltf.bufferViews.entries()) {
  const a = gltf.accessors.find((a) => a.bufferView === i);
  const stride = v.byteLength / a.count;
  const mode = a.type === "SCALAR" ? "TRIANGLES" : "ATTRIBUTES";
  const start = end + 8 + (v.byteOffset || 0);
  const encoded = encoder.encodeGltfBuffer(
    raw.subarray(start, start + v.byteLength),
    a.count,
    stride,
    mode,
  );
  v.buffer = 1;
  v.extensions = {
    [ext]: {
      buffer: 0,
      byteOffset: offset,
      byteLength: encoded.length,
      byteStride: stride,
      count: a.count,
      mode,
    },
  };
  const pad = Buffer.alloc(-encoded.length & 3);
  chunks.push(encoded, pad);
  offset += encoded.length + pad.length;
}
gltf.buffers[0].extensions = { [ext]: { fallback: true } };
gltf.buffers.unshift({ byteLength: offset });
const json = Buffer.from(JSON.stringify(gltf));
const chunk = Buffer.concat([json, Buffer.alloc(-json.length & 3, 32)]);
const words = (...values) => Buffer.from(new Uint32Array(values).buffer);
const glb = Buffer.concat([
  words(0x46546c67, 2, 28 + chunk.length + offset, chunk.length, 0x4e4f534a),
  chunk,
  words(offset, 0x004e4942),
  ...chunks,
]);
fs.writeFileSync("web/public/models/hulusi.glb", glb);
console.log("GLB", raw.length, "->", glb.length);
