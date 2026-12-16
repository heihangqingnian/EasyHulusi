import { Capacitor } from "@capacitor/core";
import { App } from "@capacitor/app";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { setupBook } from "./book";
import {
  defaults,
  pads,
  spacing,
  setGap,
  restore,
  hitTest,
  settings,
  type Property,
  type Pad,
} from "./layout";
import "./style.css";
import { landscape } from "./art";
import { createScene, parts, heights } from "./scene";
import { Sound } from "./audio";
import {
  fingering,
  lesson,
  playedCode,
  shortcutCode,
  pitches,
  performanceState,
} from "./music";

const el = (id: string) => document.getElementById(id)!;
const input = (id: string) => el(id) as HTMLInputElement;
const show = (id: string, value: boolean) => (el(id).hidden = !value);
const dialog = document.querySelector("dialog")!;
const stage = el("stage"),
  audio = new Sound();
let dragging: {
  id: number;
  x: number;
  y: number;
  dx: number;
  dy: number;
} | null = null;
const pointers = new Map<number, number>();
const shortcuts = new Map<number, string>();
const keys = el("keys");
let practice = false;
let playing = false,
  editing = false,
  labels = true,
  ready = false;
let raw = "",
  code = raw,
  debounce = 0,
  course = false,
  step = 0,
  waitRelease = false,
  timer = 0,
  paused = false;
const storage = "hulusi-layout-v2";
let config = defaults(),
  backup = defaults(),
  selected = 0,
  testing = false;
const book = setupBook();
const native = Capacitor.isNativePlatform();
show("hapticRow", native);
try {
  config = restore(
    localStorage.getItem(storage) || "",
    localStorage.getItem("hulusi-obj-v1") || "",
  );
} catch {}
const property = el("property") as HTMLSelectElement;
function syncSlider() {
  const key = property.value as Property;
  const slider = input("radius");
  const [min, max] = settings[key];
  slider.min = String(min);
  slider.max = key === "gap" ? input("gap").max : String(max);
  slider.value = String(
    key === "radius"
      ? config.holes[selected].r
      : key === "gap"
        ? Number(input("gap").value)
        : config[key],
  );
  el("value").textContent = slider.value + " px";
}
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
let centers: Pad[] = [];
const links = rings.map(() => {
  const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  stage.querySelector("svg")!.append(line);
  return line;
});
function layout() {
  const w = stage.clientWidth,
    h = stage.clientHeight;
  const limits = spacing(config, w, h);
  input("gap").max = String(limits.max);
  input("gap").value = String(limits.gap);
  el("gapValue").textContent = limits.gap + " px";
  if (editing) syncSlider();
  centers = pads(config, w, h);
  centers.forEach(({ x, y, r }, i) => {
    const [ax, ay] = scene.project(0, heights[i]);
    const line = links[i];
    line.setAttribute("x1", String(ax));
    line.setAttribute("y1", String(ay));
    line.setAttribute("x2", String(x));
    line.setAttribute("y2", String(y));
    line.style.display = i && Math.hypot(x - ax, y - ay) > r ? "" : "none";
    Object.assign(rings[i].style, {
      left: x + "px",
      top: y + "px",
      width: r * 2 + "px",
      height: r * 2 + "px",
    });
  });
}
function pins(visible: boolean) {
  show("pins", visible && labels);
  stage.classList.toggle("instrument", playing);
  el("lines").style.display = playing || (visible && labels) ? "" : "none";
}
function home() {
  playing = false;
  course = false;
  stop();
  show("home", true);
  show("intro", true);
  show("panel", false);
  for (const id of ["play", "controls", "keys", "holes", "editor"])
    show(id, false);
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
createScene(stage, (event) => {
  if (event.total) {
    const progress = el("loadProgress") as HTMLProgressElement;
    progress.value = event.loaded / event.total;
    el("loadStatus").textContent =
      progress.value === 1
        ? "正在渲染乐器…"
        : "正在载入乐器 " + Math.round(progress.value * 100) + "%";
  }
})
  .then((s) => {
    scene = s;
    scene.drawHoles(layout);
    document
      .querySelectorAll<HTMLButtonElement>(".pin")
      .forEach((b, i) => (b.onclick = () => inspect(i)));
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        document.documentElement.classList.add("ready");
        el("boot").setAttribute("aria-hidden", "true");
      }),
    );
    (el("enter") as HTMLButtonElement).disabled = false;
  })
  .catch((err) => {
    console.error(err);
    el("loadStatus").textContent = "乐器载入失败，请检查网络和 WebGL";
    show("retry", true);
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
  for (const id of ["play", "controls", "keys", "holes"]) show(id, true);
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
  for (const button of keyButtons) {
    const value = button.dataset.code;
    button.classList.toggle("held", raw === value);
    button.classList.toggle(
      "suggested",
      course && !paused && value === target?.code,
    );
  }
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
    const key = selected ? "前 " + selected + " 孔" : "背孔";
    const max = navigator.maxTouchPoints || "未知";
    g.innerHTML =
      '<button id="tryTouch">' +
      (testing ? "返回校准" : "触控测试") +
      "</button>　" +
      (testing
        ? "当前 " + pointers.size + " 指 · 设备报告 " + max + " 指"
        : key + " · 拖动孔位微调") +
      "<br>" +
      (raw || "0000000");
    syncSlider();
  } else if (!course)
    g.innerHTML = "右侧按住音键，滑动换音<br>也可以直接按孔 · 左侧为背孔";
  else if (!target)
    g.innerHTML = '<button id="again">已完成八小节　↻ 再练一次</button>';
  else {
    const hint = paused
      ? "已暂停"
      : waitRelease
        ? "松开后再按一次"
        : !target.code
          ? "休止 · 请松手"
          : target.tie
            ? "保持长音"
            : code === target.code
              ? "保持按住"
              : "按金色音键或按孔";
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
  const note = fingering[code];
  const active = playing && !editing && !dialog.open && !paused;
  const target = course ? lesson[step] : undefined;
  const result = performanceState(code, practice, target?.code);
  const midi = active && ready && (!course || target) ? result.midi : 0;
  audio.play(midi, midi ? 0.85 : 0);
  el("note").textContent =
    !ready && !practice
      ? "采样加载中"
      : !code
        ? "等待按键"
        : !note
          ? "请调整指法"
          : note[0] + (code === "0000000" ? " · 全开" : "");
  if (!target) return;
  if (waitRelease && target.code !== code) {
    waitRelease = false;
    guide();
  }
  const match = active && !waitRelease && code === raw && result.matches;
  if (!match) {
    clearTimeout(timer);
    timer = 0;
  } else if (!timer) timer = window.setTimeout(advance, target.ticks * 150);
}
function changed(immediate = false) {
  const next = playedCode(pointers.values(), currentKey);
  if (raw === next) {
    if (editing) guide();
    return;
  }
  if (
    native &&
    input("vibrate").checked &&
    !editing &&
    [...next].some((bit, i) => bit === "1" && raw[i] !== "1")
  ) {
    void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  }
  raw = next;
  guide();
  clearTimeout(debounce);
  if (timer) {
    clearTimeout(timer);
    timer = 0;
  }
  const commit = () => {
    code = raw;
    guide();
    update();
  };
  if (immediate || !raw) commit();
  else debounce = window.setTimeout(commit, 30);
}
function stop() {
  clearTimeout(timer);
  timer = 0;
  clearTimeout(debounce);
  pointers.clear();
  dragging = null;
  shortcuts.clear();
  currentKey = undefined;
  code = raw = "";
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
  if (id === "tryTouch") {
    testing = !testing;
    stop();
    property.disabled = input("radius").disabled = testing;
  }
  if (id === "again") selectCourse(true);
  if (id === "pause") {
    paused = !paused;
    stop();
    update();
  }
};
el("free").onclick = () => selectCourse(false);
el("lesson").onclick = () => selectCourse(true);
function setPractice(silent: boolean) {
  practice = silent;
  for (const id of ["sound", "practice"]) {
    const selected = (id === "practice") === practice;
    el(id).classList.toggle("active", selected);
    el(id).setAttribute("aria-pressed", String(selected));
  }
  update();
}
el("sound").onclick = () => setPractice(false);
el("practice").onclick = () => setPractice(true);
input("gap").oninput = () => {
  setGap(config, Number(input("gap").value));
  layout();
};
input("gap").onchange = () => {
  try {
    localStorage.setItem(storage, JSON.stringify(config));
  } catch {
    el("guide").textContent = "无法保存，间隙仅本次生效";
  }
};
function hitKey(e: PointerEvent) {
  const b = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest<HTMLButtonElement>("#keys button");
  return b?.dataset.code;
}
let currentKey: string | undefined;
function setKey(id: number, value?: string) {
  currentKey = shortcutCode(shortcuts, id, value);
  changed(true);
}
const keyButtons = pitches.map((value, i) => {
  const b = document.createElement("button");
  b.dataset.code = value;
  b.textContent = fingering[value][0].replace("音 ", "");
  b.setAttribute("aria-label", fingering[value][0]);
  b.onkeydown = (e) => {
    if ((e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      e.stopPropagation();
      setKey(-10 - i, value);
    }
  };
  b.onkeyup = b.onblur = () => {
    if (shortcuts.has(-10 - i)) setKey(-10 - i);
  };
  keys.append(b);
  return b;
});
keys.onpointerdown = (e) => {
  const value = hitKey(e);
  if (!value || editing) return;
  e.preventDefault();
  keys.setPointerCapture(e.pointerId);
  setKey(e.pointerId, value);
};
keys.onpointermove = (e) => {
  if (!keys.hasPointerCapture(e.pointerId)) return;
  const value = hitKey(e);
  if (value === shortcuts.get(e.pointerId)) return;
  setKey(e.pointerId, value);
};
keys.onpointerup =
  keys.onpointercancel =
  keys.onlostpointercapture =
    (e) => {
      if (shortcuts.has(e.pointerId)) setKey(e.pointerId);
    };
function hit(e: PointerEvent, previous = -1) {
  const box = stage.getBoundingClientRect();
  return hitTest(
    centers,
    e.clientX - box.left,
    e.clientY - box.top,
    config.slop,
    previous,
  );
}
const holes = el("holes");

holes.onpointerdown = (e) => {
  if (editing && !testing && dragging) return;
  const i = hit(e);
  if (editing && !testing && i < 0) return;
  holes.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, i);
  if (editing && !testing) {
    selected = i;
    dragging = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dx: config.holes[i].x,
      dy: config.holes[i].y,
    };
  }
  changed();
};
holes.onpointermove = (e) => {
  const previous = pointers.get(e.pointerId);
  if (previous === undefined) return;
  if (editing && !testing) {
    if (dragging?.id !== e.pointerId) return;
    const c = config.holes[selected];
    const w = stage.clientWidth,
      h = stage.clientHeight;
    c.x = dragging.dx + (e.clientX - dragging.x) / w;
    c.y = dragging.dy + (e.clientY - dragging.y) / h;
    layout();
  } else {
    const next = hit(e, previous);
    if (next !== previous) {
      pointers.set(e.pointerId, next);
      changed();
    }
  }
};
holes.onpointerup =
  holes.onpointercancel =
  holes.onlostpointercapture =
    (e) => {
      if (dragging?.id === e.pointerId) dragging = null;
      if (pointers.delete(e.pointerId)) changed();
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
};
function suspend() {
  if (playing) {
    stop();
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
function edit(active: boolean) {
  editing = active;
  testing = property.disabled = input("radius").disabled = false;
  property.value = "diameter";
  document.querySelector("main")!.classList.toggle("calibrating", active);
  stop();
  show("controls", !active);
  show("editor", active);
  show("keys", !active);
  for (const id of ["settings", "free", "lesson", "back"])
    (el(id) as HTMLButtonElement).disabled = active;
  guide();
  layout();
  update();
}
el("calibrate").onclick = () => {
  dialog.close();
  backup = JSON.parse(JSON.stringify(config));
  selectCourse(false);
  edit(true);
};
el("defaults").onclick = () => {
  config = defaults();
  layout();
  guide();
};
property.onchange = syncSlider;
input("radius").oninput = () => {
  const key = property.value as Property;
  const value = Number(input("radius").value);
  if (key === "radius") config.holes[selected].r = value;
  else if (key === "gap") setGap(config, value);
  else config[key] = value;
  if (key === "diameter") config.holes.forEach((c) => (c.r = value / 2));
  syncSlider();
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

document.addEventListener(
  "pointerdown",
  () => {
    if (playing) audio.resume();
  },
  { capture: true, passive: true },
);
if (native) {
  void App.addListener("appStateChange", ({ isActive }) => {
    if (!isActive) suspend();
  });
  if (Capacitor.getPlatform() === "android") {
    void App.addListener("backButton", () => {
      if (book.open) book.close();
      else if (dialog.open) dialog.close();
      else if (editing) el("cancel").click();
      else if (playing || !el("panel").hidden) home();
      else void App.minimizeApp();
    });
  }
}
