// The room: desk, cutting mat, monitor and dock pad, the lamp, the window, and the dressing.
import * as THREE from "three";
import {
  G,
  P,
  group,
  mat,
  bake,
  FINISH,
  glowMat,
  canvasTexture,
  glowSprite,
  seeded,
  handwrite,
  sketchLine,
  softTexture,
  makeNoise,
  dataTexture,
  paperBump,
} from "./kit.js";

const TAU = Math.PI * 2;

export const DESK = { minX: -6.9, maxX: 6.9, minZ: -3.7, maxZ: 6.4 };
export const MONITOR = { x: 0.7, z: -2.55, w: 4.4, d: 2.2 };
/** The screen's center in world space (the monitor's picture is left of its control panel). */
export const SCREEN = { x: 0.4, y: 1.74, z: -2.55 + 1.13, w: 2.56, h: 1.92 };
export const PAD = { x: 0.4, z: -0.5, r: 0.82, top: 0.17 };
export const LAMP = {
  base: [-4.7, -2.45],
  head: [-3.05, 3.3, -1.25],
  aim: [-0.5, 0, 1.25],
};
export const WINDOW = { x: -3.3, y: 2.45, w: 3.4, h: 1.9 };

// ---------------------------------------------------------------- textures
/** Walnut planks: color, bump and roughness drawn from the same noise so they line up. */
function woodTextures(w, h) {
  const n = makeNoise(11),
    n2 = makeNoise(29),
    n3 = makeNoise(5);
  const planks = 7;
  const mk = () => {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const c = cv.getContext("2d");
    return { cv, c, img: c.createImageData(w, h) };
  };
  const col = mk(),
    bmp = mk(),
    rgh = mk();
  const pr = seeded(19);
  const P2 = [];
  for (let i = 0; i < planks; i++)
    P2.push({
      seam: (0.15 + pr() * 0.7) * w,
      tone: pr(),
      hue: pr(),
      off: pr() * 50,
    });
  const dark = [70, 38, 22],
    light = [150, 92, 54];
  for (let y = 0; y < h; y++) {
    const fy = (y / h) * planks,
      pi = Math.min(planks - 1, Math.floor(fy)),
      py = fy - pi,
      pk = P2[pi];
    for (let x = 0; x < w; x++) {
      const seg = x < pk.seam ? 0 : 1;
      const sx = (x / w) * 6 + pk.off + seg * 13.7;
      const warp = n.fbm(sx * 0.9, py * 1.6 + pi * 3.1 + seg * 5, 4);
      const ring = py * 7 + warp * 5.5 + n3(sx * 6, py * 30) * 0.15;
      const s = 0.5 + 0.5 * Math.sin(ring * TAU);
      const line = Math.pow(s, 7);
      const figure = n2.fbm(sx * 2.5, py * 4 + pi * 2, 3);
      const pore = n3(x * 0.05, y * 0.45);
      let t =
        0.42 +
        pk.tone * 0.3 +
        (figure - 0.5) * 0.5 -
        line * 0.32 +
        (pore - 0.5) * 0.08;
      let seam = 0;
      if (py < 0.012 || py > 0.988) seam = 1;
      if (Math.abs(x - pk.seam) < 1.6) seam = 1;
      t = Math.max(0, Math.min(1, t));
      const i = (y * w + x) * 4;
      let r = dark[0] + (light[0] - dark[0]) * t,
        g = dark[1] + (light[1] - dark[1]) * t,
        b = dark[2] + (light[2] - dark[2]) * t;
      r += (pk.hue - 0.5) * 14;
      b -= (pk.hue - 0.5) * 8;
      if (seam) {
        r *= 0.35;
        g *= 0.3;
        b *= 0.3;
      }
      col.img.data[i] = r;
      col.img.data[i + 1] = g;
      col.img.data[i + 2] = b;
      col.img.data[i + 3] = 255;
      const bv = seam
        ? 0
        : 150 - line * 60 - (1 - pore) * 30 + (figure - 0.5) * 20;
      bmp.img.data[i] = bmp.img.data[i + 1] = bmp.img.data[i + 2] = bv;
      bmp.img.data[i + 3] = 255;
      const rv = seam ? 255 : 120 + line * 70 + (1 - pore) * 40;
      rgh.img.data[i] = rgh.img.data[i + 1] = rgh.img.data[i + 2] = rv;
      rgh.img.data[i + 3] = 255;
    }
  }
  const out = {};
  for (const [k, o, srgb] of [
    ["map", col, true],
    ["bump", bmp, false],
    ["rough", rgh, false],
  ]) {
    o.c.putImageData(o.img, 0, 0);
    const t = new THREE.CanvasTexture(o.cv);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    out[k] = t;
  }
  return out;
}

/** The self-healing cutting mat: printed grid and ruler, no logo (the sticky note carries the brand). */
function matTexture() {
  return canvasTexture(2048, 1024, (c, w, h) => {
    c.fillStyle = "#2a6457";
    c.fillRect(0, 0, w, h);
    const n = makeNoise(41);
    const img = c.getImageData(0, 0, w, h),
      d = img.data;
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        const v =
          (n.fbm(x / 180, y / 180, 3) - 0.5) * 22 + (n(x / 3, y / 3) - 0.5) * 8;
        for (const [ox, oy] of [
          [0, 0],
          [1, 0],
          [0, 1],
          [1, 1],
        ]) {
          const i = ((y + oy) * w + x + ox) * 4;
          d[i] += v;
          d[i + 1] += v;
          d[i + 2] += v;
        }
      }
    c.putImageData(img, 0, 0);
    const cell = 52,
      ox = 70,
      oy = 64;
    const line = (x0, y0, x1, y1) => {
      c.beginPath();
      c.moveTo(x0, y0);
      c.lineTo(x1, y1);
      c.stroke();
    };
    c.strokeStyle = "rgba(222,246,232,0.13)";
    c.lineWidth = 1.6;
    for (let x = ox; x < w - 30; x += cell) line(x, oy, x, h - 40);
    for (let y = oy; y < h - 30; y += cell) line(ox, y, w - 30, y);
    c.strokeStyle = "rgba(222,246,232,0.26)";
    c.lineWidth = 2.6;
    for (let x = ox; x < w - 30; x += cell * 5) line(x, oy, x, h - 40);
    for (let y = oy; y < h - 30; y += cell * 5) line(ox, y, w - 30, y);
    // the angle guides every mat has
    c.strokeStyle = "rgba(222,246,232,0.1)";
    c.lineWidth = 1.6;
    line(ox, h - 40, ox + (h - 40 - oy), oy);
    line(w - 30, h - 40, w - 30 - (h - 40 - oy) * 0.58, oy);
    c.beginPath();
    c.arc(w - 330, h - 300, 200, Math.PI, Math.PI * 1.5);
    c.stroke();
    // ruler along the back and left edges
    c.fillStyle = "rgba(222,246,232,0.6)";
    for (let x = ox, i = 0; x < w - 30; x += cell / 2, i++)
      c.fillRect(x - 1, 14, 2, i % 10 === 0 ? 30 : i % 2 ? 10 : 20);
    for (let y = oy, i = 0; y < h - 30; y += cell / 2, i++)
      c.fillRect(14, y - 1, i % 10 === 0 ? 30 : i % 2 ? 10 : 20, 2);
    c.font = "600 20px system-ui, sans-serif";
    c.fillStyle = "rgba(222,246,232,0.5)";
    c.textBaseline = "top";
    for (let x = ox, i = 0; x < w - 60; x += cell * 5, i++)
      c.fillText(String(i * 5), x + 5, 30);
  });
}

function nightSky() {
  return canvasTexture(768, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#081232");
    g.addColorStop(0.6, "#1e2558");
    g.addColorStop(1, "#43306c");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const r = seeded(9);
    for (let i = 0; i < 180; i++) {
      const s = r() < 0.08 ? 2.4 : 1.1;
      c.fillStyle = `rgba(255,250,235,${0.25 + r() * 0.75})`;
      c.beginPath();
      c.arc(r() * w, r() * h * 0.75, s, 0, TAU);
      c.fill();
    }
    const mx = 560,
      my = 130;
    const mg = c.createRadialGradient(mx, my, 10, mx, my, 170);
    mg.addColorStop(0, "rgba(220,232,255,0.55)");
    mg.addColorStop(1, "rgba(220,232,255,0)");
    c.fillStyle = mg;
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#f4f6ff";
    c.beginPath();
    c.arc(mx, my, 48, 0, TAU);
    c.fill();
    c.fillStyle = "rgba(150,160,200,0.35)";
    for (const [x, y, s] of [
      [-14, -8, 10],
      [12, 14, 7],
      [18, -18, 5],
    ]) {
      c.beginPath();
      c.arc(mx + x, my + y, s, 0, TAU);
      c.fill();
    }
    // two rows of hills and a few lit windows in a far town
    c.fillStyle = "#1a1838";
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 12)
      c.lineTo(
        x,
        h - 110 - Math.sin(x * 0.008 + 1) * 30 - Math.sin(x * 0.031) * 10,
      );
    c.lineTo(w, h);
    c.fill();
    c.fillStyle = "#0f0d24";
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 12)
      c.lineTo(x, h - 70 - Math.sin(x * 0.012) * 22 - Math.sin(x * 0.045) * 8);
    c.lineTo(w, h);
    c.fill();
    c.fillStyle = "#ffc36b";
    for (let i = 0; i < 14; i++)
      c.fillRect(30 + r() * (w - 60), h - 40 - r() * 26, 4, 5);
  });
}

/** Moonlight cookie: the window's four panes, projected by the moon spotlight onto the desk. */
function windowCookie() {
  const t = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    const m = 40,
      bar = 14;
    const g = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.62);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#8a8a8a");
    c.fillStyle = g;
    c.fillRect(m, m + 30, w - m * 2, h - m * 2 - 60);
    c.fillStyle = "#000";
    c.fillRect(w / 2 - bar / 2, 0, bar, h);
    c.fillRect(0, h / 2 + 8 - bar / 2, w, bar);
  });
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function wallTexture() {
  const n = makeNoise(2, 64);
  const t = dataTexture(
    256,
    256,
    (x, y) => 0.82 + (n.fbm(x / 4, y / 4, 4) - 0.5) * 0.35,
    { repeat: [10, 5] },
  );
  return t;
}

/** Sticky note texture. kind: 'brand' | 'paw' | 'grid' */
function stickyTexture(kind, bg) {
  return canvasTexture(384, 384, (c, w, h) => {
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, 70);
    g.addColorStop(0, "rgba(0,0,0,0.1)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, 70);
    const ink = "#2b2347";
    const r = seeded(kind);
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineCap = "round";
    c.lineJoin = "round";
    if (kind === "brand") {
      handwrite(c, "Loopback", {
        x: 30,
        y: 104,
        size: 78,
        color: ink,
        seed: "lb1",
        maxWidth: w - 96,
      });
      handwrite(c, "Games", {
        x: 30,
        y: 184,
        size: 78,
        color: ink,
        seed: "lb2",
      });
      c.lineWidth = 4;
      sketchLine(
        c,
        [
          [30, 206],
          [130, 212],
          [250, 204],
        ],
        r,
        2.5,
      );
      handwrite(c, "Small games,", {
        x: 30,
        y: 270,
        size: 46,
        color: "#5a3a8a",
        seed: "lb3",
        weight: 600,
      });
      handwrite(c, "written by AI.", {
        x: 30,
        y: 330,
        size: 46,
        color: "#5a3a8a",
        seed: "lb4",
        weight: 600,
      });
      c.lineWidth = 6;
      c.strokeStyle = "#d8327f";
      c.beginPath();
      c.arc(322, 92, 28, 0.6, TAU - 0.2);
      c.stroke();
      sketchLine(
        c,
        [
          [340, 66],
          [350, 92],
          [324, 86],
        ],
        r,
        1.5,
        1,
      );
    } else if (kind === "paw") {
      c.lineWidth = 5;
      c.beginPath();
      c.ellipse(w / 2, 236, 66, 54, 0, 0, TAU);
      c.stroke();
      for (const [x, y] of [
        [-72, -64],
        [-26, -108],
        [26, -108],
        [72, -64],
      ]) {
        c.beginPath();
        c.ellipse(w / 2 + x, 236 + y, 22, 28, x * 0.004, 0, TAU);
        c.stroke();
      }
      sketchLine(
        c,
        [
          [60, 340],
          [150, 330],
          [240, 344],
          [320, 332],
        ],
        r,
        3,
      );
    } else {
      c.lineWidth = 6;
      sketchLine(
        c,
        [
          [140, 70],
          [136, 320],
        ],
        r,
        3,
      );
      sketchLine(
        c,
        [
          [240, 66],
          [246, 318],
        ],
        r,
        3,
      );
      sketchLine(
        c,
        [
          [60, 150],
          [324, 146],
        ],
        r,
        3,
      );
      sketchLine(
        c,
        [
          [56, 240],
          [326, 244],
        ],
        r,
        3,
      );
      c.strokeStyle = "#d8327f";
      c.beginPath();
      c.arc(96, 108, 26, 0, TAU);
      c.stroke();
      c.beginPath();
      c.arc(192, 196, 26, 0, TAU);
      c.stroke();
      c.strokeStyle = "#2b78a8";
      sketchLine(
        c,
        [
          [262, 262],
          [306, 306],
        ],
        r,
        2,
      );
      sketchLine(
        c,
        [
          [306, 262],
          [262, 306],
        ],
        r,
        2,
      );
      sketchLine(
        c,
        [
          [166, 86],
          [214, 130],
        ],
        r,
        2,
      );
      sketchLine(
        c,
        [
          [214, 86],
          [166, 130],
        ],
        r,
        2,
      );
    }
  });
}

function notebookTexture(side) {
  return canvasTexture(512, 700, (c, w, h) => {
    c.fillStyle = "#f5eedc";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "rgba(70,110,160,0.18)";
    for (let y = 30; y < h; y += 28)
      for (let x = 24; x < w; x += 28) c.fillRect(x, y, 2.4, 2.4);
    const r = seeded(side);
    c.strokeStyle = "rgba(48,40,70,0.82)";
    c.lineCap = "round";
    c.lineJoin = "round";
    c.lineWidth = 3;
    const curve = (cx, cy, rx, ry, a0 = 0, a1 = TAU, n = 28) => {
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + (a1 - a0) * (i / n);
        pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      sketchLine(c, pts, r, 2.2);
    };
    if (side === "left") {
      // a falling-block well and a sunset, Duskfall sketches
      for (let i = 0; i < 6; i++)
        for (let j = 0; j < 4; j++)
          if ((i * 7 + j * 3) % 5 < 3)
            sketchLine(
              c,
              [
                [110 + i * 44, 560 - j * 44],
                [150 + i * 44, 560 - j * 44],
                [150 + i * 44, 600 - j * 44],
                [110 + i * 44, 600 - j * 44],
                [110 + i * 44, 560 - j * 44],
              ],
              r,
              2,
            );
      sketchLine(
        c,
        [
          [96, 260],
          [96, 620],
          [384, 620],
          [384, 260],
        ],
        r,
        2.4,
      );
      curve(250, 180, 70, 70, Math.PI, TAU);
      for (let i = 0; i < 4; i++)
        sketchLine(
          c,
          [
            [170, 190 + i * 14],
            [330, 190 + i * 14],
          ],
          r,
          2,
        );
      c.strokeStyle = "rgba(216,50,127,0.8)";
      sketchLine(
        c,
        [
          [420, 90],
          [470, 60],
        ],
        r,
        2,
      );
      curve(440, 120, 20, 20);
    } else {
      // kart side view
      sketchLine(
        c,
        [
          [80, 200],
          [140, 150],
          [300, 150],
          [380, 190],
          [400, 230],
          [80, 230],
          [80, 200],
        ],
        r,
        2.4,
      );
      curve(140, 240, 36, 36);
      curve(340, 240, 40, 40);
      sketchLine(
        c,
        [
          [200, 150],
          [230, 100],
          [270, 100],
          [280, 150],
        ],
        r,
        2.4,
      );
      sketchLine(
        c,
        [
          [390, 160],
          [440, 120],
          [450, 160],
        ],
        r,
        2.4,
      );
      // spaceship top view with arrows of motion
      sketchLine(
        c,
        [
          [256, 340],
          [300, 480],
          [420, 520],
          [300, 530],
          [256, 580],
          [212, 530],
          [92, 520],
          [212, 480],
          [256, 340],
        ],
        r,
        2.4,
      );
      curve(256, 440, 16, 34);
      c.strokeStyle = "rgba(216,50,127,0.8)";
      sketchLine(
        c,
        [
          [256, 600],
          [256, 660],
        ],
        r,
        2,
      );
      sketchLine(
        c,
        [
          [230, 600],
          [226, 650],
        ],
        r,
        2,
      );
      sketchLine(
        c,
        [
          [282, 600],
          [286, 650],
        ],
        r,
        2,
      );
    }
  });
}

let brushTex;
/** Brushed-metal roughness streaks. */
function brushedRoughness() {
  if (!brushTex) {
    const n = makeNoise(13, 0);
    brushTex = dataTexture(
      256,
      256,
      (x, y) =>
        0.75 +
        (n(x / 60, y * 0.9) - 0.5) * 0.5 +
        (n(x / 9, y * 2.3) - 0.5) * 0.2,
      { repeat: [1, 1] },
    );
  }
  return brushTex;
}
export function brushedMetal(color, roughness = 0.34, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 1,
    roughness,
    roughnessMap: brushedRoughness(),
    anisotropy: 0.7,
    ...opts,
  });
}

// ---------------------------------------------------------------- helpers
function cylBetween(parent, a, b, r, m, seg = 14) {
  const A = new THREE.Vector3(...a),
    B = new THREE.Vector3(...b);
  const len = A.distanceTo(B);
  const mesh = P(parent, new THREE.CylinderGeometry(r, r, len, seg), m);
  mesh.position.copy(A).add(B).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, 1, 0),
    B.clone().sub(A).normalize(),
  );
  return mesh;
}

function tube(parent, pts, r, color, seg = 64) {
  const curve = new THREE.CatmullRomCurve3(
    pts.map((p) => new THREE.Vector3(...p)),
  );
  return P(parent, new THREE.TubeGeometry(curve, seg, r, 8, false), color);
}

class Helix extends THREE.Curve {
  constructor(a, b, radius, turns) {
    super();
    this.a = a;
    this.b = b;
    this.r = radius;
    this.turns = turns;
  }
  getPoint(t, out = new THREE.Vector3()) {
    const dir = this.b.clone().sub(this.a);
    const n = dir.clone().normalize();
    const u = new THREE.Vector3(1, 0, 0).cross(n).normalize();
    const v = n.clone().cross(u);
    const ang = t * this.turns * TAU;
    return out
      .copy(this.a)
      .addScaledVector(dir, t)
      .addScaledVector(u, Math.cos(ang) * this.r)
      .addScaledVector(v, Math.sin(ang) * this.r);
  }
}

/** A light shaft volume between two quads (the window and its footprint on the desk). */
function shaftMaterial(color) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying float vT; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() {
        vT = uv.y; vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vT; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
        float across = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        float a = uOpacity * edge * across * smoothstep(0.0, 0.2, vT) * (0.35 + 0.65 * vT);
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

// ---------------------------------------------------------------- build
export function buildDesk(scene, { tier = "high" } = {}) {
  const statics = { circles: [], boxes: [] };
  const clickables = [];
  const envMats = [];
  const metal = (c, r, o) => {
    const m = brushedMetal(c, r, o);
    envMats.push(m);
    return m;
  };

  // floor and wall
  P(
    scene,
    G.plane(60, 60),
    new THREE.MeshStandardMaterial({ color: "#160f1d", roughness: 0.95 }),
    [0, -3.4, 0],
    [-Math.PI / 2, 0, 0],
  ).castShadow = false;
  const wallMat = new THREE.MeshStandardMaterial({
    color: "#3d2c50",
    roughness: 0.92,
    bumpMap: wallTexture(),
    bumpScale: 1.5,
  });
  const wall = P(scene, G.plane(40, 18), wallMat, [0, 5.5, DESK.minZ - 0.05]);
  wall.castShadow = false;

  // window with a night sky
  const win = group(scene, [WINDOW.x, WINDOW.y, DESK.minZ]);
  const skyMat = new THREE.MeshBasicMaterial({ map: nightSky() });
  skyMat.color.setScalar(0.8);
  P(win, G.plane(WINDOW.w, WINDOW.h), skyMat, [0, 0, 0.02]).castShadow = false;
  const frame = group(win);
  const fc = "#4d3656";
  P(frame, G.rbox(WINDOW.w + 0.4, 0.22, 0.2, 0.06), fc, [
    0,
    WINDOW.h / 2 + 0.1,
    0.08,
  ]);
  P(frame, G.rbox(WINDOW.w + 0.6, 0.26, 0.5, 0.06), "#5e4466", [
    0,
    -WINDOW.h / 2 - 0.1,
    0.2,
  ]);
  P(frame, G.rbox(0.22, WINDOW.h + 0.4, 0.2, 0.06), fc, [
    -WINDOW.w / 2 - 0.1,
    0,
    0.08,
  ]);
  P(frame, G.rbox(0.22, WINDOW.h + 0.4, 0.2, 0.06), fc, [
    WINDOW.w / 2 + 0.1,
    0,
    0.08,
  ]);
  P(frame, G.rbox(0.1, WINDOW.h, 0.12, 0.03), fc, [0, 0, 0.06]);
  P(frame, G.rbox(WINDOW.w, 0.1, 0.12, 0.03), fc, [0, 0.1, 0.06]);
  bake(frame, FINISH.wood);
  const winGlass = P(
    win,
    G.plane(WINDOW.w, WINDOW.h),
    new THREE.MeshStandardMaterial({
      color: "#000000",
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
    [0, 0, 0.1],
  );
  winGlass.castShadow = false;

  // string of fairy lights along the wall
  const fairy = [];
  const bulbColors = ["#ffcf86", "#ff9ec8", "#ffe2a8", "#8fe8ff"];
  const fairyY = (t) => 3.5 - Math.sin(t * Math.PI * 3) ** 2 * 0.38;
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    const x = -9.5 + t * 19;
    const col = bulbColors[i % bulbColors.length];
    const m = glowMat(col, 2.2);
    P(scene, G.sphere(0.075, 12, 8), m, [
      x,
      fairyY(t),
      DESK.minZ + 0.12,
    ]).castShadow = false;
    const gl = glowSprite(col, 0.9, 0.5);
    gl.position.set(x, fairyY(t), DESK.minZ + 0.2);
    scene.add(gl);
    fairy.push({ m, gl, phase: i * 1.7, col: new THREE.Color(col) });
  }
  const wirePts = [];
  for (let i = 0; i <= 50; i++) {
    const t = i / 50;
    wirePts.push([-9.5 + t * 19, fairyY(t) + 0.07, DESK.minZ + 0.1]);
  }
  tube(scene, wirePts, 0.012, "#1c1424", 200).castShadow = false;

  // ---------------------------------------------------------------- desk
  const texW = tier === "low" ? 1024 : 2048;
  const wood = woodTextures(texW, texW / 2);
  const W = DESK.maxX - DESK.minX,
    D = DESK.maxZ - DESK.minZ;
  const deskTopMat = new THREE.MeshPhysicalMaterial({
    map: wood.map,
    bumpMap: wood.bump,
    bumpScale: 2.2,
    roughnessMap: wood.rough,
    roughness: 0.62,
    clearcoat: 0.45,
    clearcoatRoughness: 0.32,
    sheen: 0.25,
    sheenColor: new THREE.Color("#ffcc99"),
    sheenRoughness: 0.5,
  });
  const edgeMat = new THREE.MeshPhysicalMaterial({
    color: "#7b4a2c",
    map: wood.map,
    roughness: 0.6,
    clearcoat: 0.3,
    clearcoatRoughness: 0.4,
  });
  const deskBox = P(scene, G.rbox(W, 0.42, D, 0.1, 3), edgeMat, [
    (DESK.maxX + DESK.minX) / 2,
    -0.215,
    (DESK.maxZ + DESK.minZ) / 2,
  ]);
  deskBox.castShadow = false;
  const deskTop = P(
    scene,
    G.plane(W - 0.16, D - 0.16),
    deskTopMat,
    [(DESK.maxX + DESK.minX) / 2, 0.0, (DESK.maxZ + DESK.minZ) / 2],
    [-Math.PI / 2, 0, 0],
  );
  deskTop.castShadow = false;
  const legs = group(scene);
  for (const [x, z] of [
    [DESK.minX + 0.5, DESK.maxZ - 0.5],
    [DESK.maxX - 0.5, DESK.maxZ - 0.5],
    [DESK.minX + 0.5, DESK.minZ + 0.5],
    [DESK.maxX - 0.5, DESK.minZ + 0.5],
  ])
    P(legs, G.rbox(0.5, 3.2, 0.5, 0.06), "#4a2c1c", [x, -2, z]);
  bake(legs, FINISH.wood);

  // cutting mat: soft vinyl with a printed grid
  const mw = 11.6,
    md = 6.1;
  const mat3 = group(scene, [0.2, 0, 3.05]);
  P(
    mat3,
    G.rbox(mw, 0.04, md, 0.018, 2),
    new THREE.MeshStandardMaterial({ color: "#1f4c42", roughness: 0.8 }),
    [0, 0.02, 0],
  ).castShadow = false;
  const vn = makeNoise(88, 64);
  const vinyl = dataTexture(
    256,
    256,
    (x, y) => 0.5 + (vn.fbm(x / 4, y / 4, 3) - 0.5) * 0.8,
    { repeat: [28, 14] },
  );
  const matTop = new THREE.MeshPhysicalMaterial({
    map: matTexture(),
    roughness: 0.72,
    bumpMap: vinyl,
    bumpScale: 0.6,
    sheen: 0.6,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color("#9fe0c8"),
  });
  P(
    mat3,
    G.plane(mw - 0.05, md - 0.05),
    matTop,
    [0, 0.041, 0],
    [-Math.PI / 2, 0, 0],
  ).castShadow = false;

  // ---------------------------------------------------------------- monitor
  const mon = group(scene, [MONITOR.x, 0, MONITOR.z]);
  const sx = SCREEN.x - MONITOR.x,
    sy = SCREEN.y;
  const beige = "#e9ddc2",
    beigeDark = "#cfc09f",
    trim = "#2c2238";
  const cn = makeNoise(31, 32);
  const caseBump = dataTexture(
    128,
    128,
    (x, y) => 0.5 + (cn(x / 2, y / 2) - 0.5) * 0.6,
    { repeat: [6, 6] },
  );
  const caseMat = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.48,
    bumpMap: caseBump,
    bumpScale: 0.35,
    clearcoat: 0.35,
    clearcoatRoughness: 0.4,
  });
  const ms = group(mon);
  P(ms, G.rbox(4.4, 2.74, 1.9, 0.36, 4), beige, [0, 1.62, 0.12]);
  P(ms, G.rbox(3.3, 2.2, 1.5, 0.45, 4), beigeDark, [0, 1.55, -0.95]);
  // the screen sits in a dark recess
  P(ms, G.rbox(2.98, 2.34, 0.14, 0.2, 3), "#2b2433", [sx, sy, 1.04]);
  P(ms, G.rbox(4.5, 0.22, 1.7, 0.1), trim, [0, 0.12, 0.18]);
  for (const s of [-1, 1])
    P(ms, G.rbox(0.6, 0.1, 1.3, 0.04), "#1e1828", [s * 1.6, 0.03, 0.18]);
  // speaker grille, left bezel
  for (let i = 0; i < 9; i++)
    P(ms, G.rbox(0.05, 1.3, 0.04, 0.02), "#8f8370", [
      -1.96 + i * 0.045,
      1.5,
      1.07,
    ]);
  // control panel, right bezel: two knobs, a power key and a vent
  P(ms, G.rbox(0.98, 0.9, 0.06, 0.08), "#ddd0b2", [1.64, 0.92, 1.06]);
  for (let i = 0; i < 5; i++)
    P(ms, G.rbox(0.7, 0.035, 0.03, 0.012), "#3a3046", [
      1.64,
      0.62 + i * 0.06 - 0.12,
      1.1,
    ]);
  P(ms, G.rbox(0.26, 0.14, 0.08, 0.04), "#d7c9a6", [1.9, 1.22, 1.1]);
  // rabbit-ear antennae
  P(
    ms,
    G.cyl(0.028, 0.028, 0.95, 8),
    "#a7afc4",
    [0.95, 3.32, -0.4],
    [0, 0, -0.45],
  );
  P(
    ms,
    G.cyl(0.028, 0.028, 0.95, 8),
    "#a7afc4",
    [0.45, 3.37, -0.4],
    [0, 0, 0.3],
  );
  P(ms, G.rbox(0.6, 0.16, 0.4, 0.06), trim, [0.7, 2.98, -0.4]);
  bake(ms, caseMat);
  P(mon, G.sphere(0.085, 14, 10), glowMat("#ff3dbb", 1.6), [
    0.95 + Math.sin(0.45) * 0.47,
    3.32 + Math.cos(0.45) * 0.47,
    -0.4,
  ]);
  P(mon, G.sphere(0.085, 14, 10), glowMat("#38e1ff", 1.6), [
    0.45 - Math.sin(0.3) * 0.47,
    3.37 + Math.cos(0.3) * 0.47,
    -0.4,
  ]);
  const knobs = [];
  for (const [x, c] of [
    [1.42, "#ff3dbb"],
    [1.86, "#38e1ff"],
  ]) {
    const k = group(mon, [x, 0.98, 1.1]);
    P(
      k,
      G.cyl(0.14, 0.15, 0.13, 24),
      new THREE.MeshPhysicalMaterial({
        color: c,
        roughness: 0.3,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
      }),
      [0, 0, 0],
      [Math.PI / 2, 0, 0],
    );
    P(k, G.rbox(0.03, 0.12, 0.04, 0.012), "#fff6e6", [0, 0.06, 0.07]);
    knobs.push(k);
  }
  const ledMat = glowMat("#ff4a5a", 2);
  P(mon, G.sphere(0.04, 12, 8), ledMat, [1.5, 1.22, 1.12]);

  // the tube: a bulged face; screen.js supplies the CRT shader
  const sg = new THREE.PlaneGeometry(SCREEN.w, SCREEN.h, 32, 24);
  const sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i) / (SCREEN.w / 2),
      y = sp.getY(i) / (SCREEN.h / 2);
    sp.setZ(i, (1 - x * x * 0.55 - y * y * 0.55) * 0.1);
  }
  sg.computeVertexNormals();
  const screen = P(mon, sg, new THREE.MeshBasicMaterial({ color: "#000000" }), [
    sx,
    sy,
    1.1,
  ]);
  screen.castShadow = false;
  // the glass: a painted, additive reflection of the room (a soft streak in the upper-left corner
  // and a sheen along the top), never a live specular, so the lamp cannot blow out the picture
  const glassTex = canvasTexture(256, 192, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w * 0.2, h * 0.16);
    c.rotate(-0.55);
    const streak = c.createLinearGradient(0, -26, 0, 26);
    streak.addColorStop(0, "rgba(255,255,255,0)");
    streak.addColorStop(0.5, "rgba(255,255,255,0.55)");
    streak.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = streak;
    c.fillRect(-90, -26, 180, 52);
    c.fillStyle = "rgba(255,255,255,0.25)";
    c.fillRect(-60, 34, 120, 8);
    c.restore();
    const fade = c.createRadialGradient(
      w * 0.2,
      h * 0.16,
      10,
      w * 0.2,
      h * 0.16,
      w * 0.42,
    );
    fade.addColorStop(0, "rgba(0,0,0,0)");
    fade.addColorStop(1, "rgba(0,0,0,1)");
    c.fillStyle = fade;
    c.fillRect(0, 0, w, h);
    const top = c.createLinearGradient(0, 0, 0, h * 0.22);
    top.addColorStop(0, "rgba(255,255,255,0.22)");
    top.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = top;
    c.fillRect(0, 0, w, h * 0.22);
  });
  const glassMat = new THREE.MeshBasicMaterial({
    map: glassTex,
    color: "#b4c0ce",
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const glass = P(mon, sg, glassMat, [sx, sy, 1.112]);
  glass.castShadow = false;
  glass.receiveShadow = false;
  const bloom = glowSprite("#38e1ff", 8.5, 0.0);
  bloom.position.set(SCREEN.x, 1.8, MONITOR.z - 1.0);
  scene.add(bloom);
  statics.boxes.push({
    x: MONITOR.x,
    z: MONITOR.z + 0.12,
    hw: MONITOR.w / 2 + 0.05,
    hd: 1.0,
  });

  // the brand sticky note lives on the control panel, clear of the picture
  const paperMat = (map) =>
    new THREE.MeshStandardMaterial({
      map,
      roughness: 0.95,
      bumpMap: paperBump(),
      bumpScale: 0.5,
    });
  const brandNote = P(
    mon,
    G.plane(0.92, 0.92),
    paperMat(stickyTexture("brand", "#ffe27a")),
    [1.64, 2.18, 1.085],
    [0, 0, -0.06],
  );
  brandNote.castShadow = false;

  // ---------------------------------------------------------------- dock pad
  const pad = group(scene, [PAD.x, 0, PAD.z]);
  const pg = group(pad);
  P(pg, G.cyl(PAD.r + 0.08, PAD.r + 0.16, 0.12, 64), "#2a2236", [0, 0.06, 0]);
  P(pg, G.cyl(PAD.r - 0.04, PAD.r, 0.04, 64), "#3a3150", [0, 0.14, 0]);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    P(
      pg,
      G.rbox(0.12, 0.05, 0.2, 0.02),
      "#e8dcc3",
      [Math.cos(a) * (PAD.r + 0.1), 0.12, Math.sin(a) * (PAD.r + 0.1)],
      [0, -a, 0],
    );
  }
  bake(pg, FINISH.plastic);
  const padTex = canvasTexture(256, 256, (c, w, h) => {
    c.fillStyle = "#000";
    c.fillRect(0, 0, w, h);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 3;
    for (let i = 1; i < 5; i++) {
      c.globalAlpha = 0.15 + i * 0.12;
      c.beginPath();
      c.arc(w / 2, h / 2, i * 24, 0, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(w / 2, h / 2, 40, 0.6, TAU - 0.3);
    c.stroke();
    c.beginPath();
    c.moveTo(w / 2 + 34, h / 2 - 34);
    c.lineTo(w / 2 + 44, h / 2 - 8);
    c.lineTo(w / 2 + 16, h / 2 - 16);
    c.closePath();
    c.fillStyle = "#fff";
    c.fill();
  });
  padTex.colorSpace = THREE.NoColorSpace;
  const padTopMat = new THREE.MeshPhysicalMaterial({
    color: "#221c34",
    roughness: 0.25,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    emissive: "#38e1ff",
    emissiveMap: padTex,
    emissiveIntensity: 0.5,
  });
  P(
    pad,
    new THREE.CircleGeometry(PAD.r - 0.06, 64),
    padTopMat,
    [0, 0.163, 0],
    [-Math.PI / 2, 0, 0],
  ).castShadow = false;
  const ringMat = glowMat("#38e1ff", 1.0);
  const ring = P(
    pad,
    G.torus(PAD.r + 0.02, 0.03, 8, 96),
    ringMat,
    [0, 0.14, 0],
    [Math.PI / 2, 0, 0],
  );
  ring.castShadow = false;
  const padGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(PAD.r * 4, PAD.r * 4),
    new THREE.MeshBasicMaterial({
      map: softTexture(),
      color: "#38e1ff",
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  padGlow.rotation.x = -Math.PI / 2;
  padGlow.position.set(PAD.x, 0.05, PAD.z);
  scene.add(padGlow);
  // cables
  tube(
    scene,
    [
      [PAD.x + 0.7, 0.05, PAD.z - 0.5],
      [PAD.x + 1.2, 0.04, PAD.z - 0.9],
      [PAD.x + 1.6, 0.04, MONITOR.z + 1.5],
      [PAD.x + 1.5, 0.15, MONITOR.z + 1.0],
    ],
    0.04,
    "#2a2236",
  );
  tube(
    scene,
    [
      [MONITOR.x - 0.6, 0.6, MONITOR.z - 1.5],
      [MONITOR.x - 1.6, 0.04, MONITOR.z - 1.1],
      [-3.4, 0.04, DESK.minZ + 0.3],
      [-3.8, -1.0, DESK.minZ + 0.1],
    ],
    0.05,
    "#221a2a",
  );

  // ---------------------------------------------------------------- lamp: brushed copper shade and base, steel arms
  const copper = metal("#c27a45", 0.42, {
    envMapIntensity: 0.9,
    anisotropy: 0.45,
  });
  const steel = metal("#aab0bb", 0.38, {
    envMapIntensity: 0.8,
    anisotropy: 0.45,
  });
  const enamel = new THREE.MeshPhysicalMaterial({
    color: "#2a1f2a",
    roughness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  const [bx, bz] = LAMP.base;
  const H = LAMP.head;
  const lamp = group(scene);
  const copperCast = new THREE.MeshPhysicalMaterial({
    color: "#b8703e",
    metalness: 1,
    roughness: 0.5,
    envMapIntensity: 0.8,
  });
  envMats.push(copperCast);
  P(
    lamp,
    G.lathe(
      "lampbase",
      [
        [0, 0],
        [0.78, 0],
        [0.8, 0.03],
        [0.78, 0.12],
        [0.66, 0.2],
        [0.28, 0.24],
        [0.22, 0.3],
        [0, 0.3],
      ],
      64,
    ),
    copperCast,
    [bx, 0, bz],
  );
  P(lamp, G.cyl(0.8, 0.82, 0.02, 48), enamel, [bx, 0.01, bz]);
  P(lamp, G.cyl(0.16, 0.2, 0.22, 24), enamel, [bx, 0.38, bz]);
  const shoulder = [bx, 0.48, bz];
  const elbow = [bx + 0.55, 2.75, bz + 0.25];
  const wrist = [H[0] - 0.05, H[1] + 0.32, H[2] - 0.18];
  for (const j of [shoulder, elbow, wrist]) {
    P(lamp, G.sphere(0.13, 20, 14), enamel, j);
    P(lamp, G.cyl(0.09, 0.09, 0.3, 20), steel, j, [0, 0, Math.PI / 2]);
  }
  for (const o of [-0.1, 0.1]) {
    cylBetween(
      lamp,
      [shoulder[0] + o, shoulder[1], shoulder[2]],
      [elbow[0] + o, elbow[1], elbow[2]],
      0.04,
      steel,
    );
    cylBetween(
      lamp,
      [elbow[0] + o, elbow[1], elbow[2]],
      [wrist[0] + o, wrist[1], wrist[2]],
      0.04,
      steel,
    );
  }
  const springA = new Helix(
    new THREE.Vector3(shoulder[0] + 0.17, 0.95, shoulder[2] + 0.05),
    new THREE.Vector3(elbow[0] + 0.05, 2.25, elbow[2]),
    0.05,
    16,
  );
  P(lamp, new THREE.TubeGeometry(springA, 220, 0.012, 5, false), steel);
  const springB = new Helix(
    new THREE.Vector3(elbow[0] + 0.17, 2.85, elbow[2]),
    new THREE.Vector3(wrist[0] - 0.12, wrist[1] - 0.05, wrist[2] - 0.05),
    0.045,
    12,
  );
  P(lamp, new THREE.TubeGeometry(springB, 200, 0.011, 5, false), steel);
  tube(
    scene,
    [
      [bx - 0.4, 0.05, bz - 0.5],
      [bx - 0.8, 0.04, bz - 0.9],
      [bx - 1.2, 0.04, DESK.minZ + 0.2],
      [bx - 1.3, -1, DESK.minZ + 0.1],
    ],
    0.035,
    "#221a2a",
  );
  statics.circles.push({ x: bx, z: bz, r: 0.84 });

  // the head points from H toward the aim point
  const head = group(scene, H);
  const aim = new THREE.Vector3(...LAMP.aim);
  const dir = aim
    .clone()
    .sub(new THREE.Vector3(...H))
    .normalize();
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const hs = group(head);
  const shadeProfile = [
    [0.14, 0.44],
    [0.2, 0.42],
    [0.28, 0.27],
    [0.58, -0.12],
    [0.63, -0.2],
    [0.62, -0.23],
  ];
  const shadeOut = P(hs, G.lathe("shade", shadeProfile, 64), copper);
  shadeOut.castShadow = false;
  P(hs, G.cyl(0.18, 0.18, 0.2, 24), enamel, [0, 0.5, 0]).castShadow = false;
  P(
    hs,
    G.torus(0.62, 0.02, 8, 64),
    steel,
    [0, -0.215, 0],
    [Math.PI / 2, 0, 0],
  ).castShadow = false;
  const bulbMat = new THREE.MeshStandardMaterial({
    color: "#fff1d6",
    emissive: "#ffd59a",
    emissiveIntensity: 3,
  });
  P(hs, G.sphere(0.17, 20, 14), bulbMat, [0, 0.03, 0]).castShadow = false;
  const bulbGlow = glowSprite("#ffcf8a", 1.6, 0.5);
  bulbGlow.position.set(0, -0.35, 0);
  head.add(bulbGlow);
  // the inside of the shade glows warm, brightest near the bulb
  const innerShade = P(
    hs,
    G.lathe(
      "shadein",
      shadeProfile.map(([x, y]) => [x * 0.97, y - 0.005]),
      64,
    ),
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color("#ffcf8a") },
        uI: { value: 1.6 },
      },
      vertexShader:
        "varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader:
        "uniform vec3 uColor; uniform float uI; varying float vY; void main(){ float k = smoothstep(-0.25, 0.4, vY); gl_FragColor = vec4(uColor * uI * (0.25 + 0.9 * k), 1.0); }",
      side: THREE.BackSide,
    }),
  );
  innerShade.castShadow = false;
  head.traverse((o) => {
    o.userData.click = "lamp";
  });
  clickables.push(head);

  // ---------------------------------------------------------------- mug with steam: glazed ceramic
  const MUG = [6.0, 0.55];
  const mug = group(scene, [MUG[0], 0, MUG[1]]);
  const glaze = new THREE.MeshPhysicalMaterial({
    color: "#2f9fb8",
    roughness: 0.35,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
    sheen: 0.3,
    sheenColor: new THREE.Color("#bff4ff"),
  });
  const inner = new THREE.MeshPhysicalMaterial({
    color: "#f3ead8",
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });
  P(
    mug,
    G.lathe(
      "mug",
      [
        [0, 0.01],
        [0.38, 0],
        [0.43, 0.03],
        [0.45, 0.12],
        [0.46, 0.8],
        [0.43, 0.83],
      ],
      48,
    ),
    glaze,
  );
  P(
    mug,
    G.lathe(
      "mugin",
      [
        [0.43, 0.83],
        [0.41, 0.8],
        [0.39, 0.12],
        [0, 0.1],
      ],
      48,
    ),
    inner,
  );
  P(
    mug,
    G.lathe(
      "mugfoot",
      [
        [0, 0],
        [0.38, 0],
        [0.38, 0.012],
        [0, 0.012],
      ],
      48,
    ),
    "#c9b79a",
  );
  P(
    mug,
    G.cyl(0.395, 0.395, 0.01, 48),
    new THREE.MeshPhysicalMaterial({
      color: "#2a170d",
      roughness: 0.15,
      clearcoat: 1,
    }),
    [0, 0.66, 0],
  );
  P(
    mug,
    G.torus(0.2, 0.065, 16, 32, Math.PI * 1.15),
    glaze,
    [0.45, 0.44, 0],
    [0, 0, -Math.PI * 0.58],
  );
  P(mug, G.rbox(0.05, 0.22, 0.2, 0.02), "#ff3dbb", [0, 0.42, 0.45], [0, 0, 0]);
  mug.rotation.y = -0.6;
  statics.circles.push({ x: MUG[0], z: MUG[1], r: 0.52 });
  const steam = [];
  const steamMat = () =>
    new THREE.SpriteMaterial({
      map: softTexture(),
      color: "#fff3e6",
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
  for (let i = 0; i < 7; i++) {
    const s = new THREE.Sprite(steamMat());
    scene.add(s);
    steam.push({ s, phase: i / 7, x: MUG[0], z: MUG[1] });
  }

  // ---------------------------------------------------------------- plant: terracotta pot
  const plant = group(scene, [5.15, 0, -2.75]);
  const pp = group(plant);
  P(
    pp,
    G.lathe(
      "plantpot",
      [
        [0, 0],
        [0.38, 0],
        [0.48, 0.62],
        [0.54, 0.66],
        [0.54, 0.74],
        [0, 0.74],
      ],
      40,
    ),
    "#c0653f",
  );
  P(pp, G.cyl(0.46, 0.46, 0.04, 28), "#3b2a1c", [0, 0.7, 0]);
  bake(pp, FINISH.matte);
  const leaves = group(plant);
  const pr = seeded(21);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU + pr() * 0.3;
    const tilt = 0.25 + pr() * 0.4;
    const len = 0.9 + pr() * 0.7;
    const leaf = group(leaves, [0, 0.72, 0], [0, -a, 0]);
    const l2 = group(leaf, [0, 0, 0], [0, 0, -tilt]);
    P(
      l2,
      G.sphere(0.5, 16, 12),
      i % 2 ? "#4f9a55" : "#3d8248",
      [0, len * 0.55, 0],
      [0, 0, 0],
      [0.22, len, 0.08],
    );
  }
  bake(leaves, FINISH.vinyl);
  statics.circles.push({ x: 5.15, z: -2.75, r: 0.6 });

  // ---------------------------------------------------------------- pencil cup and pencils
  const cup = group(scene, [6.2, 0, -1.3]);
  const cp = group(cup);
  P(cp, G.cyl(0.32, 0.3, 0.8, 32), "#5a3f7a", [0, 0.4, 0]);
  P(cp, G.cyl(0.33, 0.33, 0.06, 32), "#6c4f90", [0, 0.78, 0]);
  const pencilColors = ["#ffd23d", "#ff3dbb", "#38e1ff", "#8bbf4a"];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.6;
    const pg2 = group(
      cp,
      [Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12],
      [Math.sin(a) * 0.18, 0, Math.cos(a) * 0.18],
    );
    P(pg2, G.cyl(0.05, 0.05, 1.2, 6), pencilColors[i], [0, 0.6, 0]);
    P(pg2, G.cyl(0.05, 0.05, 0.1, 10), "#c9ced8", [0, 1.25, 0]);
    P(pg2, G.cyl(0.05, 0.05, 0.1, 10), "#f08fa8", [0, 1.34, 0]);
  }
  bake(cp, FINISH.ceramic);
  statics.circles.push({ x: 6.2, z: -1.3, r: 0.4 });

  // ---------------------------------------------------------------- notebook, open, at the back left
  const nb = group(scene, [-6.0, 0, 0.55], [0, 0.42, 0]);
  const nbs = group(nb);
  P(nbs, G.rbox(2.5, 0.06, 1.75, 0.03), "#a8433a", [0, 0.03, 0]);
  P(nbs, G.rbox(1.18, 0.08, 1.66, 0.02), "#efe6d0", [-0.62, 0.08, 0]);
  P(nbs, G.rbox(1.18, 0.08, 1.66, 0.02), "#efe6d0", [0.62, 0.08, 0]);
  for (let i = 0; i < 10; i++)
    P(
      nbs,
      G.torus(0.065, 0.013, 6, 16),
      "#c8ced8",
      [0, 0.12, -0.74 + i * 0.165],
      [0, Math.PI / 2, 0],
    );
  bake(nbs, FINISH.matte);
  const pageL = P(
    nb,
    G.plane(1.14, 1.62),
    paperMat(notebookTexture("left")),
    [-0.62, 0.122, 0],
    [-Math.PI / 2, 0, 0],
  );
  const pageR = P(
    nb,
    G.plane(1.14, 1.62),
    paperMat(notebookTexture("right")),
    [0.62, 0.122, 0],
    [-Math.PI / 2, 0, 0],
  );
  pageL.castShadow = pageR.castShadow = false;
  const pencil = group(nb, [0.5, 0.18, 0.3], [0, 0.5, Math.PI / 2]);
  P(pencil, G.cyl(0.05, 0.05, 1.3, 6), "#ffd23d", [0, 0, 0]);
  P(pencil, G.cone(0.05, 0.18, 6), "#f0d2a8", [0, -0.74, 0], [Math.PI, 0, 0]);
  P(pencil, G.cone(0.015, 0.05, 6), "#2a2036", [0, -0.81, 0], [Math.PI, 0, 0]);
  P(pencil, G.cyl(0.05, 0.05, 0.1, 10), "#f08fa8", [0, 0.7, 0]);
  bake(pencil, FINISH.matte);
  statics.circles.push({ x: -6.0, z: 0.55, r: 1.0 });

  // loose sticky notes on the desk
  P(
    scene,
    G.plane(0.85, 0.85),
    paperMat(stickyTexture("paw", "#ff9ec8")),
    [-2.85, 0.012, -2.25],
    [-Math.PI / 2, 0, 0.35],
  ).castShadow = false;
  P(
    scene,
    G.plane(0.85, 0.85),
    paperMat(stickyTexture("grid", "#9be8f5")),
    [6.1, 0.05, 2.4],
    [-Math.PI / 2, 0, -0.25],
  ).castShadow = false;

  // ---------------------------------------------------------------- the cat, loafed on the desk
  const CAT = [3.8, -2.45];
  const cat = group(scene, [CAT[0], 0, CAT[1]]);
  const ct = group(cat);
  const fur = "#e8913a",
    furDark = "#c06a22",
    cream = "#fbe3c0";
  P(
    ct,
    G.sphere(0.62, 32, 24),
    fur,
    [0, 0.42, -0.05],
    [0, 0, 0],
    [1, 0.72, 1.18],
  );
  for (let i = 0; i < 3; i++)
    P(
      ct,
      G.sphere(0.4, 16, 12),
      furDark,
      [0, 0.66, -0.4 + i * 0.28],
      [0, 0, 0],
      [0.9, 0.16, 0.14],
    );
  P(
    ct,
    G.torus(0.5, 0.11, 12, 28, Math.PI * 1.1),
    fur,
    [0.05, 0.12, -0.05],
    [Math.PI / 2, 0, Math.PI * 0.1],
  );
  P(ct, G.sphere(0.13, 14, 10), furDark, [-0.42, 0.12, 0.38]);
  for (const s of [-1, 1])
    P(
      ct,
      G.sphere(0.14, 14, 10),
      cream,
      [s * 0.2, 0.1, 0.62],
      [0, 0, 0],
      [1, 0.7, 1.2],
    );
  bake(ct, FINISH.fur);
  const catHead = group(cat, [0, 0.92, 0.42]);
  const ch = group(catHead);
  P(ch, G.sphere(0.42, 32, 24), fur, [0, 0, 0], [0, 0, 0], [1.12, 0.95, 1]);
  P(
    ch,
    G.sphere(0.2, 18, 14),
    cream,
    [0, -0.12, 0.3],
    [0, 0, 0],
    [1.3, 0.85, 0.8],
  );
  for (const s of [-1, 1]) {
    P(
      ch,
      G.cone(0.16, 0.3, 4),
      fur,
      [s * 0.25, 0.38, -0.02],
      [0, Math.PI / 4, s * -0.35],
    );
    P(
      ch,
      G.cone(0.09, 0.18, 4),
      "#f6a6b6",
      [s * 0.24, 0.36, 0.05],
      [0, Math.PI / 4, s * -0.35],
    );
  }
  for (let i = 0; i < 3; i++)
    P(
      ch,
      G.sphere(0.3, 12, 8),
      furDark,
      [(i - 1) * 0.1, 0.32, 0.12],
      [0.2, 0, 0],
      [0.12, 0.28, 0.2],
    );
  bake(ch, FINISH.fur);
  P(
    catHead,
    G.sphere(0.05, 10, 8),
    new THREE.MeshPhysicalMaterial({
      color: "#f07a92",
      roughness: 0.3,
      clearcoat: 1,
    }),
    [0, -0.04, 0.42],
  );
  const whisk = group(catHead);
  for (const s of [-1, 1])
    for (let w = 0; w < 2; w++)
      cylBetween(
        whisk,
        [s * 0.2, -0.1 + w * 0.05, 0.36],
        [s * 0.55, -0.06 + w * 0.12, 0.3],
        0.006,
        mat("#fff8ec"),
        5,
      );
  bake(whisk, FINISH.matte, { cast: false });
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = group(catHead, [s * 0.16, 0.04, 0.33]);
    P(
      e,
      G.sphere(0.085, 16, 12),
      new THREE.MeshPhysicalMaterial({
        color: "#cde86a",
        roughness: 0.15,
        clearcoat: 1,
        emissive: "#3a4a10",
        emissiveIntensity: 0.4,
      }),
      [0, 0, 0],
      [0, 0, 0],
      [1, 1, 0.6],
    );
    const pupil = P(
      e,
      G.sphere(0.05, 12, 10),
      new THREE.MeshStandardMaterial({ color: "#16101c", roughness: 0.2 }),
      [0, 0, 0.04],
      [0, 0, 0],
      [0.55, 1.1, 0.6],
    );
    P(
      e,
      G.sphere(0.018, 8, 6),
      new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      [0.025, 0.035, 0.07],
    );
    eyes.push({ e, pupil });
  }
  const tailTip = group(cat, [-0.48, 0.14, 0.4]);
  P(
    tailTip,
    G.capsule(0.1, 0.28, 10),
    new THREE.MeshPhysicalMaterial({
      color: furDark,
      roughness: 0.95,
      sheen: 1,
      sheenColor: new THREE.Color("#ffd7a3"),
    }),
    [0, 0.16, 0],
    [0, 0, 0.3],
  );
  const paw = group(scene, [0, 0, 0]);
  const pawArm = P(
    paw,
    G.capsule(0.11, 1, 12),
    new THREE.MeshPhysicalMaterial({
      color: fur,
      roughness: 0.95,
      sheen: 1,
      sheenColor: new THREE.Color("#ffd7a3"),
    }),
    [0, 0, 0],
    [0, 0, 0],
  );
  const pawPad = P(
    paw,
    G.sphere(0.16, 16, 12),
    cream,
    [0, 0, 0],
    [0, 0, 0],
    [1, 0.7, 1.1],
  );
  paw.visible = false;
  cat.traverse((o) => {
    o.userData.click = "cat";
  });
  clickables.push(cat);
  statics.circles.push({ x: CAT[0], z: CAT[1], r: 0.8 });

  // ---------------------------------------------------------------- moonbeam: a cookie for the moon spotlight and a faint shaft
  const cookie = windowCookie();
  const shaftMat = shaftMaterial("#9cb8ff");
  const moonFrom = new THREE.Vector3(
    WINDOW.x - 1.6,
    WINDOW.y + 3.3,
    DESK.minZ - 4.6,
  );
  const winC = new THREE.Vector3(WINDOW.x, WINDOW.y, DESK.minZ + 0.05);
  const moonDir = winC.clone().sub(moonFrom).normalize();
  const tHit = -moonFrom.y / moonDir.y;
  const moonAim = moonFrom.clone().addScaledVector(moonDir, tHit);
  {
    // shaft from the window's corners to where they land on the desk
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(
      ([u, v]) =>
        new THREE.Vector3(
          WINDOW.x + u * WINDOW.w * 0.45,
          WINDOW.y + v * WINDOW.h * 0.42,
          DESK.minZ + 0.05,
        ),
    );
    const feet = corners.map((c) => {
      const d = c.clone().sub(moonFrom).normalize();
      const t = (0.02 - moonFrom.y) / d.y;
      return moonFrom.clone().addScaledVector(d, t);
    });
    const pos = [],
      uv = [];
    for (let i = 0; i < 4; i++) {
      const a = corners[i],
        b = corners[(i + 1) % 4],
        fa = feet[i],
        fb = feet[(i + 1) % 4];
      // two triangles per side, uv.x across, uv.y along (0 at window, 1 at desk)
      pos.push(
        a.x,
        a.y,
        a.z,
        b.x,
        b.y,
        b.z,
        fb.x,
        fb.y,
        fb.z,
        a.x,
        a.y,
        a.z,
        fb.x,
        fb.y,
        fb.z,
        fa.x,
        fa.y,
        fa.z,
      );
      uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    const shaft = new THREE.Mesh(g, shaftMat);
    shaft.renderOrder = 2;
    shaft.frustumCulled = false;
    scene.add(shaft);
  }

  return {
    statics,
    clickables,
    wallMat,
    skyMat,
    fairy,
    envMats,
    winGlass,
    screen,
    glass,
    bloom,
    ledMat,
    knobs,
    padTopMat,
    ringMat,
    ring,
    padGlow,
    head,
    bulbMat,
    bulbGlow,
    innerShade,
    shadeOut,
    lampDir: dir,
    steam,
    deskTopMat,
    moon: { from: moonFrom, aim: moonAim, cookie, shaftMat },
    cat: { root: cat, head: catHead, eyes, tailTip, paw, pawArm, pawPad },
  };
}
