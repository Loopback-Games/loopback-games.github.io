// Toy-building helpers for the Workbench: rounded boxes, merged geometry, canvas textures,
// and a wobbly hand-lettering routine. Adapted from the island mockup's kit (copied, not imported).
import * as THREE from "three";

// ---------- materials ----------
const matCache = new Map();
/** Plain lit material. Plain materials are merged into one vertex-colored mesh by bake(). */
export function mat(hex, opts) {
  const key = hex + (opts ? JSON.stringify(opts) : "");
  let m = matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color: hex,
      roughness: 0.72,
      metalness: 0,
      ...(opts || {}),
    });
    m.userData.plain = !opts;
    matCache.set(key, m);
  }
  return m;
}

/** Vertex-colored materials used when a group is baked. Toys pick a finish. */
export const FINISH = {
  // painted wood, felt, card stock: no shine at all
  matte: new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.88,
    metalness: 0,
  }),
  // oiled wood: a soft sheen
  wood: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.58,
    metalness: 0,
    clearcoat: 0.25,
    clearcoatRoughness: 0.5,
    sheen: 0.3,
    sheenRoughness: 0.6,
    sheenColor: new THREE.Color("#ffd9a8"),
  }),
  // injection-molded toy plastic: glossy, crisp highlights
  plastic: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.32,
    metalness: 0,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    specularIntensity: 0.9,
  }),
  // glazed ceramic: a deep wet glaze over a slightly rough body
  ceramic: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.45,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  }),
  // lacquered turned wood (chess pieces): a rich clear coat
  lacquer: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.45,
    metalness: 0,
    clearcoat: 0.8,
    clearcoatRoughness: 0.24,
    sheen: 0.2,
    sheenColor: new THREE.Color("#fff0d0"),
  }),
  // soft vinyl (the rubber duck, the cat's nose): satin
  vinyl: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.4,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.35,
  }),
  // flocked fur for the cat
  fur: new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.95,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.45,
    sheenColor: new THREE.Color("#ffd7a3"),
  }),
};

export function glowMat(hex, intensity = 1.4, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color: hex,
    emissive: hex,
    emissiveIntensity: intensity,
    roughness: 0.4,
    ...opts,
  });
}

// ---------- geometry ----------
const geoCache = new Map();
const cached = (k, f) => {
  let g = geoCache.get(k);
  if (!g) {
    g = f();
    geoCache.set(k, g);
  }
  return g;
};

export function roundedBoxGeometry(w, h, d, r, n = 3) {
  r = Math.max(0.0001, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  const geo = new THREE.BoxGeometry(1, 1, 1, n * 2, n * 2, n * 2);
  const pos = geo.attributes.position,
    nor = geo.attributes.normal;
  const inner = [w / 2 - r, h / 2 - r, d / 2 - r];
  const map = (u, i) => {
    const k = Math.round(Math.abs(u) * 2 * n * 1000) / 1000;
    const p = k <= 1 ? k * inner[i] : inner[i] + ((k - 1) / (n - 1)) * r;
    return Math.sign(u) * p;
  };
  const v = new THREE.Vector3(),
    c = new THREE.Vector3(),
    nn = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.set(map(pos.getX(i), 0), map(pos.getY(i), 1), map(pos.getZ(i), 2));
    c.set(
      THREE.MathUtils.clamp(v.x, -inner[0], inner[0]),
      THREE.MathUtils.clamp(v.y, -inner[1], inner[1]),
      THREE.MathUtils.clamp(v.z, -inner[2], inner[2]),
    );
    nn.subVectors(v, c);
    if (nn.lengthSq() < 1e-12) nn.set(nor.getX(i), nor.getY(i), nor.getZ(i));
    else nn.normalize();
    v.copy(c).addScaledVector(nn, r);
    pos.setXYZ(i, v.x, v.y, v.z);
    nor.setXYZ(i, nn.x, nn.y, nn.z);
  }
  return geo;
}

export const G = {
  box: (w, h, d) =>
    cached(`box${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w, h, d, r = 0.06, n = 3) =>
    cached(`rb${w},${h},${d},${r},${n}`, () =>
      roundedBoxGeometry(w, h, d, r, n),
    ),
  sphere: (r, ws = 24, hs = 16) =>
    cached(`sp${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  cyl: (rt, rb, h, s = 24, open = false) =>
    cached(
      `cy${rt},${rb},${h},${s},${open}`,
      () => new THREE.CylinderGeometry(rt, rb, h, s, 1, open),
    ),
  cone: (r, h, s = 24) =>
    cached(`co${r},${h},${s}`, () => new THREE.ConeGeometry(r, h, s)),
  capsule: (r, l, s = 16) =>
    cached(`ca${r},${l},${s}`, () => new THREE.CapsuleGeometry(r, l, 6, s)),
  torus: (R, t, rs = 12, ts = 36, arc = Math.PI * 2) =>
    cached(
      `to${R},${t},${rs},${ts},${arc}`,
      () => new THREE.TorusGeometry(R, t, rs, ts, arc),
    ),
  lathe: (key, pts, s = 32) =>
    cached(
      `la${key}`,
      () =>
        new THREE.LatheGeometry(
          pts.map(([x, y]) => new THREE.Vector2(x, y)),
          s,
        ),
    ),
  plane: (w, h) => cached(`pl${w},${h}`, () => new THREE.PlaneGeometry(w, h)),
};

/** Replace any NaN or zero-length normals (from degenerate triangles) so bloom never sees a NaN. */
export function cleanNormals(g) {
  const n = g.attributes.normal;
  for (let i = 0; i < n.count; i++) {
    const x = n.getX(i),
      y = n.getY(i),
      z = n.getZ(i),
      l = Math.hypot(x, y, z);
    if (!(l > 1e-6)) n.setXYZ(i, 0, 1, 0);
    else if (Math.abs(l - 1) > 1e-3) n.setXYZ(i, x / l, y / l, z / l);
  }
  n.needsUpdate = true;
  return g;
}

/** Smooth shading across a non-indexed mesh: average area-weighted face normals of coincident vertices. */
export function smoothNormals(g) {
  const p = g.attributes.position,
    n = g.attributes.normal;
  const key = (i) =>
    `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
  const acc = new Map();
  const a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    c = new THREE.Vector3(),
    f = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    f.subVectors(c, b).cross(a.clone().sub(b));
    for (let k = 0; k < 3; k++) {
      const id = key(i + k);
      const v = acc.get(id) || acc.set(id, new THREE.Vector3()).get(id);
      v.add(f);
    }
  }
  for (let i = 0; i < p.count; i++) {
    const v = acc.get(key(i));
    const l = v.length() || 1;
    n.setXYZ(i, v.x / l, v.y / l, v.z / l);
  }
  n.needsUpdate = true;
  return cleanNormals(g);
}

/**
 * A tube swept along a curve whose radius changes along its length.
 * radius(t) gives the radius at 0..1; squash scales the cross-section [normal, binormal].
 */
export function sweepGeometry(
  curve,
  radius,
  tubular = 64,
  radial = 16,
  squash = [1, 1],
) {
  const frames = curve.computeFrenetFrames(tubular, false);
  const pos = [],
    uv = [],
    idx = [];
  const p = new THREE.Vector3(),
    v = new THREE.Vector3();
  for (let i = 0; i <= tubular; i++) {
    const t = i / tubular;
    curve.getPointAt(t, p);
    const r = radius(t);
    const N = frames.normals[i],
      B = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      v.copy(p)
        .addScaledVector(N, Math.cos(a) * r * squash[0])
        .addScaledVector(B, Math.sin(a) * r * squash[1]);
      pos.push(v.x, v.y, v.z);
      uv.push(t, j / radial);
    }
  }
  for (let i = 0; i < tubular; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j,
        b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return cleanNormals(g);
}

/** A flat 2D shape extruded with soft rounded edges, centered on its depth. */
export function softExtrude(shape, depth, bevel, segments = 4) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel * 0.9,
    bevelSegments: segments,
    curveSegments: 24,
  });
  g.translate(0, 0, -depth / 2);
  return cleanNormals(g);
}

/** Add a mesh. `m` is a material or a hex string for a plain material. */
export function P(parent, geo, m, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  const mesh = new THREE.Mesh(geo, typeof m === "string" ? mat(m) : m);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  if (typeof scale === "number") mesh.scale.setScalar(scale);
  else mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function group(parent, pos = [0, 0, 0], rot = [0, 0, 0], scale = 1) {
  const g = new THREE.Group();
  g.position.set(pos[0], pos[1], pos[2]);
  g.rotation.set(rot[0], rot[1], rot[2]);
  if (typeof scale === "number") g.scale.setScalar(scale);
  else g.scale.set(scale[0], scale[1], scale[2]);
  if (parent) parent.add(g);
  return g;
}

export function mergeGeometries(geos, withColor) {
  let nv = 0,
    ni = 0;
  const withUv = geos.every((g) => g.attributes.uv);
  for (const g of geos) {
    nv += g.attributes.position.count;
    ni += g.index ? g.index.count : g.attributes.position.count;
  }
  const Pa = new Float32Array(nv * 3),
    Na = new Float32Array(nv * 3);
  const Ca = withColor ? new Float32Array(nv * 3) : null;
  const Ua = withUv ? new Float32Array(nv * 2) : null;
  const I = new Uint32Array(ni);
  let vo = 0,
    io = 0;
  for (const g of geos) {
    const p = g.attributes.position,
      n = g.attributes.normal,
      uv = g.attributes.uv,
      cnt = p.count;
    const col = g.userData.color;
    for (let i = 0; i < cnt; i++) {
      const j = (vo + i) * 3;
      Pa[j] = p.getX(i);
      Pa[j + 1] = p.getY(i);
      Pa[j + 2] = p.getZ(i);
      Na[j] = n.getX(i);
      Na[j + 1] = n.getY(i);
      Na[j + 2] = n.getZ(i);
      if (withColor) {
        Ca[j] = col.r;
        Ca[j + 1] = col.g;
        Ca[j + 2] = col.b;
      }
      if (withUv) {
        Ua[(vo + i) * 2] = uv.getX(i);
        Ua[(vo + i) * 2 + 1] = uv.getY(i);
      }
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) I[io + i] = g.index.getX(i) + vo;
      io += g.index.count;
    } else {
      for (let i = 0; i < cnt; i++) I[io + i] = vo + i;
      io += cnt;
    }
    vo += cnt;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(Pa, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(Na, 3));
  if (withColor) out.setAttribute("color", new THREE.BufferAttribute(Ca, 3));
  if (withUv) out.setAttribute("uv", new THREE.BufferAttribute(Ua, 2));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

const VC = Symbol("vc");
/** Merge every mesh under `g` into one mesh per material; plain materials share one vertex-colored mesh. */
export function bake(
  g,
  finish = FINISH.matte,
  { cast = true, receive = true } = {},
) {
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert();
  const m = new THREE.Matrix4();
  const buckets = new Map();
  const meshes = [];
  g.traverse((o) => {
    if (o.isMesh && !o.isInstancedMesh) meshes.push(o);
  });
  for (const o of meshes) {
    const key = o.material.userData.plain ? VC : o.material;
    m.multiplyMatrices(inv, o.matrixWorld);
    const geo = o.geometry.clone();
    geo.applyMatrix4(m);
    geo.userData.color = o.material.color;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(geo);
  }
  g.clear();
  for (const [key, geos] of buckets) {
    const vc = key === VC;
    const merged = mergeGeometries(geos, vc);
    geos.forEach((x) => x.dispose());
    const mesh = new THREE.Mesh(merged, vc ? finish : key);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    g.add(mesh);
  }
  return g;
}

// ---------- textures ----------
export function canvasTexture(w, h, draw) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d");
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

let softTex;
/** White radial falloff, used for glows, motes, steam and contact shadows. */
export function softTexture() {
  if (!softTex) {
    softTex = canvasTexture(128, 128, (c, w, h) => {
      const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(255,255,255,0.7)");
      g.addColorStop(0.6, "rgba(255,255,255,0.18)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    });
    softTex.colorSpace = THREE.NoColorSpace;
  }
  return softTex;
}

export function glowSprite(color, size, opacity = 0.8) {
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: softTexture(),
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  s.scale.setScalar(size);
  return s;
}

// ---------- value noise for procedural textures ----------
/** Smooth 2D value noise in 0..1, tiling every `period` cells when period is set. */
export function makeNoise(seed = 1, period = 0) {
  const r = seeded(seed);
  const N = 256,
    perm = new Uint8Array(N * 2),
    val = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    perm[i] = i;
    val[i] = r();
  }
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    const t = perm[i];
    perm[i] = perm[j];
    perm[j] = t;
  }
  for (let i = 0; i < N; i++) perm[i + N] = perm[i];
  const h = (x, y) => {
    if (period) {
      x = ((x % period) + period) % period;
      y = ((y % period) + period) % period;
    }
    return val[perm[(x & 255) + perm[y & 255]]];
  };
  const noise = (x, y) => {
    const xi = Math.floor(x),
      yi = Math.floor(y),
      xf = x - xi,
      yf = y - yi;
    const u = xf * xf * (3 - 2 * xf),
      v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi),
      b = h(xi + 1, yi),
      c = h(xi, yi + 1),
      d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  noise.fbm = (x, y, oct = 4) => {
    let s = 0,
      a = 0.5,
      f = 1,
      n = 0;
    for (let i = 0; i < oct; i++) {
      s += noise(x * f, y * f) * a;
      n += a;
      a *= 0.5;
      f *= 2;
    }
    return s / n;
  };
  return noise;
}

/** A grayscale canvas texture drawn per pixel: fn(x, y) returns 0..1. Linear (no sRGB). */
export function dataTexture(w, h, fn, { repeat = null } = {}) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d");
  const img = c.createImageData(w, h),
    d = img.data;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(255, fn(x, y) * 255)),
        i = (y * w + x) * 4;
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

let paperTex;
/** Tiling paper-fiber bump, shared by tags, sticky notes and the seed packet. */
export function paperBump() {
  if (!paperTex) {
    const n = makeNoise(77, 32);
    paperTex = dataTexture(
      128,
      128,
      (x, y) =>
        0.5 +
        (n.fbm(x / 4, y / 4, 3) - 0.5) * 0.9 +
        (n(x / 1.3, y / 9) - 0.5) * 0.25,
    );
    paperTex.wrapS = paperTex.wrapT = THREE.RepeatWrapping;
  }
  return paperTex;
}

// ---------- seeded randomness ----------
export function seeded(seed) {
  let s =
    typeof seed === "number"
      ? seed
      : [...String(seed)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  s = (s % 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}
export const rand = seeded(1337);

// ---------- hand lettering ----------
// No webfonts are allowed, so use a handwriting face when the OS has one, and otherwise
// fake a felt-tip hand: a system sans, letter by letter, with jittered angle and baseline.
const HANDS = [
  "Segoe Print",
  "Bradley Hand",
  "Chalkboard SE",
  "Comic Neue",
  "Patrick Hand",
  "Kalam",
  "Comic Sans MS",
  "Marker Felt",
];
let handFace;
export function handFont() {
  if (handFace !== undefined) return handFace;
  const c = document.createElement("canvas").getContext("2d");
  const probe = "Loopback Games mmmwwwiii";
  c.font = "40px monospace";
  const base = c.measureText(probe).width;
  handFace = null;
  for (const f of HANDS) {
    c.font = `40px "${f}", monospace`;
    if (Math.abs(c.measureText(probe).width - base) > 0.5) {
      handFace = `"${f}"`;
      break;
    }
  }
  return handFace;
}

/**
 * Draw wobbly handwritten text. Returns the drawn width.
 * opts: size, color, x, y, align ('left' | 'center'), seed, weight, maxWidth
 */
export function handwrite(ctx, text, opts) {
  const {
    size = 40,
    color = "#2a2140",
    align = "left",
    seed = text,
    weight = 700,
    maxWidth = Infinity,
  } = opts;
  const { y } = opts;
  let { x } = opts;
  const face = handFont();
  const r = seeded(seed);
  let px = size;
  const fontFor = (s) =>
    face
      ? `${weight} ${s}px ${face}, cursive`
      : `${weight} ${s}px "Adwaita Sans", "Cantarell", "Segoe UI", system-ui, sans-serif`;
  ctx.font = fontFor(px);
  const spacing = face ? 0 : -px * 0.02;
  const measure = () =>
    [...text].reduce((a, ch) => a + ctx.measureText(ch).width + spacing, 0);
  let w = measure();
  if (w > maxWidth) {
    px *= maxWidth / w;
    ctx.font = fontFor(px);
    w = measure();
  }
  if (align === "center") x -= w / 2;
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineJoin = "round";
  ctx.lineWidth = px * 0.045;
  ctx.textBaseline = "alphabetic";
  let cx = x;
  for (const ch of text) {
    const cw = ctx.measureText(ch).width;
    ctx.save();
    ctx.translate(cx + cw / 2, y + (r() - 0.5) * px * 0.09);
    ctx.rotate((r() - 0.5) * (face ? 0.08 : 0.16));
    if (!face) ctx.transform(1, 0, -0.16, 1, 0, 0);
    const sc = 1 + (r() - 0.5) * 0.08;
    ctx.scale(sc, sc);
    ctx.fillText(ch, -cw / 2, 0);
    if (!face) ctx.strokeText(ch, -cw / 2, 0);
    ctx.restore();
    cx += cw + spacing;
  }
  ctx.restore();
  return w;
}

/** A wobbly pen line through points, like a quick sketch. */
export function sketchLine(ctx, pts, r, wob = 1.4, passes = 2) {
  for (let p = 0; p < passes; p++) {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const jx = x + (r() - 0.5) * wob,
        jy = y + (r() - 0.5) * wob;
      if (i === 0) ctx.moveTo(jx, jy);
      else ctx.lineTo(jx, jy);
    });
    ctx.stroke();
  }
}

export const lerp = THREE.MathUtils.lerp;
export const clamp = THREE.MathUtils.clamp;
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
