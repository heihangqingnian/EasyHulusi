const icons: Record<string, string> = {
  tag: "M3 4h9l9 9-8 8-10-10Z M8 8h.2",
  reset: "M4 10a8.5 8.5 0 1 1 1 7 M4 4v6h6",
  back: "M15 5l-7 7 7 7",
  arrow: "M4 12h16m-6-6 6 6-6 6",
  close: "M6 6l12 12M18 6 6 18",
  settings:
    "M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0",
  orbit: "M20 9c5 4-1 8-9 8s-13-5-6-8m3 5 3 3-3 3M12 3v8",
  wave: "M2 10v4m4-8v12m4-15v18m4-14v10m4-12v14m4-9v4",
  wind: "M3 8h10a3 3 0 1 0-3-3M2 12h17a2 2 0 1 0-2-2M4 16h10a3 3 0 1 1-3 3",
};
document
  .querySelectorAll<HTMLElement>("[data-icon]")
  .forEach(
    (e) =>
      (e.innerHTML =
        '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="' +
        icons[e.dataset.icon!] +
        '"/></svg>'),
  );

// Layered mountain silhouettes with fine paper grain.
export function landscape() {
  const bg = document.createElement("canvas");
  const density = Math.min(
    2,
    devicePixelRatio,
    Math.sqrt(1800000 / (innerWidth * innerHeight)),
  );
  const w = (bg.width = innerWidth * density),
    h = (bg.height = innerHeight * density);
  const g = bg.getContext("2d")!;
  let seed = 22;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const light = g.createRadialGradient(
    w * 0.52,
    h * 0.44,
    0,
    w * 0.52,
    h * 0.44,
    h * 0.75,
  );
  light.addColorStop(0, "#35635b");
  light.addColorStop(0.57, "#163f3e");
  light.addColorStop(1, "#081e23");
  g.fillStyle = light;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) {
    const y = h * (0.55 + i * 0.073);
    const grad = g.createLinearGradient(0, y - h * 0.13, 0, y + h * 0.12);
    grad.addColorStop(
      0,
      ["#497268", "#335e57", "#204744", "#123535", "#092629"][i],
    );
    grad.addColorStop(1, i < 3 ? "#58766a" : "#091f23");
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(0, h);
    let noise = 0;
    for (let x = 0; x <= w; x++) {
      noise = noise * 0.97 + (rand() - 0.5) * 4;
      g.lineTo(
        x,
        y +
          noise +
          h *
            (0.055 * Math.sin((x / w) * 5 + i * 2) +
              0.019 * Math.sin((x / w) * 17 + i) +
              0.006 * Math.sin((x / w) * 50) -
              0.19 * Math.abs(x / w - 0.5)),
      );
    }
    g.lineTo(w, h);
    g.fill();
  }
  for (let i = 0; i < 140; i++) {
    g.fillStyle = "rgba(255,221,149," + rand() * 0.45 + ")";
    g.beginPath();
    g.arc(rand() * w, rand() * h * 0.72, rand() * 2.3, 0, 7);
    g.fill();
  }
  const data = g.getImageData(0, 0, w, h);
  for (let i = 0; i < data.data.length; i += 4) {
    const n = (rand() - 0.5) * 13;
    for (let j = 0; j < 3; j++) data.data[i + j] += n;
  }
  g.putImageData(data, 0, 0);
  document.querySelector("#land")!.replaceChildren(bg);
}
