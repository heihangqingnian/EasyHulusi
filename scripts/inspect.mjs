import fs from "node:fs";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { TextureLoader, Texture, Box3 } from "three";
TextureLoader.prototype.load = function (url) {
  console.log("texture", url);
  return new Texture();
};
globalThis.window = { URL };
const bytes = fs.readFileSync("assets/hulusi.fbx");
const model = new FBXLoader().parse(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  "",
);
console.log("FBX bounds", new Box3().setFromObject(model));
model.traverse((n) => {
  if (n.isMesh)
    console.log(
      n.name,
      n.geometry.attributes.position.count / 3,
      n.geometry.groups.length,
    );
});
