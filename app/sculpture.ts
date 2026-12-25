import * as T from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
export function mount(host: HTMLDivElement, compact: boolean) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("webgl2", { alpha: true, antialias: true });
  if (!context) return;
  const renderer = new T.WebGLRenderer({
    canvas,
    context,
    antialias: true,
    alpha: true,
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, compact ? 1.25 : 1.65));
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-4, 4, 3, -3, 0.1, 100);
  camera.position.z = 12;
  const room = new RoomEnvironment(),
    pmrem = new T.PMREMGenerator(renderer),
    env = pmrem.fromScene(room, 0.045);
  scene.environment = env.texture;
  room.dispose();
  pmrem.dispose();
  const group = new T.Group();
  scene.add(group);
  const material = (color: number, metalness = 0.38, roughness = 0.21) =>
    new T.MeshPhysicalMaterial({
      color,
      metalness,
      roughness,
      clearcoat: 1,
      clearcoatRoughness: 0.15,
    });
  const blue = material(0x3432ef),
    lilac = material(0x9975ff, 0.23),
    chrome = material(0xedeaff, 0.94, 0.14),
    aqua = material(0x56cefd, 0.35),
    pearl = material(0xe1e9ff, 0.4);
  function piece(
    g: T.BufferGeometry,
    m: T.Material,
    x: number,
    y: number,
    z: number,
  ) {
    const mesh = new T.Mesh(g, m);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  const torus = new T.TorusGeometry(1.29, 0.425, 44, 128);
  const left = piece(torus, blue, -0.82, 0, 0),
    right = piece(torus, lilac, 0.82, 0, 0);
  left.rotation.x = 0.79;
  right.rotation.x = -0.79;
  const beads = [
    [-2.53, 1.29, 0.25],
    [-2.8, -0.55, 0.12],
    [2.37, -1.66, 0.34],
    [2.92, 0.64, 0.14],
    [-0.39, 2.1, 0.13],
    [0.3, -2.09, 0.18],
  ];
  const floating = beads.map(([x, y, r], i) =>
    piece(
      new T.SphereGeometry(r, 32, 20),
      [chrome, aqua, chrome, blue, pearl, lilac][i],
      x,
      y,
      0.4,
    ),
  );
  const points = new T.Shape();
  points.moveTo(0, 1);
  points.quadraticCurveTo(0.09, 0.09, 1, 0);
  points.quadraticCurveTo(0.09, -0.09, 0, -1);
  points.quadraticCurveTo(-0.09, -0.09, -1, 0);
  points.quadraticCurveTo(-0.09, 0.09, 0, 1);
  const star = new T.ExtrudeGeometry(points, {
    depth: 0.13,
    bevelThickness: 0.16,
    bevelSize: 0.1,
    bevelSegments: 5,
  });
  const flare = piece(star, chrome, 1.58, 1.75, 1);
  flare.scale.setScalar(0.43);
  const spark = piece(star, aqua, -1.86, -1.68, 1);
  spark.scale.setScalar(0.3);
  const key = new T.DirectionalLight(0xffffff, 2.45);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const rim = new T.DirectionalLight(0xa9caff, 2);
  rim.position.set(4, 1, -4);
  scene.add(rim);
  function resize() {
    const { clientWidth: w, clientHeight: h } = host;
    if (!w || !h) return;
    const size = Math.max(3.5, (2.89 * w) / h);
    camera.left = -size;
    camera.right = size;
    camera.top = (size * h) / w;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  let x = 0,
    y = 0,
    frame = 0,
    last = -100,
    disposed = false;
  function move(e: PointerEvent) {
    const b = host.getBoundingClientRect();
    x = (e.clientX - b.left) / b.width - 0.5;
    y = (e.clientY - b.top) / b.height - 0.5;
  }
  function reset() {
    x = 0;
    y = 0;
  }
  function draw(ms: number) {
    if (disposed) return;
    frame = requestAnimationFrame(draw);
    if (ms - last < (compact ? 46 : 30)) return;
    last = ms;
    const t = ms * 0.001;
    group.rotation.z = 0.47 + Math.sin(t * 0.6) * 0.09;
    group.rotation.y +=
      (x * 0.59 + 0.15 * Math.cos(t * 0.65) - group.rotation.y) * 0.08;
    group.rotation.x +=
      (-y * 0.56 + 0.12 * Math.sin(t * 0.54) - group.rotation.x) * 0.08;
    group.position.y = Math.sin(t * 1.1) * 0.08;
    floating.forEach(
      (o, i) => (o.position.y = beads[i][1] + Math.sin(t * 1.15 + i) * 0.13),
    );
    flare.rotation.y = Math.sin(t * 0.7) * 0.75;
    spark.rotation.y = Math.cos(t * 0.64) * 0.72;
    renderer.render(scene, camera);
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    host.removeEventListener("pointermove", move);
    host.removeEventListener("pointerleave", reset);
    canvas.removeEventListener("webglcontextlost", dispose);
    group.children.forEach((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    for (const mat of [blue, lilac, aqua, chrome, pearl]) mat.dispose();
    env.dispose();
    renderer.dispose();
    canvas.remove();
  }
  host.addEventListener("pointermove", move);
  host.addEventListener("pointerleave", reset);
  canvas.addEventListener("webglcontextlost", dispose);
  host.append(canvas);
  draw(performance.now());
  return dispose;
}
