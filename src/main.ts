import "./style.css";
import { landscape } from "./art";
import { createScene, parts, heights } from "./scene";
import { Sound } from "./audio";
import { bits, fingering, lesson } from "./music";

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const show = (id: string, value: boolean) => (el(id).hidden = !value);
const dialog = document.querySelector("dialog")!;
const stage = el("stage"),
  audio = new Sound();
const pointers = new Map<number, number>(),
  blows = new Set<number>();
let playing = false,
  editing = false,
  automatic = true,
  labels = true,
  air = 0,
  ready = false;
let raw = "0000000",
  code = raw,
  debounce = 0,
  course = false,
  step = 0,
  waitRelease = false,
  timer = 0,
  paused = false;
const storage = "hulusi-obj-v1";
function defaults() {
  return heights.map((_, i) => ({ x: i ? 0 : 0.19, y: i ? 0 : 0.26, r: 25 }));
}
let config = defaults(),
  backup = defaults(),
  selected = 0;
try {
  config = JSON.parse(localStorage.getItem(storage) || "null") || config;
} catch {}
const rings = heights.map((_, i) => {
  const b = document.createElement("button");
  b.className = "hole";
  b.textContent = i ? String(i) : "背";
  b.setAttribute("aria-label", i ? "正面孔 " + i : "背孔");
  el("holes").append(b);
  return b;
});
landscape();
window.addEventListener("resize", landscape);
document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("gesturestart", (e) => e.preventDefault());
let scene: Awaited<ReturnType<typeof createScene>>;
const centers: number[][] = [];
function layout() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  rings.forEach((b, i) => {
    const c = config[i],
      [x, y] = i ? scene.project(0, heights[i]) : [0, 0];
    const cx = Math.max(c.r, Math.min(w - c.r, x + c.x * w)),
      cy = Math.max(c.r, Math.min(h - c.r, y + c.y * h));
    centers[i] = [cx, cy];
    Object.assign(b.style, {
      left: cx + "px",
      top: cy + "px",
      width: c.r * 2 + "px",
      height: c.r * 2 + "px",
    });
  });
}
function pins(visible: boolean) {
  show("pins", visible && labels);
  el("lines").style.display = visible && labels ? "" : "none";
}
function home() {
  playing = false;
  course = false;
  stop();
  disconnect();
  show("home", true);
  show("intro", true);
  show("panel", false);
  for (const id of ["play", "controls", "holes", "editor"]) show(id, false);
  pins(true);
  scene.view();
}
function inspect(index: number) {
  const [title, body] = parts[index];
  el("panel").querySelector("h2")!.textContent = title;
  el("panel").querySelector("p")!.textContent = body;
  pins(false);
  show("intro", false);
  show("panel", true);
  scene.view(false, index);
}
createScene(stage)
  .then((s) => {
    scene = s;
    scene.drawHoles(layout);
    document
      .querySelectorAll<HTMLButtonElement>(".pin")
      .forEach((b, i) => (b.onclick = () => inspect(i)));
    el("loading").hidden = true;
    (el("enter") as HTMLButtonElement).disabled = false;
  })
  .catch((err) => {
    console.error(err);
    el("loading").textContent = "模型载入失败，请检查 WebGL 并刷新";
  });
el("labels").onclick = () => {
  labels = !labels;
  el("labels").classList.toggle("dim", !labels);
  pins(el("panel").hidden);
  scene?.refresh();
};
el("reset").onclick = () => {
  if (scene) {
    home();
    scene.view(false, -1, true);
  }
};
el("back").onclick = el("close").onclick = home;
el("enter").onclick = () => {
  playing = true;
  show("home", false);
  show("intro", false);
  pins(false);
  for (const id of ["play", "controls", "holes"]) show(id, true);
  scene.view(true);
  selectCourse(false);
  audio
    .init()
    .then(() => {
      ready = true;
      update();
    })
    .catch(() => {
      el("guide").textContent = "音频载入失败，请返回重试";
    });
};
function guide() {
  const target = lesson[step];
  rings.forEach((b, i) => {
    b.classList.toggle("on", raw[i] === "1");
    b.classList.toggle("want", course && !paused && target?.code[i] === "1");
    b.classList.toggle(
      "wrong",
      course && !paused && target?.code[i] === "0" && raw[i] === "1",
    );
    b.classList.toggle("selected", editing && selected === i);
  });
  const g = el("guide");
  if (editing) {
    g.textContent = "拖动孔位调整位置 · " + raw;
    el("which").textContent = selected ? "正面 " + selected + " 孔" : "背面孔";
    input("radius").value = String(config[selected].r);
  } else if (!course)
    g.innerHTML =
      "左侧为背孔 · 按住音孔，松手放开<br>试一试　按背孔吹 5，再加 1 孔吹 3";
  else if (!target)
    g.innerHTML = '<button id="again">已完成八小节　↻ 再练一次</button>';
  else {
    const hint = paused
      ? "已暂停"
      : waitRelease
        ? "松开后再吹一次"
        : !target.code
          ? "休止 · 换气"
          : target.tie
            ? "保持长音"
            : code === target.code
              ? "吹气发声"
              : "按亮起的孔，松开红色孔";
    g.innerHTML =
      "<div>月光下的凤尾竹 · " +
      target.bar +
      "/8" +
      '　<button id="pause">' +
      (paused ? "继续" : "暂停") +
      '</button>　<button id="again">重练</button></div><strong>' +
      (target.code ? target.name : "休止") +
      "　→　" +
      (lesson[step + 1]?.name ?? "结束") +
      "</strong>　" +
      hint;
  }
}
function advance() {
  timer = 0;
  const previous = lesson[step++],
    next = lesson[step];
  waitRelease = !!next?.code && previous.code === next.code && !next.tie;
  guide();
  update();
}
function update() {
  const gain = blows.size
    ? 0.85
    : air || (automatic && code !== "0000000" ? 0.85 : 0);
  const note = fingering[code];
  const active = playing && !editing && !dialog.open && !paused && ready;
  const target = course ? lesson[step] : undefined;
  const valid = active && gain && note && (!course || target?.code);
  audio.play(valid ? note[1] : 0, valid ? gain : 0);
  el("note").textContent = !ready
    ? "采样加载中"
    : !note
      ? "请调整指法"
      : (audio.muted ? "静音练习　" : valid ? "正在吹奏　" : "简谱　") +
        note[0];
  el("breath").classList.toggle("pressed", !!valid);
  el("auto").classList.toggle("active", automatic);
  if (!target) return;
  if (waitRelease && (!gain || target.code !== code)) {
    waitRelease = false;
    guide();
  }
  const match =
    active &&
    !waitRelease &&
    (target.code ? gain && code === target.code && code === raw : !gain);
  if (!match) {
    clearTimeout(timer);
    timer = 0;
  } else if (!timer) timer = window.setTimeout(advance, target.ticks * 150);
}
function changed() {
  const next = bits(pointers.values());
  if (raw === next) return;
  raw = next;
  guide();
  clearTimeout(debounce);
  if (timer) {
    clearTimeout(timer);
    timer = 0;
  }
  debounce = window.setTimeout(() => {
    code = raw;
    guide();
    update();
  }, 30);
}
function stop() {
  clearTimeout(timer);
  timer = 0;
  clearTimeout(debounce);
  pointers.clear();
  blows.clear();
  air = 0;
  code = raw = "0000000";
  audio.play(0, 0);
  guide();
}
function selectCourse(on: boolean) {
  stop();
  course = on;
  step = 0;
  paused = waitRelease = false;
  el("free").classList.toggle("active", !on);
  el("lesson").classList.toggle("active", on);
  guide();
  update();
}
el("guide").onclick = (e) => {
  const id = (e.target as HTMLElement).id;
  if (id === "again") selectCourse(true);
  if (id === "pause") {
    paused = !paused;
    stop();
    update();
  }
};
el("free").onclick = () => selectCourse(false);
el("lesson").onclick = () => selectCourse(true);
el("auto").onclick = () => {
  disconnect();
  automatic = !automatic;
  update();
};
function hit(e: PointerEvent) {
  const box = stage.getBoundingClientRect();
  let closest = -1,
    distance = Infinity;
  centers.forEach(([x, y], i) => {
    const d = Math.hypot(e.clientX - box.left - x, e.clientY - box.top - y);
    if (d <= config[i].r && d < distance) {
      closest = i;
      distance = d;
    }
  });
  return closest;
}
const holes = el("holes");
holes.onpointerdown = (e) => {
  const i = hit(e);
  if (i < 0) return;
  holes.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, i);
  if (editing) selected = i;
  changed();
};
holes.onpointermove = (e) => {
  if (!pointers.has(e.pointerId)) return;
  if (editing) {
    const box = stage.getBoundingClientRect();
    const [x, y] = selected ? scene.project(0, heights[selected]) : [0, 0];
    const c = config[selected];
    c.x = (e.clientX - box.left - x) / box.width;
    c.y = (e.clientY - box.top - y) / box.height;
    layout();
  } else {
    pointers.set(e.pointerId, hit(e));
    changed();
  }
};
holes.onpointerup =
  holes.onpointercancel =
  holes.onlostpointercapture =
    (e) => {
      pointers.delete(e.pointerId);
      changed();
    };
const breath = el("breath");
breath.onpointerdown = (e) => {
  breath.setPointerCapture(e.pointerId);
  blows.add(e.pointerId);
  update();
};
breath.onpointerup =
  breath.onpointercancel =
  breath.onlostpointercapture =
    (e) => {
      blows.delete(e.pointerId);
      update();
    };
window.onkeydown = window.onkeyup = (e) => {
  if (!playing || dialog.open || editing || e.repeat) return;
  const down = e.type === "keydown",
    i = ["Space", "KeyA", "KeyS", "KeyD", "KeyJ", "KeyK", "KeyL"].indexOf(
      e.code,
    );
  if (i >= 0) {
    e.preventDefault();
    if (down) pointers.set(-i - 1, i);
    else pointers.delete(-i - 1);
    changed();
  }
  if (e.key === "Shift") {
    if (down) blows.add(-1);
    else blows.delete(-1);
    update();
  }
};
function disconnect() {
  audio.stopMic();
  input("mic").checked = false;
  air = 0;
}
function suspend() {
  if (playing) {
    stop();
    disconnect();
    update();
  }
}
window.addEventListener("blur", suspend);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) suspend();
});
el("settings").onclick = () => {
  if (!editing) {
    stop();
    dialog.showModal();
  }
};
el("dismiss").onclick = () => dialog.close();
dialog.onclose = update;
input("mute").onchange = () => {
  audio.muted = input("mute").checked;
  update();
};
input("threshold").oninput = () =>
  (audio.threshold = Number(input("threshold").value) / 100);
input("mic").onchange = () => {
  if (!input("mic").checked) {
    disconnect();
    update();
    return;
  }
  automatic = false;
  update();
  el("notice").textContent = "请对准麦克风吹气，建议佩戴耳机。";
  void audio.mic(
    (v) => {
      air = v;
      update();
    },
    () => {
      disconnect();
      el("notice").textContent =
        "麦克风不可用，请使用 HTTPS 或 localhost 并授权。已切回按住吹气。";
      update();
    },
  );
};
function edit(active: boolean) {
  editing = active;
  stop();
  show("controls", !active);
  show("editor", active);
  for (const id of ["settings", "free", "lesson", "back"])
    (el(id) as HTMLButtonElement).disabled = active;
  guide();
  layout();
  update();
}
el("calibrate").onclick = () => {
  dialog.close();
  disconnect();
  backup = structuredClone(config);
  selectCourse(false);
  edit(true);
};
el("defaults").onclick = () => {
  config = defaults();
  layout();
  guide();
};
input("radius").oninput = () => {
  config[selected].r = Number(input("radius").value);
  layout();
};
el("save").onclick = () => {
  try {
    localStorage.setItem(storage, JSON.stringify(config));
    edit(false);
  } catch {
    el("guide").textContent = "无法保存到本机，请导出 JSON";
  }
};
el("cancel").onclick = () => {
  config = backup;
  edit(false);
};
el("export").onclick = () => {
  const a = document.createElement("a");
  a.download = storage + ".json";
  a.href =
    "data:application/json;charset=utf-8," +
    encodeURIComponent(JSON.stringify(config, null, 2));
  a.click();
};
