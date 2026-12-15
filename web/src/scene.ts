import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

export const parts = [
  ["吹嘴", "轻含吹嘴，平稳送气。空气从这里进入葫芦斗，再流向竹管。", 154, -1],
  ["葫芦斗", "天然葫芦晒干、掏空后制成气室，能缓冲气流，也参与共鸣。", 104, 1],
  [
    "簧片",
    "透视示意 · 主管顶端藏着金属簧片。气流使簧舌往复振动，竹管内的空气随之共鸣。",
    67,
    -1,
  ],
  [
    "主管",
    "正面六孔，背面一孔。手指开闭音孔，改变振动空气柱的有效长度，奏出旋律。",
    -21,
    1,
  ],
  [
    "副管",
    "主管两侧的竹管叫副管。常见款式中一根发出持续的和音，另一根作装饰，也有两根都能发声的款式。",
    -75,
    -1,
  ],
] as const;
export const heights = [10, -2, -21, -36, -59, -78, -97];

function wood(gourd: boolean) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 1024;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = gourd ? "#e99b45" : "#532727";
  ctx.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * 512,
      y = Math.random() * 1100 - 80;
    ctx.strokeStyle = Math.random() > 0.5 ? "#ffe6a1" : "#301207";
    ctx.globalAlpha = Math.random() * (gourd ? 0.085 : 0.15);
    ctx.lineWidth = Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.random() * 1.5, y + Math.random() * (gourd ? 22 : 180));
    ctx.stroke();
  }
  if (gourd) {
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = "#672919";
    for (const y of [244, 250, 283, 289, 133, 139]) ctx.fillRect(0, y, 512, 3);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#732c19";
    for (let x = 0; x <= 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x - 16, 268);
      ctx.lineTo(x, 254);
      ctx.lineTo(x + 16, 268);
      ctx.lineTo(x, 281);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, 268, 5, 0, 2 * Math.PI);
      ctx.fill();
    }
  }
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: 0.06,
    roughness: gourd ? 0.39 : 0.33,
  });
}

export async function createScene(
  stage: HTMLElement,
  progress: (event: ProgressEvent) => void,
) {
  const renderer = new T.WebGLRenderer({
    canvas: stage.querySelector("canvas")!,
    alpha: true,
    antialias: true,
  });
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-100, 100, 180, -180, 1, 1500);
  cam.position.z = 500;
  const orbit = new OrbitControls(cam, renderer.domElement);
  orbit.enablePan = false;
  orbit.minZoom = 0.72;
  orbit.maxZoom = 4;
  const model = (
    await new GLTFLoader()
      .setMeshoptDecoder(MeshoptDecoder)
      .loadAsync("./models/hulusi.glb", progress)
  ).scene;
  scene.add(model, new T.HemisphereLight(0xfff7ea, 0xdbc1a3, 1.5));
  for (const [x, y, z, k] of [
    [-4, 6, 5, 2.3],
    [4, 2, -4, 3],
    [4, -2, 4, 0.6],
  ]) {
    const l = new T.DirectionalLight(0xfff2d6, k);
    l.position.set(x, y, z);
    scene.add(l);
  }
  const amber = wood(true),
    purple = wood(false);
  const brass = new T.MeshStandardMaterial({
    color: 0xe4a855,
    metalness: 0.43,
    roughness: 0.29,
  });
  const dark = new T.MeshStandardMaterial({ color: 0x341b18, roughness: 0.26 });
  const materials: Record<string, T.Material> = {
    gourd: amber,
    side: purple,
    pipe: purple,
    mouth: dark,
    cord: new T.MeshStandardMaterial({ color: 0x952819 }),
    foot: dark,
    trim: brass,
  };
  model.traverse((o) => {
    if (!(o instanceof T.Mesh)) return;
    const g = o.geometry,
      p = g.attributes.position,
      uv = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i),
        y = p.getY(i);
      const center = o.name === "side" ? Math.sign(x) * 16 : 0;
      uv.push(0.5 + Math.atan2(x - center, z) / (2 * Math.PI), (y + 160) / 320);
    }
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    o.material = materials[o.name] || purple;
  });
  function band(
    x: number,
    y: number,
    r: number,
    h: number,
    mat: T.Material = brass,
  ) {
    const ring = new T.Mesh(new T.CylinderGeometry(r, r, h, 64), mat);
    ring.position.set(x, y, 0);
    model.add(ring);
  }
  for (const x of [-16, 16])
    for (const y of [49, 46, -91, -94]) band(x, y, 7.28, y === -94 ? 2.5 : 1.2);
  for (const y of [42, 39, -113, -131, -137, -153])
    band(0, y, y < -134 ? 10.15 : 9.2, 1.65);
  band(0, 148, 6, 2);
  // A separate schematic reed and rear hole for the single-shell source model.
  const reed = new T.Group();
  for (const [w, h, z, mat] of [
    [10, 31, 7, brass],
    [6, 26, 8, dark],
    [4, 24, 9, brass],
  ] as const) {
    const leaf = new T.Mesh(new T.BoxGeometry(w, h, 1), mat);
    leaf.position.set(0, 66, z);
    reed.add(leaf);
  }
  model.add(reed);
  reed.visible = false;
  const black = new T.MeshBasicMaterial({ color: 0x180e0b });
  for (const [i, y] of heights.entries()) {
    const hole = new T.Mesh(new T.CircleGeometry(3.35, 32), black);
    hole.position.set(0, y, i ? 6 : -9.1);
    if (!i) hole.rotation.y = Math.PI;
    model.add(hole);
  }
  let w = 0,
    h = 0,
    playing = false,
    focus = -1,
    dirty = true,
    angle = -0.155,
    zoom = 1,
    cy = 0;
  let transition: null | {
    time: number;
    angle: number;
    zoom: number;
    cy: number;
    from: T.Vector3;
    to: T.Vector3;
  } = null;
  let saved = cam.position.clone(),
    savedZoom = 1;
  const invalidate = () => {
    dirty = true;
  };
  orbit.addEventListener("change", invalidate);
  const project = (x: number, y: number, z = 9) => {
    const v = model.localToWorld(new T.Vector3(x, y, z)).project(cam);
    return [((1 + v.x) * w) / 2, ((1 - v.y) * h) / 2];
  };
  function resize() {
    w = stage.clientWidth;
    h = stage.clientHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h, false);
    const half = Math.max(176, (77 * h) / w);
    Object.assign(cam, {
      top: half,
      bottom: -half,
      left: (-half * w) / h,
      right: (half * w) / h,
    });
    cam.updateProjectionMatrix();
    dirty = true;
  }
  function view(play = false, index = -1, reset = false) {
    if (!playing && focus < 0 && !transition) {
      saved = cam.position.clone();
      savedZoom = cam.zoom;
    }
    if (reset) {
      saved.set(0, 0, 500);
      savedZoom = 1;
    }
    playing = play;
    focus = index;
    orbit.enabled = false;
    const home = !play && index < 0;
    angle = home ? -0.155 : 0;
    zoom = play ? 2.83 : home ? savedZoom : index === 0 ? 3.6 : 2.4;
    cy = play ? -49 : home ? 0 : parts[index][2];
    reed.visible = index === 2;
    amber.transparent = reed.visible;
    amber.opacity = reed.visible ? 0.16 : 1;
    amber.depthWrite = !reed.visible;
    amber.needsUpdate = true;
    transition = {
      time: performance.now(),
      angle: model.rotation.z,
      cy: orbit.target.y,
      zoom: cam.zoom,
      from: cam.position.clone(),
      to: home ? saved : new T.Vector3(0, cy, 500),
    };
    resize();
  }
  const dots = parts.map(([name, , side, dir], i) => {
    const b = document.createElement("button");
    b.textContent = name;
    b.className = "pin";
    stage.querySelector("#pins")!.append(b);
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path");
    const point = document.createElement("i");
    point.className = "point";
    stage.querySelector("#pins")!.append(point);
    stage.querySelector("svg")!.append(line);
    return () => {
      const [x, y] = project(i === 4 ? -16 : 0, side, i === 1 ? 30 : 9);
      b.hidden = false;
      const left = dir === 1 ? w - b.offsetWidth - 10 : 10;
      const top = Math.min(
        h - 24,
        Math.max(24, y + (i === 1 ? -10 : i === 2 ? 13 : 0)),
      );
      b.style.left = left + "px";
      b.style.top = top + "px";
      point.style.left = x + "px";
      point.style.top = y + "px";
      const edge = dir === 1 ? left : left + b.offsetWidth;
      line.setAttribute(
        "d",
        "M" + x + " " + y + " L" + (edge - dir * 13) + " " + top + " H" + edge,
      );
      b.hidden = point.hidden = y < 0 || y > h || x < 0 || x > w;
      line.style.display = b.hidden ? "none" : "";
    };
  });
  model.rotation.z = angle;
  new ResizeObserver(resize).observe(stage);
  resize();
  let onDraw = () => {};
  renderer.setAnimationLoop(() => {
    if (transition) {
      const a = transition,
        t = Math.min(1, (performance.now() - a.time) / 550),
        s = t * t * (3 - 2 * t);
      model.rotation.z = T.MathUtils.lerp(a.angle, angle, s);
      cam.zoom = T.MathUtils.lerp(a.zoom, zoom, s);
      orbit.target.y = T.MathUtils.lerp(a.cy, cy, s);
      cam.position.lerpVectors(a.from, a.to, s);
      cam.lookAt(orbit.target);
      cam.updateProjectionMatrix();
      dirty = true;
      if (t === 1) {
        transition = null;
        orbit.enabled = !playing && focus < 0;
        orbit.update();
      }
    }
    if (!dirty) return;
    dirty = false;
    renderer.render(scene, cam);
    if (!playing && focus < 0) dots.forEach((draw) => draw());
    if (playing) onDraw();
  });
  return {
    view,
    project,
    refresh: invalidate,
    drawHoles(fn: () => void) {
      onDraw = fn;
    },
  };
}
