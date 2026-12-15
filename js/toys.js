// The nine game toys (plus a rubber duck). Every builder returns
// { model, r, mass, update(ctx) } with the model's origin at the bottom center, facing +z.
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
  damp,
  sweepGeometry,
  softExtrude,
  paperBump,
  smoothNormals,
} from "./kit.js";

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- suits, drawn as paths
function suit(c, kind, x, y, s) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.beginPath();
  if (kind === "heart") {
    c.moveTo(0, 0.35);
    c.bezierCurveTo(-0.55, -0.05, -0.5, -0.5, -0.24, -0.5);
    c.bezierCurveTo(-0.1, -0.5, 0, -0.38, 0, -0.28);
    c.bezierCurveTo(0, -0.38, 0.1, -0.5, 0.24, -0.5);
    c.bezierCurveTo(0.5, -0.5, 0.55, -0.05, 0, 0.35);
  } else if (kind === "diamond") {
    c.moveTo(0, -0.5);
    c.lineTo(0.36, 0);
    c.lineTo(0, 0.5);
    c.lineTo(-0.36, 0);
    c.closePath();
  } else if (kind === "spade") {
    c.moveTo(0, -0.5);
    c.bezierCurveTo(0.5, -0.1, 0.55, 0.3, 0.24, 0.3);
    c.bezierCurveTo(0.12, 0.3, 0.04, 0.22, 0.02, 0.14);
    c.lineTo(0.12, 0.5);
    c.lineTo(-0.12, 0.5);
    c.lineTo(-0.02, 0.14);
    c.bezierCurveTo(-0.04, 0.22, -0.12, 0.3, -0.24, 0.3);
    c.bezierCurveTo(-0.55, 0.3, -0.5, -0.1, 0, -0.5);
  } else {
    c.arc(0, -0.24, 0.2, 0, TAU);
    c.moveTo(-0.2, 0.08);
    c.arc(-0.22, 0.08, 0.2, 0, TAU);
    c.moveTo(0.42, 0.08);
    c.arc(0.22, 0.08, 0.2, 0, TAU);
    c.moveTo(0.1, 0.1);
    c.lineTo(0.14, 0.5);
    c.lineTo(-0.14, 0.5);
    c.lineTo(-0.1, 0.1);
  }
  c.fill();
  c.restore();
}

function cardFace(rank, kind) {
  const red = kind === "heart" || kind === "diamond";
  return canvasTexture(256, 360, (c, w, h) => {
    c.fillStyle = "#fbf6ea";
    c.fillRect(0, 0, w, h);
    c.fillStyle = red ? "#d4453b" : "#2a2036";
    // both corner indices read upright from the desk camera, so a "10" never flips into "OL"
    const font = rank.length > 1 ? "800 46px" : "800 56px";
    c.font = `${font} "Adwaita Sans", "Cantarell", system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "alphabetic";
    c.fillText(rank, 38, 60);
    suit(c, kind, 38, 94, 36);
    c.fillText(rank, w - 38, h - 50);
    suit(c, kind, w - 38, h - 26, 36);
    suit(c, kind, w / 2, h / 2, 120);
    c.strokeStyle = "rgba(42,32,54,0.15)";
    c.lineWidth = 6;
    c.strokeRect(3, 3, w - 6, h - 6);
  });
}

function cardBack() {
  return canvasTexture(256, 360, (c, w, h) => {
    c.fillStyle = "#fbf6ea";
    c.fillRect(0, 0, w, h);
    c.fillStyle = "#d4453b";
    c.fillRect(14, 14, w - 28, h - 28);
    c.strokeStyle = "rgba(255,240,220,0.5)";
    c.lineWidth = 3;
    for (let i = -h; i < w + h; i += 22) {
      c.beginPath();
      c.moveTo(i, 14);
      c.lineTo(i + h, h);
      c.stroke();
      c.beginPath();
      c.moveTo(i + h, 14);
      c.lineTo(i, h);
      c.stroke();
    }
    c.fillStyle = "#2a2036";
    c.beginPath();
    c.arc(w / 2, h / 2, 44, 0, TAU);
    c.fill();
    c.strokeStyle = "#f5efe0";
    c.lineWidth = 9;
    c.beginPath();
    c.arc(w / 2, h / 2, 24, 0.5, TAU - 0.3);
    c.stroke();
    c.fillStyle = "#f5efe0";
    c.beginPath();
    c.moveTo(w / 2 + 30, h / 2 - 22);
    c.lineTo(w / 2 + 34, h / 2 + 4);
    c.lineTo(w / 2 + 10, h / 2 - 6);
    c.fill();
  });
}

// ---------------------------------------------------------------- Nutshell Ninja: a ninja squirrel figure
function squirrel() {
  const model = group(null);
  const furC = "#cf6a2b",
    furDark = "#a24c1c",
    cream = "#f7dcae",
    band = "#d8322b",
    twig = "#7a4f2c";
  // turned wooden plinth
  const plinth = group(model);
  P(
    plinth,
    G.lathe(
      "sqplinth",
      [
        [0, 0],
        [0.44, 0],
        [0.46, 0.03],
        [0.45, 0.07],
        [0.41, 0.1],
        [0, 0.1],
      ],
      40,
    ),
    "#b98552",
  );
  bake(plinth, FINISH.wood);

  const fig = group(model, [0, 0.1, 0], [0, 0, 0], 1.22);
  const st = group(fig);
  // a slim seated body, leaning forward, with big hind haunches
  P(
    st,
    G.sphere(0.2, 28, 20),
    furC,
    [0, 0.34, 0.0],
    [0.2, 0, 0],
    [0.82, 1.38, 0.8],
  );
  P(
    st,
    G.sphere(0.15, 24, 16),
    cream,
    [0, 0.34, 0.085],
    [0.2, 0, 0],
    [0.7, 1.2, 0.6],
  );
  for (const s of [-1, 1]) {
    P(
      st,
      G.sphere(0.14, 20, 14),
      furC,
      [s * 0.13, 0.15, -0.02],
      [0, 0, 0],
      [0.7, 0.9, 1.25],
    );
    P(
      st,
      G.sphere(0.075, 14, 10),
      furDark,
      [s * 0.13, 0.04, 0.16],
      [0, 0, 0],
      [0.8, 0.45, 1.7],
    );
  }
  // head: small, with a slim pointed snout
  P(
    st,
    G.sphere(0.155, 28, 20),
    furC,
    [0, 0.69, 0.07],
    [0, 0, 0],
    [0.95, 0.92, 1.0],
  );
  P(
    st,
    G.cone(0.085, 0.2, 20),
    furC,
    [0, 0.665, 0.24],
    [Math.PI / 2 - 0.12, 0, 0],
    [1, 1, 0.8],
  );
  P(
    st,
    G.sphere(0.07, 18, 12),
    cream,
    [0, 0.62, 0.2],
    [-0.15, 0, 0],
    [0.9, 0.55, 1.2],
  );
  P(st, G.sphere(0.024, 12, 8), "#2a1a14", [0, 0.676, 0.34]);
  for (const s of [-1, 1]) {
    // tall pointed ears with dark tufts
    const ear = group(st, [s * 0.085, 0.79, 0.02], [-0.1, 0, -s * 0.3]);
    P(
      ear,
      G.cone(0.058, 0.16, 16),
      furC,
      [0, 0.07, 0],
      [0, 0, 0],
      [1, 1, 0.55],
    );
    P(
      ear,
      G.cone(0.035, 0.1, 12),
      "#f2b27e",
      [0, 0.055, 0.018],
      [0, 0, 0],
      [1, 1, 0.4],
    );
    P(
      ear,
      G.cone(0.032, 0.15, 10),
      "#5a2a12",
      [0, 0.17, 0],
      [0, 0, s * 0.08],
      [1, 1, 0.7],
    );
    P(
      ear,
      G.cone(0.02, 0.1, 8),
      "#5a2a12",
      [s * 0.012, 0.16, -0.004],
      [0, 0, s * 0.42],
    );
    // eyes sit on the sides of the head, like a squirrel's
    P(
      st,
      G.sphere(0.038, 14, 10),
      new THREE.MeshPhysicalMaterial({
        color: "#140c0a",
        roughness: 0.1,
        clearcoat: 1,
      }),
      [s * 0.105, 0.715, 0.15],
    );
    P(
      st,
      G.sphere(0.011, 8, 6),
      new THREE.MeshBasicMaterial({ color: "#ffffff" }),
      [s * 0.115, 0.73, 0.18],
    );
  }
  // red headband with two trailing tails
  P(
    st,
    G.torus(0.147, 0.022, 10, 48),
    band,
    [0, 0.735, 0.07],
    [Math.PI / 2 - 0.12, 0, 0],
    [1, 1, 1.05],
  );
  P(st, G.sphere(0.035, 12, 10), band, [0, 0.77, -0.08]);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3(
      [
        [0, 0.77, -0.09],
        [s * 0.06, 0.74, -0.2],
        [s * 0.14, 0.66, -0.27],
        [s * 0.2, 0.6, -0.36],
      ].map((p) => new THREE.Vector3(...p)),
    );
    P(
      st,
      sweepGeometry(c, (t) => 0.026 * (1 - t * 0.3), 24, 8, [1, 0.3]),
      band,
    );
  }
  // left arm raised in guard, right arm holding the twig katana up and ready
  const armL = new THREE.CatmullRomCurve3(
    [
      [-0.12, 0.5, 0.06],
      [-0.16, 0.43, 0.15],
      [-0.1, 0.46, 0.24],
    ].map((p) => new THREE.Vector3(...p)),
  );
  P(
    st,
    sweepGeometry(armL, (t) => 0.045 - t * 0.012, 16, 10),
    furC,
  );
  P(st, G.sphere(0.04, 12, 10), furDark, [-0.09, 0.47, 0.25]);
  const armR = new THREE.CatmullRomCurve3(
    [
      [0.12, 0.5, 0.06],
      [0.2, 0.47, 0.14],
      [0.2, 0.52, 0.23],
    ].map((p) => new THREE.Vector3(...p)),
  );
  P(
    st,
    sweepGeometry(armR, (t) => 0.045 - t * 0.012, 16, 10),
    furC,
  );
  bake(st, FINISH.vinyl);
  // the twig katana: a crooked brown blade, a leaf guard and a wrapped grip, in the right paw
  const sword = group(fig, [0.2, 0.53, 0.24], [0.35, 0, -0.55]);
  const sw = group(sword);
  P(sw, G.cyl(0.02, 0.022, 0.16, 8), "#3a2a20", [0, -0.03, 0]);
  for (let i = 0; i < 4; i++)
    P(
      sw,
      G.torus(0.022, 0.006, 6, 12),
      "#e8d9b8",
      [0, -0.09 + i * 0.035, 0],
      [Math.PI / 2, 0, 0],
    );
  P(
    sw,
    G.cyl(0.07, 0.07, 0.016, 16),
    "#4f8a2c",
    [0, 0.06, 0],
    [0, 0, 0],
    [1, 1, 0.65],
  );
  const blade = new THREE.CatmullRomCurve3(
    [
      [0, 0.06, 0],
      [0.01, 0.25, 0.005],
      [-0.008, 0.42, 0.01],
      [0.012, 0.58, 0.02],
      [0.03, 0.7, 0.035],
    ].map((p) => new THREE.Vector3(...p)),
  );
  P(
    sw,
    sweepGeometry(blade, (t) => 0.019 * (1 - t * 0.65), 32, 8),
    twig,
  );
  P(
    sw,
    G.sphere(0.03, 10, 8),
    "#7fbf4a",
    [0.03, 0.36, 0.0],
    [0, 0, 0.9],
    [1.4, 0.35, 0.7],
  );
  P(fig, G.sphere(0.045, 12, 10), furDark, [0.2, 0.53, 0.25]);
  bake(sw, FINISH.wood);

  // the big bushy tail: an S-curve plume taller than the body, swept out to the side so it reads from the front
  const tail = group(fig, [-0.06, 0.12, -0.12]);
  const tc = new THREE.CatmullRomCurve3(
    [
      [0, 0, 0],
      [-0.16, 0.04, -0.06],
      [-0.34, 0.22, -0.1],
      [-0.42, 0.5, -0.1],
      [-0.36, 0.82, -0.08],
      [-0.18, 1.02, -0.06],
      [0.02, 1.06, -0.04],
      [0.13, 0.96, -0.02],
    ].map((p) => new THREE.Vector3(...p)),
  );
  const tr = (t) =>
    0.045 +
    Math.pow(Math.sin(Math.min(1, t * 1.08) * Math.PI), 0.7) * 0.17 +
    t * 0.03;
  const furBump = (() => {
    const cv = document.createElement("canvas");
    cv.width = 256;
    cv.height = 64;
    const c = cv.getContext("2d");
    c.fillStyle = "#808080";
    c.fillRect(0, 0, 256, 64);
    const r = seeded("fur");
    for (let i = 0; i < 900; i++) {
      const v = 90 + r() * 120;
      c.strokeStyle = `rgb(${v},${v},${v})`;
      c.lineWidth = 1 + r() * 1.5;
      const x = r() * 256,
        y = r() * 64;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 10 + r() * 16, y + (r() - 0.5) * 3);
      c.stroke();
    }
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 2);
    return t;
  })();
  const tailMat = new THREE.MeshPhysicalMaterial({
    color: "#d4712f",
    roughness: 0.75,
    bumpMap: furBump,
    bumpScale: 3,
    sheen: 1,
    sheenRoughness: 0.4,
    sheenColor: new THREE.Color("#ffc58a"),
  });
  const tailMesh = P(tail, sweepGeometry(tc, tr, 96, 24, [1, 0.72]), tailMat);
  const tip = tc.getPointAt(0.97);
  P(
    tail,
    G.sphere(0.075, 16, 12),
    new THREE.MeshPhysicalMaterial({
      color: "#f6d2a0",
      roughness: 0.8,
      sheen: 1,
      sheenColor: new THREE.Color("#fff0d0"),
    }),
    [tip.x, tip.y, tip.z],
    [0, 0, 0],
    [1.1, 0.9, 0.8],
  );
  void tailMesh;

  return {
    model,
    r: 0.56,
    mass: 1,
    update({ t, hover, docked, reduced }) {
      const wag = reduced
        ? 0
        : Math.sin(t * (3 + hover * 7)) *
          (0.05 + hover * 0.14 + (docked ? 0.08 : 0));
      tail.rotation.z = wag;
      tail.rotation.x = reduced ? 0 : Math.sin(t * 1.7) * 0.04;
      sword.rotation.z = -0.55 + (reduced ? 0 : hover * Math.sin(t * 9) * 0.12);
    },
  };
}

// ---------------------------------------------------------------- Loopback Pinball: palm-size toy
function pinball() {
  const model = group(null);
  const W = 0.98,
    D = 1.32;
  const stat = group(model);
  P(stat, G.rbox(W, 0.2, D, 0.08), "#1a1f4a", [0, 0.1, 0]);
  P(stat, G.rbox(0.09, 0.1, D + 0.02, 0.04), "#ff3dbb", [
    -W / 2 + 0.035,
    0.23,
    0,
  ]);
  P(stat, G.rbox(0.09, 0.1, D + 0.02, 0.04), "#ff3dbb", [
    W / 2 - 0.035,
    0.23,
    0,
  ]);
  P(stat, G.rbox(W + 0.02, 0.1, 0.09, 0.04), "#ff3dbb", [
    0,
    0.23,
    -D / 2 + 0.035,
  ]);
  P(stat, G.rbox(W + 0.02, 0.1, 0.09, 0.04), "#ff3dbb", [
    0,
    0.23,
    D / 2 - 0.035,
  ]);
  // inner rails
  P(stat, G.rbox(0.05, 0.08, D - 0.12, 0.02), "#ff76d0", [
    -W / 2 + 0.07,
    0.23,
    0,
  ]);
  P(stat, G.rbox(0.05, 0.08, D - 0.12, 0.02), "#ff76d0", [
    W / 2 - 0.07,
    0.23,
    0,
  ]);
  P(stat, G.rbox(W - 0.1, 0.08, 0.05, 0.02), "#ff76d0", [
    0,
    0.23,
    -D / 2 + 0.07,
  ]);
  P(stat, G.rbox(W - 0.1, 0.08, 0.05, 0.02), "#ff76d0", [
    0,
    0.23,
    D / 2 - 0.07,
  ]);
  // flippers and plunger
  P(
    stat,
    G.rbox(0.2, 0.04, 0.05, 0.02),
    "#ffd23d",
    [-0.14, 0.235, 0.42],
    [0, -0.45, 0],
  );
  P(
    stat,
    G.rbox(0.2, 0.04, 0.05, 0.02),
    "#ffd23d",
    [0.14, 0.235, 0.42],
    [0, 0.45, 0],
  );
  P(
    stat,
    G.cyl(0.04, 0.04, 0.16, 12),
    "#d8dde8",
    [W / 2 - 0.18, 0.12, D / 2 + 0.06],
    [Math.PI / 2, 0, 0],
  );
  P(stat, G.sphere(0.06, 14, 10), "#ff3dbb", [
    W / 2 - 0.18,
    0.12,
    D / 2 + 0.15,
  ]);
  for (const s of [-1, 1])
    P(stat, G.cyl(0.07, 0.08, 0.04, 16), "#0b0f2a", [
      s * (W / 2 - 0.12),
      0.02,
      s * 0 + 0.5,
    ]);
  bake(stat, FINISH.plastic);

  const field = canvasTexture(256, 340, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#16206a");
    g.addColorStop(1, "#0b0f2a");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const r = seeded(7);
    for (let i = 0; i < 40; i++) {
      c.fillStyle = `rgba(255,255,255,${0.2 + r() * 0.5})`;
      c.fillRect(r() * w, r() * h, 2, 2);
    }
    c.strokeStyle = "#38e1ff";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.beginPath();
    c.arc(w / 2, 90, 80, Math.PI * 1.05, Math.PI * 1.95);
    c.stroke();
    c.beginPath();
    c.moveTo(30, 230);
    c.lineTo(90, 290);
    c.moveTo(w - 30, 230);
    c.lineTo(w - 90, 290);
    c.stroke();
    c.strokeStyle = "#ff3dbb";
    c.lineWidth = 3;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(w / 2, 175, 14 + i * 12, 0, TAU);
      c.stroke();
    }
    c.fillStyle = "#ffd23d";
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.arc(60 + i * 34, 240 - Math.abs(i - 2) * 8, 5, 0, TAU);
      c.fill();
    }
  });
  const fieldMesh = P(
    model,
    G.plane(W - 0.14, D - 0.14),
    new THREE.MeshStandardMaterial({
      map: field,
      roughness: 0.5,
      emissive: "#ffffff",
      emissiveMap: field,
      emissiveIntensity: 0.55,
    }),
    [0, 0.205, 0],
    [-Math.PI / 2, 0, 0],
  );
  fieldMesh.castShadow = false;

  const bumperMats = [
    glowMat("#38e1ff", 0.6),
    glowMat("#ff3dbb", 0.6),
    glowMat("#38e1ff", 0.6),
  ];
  const bumpers = [
    [-0.2, -0.22],
    [0.2, -0.22],
    [0, -0.42],
  ];
  bumpers.forEach(([x, z], i) => {
    P(model, G.cyl(0.075, 0.085, 0.07, 18), "#f4f0ff", [x, 0.24, z]);
    P(model, G.cyl(0.065, 0.065, 0.02, 18), bumperMats[i], [x, 0.285, z]);
  });

  const ball = P(
    model,
    G.sphere(0.055, 20, 14),
    new THREE.MeshStandardMaterial({
      color: "#e8ecf4",
      metalness: 0.9,
      roughness: 0.18,
    }),
    [0.1, 0.26, 0.1],
  );
  const glass = P(
    model,
    G.plane(W - 0.1, D - 0.1),
    new THREE.MeshPhysicalMaterial({
      color: "#cfefff",
      transparent: true,
      opacity: 0.16,
      roughness: 0.24,
      specularIntensity: 0.45,
      clearcoat: 0.5,
      clearcoatRoughness: 0.32,
      depthWrite: false,
    }),
    [0, 0.32, 0],
    [-Math.PI / 2, 0, 0],
  );
  glass.castShadow = false;

  const bs = { x: 0.1, z: 0.1, vx: 0.4, vz: -0.3 };
  const lim = { x: W / 2 - 0.16, z: D / 2 - 0.16 };
  let pvx = 0,
    pvz = 0;
  const flash = [0, 0, 0];
  return {
    model,
    r: 0.72,
    mass: 1.3,
    update({ dt, body, hover, docked, reduced, sound }) {
      // ball inertia: the toy's acceleration in its own frame pushes the ball the other way
      const ax = (body.vx - pvx) / Math.max(dt, 1e-3),
        az = (body.vz - pvz) / Math.max(dt, 1e-3);
      pvx = body.vx;
      pvz = body.vz;
      const c = Math.cos(body.yaw),
        s = Math.sin(body.yaw);
      const lax = c * ax - s * az,
        laz = s * ax + c * az;
      let gx = -lax * 0.08 + Math.sin(body.tz) * -9,
        gz = -laz * 0.08 + Math.sin(body.tx) * 9 + 0.5;
      if (docked && !reduced) {
        gx += Math.sin(performance.now() / 700) * 1.6;
        gz += Math.cos(performance.now() / 530) * 1.4;
      }
      if (hover > 0.5 && !reduced) gz -= 1.2;
      bs.vx += gx * dt;
      bs.vz += gz * dt;
      bs.vx *= Math.exp(-0.5 * dt);
      bs.vz *= Math.exp(-0.5 * dt);
      bs.x += bs.vx * dt;
      bs.z += bs.vz * dt;
      let hit = 0;
      if (Math.abs(bs.x) > lim.x) {
        hit = Math.max(hit, Math.abs(bs.vx));
        bs.x = Math.sign(bs.x) * lim.x;
        bs.vx *= -0.6;
      }
      if (Math.abs(bs.z) > lim.z) {
        hit = Math.max(hit, Math.abs(bs.vz));
        bs.z = Math.sign(bs.z) * lim.z;
        bs.vz *= -0.6;
      }
      bumpers.forEach(([x, z], i) => {
        const dx = bs.x - x,
          dz = bs.z - z,
          d = Math.hypot(dx, dz);
        if (d < 0.13 && d > 1e-4) {
          const nx = dx / d,
            nz = dz / d,
            vn = bs.vx * nx + bs.vz * nz;
          bs.x = x + nx * 0.13;
          bs.z = z + nz * 0.13;
          if (vn < 0) {
            bs.vx -= 1.9 * vn * nx;
            bs.vz -= 1.9 * vn * nz;
            bs.vx += nx * 0.4;
            bs.vz += nz * 0.4;
            hit = Math.max(hit, -vn);
            flash[i] = 1;
          }
        }
      });
      if (hit > 0.35) sound?.rattle(Math.min(1, hit / 3));
      ball.position.set(bs.x, 0.26, bs.z);
      ball.rotation.x += (bs.vz * dt) / 0.055;
      ball.rotation.z -= (bs.vx * dt) / 0.055;
      bumperMats.forEach((m, i) => {
        flash[i] = Math.max(0, flash[i] - dt * 4);
        m.emissiveIntensity = 0.6 + flash[i] * 2.4 + (docked ? 0.6 : 0);
      });
    },
  };
}

// ---------------------------------------------------------------- Loopback Chess: a turned knight on a mini board
const KNIGHT_PTS = [
  [-0.16, 0],
  [0.14, 0],
  [0.175, 0.08],
  [0.16, 0.17],
  [0.115, 0.25],
  [0.13, 0.3],
  [0.21, 0.33],
  [0.3, 0.355],
  [0.35, 0.385],
  [0.33, 0.412],
  [0.355, 0.44],
  [0.345, 0.48],
  [0.28, 0.535],
  [0.19, 0.6],
  [0.13, 0.66],
  [0.115, 0.74],
  [0.085, 0.815],
  [0.04, 0.74],
  [-0.02, 0.71],
  [-0.1, 0.645],
  [-0.17, 0.53],
  [-0.21, 0.37],
  [-0.215, 0.2],
  [-0.185, 0.08],
];
function knightShape() {
  const shape = new THREE.Shape();
  shape.moveTo(KNIGHT_PTS[0][0], KNIGHT_PTS[0][1]);
  shape.splineThru(
    KNIGHT_PTS.slice(1).map(([x, y]) => new THREE.Vector2(x, y)),
  );
  shape.lineTo(KNIGHT_PTS[0][0], KNIGHT_PTS[0][1]);
  return shape;
}
function knightGeometry() {
  // the classic carved profile, extruded with rounded edges: x is the thickness, z is forward
  // (the muzzle), y is up
  const g = softExtrude(knightShape(), 0.12, 0.045, 5);
  g.rotateY(-Math.PI / 2);
  return smoothNormals(g);
}

function chess() {
  const model = group(null);
  const board = group(model);
  P(board, G.rbox(1.14, 0.12, 1.14, 0.04), "#4a2c1d", [0, 0.06, 0]);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      P(
        board,
        G.box(0.245, 0.016, 0.245),
        (i + j) % 2 ? "#5b3424" : "#e6caa0",
        [-0.375 + i * 0.25, 0.124, -0.375 + j * 0.25],
      );
    }
  bake(board, FINISH.lacquer);

  const ivory = "#e0d3b8";
  const knight = group(model, [0.12, 0.132, 0.08]);
  const k = group(knight);
  P(
    k,
    G.lathe(
      "knightbase",
      [
        [0, 0],
        [0.24, 0],
        [0.25, 0.025],
        [0.235, 0.05],
        [0.2, 0.065],
        [0.205, 0.09],
        [0.17, 0.11],
        [0.14, 0.15],
        [0.13, 0.19],
        [0.155, 0.205],
        [0.16, 0.225],
        [0.13, 0.24],
        [0, 0.24],
      ],
      48,
    ),
    ivory,
  );
  P(k, G.torus(0.155, 0.018, 10, 40), ivory, [0, 0.21, 0], [Math.PI / 2, 0, 0]);
  P(
    k,
    knightGeometry(),
    ivory,
    [0, 0.225, -0.01],
    [0, 0, 0],
    [0.92, 0.92, 0.92],
  );
  // mane: carved ridges following the back of the neck
  const back = knightShape()
    .getSpacedPoints(120)
    .filter((q) => q.x < -0.04 && q.y > 0.14 && q.y < 0.68);
  for (let i = 0; i < back.length - 1; i += 8) {
    const q = back[i],
      q2 = back[Math.min(back.length - 1, i + 3)];
    // outward normal of the back edge, so each ridge sits half-buried along it
    const tx = q2.x - q.x,
      ty = q2.y - q.y,
      l = Math.hypot(tx, ty) || 1;
    const nx = ty / l,
      ny = -tx / l;
    const sgn = nx < 0 ? 1 : -1;
    P(
      k,
      G.capsule(0.026, 0.1, 8),
      "#e4d7bc",
      [
        0,
        0.225 + (q.y + ny * sgn * 0.045) * 0.92,
        (q.x + nx * sgn * 0.045) * 0.92 - 0.01,
      ],
      [0, 0, Math.PI / 2],
    );
  }
  // carved cheeks
  for (const s of [-1, 1])
    P(
      k,
      G.sphere(0.1, 20, 14),
      ivory,
      [s * 0.082, 0.225 + 0.47 * 0.92, 0.13 * 0.92],
      [0.5, 0, 0],
      [0.35, 0.9, 1.15],
    );
  bake(k, FINISH.lacquer);
  // carved eye and nostril
  for (const s of [-1, 1]) {
    P(
      knight,
      G.sphere(0.024, 10, 8),
      "#4a3628",
      [s * 0.1, 0.225 + 0.56 * 0.92, 0.17 * 0.92 - 0.01],
      [0, 0, 0],
      [0.45, 1, 1.5],
    );
    P(knight, G.sphere(0.014, 8, 6), "#4a3628", [
      s * 0.09,
      0.225 + 0.455 * 0.92,
      0.33 * 0.92 - 0.01,
    ]);
  }

  const pawn = group(model, [-0.3, 0.132, -0.3]);
  P(
    pawn,
    G.lathe(
      "pawn",
      [
        [0, 0],
        [0.13, 0],
        [0.135, 0.02],
        [0.12, 0.04],
        [0.095, 0.055],
        [0.1, 0.07],
        [0.07, 0.09],
        [0.055, 0.19],
        [0.085, 0.205],
        [0.085, 0.22],
        [0.05, 0.23],
        [0, 0.23],
      ],
      32,
    ),
    "#1c1420",
  );
  P(pawn, G.sphere(0.07, 20, 14), "#1c1420", [0, 0.29, 0]);
  bake(pawn, FINISH.lacquer);

  let hop = 0,
    hopV = 0,
    prevHover = 0;
  return {
    model,
    r: 0.66,
    mass: 1.2,
    update({ dt, hover, docked, reduced }) {
      if (!reduced && hover > 0.6 && prevHover <= 0.6) hopV = 2.4;
      prevHover = hover;
      hopV -= 14 * dt;
      hop += hopV * dt;
      if (hop < 0) {
        hop = 0;
        hopV = 0;
      }
      knight.position.y = 0.132 + hop;
      knight.rotation.y = damp(knight.rotation.y, docked ? 1.0 : 1.15, 4, dt);
    },
  };
}

// ---------------------------------------------------------------- Solitaire: a deck that fans out
function cards() {
  const model = group(null);
  const CW = 0.6,
    CD = 0.86;
  const back = cardBack();
  const deck = group(model);
  P(deck, G.rbox(CW, 0.2, CD, 0.04), "#ddd3bf", [0, 0.1, 0]);
  for (let i = 1; i < 6; i++)
    P(deck, G.box(CW + 0.004, 0.004, CD + 0.004), "#d9cfb8", [0, i * 0.033, 0]);
  bake(deck, FINISH.matte);
  const top = P(
    model,
    G.plane(CW - 0.04, CD - 0.04),
    new THREE.MeshStandardMaterial({
      map: back,
      color: "#d6cec0",
      roughness: 0.7,
    }),
    [0, 0.202, 0],
    [-Math.PI / 2, 0, 0],
  );
  top.castShadow = false;

  const faces = [
    ["A", "spade"],
    ["K", "heart"],
    ["Q", "diamond"],
    ["J", "club"],
    ["10", "heart"],
  ];
  const pivot = group(model, [0, 0.205, CD * 0.38]);
  const fan = faces.map(([rank, kind], i) => {
    const holder = group(pivot);
    const c = group(holder, [0, 0.008 + i * 0.006, -CD * 0.38]);
    const body = P(c, G.rbox(CW, 0.008, CD, 0.003, 1), "#f7f1e2");
    body.castShadow = true;
    const face = P(
      c,
      G.plane(CW - 0.02, CD - 0.02),
      new THREE.MeshStandardMaterial({
        map: cardFace(rank, kind),
        color: "#ddd6ca",
        roughness: 0.65,
      }),
      [0, 0.0045, 0],
      [-Math.PI / 2, 0, 0],
    );
    face.castShadow = false;
    return holder;
  });

  let f = 0;
  return {
    model,
    r: 0.56,
    mass: 0.8,
    update({ dt, hover, docked, reduced, t }) {
      const want = Math.max(hover * 0.85, docked ? 1 : 0);
      f = reduced ? want : damp(f, want, 7, dt);
      fan.forEach((h, i) => {
        const k = i - 2;
        h.rotation.y =
          -k * 0.3 * f + (reduced ? 0 : Math.sin(t * 1.3 + i) * 0.01);
        h.position.y = f * i * 0.012;
        h.position.x = k * 0.02 * f;
      });
    },
  };
}

// ---------------------------------------------------------------- wheels for the kart and truck
function wheel(parent, pos, r, w, tire, hub, knobs = 0) {
  const g = group(parent, pos);
  const spin = group(g);
  P(spin, G.cyl(r, r, w, 28), tire, [0, 0, 0], [0, 0, Math.PI / 2]);
  P(
    spin,
    G.cyl(r * 0.55, r * 0.55, w + 0.02, 18),
    hub,
    [0, 0, 0],
    [0, 0, Math.PI / 2],
  );
  P(
    spin,
    G.cyl(r * 0.2, r * 0.2, w + 0.04, 10),
    "#3a3542",
    [0, 0, 0],
    [0, 0, Math.PI / 2],
  );
  for (let i = 0; i < knobs; i++) {
    const a = (i / knobs) * TAU;
    P(
      spin,
      G.rbox(w * 0.9, r * 0.2, r * 0.26, 0.015, 1),
      tire,
      [0, Math.cos(a) * r, Math.sin(a) * r],
      [a, 0, 0],
    );
  }
  bake(spin, FINISH.matte);
  return spin;
}

// ---------------------------------------------------------------- Scrapburn: scrappy toy kart
function kart() {
  const model = group(null);
  const orange = "#ff6a1a",
    yellow = "#ffd23d",
    dark = "#2b1d14",
    metal = "#8d8f99",
    rust = "#a64a22";
  const body = group(model);
  const stat = group(body);
  P(stat, G.rbox(0.66, 0.14, 1.12, 0.06), orange, [0, 0.21, 0]);
  P(stat, G.rbox(0.74, 0.12, 0.22, 0.06), yellow, [0, 0.2, 0.6]);
  P(stat, G.rbox(0.18, 0.16, 0.52, 0.06), orange, [0.39, 0.24, 0.02]);
  P(stat, G.rbox(0.18, 0.16, 0.52, 0.06), orange, [-0.39, 0.24, 0.02]);
  P(stat, G.rbox(0.36, 0.08, 0.32, 0.04), dark, [0, 0.31, -0.06]);
  P(stat, G.rbox(0.36, 0.3, 0.08, 0.04), dark, [0, 0.43, -0.22], [-0.25, 0, 0]);
  P(stat, G.cyl(0.02, 0.02, 0.26, 8), metal, [0, 0.38, 0.22], [0.9, 0, 0]);
  P(stat, G.torus(0.09, 0.022, 8, 24), dark, [0, 0.47, 0.13], [0.7, 0, 0]);
  P(stat, G.rbox(0.42, 0.22, 0.26, 0.05), metal, [0, 0.36, -0.44]);
  P(stat, G.rbox(0.3, 0.06, 0.2, 0.03), "#5d6068", [0, 0.49, -0.44]);
  for (const s of [-1, 1]) {
    P(
      stat,
      G.cyl(0.04, 0.05, 0.3, 10),
      "#6f727c",
      [s * 0.15, 0.58, -0.56],
      [-0.35, 0, 0],
    );
    P(
      stat,
      G.cyl(0.05, 0.05, 0.04, 10),
      "#2b2b30",
      [s * 0.15, 0.73, -0.61],
      [-0.35, 0, 0],
    );
  }
  // scrap patches with rivets
  P(
    stat,
    G.rbox(0.2, 0.02, 0.18, 0.01),
    rust,
    [0.12, 0.29, 0.38],
    [0.04, 0.3, 0],
  );
  P(
    stat,
    G.rbox(0.16, 0.02, 0.14, 0.01),
    metal,
    [-0.18, 0.29, 0.3],
    [-0.05, -0.4, 0],
  );
  P(stat, G.rbox(0.02, 0.12, 0.2, 0.01), rust, [0.49, 0.26, -0.1]);
  for (const [x, z] of [
    [0.05, 0.31],
    [0.2, 0.45],
    [-0.24, 0.24],
    [-0.12, 0.36],
  ])
    P(stat, G.sphere(0.018, 8, 6), "#e0e3ea", [x, 0.305, z]);
  // spoiler, slightly wonky
  P(
    stat,
    G.rbox(0.7, 0.03, 0.16, 0.012),
    yellow,
    [0, 0.66, -0.66],
    [0.15, 0, 0.06],
  );
  P(stat, G.cyl(0.015, 0.015, 0.2, 6), metal, [0.22, 0.56, -0.64]);
  P(stat, G.cyl(0.015, 0.015, 0.2, 6), metal, [-0.22, 0.56, -0.64]);
  P(
    stat,
    G.cyl(0.09, 0.09, 0.02, 20),
    "#fff4e2",
    [0, 0.26, 0.715],
    [Math.PI / 2, 0, 0],
  );
  bake(stat, FINISH.plastic);
  const num = group(body, [0, 0.26, 0.727]);
  P(num, G.rbox(0.03, 0.1, 0.01, 0.005, 1), dark, [0.01, 0, 0], [0, 0, -0.25]);
  P(num, G.rbox(0.08, 0.025, 0.01, 0.005, 1), dark, [-0.01, 0.045, 0]);
  const wheels = [
    wheel(model, [0.42, 0.15, 0.36], 0.15, 0.13, "#2e2a30", yellow),
    wheel(model, [-0.42, 0.15, 0.36], 0.15, 0.13, "#2e2a30", yellow),
    wheel(model, [0.44, 0.19, -0.38], 0.19, 0.17, "#2e2a30", yellow),
    wheel(model, [-0.44, 0.19, -0.38], 0.19, 0.17, "#2e2a30", yellow),
  ];
  const radii = [0.15, 0.15, 0.19, 0.19];
  return {
    model,
    r: 0.64,
    mass: 1.4,
    update({ dt, t, body: b, hover, docked, reduced }) {
      const fwd = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw);
      const idle = docked && !reduced ? 1.6 : 0;
      wheels.forEach((w, i) => {
        w.rotation.x += ((fwd + idle) / radii[i]) * dt;
      });
      body.position.y = reduced
        ? 0
        : Math.abs(Math.sin(t * 38)) * 0.008 * (hover + (docked ? 1 : 0));
    },
  };
}

// ---------------------------------------------------------------- Null Protocol: model ship on a stand
function ship() {
  const model = group(null);
  const stand = group(model);
  P(stand, G.cyl(0.34, 0.38, 0.07, 32), "#1c1e33", [0, 0.035, 0]);
  P(
    stand,
    G.cyl(0.03, 0.03, 0.62, 10),
    "#9aa3b8",
    [0, 0.38, -0.04],
    [0.12, 0, 0],
  );
  bake(stand, FINISH.plastic);
  const ring = P(
    model,
    G.torus(0.3, 0.018, 8, 40),
    glowMat("#7cf7ff", 1.2),
    [0, 0.072, 0],
    [Math.PI / 2, 0, 0],
  );
  ring.castShadow = false;

  const craft = group(model, [0, 0.74, 0]);
  const hull = group(craft);
  const white = "#e6ebf5",
    blue = "#1b2bff";
  P(
    hull,
    G.capsule(0.11, 0.56, 18),
    white,
    [0, 0, 0],
    [Math.PI / 2, 0, 0],
    [1, 1, 0.8],
  );
  P(
    hull,
    G.cone(0.11, 0.3, 18),
    white,
    [0, 0, 0.5],
    [Math.PI / 2, 0, 0],
    [1, 1, 0.8],
  );
  P(hull, G.rbox(0.16, 0.06, 0.3, 0.025), blue, [0, 0.08, -0.12]);
  const wing = new THREE.Shape();
  wing.moveTo(0, 0.18);
  wing.lineTo(0.52, -0.2);
  wing.lineTo(0.5, -0.3);
  wing.lineTo(0, -0.22);
  wing.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wing, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  const wr = P(hull, wingGeo, blue, [0.06, 0.01, 0]);
  const wl = P(hull, wingGeo, blue, [-0.06, -0.025, 0], [0, 0, Math.PI]);
  wr.scale.set(1, 1, 1);
  wl.scale.set(1, 1, 1);
  P(hull, G.rbox(0.03, 0.18, 0.2, 0.012), blue, [0, 0.16, -0.3], [-0.4, 0, 0]);
  for (const s of [-1, 1]) {
    P(hull, G.rbox(0.04, 0.04, 0.18, 0.015), "#ff3dbb", [
      s * 0.5,
      -0.02,
      -0.18,
    ]);
    P(
      hull,
      G.cyl(0.06, 0.07, 0.12, 16),
      "#4a5068",
      [s * 0.12, -0.02, -0.42],
      [Math.PI / 2, 0, 0],
    );
  }
  bake(hull, FINISH.plastic);
  P(
    craft,
    G.sphere(0.085, 20, 14),
    new THREE.MeshPhysicalMaterial({
      color: "#58d8ff",
      emissive: "#1a9cc4",
      emissiveIntensity: 0.5,
      roughness: 0.08,
      clearcoat: 1,
    }),
    [0, 0.08, 0.16],
    [0, 0, 0],
    [1, 0.75, 1.7],
  );
  const engineMat = glowMat("#7cf7ff", 2.2);
  const flames = [];
  for (const s of [-1, 1]) {
    P(
      craft,
      G.cyl(0.045, 0.045, 0.02, 16),
      engineMat,
      [s * 0.12, -0.02, -0.485],
      [Math.PI / 2, 0, 0],
    );
    const gl = glowSprite("#7cf7ff", 0.34, 0.75);
    gl.position.set(s * 0.12, -0.02, -0.55);
    craft.add(gl);
    flames.push(gl);
  }
  craft.rotation.set(-0.18, 0.55, 0.1);

  return {
    model,
    r: 0.52,
    mass: 0.9,
    update({ t, hover, docked, reduced, dt }) {
      const lift = reduced ? 0 : Math.sin(t * 1.8) * 0.03 + hover * 0.06;
      craft.position.y = 0.74 + lift;
      craft.rotation.z = reduced ? 0.1 : 0.1 + Math.sin(t * 1.3) * 0.06;
      const boost = hover * 0.6 + (docked ? 0.8 : 0);
      flames.forEach((f, i) => {
        f.material.opacity =
          0.55 + boost * 0.4 + (reduced ? 0 : Math.sin(t * 30 + i * 2) * 0.08);
        f.scale.setScalar(0.3 + boost * 0.22);
      });
      engineMat.emissiveIntensity = 2 + boost;
      void dt;
    },
  };
}

// ---------------------------------------------------------------- Roots of Iron: seed packet, sprout and an iron trowel
function roots() {
  const model = group(null);
  const packetTex = canvasTexture(384, 528, (c, w, h) => {
    c.fillStyle = "#ecd8a6";
    c.fillRect(0, 0, w, h);
    const r = seeded(3);
    for (let i = 0; i < 700; i++) {
      c.fillStyle = `rgba(120,80,40,${r() * 0.08})`;
      c.fillRect(r() * w, r() * h, 2, 2);
    }
    // a painted valley: sky, hills, a field, a big sprout
    const sky = c.createLinearGradient(0, 96, 0, 330);
    sky.addColorStop(0, "#f6d08a");
    sky.addColorStop(1, "#f2a65e");
    c.fillStyle = sky;
    c.fillRect(24, 100, w - 48, 300);
    c.fillStyle = "#fff2c2";
    c.beginPath();
    c.arc(w * 0.7, 170, 34, 0, TAU);
    c.fill();
    c.fillStyle = "#7da246";
    c.beginPath();
    c.moveTo(24, 300);
    c.quadraticCurveTo(140, 230, 230, 280);
    c.quadraticCurveTo(300, 250, w - 24, 270);
    c.lineTo(w - 24, 400);
    c.lineTo(24, 400);
    c.fill();
    c.fillStyle = "#5e3c22";
    c.fillRect(24, 330, w - 48, 70);
    c.strokeStyle = "#47301b";
    c.lineWidth = 4;
    for (let i = 0; i < 5; i++) {
      c.beginPath();
      c.moveTo(24, 342 + i * 13);
      c.lineTo(w - 24, 342 + i * 13);
      c.stroke();
    }
    c.strokeStyle = "#3f7a24";
    c.lineWidth = 12;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(w / 2, 360);
    c.quadraticCurveTo(w / 2 - 10, 280, w / 2 + 4, 210);
    c.stroke();
    c.fillStyle = "#9fd257";
    c.beginPath();
    c.ellipse(w / 2 - 52, 236, 58, 24, -0.5, 0, TAU);
    c.fill();
    c.beginPath();
    c.ellipse(w / 2 + 52, 212, 60, 26, 0.45, 0, TAU);
    c.fill();
    c.strokeStyle = "#5c9a32";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(w / 2 - 96, 256);
    c.lineTo(w / 2 - 8, 220);
    c.moveTo(w / 2 + 100, 186);
    c.lineTo(w / 2 + 8, 216);
    c.stroke();
    c.strokeStyle = "#3b2a1c";
    c.lineWidth = 5;
    c.strokeRect(24, 100, w - 48, 300);
    // header band
    c.fillStyle = "#4f7d2a";
    c.fillRect(0, 0, w, 86);
    c.fillStyle = "#3b2a1c";
    c.fillRect(0, 86, w, 6);
    handwrite(c, "Ashbrook", {
      x: w / 2,
      y: 62,
      size: 56,
      align: "center",
      color: "#f4e8c8",
      seed: "ash",
      maxWidth: w - 40,
    });
    handwrite(c, "Heirloom seeds", {
      x: w / 2,
      y: 452,
      size: 40,
      align: "center",
      color: "#3b2a1c",
      seed: "heir",
      maxWidth: w - 40,
    });
    c.fillStyle = "#3b2a1c";
    c.fillRect(48, 478, w - 96, 4);
    c.fillRect(48, 494, w - 150, 4);
  });
  packetTex.anisotropy = 8;
  const packet = group(model, [-0.24, 0.0, -0.14], [-0.22, 0.22, 0]);
  const pk = group(packet);
  P(pk, G.rbox(0.74, 1.02, 0.08, 0.035), "#e0c995", [0, 0.51, 0]);
  P(pk, G.box(0.74, 0.06, 0.085), "#c7ae78", [0, 1.0, 0]);
  bake(pk, FINISH.matte);
  const face = P(
    packet,
    G.plane(0.7, 0.96),
    new THREE.MeshStandardMaterial({
      map: packetTex,
      roughness: 0.92,
      bumpMap: paperBump(),
      bumpScale: 0.6,
    }),
    [0, 0.5, 0.043],
  );
  face.castShadow = false;

  const pot = group(model, [0.3, 0, 0.18]);
  const terra = "#c2703e";
  const ps = group(pot);
  P(
    ps,
    G.lathe(
      "rootpot",
      [
        [0, 0],
        [0.2, 0],
        [0.25, 0.32],
        [0.29, 0.33],
        [0.3, 0.42],
        [0.26, 0.43],
        [0.25, 0.4],
        [0, 0.4],
      ],
      40,
    ),
    terra,
  );
  P(ps, G.cyl(0.245, 0.245, 0.02, 32), "#3b2a1c", [0, 0.4, 0]);
  for (let i = 0; i < 9; i++)
    P(ps, G.sphere(0.026, 8, 6), "#2b1d12", [
      Math.cos(i * 1.7) * 0.15,
      0.41,
      Math.sin(i * 1.7) * 0.15,
    ]);
  bake(ps, FINISH.matte);
  const sprout = group(pot, [0, 0.4, 0]);
  const leaves = [];
  const stemC = new THREE.CatmullRomCurve3(
    [
      [0, 0, 0],
      [0.02, 0.18, 0],
      [-0.02, 0.36, 0.01],
      [0.01, 0.5, 0],
    ].map((p) => new THREE.Vector3(...p)),
  );
  P(
    sprout,
    sweepGeometry(stemC, (t) => 0.026 - t * 0.012, 24, 8),
    "#5c9a32",
  );
  for (const [y, a, sz, col] of [
    [0.2, 0.2, 0.12, "#7fb646"],
    [0.3, 2.6, 0.13, "#8bbf4a"],
    [0.42, 1.2, 0.15, "#9fd257"],
    [0.5, 4.0, 0.12, "#b6e06a"],
  ]) {
    const l = group(sprout, [0, y, 0], [0, a, 0]);
    P(
      l,
      G.sphere(sz, 16, 10),
      col,
      [sz * 0.95, 0.03, 0],
      [0, 0, 0.45],
      [1, 0.22, 0.55],
    );
    leaves.push(l);
  }
  // an iron trowel leaning against the pot
  const trowel = group(model, [0.14, 0.03, 0.46], [0, -0.9, 0]);
  const tw = group(trowel);
  P(
    tw,
    G.capsule(0.035, 0.24, 10),
    "#8a5a32",
    [0, 0, -0.2],
    [Math.PI / 2, 0, 0],
  );
  P(
    tw,
    G.cyl(0.012, 0.012, 0.1, 8),
    "#55575e",
    [0, 0, -0.02],
    [Math.PI / 2, 0, 0],
  );
  bake(tw, FINISH.wood);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.08, 0);
  bladeShape.quadraticCurveTo(-0.1, 0.16, 0, 0.26);
  bladeShape.quadraticCurveTo(0.1, 0.16, 0.08, 0);
  bladeShape.lineTo(-0.08, 0);
  const bladeGeo = softExtrude(bladeShape, 0.008, 0.006, 2);
  bladeGeo.rotateX(Math.PI / 2);
  P(
    trowel,
    bladeGeo,
    new THREE.MeshPhysicalMaterial({
      color: "#6c707a",
      metalness: 0.9,
      roughness: 0.45,
    }),
    [0, 0, 0.03],
  );
  // a few spilled seeds
  const seeds = group(model);
  [
    [-0.62, 0.3],
    [-0.5, 0.44],
    [-0.34, 0.5],
    [-0.08, 0.56],
    [0.5, 0.52],
  ].forEach(([x, z], i) =>
    P(
      seeds,
      G.sphere(0.03, 8, 6),
      "#6e4a2a",
      [x, 0.018, z],
      [0, i, 0],
      [1, 0.6, 1.5],
    ),
  );
  bake(seeds, FINISH.matte);

  let grow = 1;
  return {
    model,
    r: 0.74,
    mass: 0.9,
    update({ t, dt, hover, docked, reduced }) {
      grow = damp(grow, docked ? 1.35 : 1 + hover * 0.12, 3, dt);
      sprout.scale.setScalar(grow);
      const sway = reduced
        ? 0
        : Math.sin(t * 2.2) * 0.08 + Math.sin(t * 5.1) * 0.03 * hover;
      sprout.rotation.z = sway * 0.5;
      leaves.forEach((l, i) => {
        l.rotation.z = sway * (i % 2 ? -0.8 : 1);
      });
    },
  };
}

// ---------------------------------------------------------------- Duskfall: an acrylic sunset frame with falling blocks inside
function sunsetTexture() {
  // painted at low resolution, then scaled up with crisp pixels
  const lw = 64,
    lh = 80;
  const lo = document.createElement("canvas");
  lo.width = lw;
  lo.height = lh;
  const c = lo.getContext("2d");
  const stops = [
    [0, "#181036"],
    [0.3, "#3d2260"],
    [0.5, "#9950a7"],
    [0.62, "#e0708e"],
    [0.72, "#ffb780"],
  ];
  for (let y = 0; y < lh; y++) {
    const t = y / (lh * 0.75);
    let a = stops[0],
      b = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++)
      if (t >= stops[i][0] && t <= stops[i + 1][0]) {
        a = stops[i];
        b = stops[i + 1];
      }
    const k = Math.min(
      1,
      Math.max(0, (t - a[0]) / Math.max(1e-3, b[0] - a[0])),
    );
    const ca = new THREE.Color(a[1]),
      cb = new THREE.Color(b[1]);
    // dither between bands, the way hand-painted pixel skies do
    const pick = (x) => (((x + y) % 2 === 0 ? k > 0.33 : k > 0.66) ? cb : ca);
    for (let x = 0; x < lw; x++) {
      c.fillStyle = `#${pick(x).getHexString()}`;
      c.fillRect(x, y, 1, 1);
    }
  }
  const r = seeded("dusk");
  c.fillStyle = "#fff6e0";
  for (let i = 0; i < 22; i++)
    c.fillRect(Math.floor(r() * lw), Math.floor(r() * lh * 0.35), 1, 1);
  // the sun, cut by horizontal bands
  c.fillStyle = "#ffe2a6";
  const sx = 22,
    sy = 50,
    sr = 11;
  for (let y = -sr; y <= sr; y++) {
    if (y > 2 && y % 3 === 0) continue;
    const half = Math.floor(Math.sqrt(sr * sr - y * y));
    c.fillRect(sx - half, sy + y, half * 2, 1);
  }
  // far mountains, lake, pines
  c.fillStyle = "#7a3f7e";
  for (let x = 0; x < lw; x++) {
    const h =
      6 +
      Math.floor(
        Math.abs(Math.sin(x * 0.19)) * 5 + Math.abs(Math.sin(x * 0.07 + 1)) * 6,
      );
    c.fillRect(x, 58 - h, 1, h);
  }
  c.fillStyle = "#4a2457";
  c.fillRect(0, 58, lw, 22);
  c.fillStyle = "#ffb780";
  for (let i = 0; i < 9; i++) {
    const y = 60 + i * 2,
      w = 14 - i;
    c.fillRect(sx - w / 2 + (i % 2), y, w, 1);
  }
  c.fillStyle = "#d77a9a";
  for (let i = 0; i < 6; i++)
    c.fillRect(
      Math.floor(r() * lw),
      62 + Math.floor(r() * 14),
      4 + Math.floor(r() * 5),
      1,
    );
  c.fillStyle = "#1e1236";
  const pine = (x, base, h) => {
    for (let y = 0; y < h; y++) {
      const w = Math.max(1, Math.floor((y / h) * 6) + (y % 3 === 0 ? 1 : 0));
      c.fillRect(x - Math.floor(w / 2), base - h + y, w, 1);
    }
    c.fillRect(x, base, 1, 3);
  };
  pine(3, 66, 24);
  pine(9, 70, 18);
  pine(58, 64, 26);
  pine(52, 70, 16);
  pine(62, 72, 20);
  c.fillRect(0, 70, 14, 10);
  c.fillRect(50, 72, 14, 8);

  return canvasTexture(256, 320, (cc, w, h) => {
    cc.imageSmoothingEnabled = false;
    cc.drawImage(lo, 0, 0, w, h);
  });
}

function duskfall() {
  const model = group(null);
  const FW = 1.06,
    FH = 1.24,
    FD = 0.3;
  // a deep indigo acrylic plinth
  const base = group(model);
  P(base, G.rbox(FW + 0.16, 0.14, FD + 0.18, 0.05), "#241a4a", [0, 0.07, 0]);
  P(base, G.rbox(FW + 0.02, 0.03, FD + 0.04, 0.012), "#ffb780", [0, 0.15, 0]);
  bake(base, FINISH.ceramic);
  // the painted sunset backdrop, lit from within like an evening sky
  const sunset = sunsetTexture();
  const back = P(
    model,
    G.plane(FW, FH),
    new THREE.MeshStandardMaterial({
      map: sunset,
      emissive: "#ffffff",
      emissiveMap: sunset,
      emissiveIntensity: 0.4,
      roughness: 0.7,
    }),
    [0, 0.16 + FH / 2, -FD / 2 + 0.02],
  );
  P(model, G.rbox(FW + 0.04, FH + 0.04, 0.03, 0.012), "#1a1238", [
    0,
    0.16 + FH / 2,
    -FD / 2,
  ]);
  back.castShadow = false;
  // clear acrylic: side walls and a front pane with soft reflections
  const acrylic = new THREE.MeshPhysicalMaterial({
    color: "#fff1e8",
    roughness: 0.22,
    transparent: true,
    opacity: 0.1,
    specularIntensity: 0.5,
    depthWrite: false,
  });
  const edge = new THREE.MeshPhysicalMaterial({
    color: "#ffd2b0",
    emissive: "#ff9a6a",
    emissiveIntensity: 0.22,
    roughness: 0.25,
    transparent: true,
    opacity: 0.55,
    clearcoat: 0.6,
    clearcoatRoughness: 0.3,
  });
  for (const s of [-1, 1])
    P(model, G.rbox(0.035, FH, FD, 0.014), edge, [
      s * (FW / 2 + 0.018),
      0.16 + FH / 2,
      0,
    ]).castShadow = false;
  P(model, G.rbox(FW + 0.07, 0.035, FD, 0.014), edge, [
    0,
    0.16 + FH + 0.018,
    0,
  ]).castShadow = false;
  const front = P(model, G.plane(FW, FH), acrylic, [0, 0.16 + FH / 2, FD / 2]);
  front.castShadow = false;
  front.receiveShadow = false;
  front.renderOrder = 3;

  // chunky pastel blocks stacked in the well
  const S = 0.15,
    cols = 7;
  const pastel = [
    "#ff8fb1",
    "#7fe3f0",
    "#ffab5e",
    "#ffd866",
    "#b58cff",
    "#6f9dff",
    "#7fe0a0",
  ];
  const blockMat = new Map();
  const bm = (c) => {
    if (!blockMat.has(c))
      blockMat.set(
        c,
        new THREE.MeshPhysicalMaterial({
          color: c,
          roughness: 0.34,
          clearcoat: 0.7,
          clearcoatRoughness: 0.25,
          emissive: c,
          emissiveIntensity: 0.05,
        }),
      );
    return blockMat.get(c);
  };
  const geo = G.rbox(S * 0.92, S * 0.92, S * 0.92, 0.035, 3);
  const x0 = -((cols - 1) / 2) * S,
    y0 = 0.16 + S / 2 + 0.01;
  const rows = ["1122.33", "4.22533", "445566.", ".4.66.."];
  const stack = group(model);
  rows.forEach((row, j) =>
    [...row].forEach((ch, i) => {
      if (ch === ".") return;
      P(stack, geo, bm(pastel[+ch % pastel.length]), [
        x0 + i * S,
        y0 + j * S,
        0,
      ]);
    }),
  );
  // one piece hovering mid-fall
  const piece = group(model);
  const pieceMat = bm("#b58cff");
  for (const [i, j] of [
    [0, 0],
    [1, 0],
    [2, 0],
    [1, 1],
  ])
    P(piece, geo, pieceMat, [(i - 1) * S, j * S, 0]);
  const pieceTop = 0.16 + FH - S * 2.4,
    pieceLow = y0 + S * 4.2;
  piece.position.set(x0 + 4 * S, pieceTop, 0);
  const glow = glowSprite("#ffb780", 1.0, 0.0);
  glow.position.set(0, 0.16 + FH * 0.55, 0);
  model.add(glow);

  let fall = 0,
    stepT = 0;
  return {
    model,
    r: 0.62,
    mass: 1.0,
    update({ t, dt, hover, docked, reduced }) {
      if (reduced) {
        piece.position.y = (pieceTop + pieceLow) / 2;
      } else if (docked || hover > 0.5) {
        // falls one row at a time, like the game, then starts again at the top
        stepT += dt;
        if (stepT > (docked ? 0.32 : 0.22)) {
          stepT = 0;
          fall += 1;
        }
        const y = pieceTop - fall * S;
        if (y < pieceLow) fall = 0;
        piece.position.y = damp(piece.position.y, pieceTop - fall * S, 30, dt);
      } else {
        piece.position.y = damp(
          piece.position.y,
          (pieceTop + pieceLow) / 2 + 0.06 + Math.sin(t * 1.6) * 0.025,
          4,
          dt,
        );
      }
      piece.rotation.z = 0;
      glow.material.opacity = 0.06 + hover * 0.06 + (docked ? 0.03 : 0);
      back.material.emissiveIntensity =
        0.4 + (docked ? 0.08 : 0) + hover * 0.08;
    },
  };
}

// ---------------------------------------------------------------- Treeline: toy off-road truck
function truck() {
  const model = group(null);
  const green = "#2f6b3a",
    gold = "#d9a441",
    dark = "#16231a",
    glass = "#1f3038",
    grey = "#a6adb8";
  const body = group(model, [0, 0, 0]);
  const stat = group(body);
  P(stat, G.rbox(0.74, 0.22, 1.24, 0.08), green, [0, 0.42, 0]);
  P(stat, G.rbox(0.68, 0.34, 0.52, 0.1), green, [0, 0.68, 0.08]);
  P(stat, G.rbox(0.6, 0.2, 0.06, 0.03), glass, [0, 0.72, 0.335], [-0.2, 0, 0]);
  P(stat, G.rbox(0.04, 0.18, 0.36, 0.02), glass, [0.335, 0.72, 0.08]);
  P(stat, G.rbox(0.04, 0.18, 0.36, 0.02), glass, [-0.335, 0.72, 0.08]);
  // bed
  P(stat, G.rbox(0.74, 0.12, 0.06, 0.03), green, [0, 0.56, -0.6]);
  P(stat, G.rbox(0.06, 0.12, 0.44, 0.03), green, [0.34, 0.56, -0.38]);
  P(stat, G.rbox(0.06, 0.12, 0.44, 0.03), green, [-0.34, 0.56, -0.38]);
  P(stat, G.rbox(0.6, 0.02, 0.44, 0.01), dark, [0, 0.535, -0.38]);
  P(
    stat,
    G.rbox(0.36, 0.1, 0.18, 0.04),
    "#c97a3a",
    [0.06, 0.6, -0.38],
    [0, 0.3, 0],
  );
  // stripes, bumpers, bull bar
  P(stat, G.rbox(0.76, 0.05, 0.6, 0.02), gold, [0, 0.47, 0.32]);
  P(stat, G.rbox(0.8, 0.08, 0.08, 0.03), "#3a3f44", [0, 0.34, 0.64]);
  P(stat, G.rbox(0.8, 0.08, 0.08, 0.03), "#3a3f44", [0, 0.34, -0.64]);
  P(
    stat,
    G.torus(0.22, 0.022, 8, 24, Math.PI),
    grey,
    [0, 0.38, 0.68],
    [0, 0, 0],
  );
  P(
    stat,
    G.cyl(0.02, 0.02, 0.36, 8),
    grey,
    [0, 0.52, 0.68],
    [0, 0, Math.PI / 2],
  );
  P(stat, G.rbox(0.5, 0.05, 0.08, 0.02), "#2b2f33", [0, 0.87, 0.2]);
  bake(stat, FINISH.plastic);
  const lightMat = glowMat("#ffd27a", 0.3);
  for (let i = 0; i < 4; i++)
    P(body, G.sphere(0.035, 12, 8), lightMat, [-0.18 + i * 0.12, 0.87, 0.245]);
  for (const s of [-1, 1])
    P(
      body,
      G.cyl(0.05, 0.05, 0.02, 14),
      lightMat,
      [s * 0.26, 0.44, 0.625],
      [Math.PI / 2, 0, 0],
    );
  const wheels = [
    wheel(model, [0.42, 0.22, 0.4], 0.22, 0.18, "#26282c", gold, 12),
    wheel(model, [-0.42, 0.22, 0.4], 0.22, 0.18, "#26282c", gold, 12),
    wheel(model, [0.42, 0.22, -0.4], 0.22, 0.18, "#26282c", gold, 12),
    wheel(model, [-0.42, 0.22, -0.4], 0.22, 0.18, "#26282c", gold, 12),
  ];
  let bob = 0,
    bobV = 0,
    pv = 0;
  return {
    model,
    r: 0.68,
    mass: 1.5,
    update({ dt, t, body: b, hover, docked, reduced }) {
      const fwd = b.vx * Math.sin(b.yaw) + b.vz * Math.cos(b.yaw);
      wheels.forEach((w) => {
        w.rotation.x += ((fwd + (docked && !reduced ? 1.2 : 0)) / 0.22) * dt;
      });
      // springy suspension
      const acc = (fwd - pv) / Math.max(dt, 1e-3);
      pv = fwd;
      bobV += (-120 * bob - 8 * bobV - acc * 0.02) * dt;
      bob += bobV * dt;
      if (reduced) bob = 0;
      body.rotation.x = THREE.MathUtils.clamp(bob, -0.12, 0.12);
      body.position.y = reduced ? 0 : Math.abs(Math.sin(t * 9)) * 0.012 * hover;
      lightMat.emissiveIntensity = 0.3 + Math.max(hover, docked ? 1 : 0) * 2.4;
    },
  };
}

// ---------------------------------------------------------------- the rubber duck (not a game)
export function duck() {
  const model = group(null);
  const inner = group(model);
  const st = group(inner);
  const y = "#ffd23d";
  P(st, G.sphere(0.3, 28, 20), y, [0, 0.24, 0], [0, 0, 0], [1.05, 0.82, 1.2]);
  P(
    st,
    G.sphere(0.12, 16, 12),
    y,
    [0, 0.36, -0.32],
    [-0.6, 0, 0],
    [0.8, 1, 0.8],
  );
  P(st, G.sphere(0.2, 24, 18), y, [0, 0.58, 0.14]);
  P(
    st,
    G.sphere(0.1, 16, 12),
    "#ff8a2a",
    [0, 0.54, 0.32],
    [0, 0, 0],
    [1.1, 0.45, 1],
  );
  for (const s of [-1, 1]) {
    P(st, G.sphere(0.035, 10, 8), "#1d1626", [s * 0.09, 0.64, 0.29]);
    P(st, G.sphere(0.012, 6, 5), "#ffffff", [s * 0.09 + 0.012, 0.655, 0.315]);
    P(
      st,
      G.sphere(0.13, 16, 12),
      "#f7c42a",
      [s * 0.26, 0.28, -0.02],
      [0, 0, 0],
      [0.4, 0.7, 1],
    );
  }
  bake(st, FINISH.vinyl);
  let sq = 0;
  return {
    model,
    r: 0.38,
    mass: 0.6,
    squeeze() {
      sq = 1;
    },
    update({ dt }) {
      sq = Math.max(0, sq - dt * 3);
      const s = Math.sin(sq * Math.PI) * 0.22;
      inner.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
    },
  };
}

export const TOY_BUILDERS = {
  "nutshell-ninja": squirrel,
  pinball,
  chess,
  solitaire: cards,
  scrapburn: kart,
  "null-protocol": ship,
  "roots-of-iron": roots,
  treeline: truck,
  duskfall,
};

export { mat };
