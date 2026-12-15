// The Workbench: a game maker's desk at night. Pick up a toy, drop it on the pad, boot its game.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { SMAAPass } from "three/addons/postprocessing/SMAAPass.js";
import { FXAAPass } from "three/addons/postprocessing/FXAAPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { buildDesk, DESK, PAD, MONITOR, LAMP, SCREEN } from "./desk.js";
import { TOY_BUILDERS, duck as buildDuck } from "./toys.js";
import { createScreen } from "./screen.js";
import { createSound } from "./sound.js";
import {
  canvasTexture,
  softTexture,
  handwrite,
  handFont,
  seeded,
  damp,
  clamp,
  lerp,
  sketchLine,
  paperBump,
} from "./kit.js";

const TAU = Math.PI * 2;
const games = Array.isArray(window.LOOPBACK_GAMES) ? window.LOOPBACK_GAMES : [];
const byId = new Map(games.map((g) => [g.id, g]));
const params = new URLSearchParams(location.search);
const reduceMQ = matchMedia("(prefers-reduced-motion: reduce)");
let reduced = reduceMQ.matches || params.has("reduced");
reduceMQ.addEventListener("change", (e) => {
  reduced = e.matches || params.has("reduced");
});

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const body = document.body;
const sound = createSound();

// =================================================================== DOM: toy box list and the screen card
const STATUS_TEXT = {
  play: "Plays in your browser",
  source: "Source on GitHub",
  soon: "Coming soon",
};

function buildList(ul, onPick) {
  ul.replaceChildren();
  for (const g of games) {
    const li = el("li");
    const b = el("button", "toy-row");
    b.type = "button";
    b.dataset.id = g.id;
    const sw = el("span", "swatch");
    sw.setAttribute("aria-hidden", "true");
    g.colors.forEach((c, i) => sw.style.setProperty(`--c${i + 1}`, c));
    const text = el("span", "toy-text");
    text.append(
      el("span", "toy-title", g.title),
      el("span", "toy-tag", g.tagline),
    );
    b.append(
      sw,
      text,
      el("span", `toy-status is-${g.status}`, STATUS_TEXT[g.status] || ""),
    );
    b.addEventListener("click", () => onPick(g.id));
    li.append(b);
    ul.append(li);
  }
}

const card = $("crt");
let cardFor = null;
// where focus goes back to when the card closes: whatever opened it (a list row, the Toy box button)
let returnFocus = null;
// a game asked for by id whose card has not opened yet; a desk that falls back mid-flight opens it
let pendingBoot = null;
const cardListeners = new Set();
function showCard(g) {
  cardFor = g.id;
  pendingBoot = null;
  const from = document.activeElement;
  if (from && from !== body && !card.contains(from)) returnFocus = from;
  g.colors.forEach((c, i) => card.style.setProperty(`--c${i + 1}`, c));
  card.dataset.status = g.status;
  $("crt-title").textContent = g.title;
  $("crt-tagline").textContent = g.tagline;
  $("crt-blurb").textContent = g.blurb;
  $("crt-genre").textContent = g.genre;
  $("crt-platform").textContent = g.platform;
  const shot = $("crt-shot");
  let img = $("crt-img");
  if (!img) {
    img = document.createElement("img");
    img.id = "crt-img";
    shot.append(img);
  }
  if (g.shot) {
    img.src = g.shot;
    img.alt = `${g.title} screenshot`;
    shot.hidden = false;
  } else {
    img.removeAttribute("src");
    img.alt = "";
    shot.hidden = true;
  }
  const act = $("crt-action");
  act.replaceChildren();
  if (g.status === "play" && g.url) {
    const a = el("a", "crt-btn is-go", "Play now");
    a.href = g.url;
    act.append(a);
  } else if (g.status === "source" && g.url) {
    const a = el("a", "crt-btn is-go", "View on GitHub");
    a.href = g.url;
    a.rel = "noopener noreferrer";
    act.append(a);
  } else {
    act.append(el("span", "crt-btn is-soon", "Coming soon"));
  }
  card.classList.remove("is-swap");
  void card.offsetWidth;
  card.classList.add("is-open", "is-swap");
  card.removeAttribute("inert");
  card.setAttribute("aria-hidden", "false");
  body.classList.add("has-card");
  $("crt-glass").scrollTop = 0;
  history.replaceState(null, "", `#${g.id}`);
  for (const b of document.querySelectorAll(".toy-row"))
    b.setAttribute("aria-current", b.dataset.id === g.id ? "true" : "false");
  $("hint").classList.add("is-gone");
  cardListeners.forEach((f) => f());
  requestAnimationFrame(() => $("crt-title").focus({ preventScroll: true }));
}

function hideCard() {
  if (!cardFor) return;
  cardFor = null;
  card.classList.remove("is-open");
  card.setAttribute("inert", "");
  card.setAttribute("aria-hidden", "true");
  body.classList.remove("has-card");
  history.replaceState(null, "", location.pathname + location.search);
  cardListeners.forEach((f) => f());
  // the card is inert now, so focus left inside it would fall to <body>
  if (
    card.contains(document.activeElement) ||
    document.activeElement === body
  ) {
    const to = [returnFocus, toyboxBtn].find(
      (t) => t?.isConnected && t.checkVisibility(),
    );
    to?.focus({ preventScroll: true });
  }
  returnFocus = null;
}

const toybox = $("toybox");
const toyboxBtn = $("toybox-btn");
toyboxBtn.addEventListener("click", () => {
  toybox.showModal();
  toyboxBtn.setAttribute("aria-expanded", "true");
});
toybox.addEventListener("close", () =>
  toyboxBtn.setAttribute("aria-expanded", "false"),
);
toybox.addEventListener("click", (e) => {
  if (e.target === toybox) toybox.close();
});
$("toybox-close").addEventListener("click", () => toybox.close());

function boot(id) {
  const g = byId.get(id);
  if (!g) return;
  if (desk3d) {
    pendingBoot = id;
    desk3d.bootById(id);
  } else showCard(g);
}
buildList($("toylist"), (id) => {
  toybox.close();
  boot(id);
});

$("crt-close").addEventListener("click", () => hideCard());
$("crt-eject").addEventListener("click", () => {
  if (desk3d) desk3d.eject();
  else hideCard();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !toybox.open) hideCard();
});

const soundBtn = $("sound-btn");
soundBtn.addEventListener("click", () => {
  sound.enabled = !sound.enabled;
  soundBtn.setAttribute("aria-pressed", String(sound.enabled));
  soundBtn.querySelector(".label").textContent = sound.enabled
    ? "Sound on"
    : "Sound off";
});

const coarse = matchMedia("(pointer: coarse)").matches;
if (coarse)
  $("hint").textContent = "Tap a toy to boot it, or drag it onto the pad.";

// =================================================================== quality tiers
// high: AO, bloom, SMAA, 2048 shadows. medium: bloom and FXAA, 1024 shadows. low: no post at all.
const TIERS = {
  high: {
    name: "high",
    dpr: 2,
    post: true,
    ao: true,
    aa: "smaa",
    shadow: 2048,
    blur: 1,
    grain: 0.03,
    motes: 260,
  },
  medium: {
    name: "medium",
    dpr: 1.5,
    post: true,
    ao: false,
    aa: "fxaa",
    shadow: 1024,
    blur: 0,
    grain: 0.025,
    motes: 200,
  },
  low: {
    name: "low",
    dpr: 1.5,
    post: false,
    ao: false,
    aa: "msaa",
    shadow: 1024,
    blur: 0,
    grain: 0,
    motes: 140,
  },
};
const ORDER = ["high", "medium", "low"];
const forcedTier = ["high", "medium", "low"].includes(params.get("quality"))
  ? params.get("quality")
  : null;

function sniffGpu() {
  try {
    const c = document.createElement("canvas");
    const gl = c.getContext("webgl2") || c.getContext("webgl");
    if (!gl) return null;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "")
      : String(gl.getParameter(gl.RENDERER) || "");
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return name;
  } catch {
    return "";
  }
}
// software rasterizers (SwiftShader, llvmpipe) pay for every pixel on the CPU, so the desk draws at half resolution there
let softwareGl = false;
function pickTier() {
  const gpu = sniffGpu() || "";
  softwareGl = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(gpu);
  if (forcedTier) return forcedTier;
  if (softwareGl) return "low";
  if (coarse || Math.min(innerWidth, innerHeight) < 500) return "low";
  if (
    /nvidia|geforce|quadro|rtx|radeon rx|radeon pro|arc a\d|apple m\d (pro|max|ultra)/i.test(
      gpu,
    )
  )
    return "high";
  return "medium";
}

// =================================================================== HDR guard: very sharp highlights can overflow half floats; bloom would smear an Inf across the frame
const ClampShader = {
  name: "HdrClamp",
  uniforms: { tDiffuse: { value: null }, uMax: { value: 48 } },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uMax; varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      if (!(c.r == c.r) || !(c.g == c.g) || !(c.b == c.b)) c = vec4(0.0, 0.0, 0.0, 1.0);
      gl_FragColor = vec4(min(c.rgb, vec3(uMax)), c.a);
    }`,
};

// =================================================================== post-processing finish: backdrop blur, grade, vignette, grain
const FinishShader = {
  name: "WorkbenchFinish",
  uniforms: {
    tDiffuse: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uTime: { value: 0 },
    uVig: { value: 0.55 },
    uGrain: { value: 0.03 },
    uBlur: { value: 0 },
    uBlurStart: { value: 0.78 },
    uShadow: { value: new THREE.Color(1, 1, 1) },
    uHigh: { value: new THREE.Color(1, 1, 1) },
    uSat: { value: 1 },
  },
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec2 uRes; uniform float uTime, uVig, uGrain, uBlur, uBlurStart, uSat;
    uniform vec3 uShadow, uHigh; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec2 uv = vUv;
      vec3 c = texture2D(tDiffuse, uv).rgb;
      // the far wall softens a little, like a long lens on a miniature set; the desk stays sharp
      float b = uBlur * smoothstep(uBlurStart, 1.0, uv.y);
      if (b > 0.0004) {
        vec3 acc = c; float n = 1.0;
        for (int i = 0; i < 12; i++) {
          float a = float(i) * 2.39996;
          float r = sqrt((float(i) + 0.5) / 12.0);
          vec2 o = vec2(cos(a), sin(a)) * r * b;
          o.x *= uRes.y / uRes.x;
          acc += texture2D(tDiffuse, uv + o).rgb; n += 1.0;
        }
        c = acc / n;
      }
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c *= mix(uShadow, uHigh, smoothstep(0.02, 0.7, l));
      vec2 q = (uv - 0.5) * vec2(1.25, 1.1);
      c *= 1.0 - uVig * smoothstep(0.32, 0.95, length(q));
      c += (hash(uv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

// =================================================================== WebGL
const canvasEl = $("scene");
let renderer;
let tierName = "low";
try {
  if (params.has("nogl")) throw new Error("WebGL disabled by ?nogl");
  tierName = pickTier();
  // only the low tier draws straight to the canvas, so only it needs the canvas's own MSAA
  renderer = new THREE.WebGLRenderer({
    canvas: canvasEl,
    antialias: tierName === "low",
    powerPreference: "high-performance",
  });
} catch {
  renderer = null;
}

let desk3d = null;

/** Swap the desk for the plain list. Safe to call from any point before the first frame lands. */
function fallBack() {
  if (body.dataset.desk === "fallback") return;
  desk3d = null;
  if (renderer) {
    try {
      renderer.dispose();
    } catch {
      // the context is already gone; there is nothing left to release
    }
    renderer = null;
  }
  body.classList.remove("is-ready");
  body.classList.add("no-gl");
  buildList($("fallback-list"), (id) => boot(id));
  body.dataset.desk = "fallback";
  const g = byId.get(pendingBoot);
  pendingBoot = null;
  if (g) showCard(g);
}

if (renderer) {
  // a context lost before the first frame means the desk never drew: show the list instead
  canvasEl.addEventListener("webglcontextlost", () => {
    if (!body.dataset.desk) fallBack();
  });
  try {
    desk3d = createDesk(renderer);
  } catch (err) {
    reportDeskFailure(err);
    fallBack();
  }
} else {
  fallBack();
}

/** Keep the failure visible to anyone debugging, without breaking the page. */
function reportDeskFailure(err) {
  setTimeout(() => {
    throw err;
  });
}

const hashId = location.hash.slice(1);
if (byId.has(hashId)) setTimeout(() => boot(hashId), desk3d ? 900 : 0);

// =================================================================== scene
function createDesk(renderer) {
  let T = TIERS[tierName];
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#1d1429");
  scene.fog = new THREE.Fog("#1d1429", 24, 46);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 120);

  const D = buildDesk(scene, { tier: tierName });
  const screen = createScreen(D.screen, games, { dpr: 1 });

  // ---------------------------------------------------------------- environment reflections: one tinted studio per mood
  const pm = new THREE.PMREMGenerator(renderer);
  function moodEnv(lights, room, mainColor) {
    const env = new RoomEnvironment();
    env.traverse((o) => {
      if (o.isPointLight) {
        o.color.set(mainColor);
        o.intensity *= 0.25;
      }
      if (
        o.isMesh &&
        o.material?.emissive &&
        o.material.emissiveIntensity > 1
      ) {
        const side =
          o.position.x < -5
            ? 0
            : o.position.x > 5
              ? 1
              : o.position.z > 5
                ? 2
                : o.position.z < -5
                  ? 3
                  : 4;
        o.material.emissive.set(lights[side]);
        o.material.emissiveIntensity *= 0.12;
      } else if (o.isMesh && o.material?.color && !o.isInstancedMesh)
        o.material.color.set(room);
      else if (o.isInstancedMesh) o.material.color.set(room);
    });
    const tex = pm.fromScene(env, 0.04).texture;
    env.dispose();
    return tex;
  }
  const ENVS = [
    moodEnv(
      ["#ffcf9a", "#ffb070", "#ffe2c0", "#ffc890", "#ffd7a8"],
      "#4a3328",
      "#ffd2a0",
    ),
    moodEnv(
      ["#8fb0ff", "#6f8cff", "#b8ccff", "#9db8ff", "#c8d6ff"],
      "#1c2440",
      "#a8c0ff",
    ),
    moodEnv(
      ["#ff4fc8", "#38e1ff", "#b070ff", "#38e1ff", "#ff8ad8"],
      "#2a1838",
      "#d9b8ff",
    ),
  ];
  scene.environment = ENVS[0];
  scene.environmentIntensity = 0.42;
  for (const m of D.envMats) m.envMap = ENVS[0];

  // ---------------------------------------------------------------- lights
  const headPos = new THREE.Vector3(...LAMP.head);
  const aim = new THREE.Vector3(...LAMP.aim);
  const spot = new THREE.SpotLight("#ffc884", 60, 0, 0.7, 0.85, 1.5);
  spot.position.copy(headPos).addScaledVector(D.lampDir, 0.15);
  spot.target.position.copy(aim);
  scene.add(spot, spot.target);
  spot.castShadow = true;
  spot.shadow.camera.near = 0.5;
  spot.shadow.camera.far = 16;
  spot.shadow.bias = -0.0003;
  spot.shadow.normalBias = 0.025;
  spot.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight("#6b5a99", "#3a2418", 0.25);
  scene.add(hemi);
  const rim = new THREE.DirectionalLight("#8a7dff", 0.35);
  rim.position.set(6, 6, -6);
  scene.add(rim);
  const monLight = new THREE.PointLight("#38e1ff", 0, 11, 1.3);
  monLight.position.set(SCREEN.x, 1.5, SCREEN.z + 1.6);
  scene.add(monLight);
  // the moon: a spotlight from behind the window, its panes cast across the desk
  const moon = new THREE.SpotLight("#9cb8ff", 0, 0, 0.42, 0.18, 0);
  moon.position.copy(D.moon.from);
  moon.target.position.copy(D.moon.aim);
  moon.map = D.moon.cookie;
  moon.castShadow = true;
  moon.shadow.camera.near = 3;
  moon.shadow.camera.far = 30;
  moon.shadow.bias = -0.0004;
  moon.shadow.normalBias = 0.03;
  moon.shadow.radius = 3;
  scene.add(moon, moon.target);
  // arcade rims: magenta from the left, cyan from the right
  const rimM = new THREE.DirectionalLight("#ff3dbb", 0);
  rimM.position.set(-8, 3, -4);
  const rimC = new THREE.DirectionalLight("#38e1ff", 0);
  rimC.position.set(8, 3.5, -3);
  // a soft fill from the viewer's side so faces never go flat black
  const fill = new THREE.DirectionalLight("#ffd9b0", 0.15);
  fill.position.set(1, 5, 10);
  scene.add(rimM, rimC, fill);

  function applyShadowSize() {
    for (const [l, k] of [
      [spot, 1],
      [moon, 0.5],
    ]) {
      const s = Math.max(512, T.shadow * k);
      if (l.shadow.mapSize.x !== s) {
        l.shadow.mapSize.set(s, s);
        if (l.shadow.map) {
          l.shadow.map.dispose();
          l.shadow.map = null;
        }
      }
    }
  }
  applyShadowSize();

  // a faint visible cone of lamp light
  const coneLen = headPos.distanceTo(aim) * 1.02;
  const coneR = Math.tan(0.7) * coneLen * 0.85;
  const coneGeo = new THREE.CylinderGeometry(0.45, coneR, coneLen, 48, 1, true);
  coneGeo.translate(0, -coneLen / 2, 0);
  const coneMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color("#ffc884") },
      uOpacity: { value: 0.07 },
      uLen: { value: coneLen },
    },
    vertexShader: `
      uniform float uLen; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() {
        vY = -position.y / uLen;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uColor; uniform float uOpacity; varying float vY; varying vec3 vN; varying vec3 vV;
      void main() {
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 2.2);
        float a = uOpacity * edge * (1.0 - vY * 0.8) * smoothstep(0.0, 0.1, vY);
        gl_FragColor = vec4(uColor * a, a);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const cone = new THREE.Mesh(coneGeo, coneMat);
  cone.position.copy(headPos);
  cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), D.lampDir);
  scene.add(cone);

  // dust motes drifting through the light
  const NM = T.motes;
  const moteGeo = new THREE.BufferGeometry();
  const mp = new Float32Array(NM * 3),
    mc = new Float32Array(NM * 3),
    mseed = new Float32Array(NM * 3);
  const mr = seeded(42);
  for (let i = 0; i < NM; i++) {
    mp[i * 3] = lerp(-4.4, 3.4, mr());
    mp[i * 3 + 1] = lerp(0.2, 5.4, mr());
    mp[i * 3 + 2] = lerp(-3.4, 3.6, mr());
    mseed[i * 3] = mr() * TAU;
    mseed[i * 3 + 1] = 0.3 + mr() * 0.7;
    mseed[i * 3 + 2] = mr();
  }
  moteGeo.setAttribute("position", new THREE.BufferAttribute(mp, 3));
  moteGeo.setAttribute("color", new THREE.BufferAttribute(mc, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      size: 0.07,
      map: softTexture(),
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    }),
  );
  motes.frustumCulled = false;
  scene.add(motes);

  // ---------------------------------------------------------------- lamp moods: three distinct color scripts
  const MOODS = [
    {
      name: "Warm lamp",
      spot: "#ffb46a",
      spotI: 44,
      bulb: "#ffd59a",
      bulbI: 3.2,
      shade: 1.0,
      cone: 0.075,
      sky: "#5b4a86",
      ground: "#3d2618",
      hemiI: 0.3,
      bg: "#1c1328",
      rim: "#8a7dff",
      rimI: 0.55,
      fill: 0.22,
      moonI: 0,
      shaft: 0,
      rimMI: 0,
      rimCI: 0,
      fairy: 1,
      mon: 1,
      skyK: 0.75,
      wall: "#ffffff",
      env: 0,
      envI: 0.42,
      exposure: 1.0,
      gradeShadow: "#ece0ff",
      gradeHigh: "#fff2df",
      sat: 1.06,
      tagGlow: 0.08,
    },
    {
      name: "Moonlight",
      spot: "#ffb46a",
      spotI: 0,
      bulb: "#3a3040",
      bulbI: 0,
      shade: 0.04,
      cone: 0,
      sky: "#3a54a8",
      ground: "#10142a",
      hemiI: 0.34,
      bg: "#0b1228",
      rim: "#9fc0ff",
      rimI: 0.55,
      fill: 0.06,
      moonI: 4.6,
      shaft: 0.07,
      rimMI: 0,
      rimCI: 0,
      fairy: 0.35,
      mon: 2.4,
      skyK: 1.25,
      wall: "#9fb0e8",
      env: 1,
      envI: 0.35,
      exposure: 1.05,
      gradeShadow: "#d4e0ff",
      gradeHigh: "#e6eeff",
      sat: 0.8,
      tagGlow: 0.3,
    },
    {
      name: "Arcade glow",
      spot: "#ff4fc8",
      spotI: 30,
      bulb: "#ff9ade",
      bulbI: 3.0,
      shade: 0.9,
      cone: 0.06,
      sky: "#24688c",
      ground: "#2b0f33",
      hemiI: 0.34,
      bg: "#170b28",
      rim: "#38e1ff",
      rimI: 0.3,
      fill: 0.08,
      moonI: 0,
      shaft: 0,
      rimMI: 2.4,
      rimCI: 2.8,
      fairy: 2.4,
      mon: 1.4,
      skyK: 0.9,
      wall: "#d8b0ff",
      env: 2,
      envI: 0.5,
      exposure: 1.0,
      gradeShadow: "#f3dcff",
      gradeHigh: "#e6fbff",
      sat: 1.18,
      tagGlow: 0.26,
    },
  ];
  const COLOR_KEYS = [
    "spot",
    "bulb",
    "sky",
    "ground",
    "bg",
    "rim",
    "wall",
    "gradeShadow",
    "gradeHigh",
  ];
  const NUM_KEYS = [
    "spotI",
    "bulbI",
    "shade",
    "cone",
    "hemiI",
    "rimI",
    "fill",
    "moonI",
    "shaft",
    "rimMI",
    "rimCI",
    "fairy",
    "mon",
    "skyK",
    "envI",
    "exposure",
    "sat",
    "tagGlow",
  ];
  let moodIdx = 0;
  const cur = {};
  for (const k of COLOR_KEYS) cur[k] = new THREE.Color(MOODS[0][k]);
  for (const k of NUM_KEYS) cur[k] = MOODS[0][k];
  const wallBase = D.wallMat.color.clone();
  const tmpC = new THREE.Color();
  let lampNod = 0,
    lampFlick = 0;
  const lampBtn = $("lamp-btn");
  function setMood(i) {
    moodIdx = (i + MOODS.length) % MOODS.length;
    lampBtn.querySelector(".label").textContent = MOODS[moodIdx].name;
    body.dataset.mood = String(moodIdx);
    const env = ENVS[MOODS[moodIdx].env];
    scene.environment = env;
    for (const m of D.envMats) m.envMap = env;
    lampNod = 1;
    lampFlick = 1;
    sound.lamp();
  }
  lampBtn.addEventListener("click", () => setMood(moodIdx + 1));

  // ---------------------------------------------------------------- name tags: identical folded place cards
  // Every tag is the same card, same lettering size, standing a fixed step in front of its toy.
  const TAG = { w: 1.34, h: 0.42, tilt: 0.42 };
  const tagFont = (() => {
    const c = document.createElement("canvas").getContext("2d");
    handFont();
    let widest = 0;
    for (const g of games) {
      const cv = document.createElement("canvas");
      cv.width = 1200;
      cv.height = 120;
      widest = Math.max(
        widest,
        handwrite(cv.getContext("2d"), g.title, {
          x: 0,
          y: 90,
          size: 64,
          seed: g.id,
        }),
      );
    }
    void c;
    return Math.min(70, Math.floor((64 * 380) / Math.max(1, widest)));
  })();
  const tagGeoFront = new THREE.PlaneGeometry(TAG.w, TAG.h);
  tagGeoFront.translate(0, TAG.h / 2, 0);
  const tagBackMat = new THREE.MeshStandardMaterial({
    color: "#efe2c4",
    roughness: 0.95,
    bumpMap: paperBump(),
    bumpScale: 0.4,
  });
  const tagMats = [];
  function makeTag(g) {
    const r = seeded(g.id + "tag");
    const ink = g.colors[0] === "#f5efe0" ? g.colors[1] : g.colors[0];
    const tex = canvasTexture(512, 160, (c, w, h) => {
      c.fillStyle = "#fbf0d6";
      c.fillRect(0, 0, w, h);
      const shade = c.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, "rgba(120,90,50,0.16)");
      shade.addColorStop(0.18, "rgba(120,90,50,0)");
      shade.addColorStop(1, "rgba(120,90,50,0.08)");
      c.fillStyle = shade;
      c.fillRect(0, 0, w, h);
      c.fillStyle = ink;
      c.beginPath();
      c.arc(40, h / 2 - 4, 13, 0, TAU);
      c.fill();
      c.strokeStyle = "rgba(42,33,64,0.25)";
      c.lineWidth = 2;
      c.stroke();
      handwrite(c, g.title, {
        x: (w + 62) / 2,
        y: h / 2 + 18,
        size: tagFont,
        align: "center",
        color: "#2a2140",
        seed: g.id,
      });
      c.strokeStyle = ink;
      c.lineWidth = 6;
      c.lineCap = "round";
      sketchLine(
        c,
        [
          [96, h - 26],
          [w / 2 + 20, h - 22],
          [w - 40, h - 28],
        ],
        r,
        3,
        1,
      );
      c.strokeStyle = "rgba(120,90,50,0.3)";
      c.lineWidth = 4;
      c.strokeRect(2, 2, w - 4, h - 4);
    });
    // a faint self-glow keeps the names readable when the lamp is off
    const m = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.95,
      bumpMap: paperBump(),
      bumpScale: 0.4,
      emissive: "#ffffff",
      emissiveMap: tex,
      emissiveIntensity: 0.08,
    });
    tagMats.push(m);
    const root = new THREE.Group();
    const front = new THREE.Mesh(tagGeoFront, m);
    const back = new THREE.Mesh(tagGeoFront, tagBackMat);
    for (const o of [front, back]) {
      o.castShadow = true;
      o.receiveShadow = true;
      root.add(o);
    }
    scene.add(root);
    const tag = { root, front, back, x: 0, z: 0, tx: 0, tz: 0, show: 0 };
    tiltTag(tag);
    return tag;
  }
  // a folded place card: both faces lean in and meet at the ridge, so TAG_DEPTH is half its footprint
  function tiltTag(t) {
    t.front.position.z = Math.sin(TAG.tilt) * TAG.h;
    t.front.rotation.x = -TAG.tilt;
    t.back.position.z = -Math.sin(TAG.tilt) * TAG.h;
    t.back.rotation.set(TAG.tilt, Math.PI, 0);
  }
  let TAG_DEPTH = Math.sin(TAG.tilt) * TAG.h;
  // a phone looks down on the desk from higher up, so its cards lean further back to face it
  function setTagTilt(tilt) {
    TAG.tilt = tilt;
    TAG_DEPTH = Math.sin(tilt) * TAG.h;
    for (const b of bodies) if (b.tag) tiltTag(b.tag);
  }

  const blobGeo = new THREE.PlaneGeometry(1, 1);
  const blobTex = canvasTexture(128, 128, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.75)");
    g.addColorStop(0.7, "rgba(255,255,255,0.2)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  });
  blobTex.colorSpace = THREE.NoColorSpace;
  function makeBlob() {
    const m = new THREE.Mesh(
      blobGeo,
      new THREE.MeshBasicMaterial({
        map: blobTex,
        color: "#0a0510",
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
    scene.add(m);
    return m;
  }

  // ---------------------------------------------------------------- bodies
  const bodies = [];
  const TOY_SCALE = 1.12;
  const tmpV = new THREE.Vector3();
  function makeBody(id, toy, game) {
    const root = new THREE.Group();
    const tiltG = new THREE.Group();
    const yawG = new THREE.Group();
    const squashG = new THREE.Group();
    root.add(tiltG);
    tiltG.add(yawG);
    yawG.add(squashG);
    squashG.add(toy.model);
    toy.model.scale.setScalar(TOY_SCALE);
    scene.add(root);
    toy.model.traverse((o) => {
      if (o.isSprite) o.raycast = () => {};
    });
    const b = {
      id,
      game,
      toy,
      root,
      tiltG,
      yawG,
      squashG,
      r: toy.r * TOY_SCALE,
      inv: 1 / toy.mass,
      x: 0,
      z: 0,
      y: 0,
      vx: 0,
      vz: 0,
      vy: 0,
      yaw: 0,
      wy: 0,
      tx: 0,
      tz: 0,
      tvx: 0,
      tvz: 0,
      hover: 0,
      state: "free",
      home: { x: 0, z: 0, yaw: 0 },
      squash: 0,
      fly: null,
      flip: 0,
      tag: game ? makeTag(game) : null,
      blob: makeBlob(),
    };
    root.traverse((o) => {
      o.userData.body = b;
    });
    if (b.tag)
      b.tag.root.traverse((o) => {
        o.userData.body = b;
        o.userData.isTag = true;
      });
    bodies.push(b);
    return b;
  }
  for (const g of games) {
    const build = TOY_BUILDERS[g.id];
    if (!build) continue;
    makeBody(g.id, build(g), g);
  }
  const duckToy = buildDuck();
  const duckBody = makeBody("duck", duckToy, null);

  // two rows on a wide screen (tall toys at the back), three by three on a phone
  const LAYOUTS = {
    wide: {
      tagScale: 1,
      tagTilt: 0.42,
      "nutshell-ninja": [-3.75, -0.55, 0.55],
      chess: [-1.85, -0.5, 0.2],
      "null-protocol": [2.45, -0.55, -0.4],
      duskfall: [4.25, -0.6, -0.25],
      scrapburn: [-4.5, 2.2, 0.6],
      pinball: [-2.25, 2.25, 0.1],
      solitaire: [0.0, 2.2, -0.12],
      "roots-of-iron": [2.25, 2.2, -0.2],
      treeline: [4.5, 2.15, -0.6],
      duck: [-2.7, -2.0, 0.5],
    },
    tall: {
      tagScale: 1.36,
      tagTilt: 0.68,
      // the middle of the first row stays low, so nothing stands between the camera and a docked toy
      "nutshell-ninja": [-1.78, 0.95, 0.5],
      solitaire: [0.4, 0.95, -0.1],
      duskfall: [2.58, 0.95, -0.25],
      chess: [-1.78, 3.1, 0.2],
      pinball: [0.4, 3.2, 0.05],
      "roots-of-iron": [2.58, 3.1, -0.2],
      scrapburn: [-1.78, 5.1, 3.5],
      "null-protocol": [0.4, 5.15, -0.3],
      treeline: [2.58, 5.05, -0.5],
      duck: [-1.85, -0.75, 0.45],
    },
  };
  let layoutKey = null;
  function applyLayout(key, animate) {
    if (key === layoutKey) return;
    layoutKey = key;
    const L = LAYOUTS[key];
    setTagTilt(L.tagTilt);
    bodies.forEach((b, i) => {
      const [x, z, yaw] = L[b.id];
      b.home = { x, z, yaw };
      if (b.state === "docked") return;
      if (animate) {
        flyTo(b, { x, y: 0, z, yaw }, 0.6, 1.2, false, () => {
          b.state = "free";
        });
      } else {
        b.x = x;
        b.z = z;
        b.yaw = yaw;
        b.vx = b.vz = 0;
        // the opening drop: toys fall onto the desk one by one
        b.y = reduced ? 0 : 3.2 + i * 0.45;
        b.vy = 0;
        if (b.tag) {
          b.tag.x = b.tag.tx = x;
          b.tag.z = b.tag.tz = z + tagOffset(b);
        }
      }
    });
  }
  const tagScale = () => LAYOUTS[layoutKey || "wide"].tagScale;
  const tagOffset = (b) => b.r + 0.12 + TAG_DEPTH * tagScale();

  // ---------------------------------------------------------------- physics
  const GRAV = 24,
    CARRY = 0.95;
  const groundAt = (x, z) =>
    Math.hypot(x - PAD.x, z - PAD.z) < PAD.r - 0.05 ? PAD.top : 0;
  let docked = null;

  function flyTo(b, to, dur, h, flip, onDone) {
    b.state = "fly";
    if (reduced) {
      dur = Math.min(dur, 0.18);
      h = 0;
      flip = false;
    }
    b.fly = {
      from: { x: b.x, y: b.y, z: b.z, yaw: b.yaw },
      to,
      t: 0,
      dur,
      h,
      flip,
      onDone,
    };
    b.vx = b.vz = b.vy = 0;
  }

  function kickTilt(b, k) {
    if (reduced) return;
    const a = Math.random() * TAU;
    b.tvx += Math.cos(a) * k;
    b.tvz += Math.sin(a) * k;
  }

  function step(dt) {
    for (const b of bodies) {
      if (b.state === "fly") {
        const f = b.fly;
        f.t = Math.min(1, f.t + dt / f.dur);
        const e = f.t < 0.5 ? 2 * f.t * f.t : 1 - Math.pow(-2 * f.t + 2, 2) / 2;
        b.x = lerp(f.from.x, f.to.x, e);
        b.z = lerp(f.from.z, f.to.z, e);
        b.y = lerp(f.from.y, f.to.y, e) + 4 * f.h * f.t * (1 - f.t);
        let dy = f.to.yaw - f.from.yaw;
        dy = Math.atan2(Math.sin(dy), Math.cos(dy));
        b.yaw = f.from.yaw + dy * e;
        b.flip = f.flip ? -e * TAU : 0;
        b.tx = damp(b.tx, 0, 10, dt);
        b.tz = damp(b.tz, 0, 10, dt);
        if (f.t >= 1) {
          b.fly = null;
          b.flip = 0;
          f.onDone?.();
        }
        continue;
      }
      if (b.state === "held") {
        const nx = damp(b.x, held.tx, 22, dt),
          nz = damp(b.z, held.tz, 22, dt);
        const ivx = (nx - b.x) / dt,
          ivz = (nz - b.z) / dt;
        b.vx = lerp(b.vx, ivx, 0.35);
        b.vz = lerp(b.vz, ivz, 0.35);
        b.x = nx;
        b.z = nz;
        b.y = damp(b.y, CARRY, 14, dt);
        b.wy = 0;
      } else if (b.state === "free") {
        const gnd = groundAt(b.x, b.z);
        if (b.y < gnd) b.y = gnd;
        if (b.y > gnd || b.vy > 0) {
          b.vy -= GRAV * dt;
          b.y += b.vy * dt;
          if (b.y <= gnd) {
            const imp = -b.vy;
            b.y = gnd;
            if (imp > 2.6) {
              b.vy = imp * 0.28;
              kickTilt(b, imp * 0.5);
            } else b.vy = 0;
            if (imp > 1.2) {
              sound.knock(clamp(imp / 12, 0, 1));
              b.squash = Math.min(1, imp / 10);
            }
          }
        }
        const onGround = b.y <= gnd + 0.001;
        const sp = Math.hypot(b.vx, b.vz);
        if (onGround && sp > 0) {
          const ns = Math.max(0, sp - (4.2 + sp * 0.9) * dt);
          b.vx *= ns / sp;
          b.vz *= ns / sp;
        }
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (!reduced) b.yaw += b.wy * dt;
        b.wy *= Math.exp(-(onGround ? 3.5 : 0.4) * dt);
        // edges: the back wall bounces, the other edges drop you off the desk
        if (b.z - b.r < DESK.minZ) {
          b.z = DESK.minZ + b.r;
          b.vz = Math.abs(b.vz) * 0.45;
          sound.knock(0.3);
        }
        if (b.x < DESK.minX || b.x > DESK.maxX || b.z > DESK.maxZ) {
          b.state = "fall";
          if (b === docked) docked = null;
        }
        // a toy that slides onto the empty pad and stops there boots itself
        if (
          onGround &&
          b.game &&
          !docked &&
          sp < 1.4 &&
          Math.hypot(b.x - PAD.x, b.z - PAD.z) < 0.5
        )
          dock(b);
      } else if (b.state === "fall") {
        b.vy -= GRAV * dt;
        b.y += b.vy * dt;
        b.x += b.vx * dt;
        b.z += b.vz * dt;
        if (!reduced) {
          b.tvx += 6 * dt * Math.sign(b.vz || 1);
          b.tvz -= 6 * dt * Math.sign(b.vx || 1);
        }
        if (b.y < -7) respawn(b);
      } else if (b.state === "docked") {
        b.x = PAD.x;
        b.z = PAD.z;
        b.y = PAD.top;
        b.vx = b.vz = 0;
        if (!reduced) b.yaw += 0.35 * dt;
      }
      // wobble springs
      if (reduced) {
        b.tx = b.tz = b.tvx = b.tvz = 0;
        continue;
      }
      let txT = 0,
        tzT = 0;
      if (b.state === "held") {
        txT = clamp(b.vz * 0.045, -0.5, 0.5);
        tzT = clamp(-b.vx * 0.045, -0.5, 0.5);
      }
      const k = b.state === "fall" ? 0 : 95,
        c = b.state === "fall" ? 0 : 6.5;
      b.tvx += (-k * (b.tx - txT) - c * b.tvx) * dt;
      b.tvz += (-k * (b.tz - tzT) - c * b.tvz) * dt;
      b.tx += b.tvx * dt;
      b.tz += b.tvz * dt;
      if (b.state !== "fall") {
        b.tx = clamp(b.tx, -0.7, 0.7);
        b.tz = clamp(b.tz, -0.7, 0.7);
      }
    }
    collide();
  }

  function solid(b) {
    if (b.state === "free") return b.y < 0.6 ? 1 : 0;
    if (b.state === "held") return b.y < 0.5 ? 2 : 0;
    if (b.state === "docked") return 2;
    return 0;
  }

  function impulse(a, b, nx, nz, j) {
    const kt = 0.08;
    if (b) {
      b.tvx += nz * j * kt * b.inv;
      b.tvz -= nx * j * kt * b.inv;
    }
    if (a) {
      a.tvx -= nz * j * kt * a.inv;
      a.tvz += nx * j * kt * a.inv;
    }
    if (j > 1.2) sound.clack(clamp(j / 10, 0, 1));
    if ((a === duckBody || b === duckBody) && j > 2) {
      duckToy.squeeze();
      sound.squeak();
    }
  }

  function collide() {
    const E = 0.45;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i],
        sa = solid(a);
      if (!sa) continue;
      for (let k = i + 1; k < bodies.length; k++) {
        const b = bodies[k],
          sb = solid(b);
        if (!sb) continue;
        const dx = b.x - a.x,
          dz = b.z - a.z,
          d = Math.hypot(dx, dz),
          min = a.r + b.r;
        if (d >= min || d < 1e-5) continue;
        const nx = dx / d,
          nz = dz / d,
          over = min - d;
        const ia = sa === 2 ? 0 : a.inv,
          ib = sb === 2 ? 0 : b.inv;
        if (ia + ib === 0) continue;
        a.x -= (nx * over * ia) / (ia + ib);
        a.z -= (nz * over * ia) / (ia + ib);
        b.x += (nx * over * ib) / (ia + ib);
        b.z += (nz * over * ib) / (ia + ib);
        const rvx = b.vx - a.vx,
          rvz = b.vz - a.vz,
          vn = rvx * nx + rvz * nz;
        if (vn < 0) {
          const j = (-(1 + E) * vn) / (ia + ib);
          a.vx -= j * nx * ia;
          a.vz -= j * nz * ia;
          b.vx += j * nx * ib;
          b.vz += j * nz * ib;
          const vt = rvx * -nz + rvz * nx;
          a.wy += vt * 0.8 * ia;
          b.wy -= vt * 0.8 * ib;
          impulse(ia ? a : null, ib ? b : null, nx, nz, j);
        }
      }
      if (sa === 2) continue;
      for (const s of D.statics.circles) {
        const dx = a.x - s.x,
          dz = a.z - s.z,
          d = Math.hypot(dx, dz),
          min = a.r + s.r;
        if (d >= min || d < 1e-5) continue;
        const nx = dx / d,
          nz = dz / d;
        a.x = s.x + nx * min;
        a.z = s.z + nz * min;
        const vn = a.vx * nx + a.vz * nz;
        if (vn < 0) {
          a.vx -= (1 + E) * vn * nx;
          a.vz -= (1 + E) * vn * nz;
          impulse(null, a, nx, nz, -vn * 1.5);
        }
      }
      for (const s of D.statics.boxes) {
        const cx = clamp(a.x, s.x - s.hw, s.x + s.hw),
          cz = clamp(a.z, s.z - s.hd, s.z + s.hd);
        const dx = a.x - cx,
          dz = a.z - cz,
          d = Math.hypot(dx, dz);
        if (d >= a.r) continue;
        let nx, nz;
        if (d < 1e-5) {
          nx = 0;
          nz = 1;
          a.z = s.z + s.hd + a.r;
        } else {
          nx = dx / d;
          nz = dz / d;
          a.x = cx + nx * a.r;
          a.z = cz + nz * a.r;
        }
        const vn = a.vx * nx + a.vz * nz;
        if (vn < 0) {
          a.vx -= (1 + E) * vn * nx;
          a.vz -= (1 + E) * vn * nz;
          impulse(null, a, nx, nz, -vn * 1.5);
        }
      }
    }
  }

  function respawn(b) {
    b.state = "free";
    b.x = b.home.x;
    b.z = b.home.z;
    b.yaw = b.home.yaw;
    b.y = reduced ? 0 : 5.5;
    b.vy = 0;
    b.vx = b.vz = 0;
    b.wy = 0;
    b.tx = b.tz = b.tvx = b.tvz = 0;
  }

  // ---------------------------------------------------------------- tags: keep every card clear of every toy and every other card
  function placeTags(dt) {
    const s = tagScale();
    const hw = (TAG.w * s) / 2 + 0.06,
      hd = TAG_DEPTH * s + 0.06;
    const live = bodies.filter((b) => b.tag);
    for (const b of live) {
      const t = b.tag;
      t.tx = b.x;
      t.tz = b.z + tagOffset(b);
      if (b.state === "docked") {
        t.tx = b.home.x;
        t.tz = b.home.z + tagOffset(b);
      }
      // a toy near the front edge tucks its card against the edge, or behind it if there is no room
      if (t.tz + hd > DESK.maxZ)
        t.tz =
          DESK.maxZ - hd - b.z < b.r * 0.6
            ? b.z - tagOffset(b)
            : DESK.maxZ - hd;
    }
    for (let it = 0; it < 4; it++) {
      for (const b of live) {
        const t = b.tag;
        for (const o of bodies) {
          if (
            o.state === "fall" ||
            o.state === "fly" ||
            (o.state === "held" && o !== b)
          )
            continue;
          const cx = clamp(o.x, t.tx - hw, t.tx + hw),
            cz = clamp(o.z, t.tz - hd, t.tz + hd);
          const dx = cx - o.x,
            dz = cz - o.z,
            d = Math.hypot(dx, dz),
            rr = o.r + 0.04;
          if (d >= rr) continue;
          if (o === b) {
            t.tz += Math.sign(t.tz - o.z || 1) * (rr - d);
            continue;
          }
          const push = rr - d + 0.01;
          if (Math.abs(t.tx - o.x) > 0.25) t.tx += Math.sign(t.tx - o.x) * push;
          else t.tz += Math.sign(t.tz - o.z || 1) * push;
        }
      }
      for (let i = 0; i < live.length; i++)
        for (let k = i + 1; k < live.length; k++) {
          const A = live[i].tag,
            B = live[k].tag;
          const ox = hw * 2 - Math.abs(A.tx - B.tx),
            oz = hd * 2 - Math.abs(A.tz - B.tz);
          if (ox <= 0 || oz <= 0) continue;
          if (ox < oz * 3) {
            const d = (Math.sign(A.tx - B.tx || 1) * ox) / 2;
            A.tx += d;
            B.tx -= d;
          } else {
            const d = (Math.sign(A.tz - B.tz || 1) * oz) / 2;
            A.tz += d;
            B.tz -= d;
          }
        }
    }
    for (const b of live) {
      const t = b.tag;
      t.tx = clamp(t.tx, DESK.minX + hw, DESK.maxX - hw);
      t.tz = clamp(t.tz, DESK.minZ + hd, DESK.maxZ - hd);
      t.x = damp(t.x, t.tx, 10, dt);
      t.z = damp(t.z, t.tz, 10, dt);
      const want =
        b.state === "fall" ||
        b.state === "docked" ||
        (b.state === "fly" && b.fly?.to?.y > 0.1)
          ? 0
          : 1;
      t.show = reduced ? want : damp(t.show, want, 10, dt);
      t.root.visible = t.show > 0.02;
      t.root.position.set(t.x, groundAt(t.x, t.z), t.z);
      t.root.scale.set(s, s * t.show, s);
    }
  }

  // ---------------------------------------------------------------- docking and booting
  let ringFlash = 0,
    padWant = 0;
  function dock(b) {
    if (!b.game) {
      rejectDuck(b);
      return;
    }
    if (docked && docked !== b) sendHome(docked);
    docked = b;
    b.state = "docked";
    b.x = PAD.x;
    b.z = PAD.z;
    b.y = PAD.top;
    b.vx = b.vz = b.vy = 0;
    b.squash = 1;
    ringFlash = 1;
    sound.dock();
    setTimeout(() => sound.boot(), 90);
    screen.show(b.game, { quick: reduced });
    setTimeout(
      () => {
        if (docked === b) showCard(b.game);
      },
      reduced ? 120 : 650,
    );
  }
  function rejectDuck(b) {
    duckToy.squeeze();
    sound.squeak();
    flyTo(
      b,
      { x: PAD.x - 1.9, y: 0, z: PAD.z + 1.4, yaw: b.yaw + 1 },
      0.6,
      1.4,
      true,
      () => {
        b.state = "free";
      },
    );
  }
  function sendHome(b) {
    if (docked === b) docked = null;
    sound.eject();
    const { x, z, yaw } = b.home;
    flyTo(b, { x, y: 0, z, yaw }, 0.75, 1.8, true, () => {
      b.state = "free";
      b.squash = 0.6;
      sound.knock(0.4);
    });
  }
  function undock(b) {
    if (docked !== b) return;
    docked = null;
    screen.standby({ quick: reduced });
    sound.off();
    hideCard();
  }
  function requestBoot(b) {
    if (b === docked) {
      showCard(b.game);
      return;
    }
    if (!b.game) {
      duckToy.squeeze();
      sound.squeak();
      if (b.state === "free" && !reduced) {
        b.vy = 5;
        b.y = Math.max(b.y, 0.01);
      }
      return;
    }
    if (docked) sendHome(docked);
    flyTo(
      b,
      { x: PAD.x, y: PAD.top, z: PAD.z, yaw: 0.2 },
      0.6,
      1.9,
      false,
      () => dock(b),
    );
  }

  // ---------------------------------------------------------------- the cat
  const cat = D.cat;
  cat.root.rotation.y = -0.6;
  let swat = null,
    blinkT = 2,
    blink = 0;
  const catFocus = new THREE.Vector3(0, 0, 1);
  const pawRest = new THREE.Vector3();
  function catSwat() {
    if (swat) return;
    sound.meow();
    cat.root.updateMatrixWorld(true);
    pawRest.set(0.22, 0.18, 0.7).applyMatrix4(cat.root.matrixWorld);
    let best = null,
      bd = Infinity;
    for (const b of bodies) {
      if (b.state !== "free" || b.y > 0.3) continue;
      const d = Math.hypot(b.x - pawRest.x, b.z - pawRest.z);
      if (d < bd) {
        bd = d;
        best = b;
      }
    }
    swat = { t: 0, b: best, hit: false };
    cat.paw.visible = true;
  }
  const pawP = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  function updateCat(t, dt) {
    const focus = held ? held.body : hovered || (swat && swat.b) || docked;
    if (focus) catFocus.set(focus.x, 0.4, focus.z);
    else catFocus.set(PAD.x, 0.5, PAD.z + 1);
    cat.root.updateMatrixWorld(true);
    tmpV.copy(catFocus);
    cat.root.worldToLocal(tmpV);
    const ang = Math.atan2(tmpV.x, tmpV.z - 0.42);
    cat.head.rotation.y = damp(
      cat.head.rotation.y,
      clamp(ang, -0.8, 0.8),
      5,
      dt,
    );
    cat.head.rotation.x = damp(cat.head.rotation.x, 0.18, 5, dt);
    cat.head.rotation.z = reduced ? 0 : Math.sin(t * 0.7) * 0.05;
    blinkT -= dt;
    if (blinkT < 0) {
      blink = 1;
      blinkT = 2.5 + Math.random() * 4;
    }
    blink = Math.max(0, blink - dt * 7);
    const squint = swat ? 0.45 : 1;
    for (const e of cat.eyes)
      e.e.scale.y = Math.max(0.1, squint * (1 - Math.sin(blink * Math.PI)));
    cat.tailTip.rotation.z = reduced
      ? 0
      : Math.sin(t * 2.3) * 0.35 + (swat ? Math.sin(t * 14) * 0.3 : 0);
    if (!swat) return;
    swat.t += dt;
    const b = swat.b;
    let reach;
    if (!b) reach = Math.sin(Math.min(1, swat.t / 0.5) * Math.PI) * 0.4;
    else if (swat.t < 0.3) reach = swat.t / 0.3;
    else reach = Math.max(0, 1 - (swat.t - 0.3) / 0.35);
    const target = b
      ? tmpV.set(b.x, 0.25, b.z).addScaledVector(
          tmpV
            .clone()
            .set(b.x - pawRest.x, 0, b.z - pawRest.z)
            .normalize(),
          -b.r * 0.8,
        )
      : tmpV.set(pawRest.x - 0.6, 0.3, pawRest.z + 0.6);
    pawP.lerpVectors(
      pawRest,
      target,
      reduced ? Math.min(1, reach) : 1 - Math.pow(1 - reach, 2),
    );
    pawP.y = 0.2 + Math.sin(reach * Math.PI) * 0.35;
    const len = Math.max(0.05, pawP.distanceTo(pawRest));
    cat.pawArm.position.copy(pawRest).add(pawP).multiplyScalar(0.5);
    cat.pawArm.quaternion.setFromUnitVectors(
      up,
      tmpV.copy(pawP).sub(pawRest).normalize(),
    );
    cat.pawArm.scale.set(1, len / 1.2, 1);
    cat.pawPad.position.copy(pawP);
    if (b && !swat.hit && swat.t >= 0.3) {
      swat.hit = true;
      if (b.state === "free") {
        const dx = b.x - pawRest.x,
          dz = b.z - pawRest.z,
          d = Math.hypot(dx, dz) || 1;
        const sp = 12.5;
        b.vx = (dx / d) * sp + (dz / d) * 2;
        b.vz = (dz / d) * sp - (dx / d) * 2;
        b.vy = 3.5;
        b.y = Math.max(b.y, 0.02);
        b.wy = 9;
        kickTilt(b, 3);
        sound.knock(0.7);
        if (b === duckBody) {
          duckToy.squeeze();
          sound.squeak();
        }
      }
    }
    if (swat.t > 0.75) {
      swat = null;
      cat.paw.visible = false;
    }
  }

  // ---------------------------------------------------------------- pointer
  const ray = new THREE.Raycaster();
  ray.camera = camera;
  const ndc = new THREE.Vector2();
  const pickRoots = [
    ...bodies.map((b) => b.root),
    ...bodies.filter((b) => b.tag).map((b) => b.tag.root),
    ...D.clickables,
  ];
  for (const c of D.clickables)
    c.traverse((o) => {
      if (o.isSprite) o.raycast = () => {};
    });
  let hovered = null,
    held = null,
    press = null;
  const pointer = { x: 0, y: 0, nx: 0, ny: 0, inside: false };
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -CARRY);
  const hitP = new THREE.Vector3();

  function setNdc(e) {
    const r = canvasEl.getBoundingClientRect();
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    ndc.set(
      ((e.clientX - r.left) / r.width) * 2 - 1,
      -((e.clientY - r.top) / r.height) * 2 + 1,
    );
    pointer.nx = ndc.x;
    pointer.ny = ndc.y;
  }
  function pick() {
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects(pickRoots, true);
    const shown = (o) => {
      for (let x = o; x; x = x.parent) if (!x.visible) return false;
      return true;
    };
    for (const h of hits) {
      if (!shown(h.object)) continue;
      if (h.object.userData.body) return { body: h.object.userData.body };
      if (h.object.userData.click) return { click: h.object.userData.click };
    }
    return {};
  }
  function dragTarget() {
    ray.setFromCamera(ndc, camera);
    if (ray.ray.intersectPlane(plane, hitP)) {
      held.tx = clamp(hitP.x, DESK.minX + 0.4, DESK.maxX - 0.4);
      held.tz = clamp(hitP.z, DESK.minZ + 0.5, DESK.maxZ - 0.3);
    }
  }

  canvasEl.addEventListener("pointerdown", (e) => {
    sound.unlock();
    setNdc(e);
    const h = pick();
    if (h.body) {
      press = { body: h.body, x0: e.clientX, y0: e.clientY, id: e.pointerId };
      canvasEl.setPointerCapture(e.pointerId);
      hovered = h.body;
    } else if (h.click === "lamp") setMood(moodIdx + 1);
    else if (h.click === "cat") catSwat();
  });
  canvasEl.addEventListener("pointermove", (e) => {
    setNdc(e);
    pointer.inside = true;
    if (
      press &&
      !held &&
      Math.hypot(e.clientX - press.x0, e.clientY - press.y0) > 6
    )
      startDrag(press.body);
    if (held) dragTarget();
  });
  const endPress = (cancel) => {
    if (!press) return;
    const p = press;
    press = null;
    // a cancelled drag still drops the toy where it is; a cancelled tap boots nothing
    if (held) release();
    else if (!cancel) requestBoot(p.body);
  };
  canvasEl.addEventListener("pointerup", () => endPress(false));
  canvasEl.addEventListener("pointercancel", () => endPress(true));
  canvasEl.addEventListener("pointerleave", () => {
    pointer.inside = false;
    if (!press) hovered = null;
  });

  function startDrag(b) {
    if (b.state === "docked") undock(b);
    if (b.state === "fall") return;
    b.fly = null;
    b.flip = 0;
    b.state = "held";
    held = { body: b, tx: b.x, tz: b.z };
    b.vx = b.vz = b.vy = 0;
    dragTarget();
    sound.pick();
    body.classList.add("is-dragging");
    $("hint").classList.add("is-gone");
  }
  function release() {
    const b = held.body;
    held = null;
    body.classList.remove("is-dragging");
    if (Math.hypot(b.x - PAD.x, b.z - PAD.z) < PAD.r + 0.15) {
      if (!b.game) {
        b.state = "free";
        rejectDuck(b);
        return;
      }
      flyTo(
        b,
        { x: PAD.x, y: PAD.top, z: PAD.z, yaw: b.yaw },
        0.22,
        0.15,
        false,
        () => dock(b),
      );
      return;
    }
    b.state = "free";
    const sp = Math.hypot(b.vx, b.vz),
      cap = 16;
    if (sp > cap) {
      b.vx *= cap / sp;
      b.vz *= cap / sp;
    }
    if (!reduced) b.wy = (Math.random() - 0.5) * sp * 0.6;
  }

  // ---------------------------------------------------------------- framing: fit what matters into the free part of the screen
  const view = { target: new THREE.Vector3(), dist: 14, pitch: 0.62, fov: 30 };
  const cam = {
    target: new THREE.Vector3(0.3, 0.3, 0.3),
    dist: 14,
    pitch: 0.62,
    px: 0,
    py: 0,
  };
  let W = 1,
    H = 1,
    tall = false;
  const fitCam = new THREE.PerspectiveCamera();
  const fv = new THREE.Vector3(),
    right = new THREE.Vector3(),
    upV = new THREE.Vector3();
  function fit(points, pitch, fov, safe, alignBottom = false) {
    fitCam.fov = fov;
    fitCam.aspect = W / H;
    fitCam.near = 0.3;
    fitCam.far = 200;
    fitCam.updateProjectionMatrix();
    const target = new THREE.Vector3();
    points.forEach((p) => target.add(p));
    target.multiplyScalar(1 / points.length);
    let dist = 14;
    const sx0 = safe.x0 * 2 - 1,
      sx1 = safe.x1 * 2 - 1,
      sy0 = 1 - safe.y1 * 2,
      sy1 = 1 - safe.y0 * 2;
    for (let it = 0; it < 14; it++) {
      fitCam.position.set(
        target.x,
        target.y + Math.sin(pitch) * dist,
        target.z + Math.cos(pitch) * dist,
      );
      fitCam.lookAt(target);
      fitCam.updateMatrixWorld(true);
      let x0 = Infinity,
        x1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (const p of points) {
        fv.copy(p).project(fitCam);
        x0 = Math.min(x0, fv.x);
        x1 = Math.max(x1, fv.x);
        y0 = Math.min(y0, fv.y);
        y1 = Math.max(y1, fv.y);
      }
      const s = Math.max((x1 - x0) / (sx1 - sx0), (y1 - y0) / (sy1 - sy0));
      const halfH = Math.tan(THREE.MathUtils.degToRad(fov / 2)) * dist,
        halfW = halfH * fitCam.aspect;
      right.setFromMatrixColumn(fitCam.matrixWorld, 0);
      upV.setFromMatrixColumn(fitCam.matrixWorld, 1);
      const dcx = (x0 + x1) / 2 - (sx0 + sx1) / 2,
        dcy = alignBottom ? y0 - sy0 : (y0 + y1) / 2 - (sy0 + sy1) / 2;
      target
        .addScaledVector(right, dcx * halfW)
        .addScaledVector(upV, dcy * halfH);
      dist *= 1 + (s - 1) * 0.85;
    }
    return { target, dist };
  }
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function safeRect(open) {
    const top = ($("top")?.getBoundingClientRect().bottom || 56) + 10;
    const hint = $("hint");
    const hintTop =
      hint && !hint.classList.contains("is-gone")
        ? hint.getBoundingClientRect().top - 8
        : H - 16;
    if (open && card.classList.contains("is-open")) {
      const cr = card.getBoundingClientRect();
      if (tall)
        return {
          x0: 0.02,
          x1: 0.98,
          y0: top / H,
          y1: Math.max(top + 120, cr.top - 10) / H,
        };
      return {
        x0: 0.02,
        x1: Math.max(0.3, (cr.left - 24) / W),
        y0: top / H,
        y1: (H - 20) / H,
      };
    }
    return {
      x0: 0.015,
      x1: 0.985,
      y0: top / H,
      y1: Math.min(H - 16, hintTop) / H,
    };
  }
  function framing() {
    const open = body.classList.contains("has-card");
    const L = LAYOUTS[layoutKey];
    const ids = Object.keys(L).filter(
      (k) => k !== "tagScale" && k !== "tagTilt" && k !== "duck",
    );
    const s = L.tagScale;
    let pts, pitch, fov;
    if (open) {
      pts = [
        V(MONITOR.x - 2.2, 0.1, MONITOR.z + 1.1),
        V(MONITOR.x + 2.2, 0.1, MONITOR.z + 1.1),
        V(MONITOR.x - 2.2, 3.0, MONITOR.z + 1.0),
        V(MONITOR.x + 2.2, 3.0, MONITOR.z + 1.0),
        V(PAD.x, 0, PAD.z + PAD.r + 0.35),
      ];
      pitch = tall ? 0.5 : 0.4;
      fov = tall ? 38 : 30;
    } else if (tall) {
      pts = [
        V(MONITOR.x, 3.8, MONITOR.z - 0.4),
        V(MONITOR.x - 2.25, 1.6, MONITOR.z + 1.0),
        V(MONITOR.x + 2.25, 1.6, MONITOR.z + 1.0),
      ];
      for (const id of ids) {
        const [x, z] = L[id];
        const r = 0.75;
        pts.push(
          V(x - (TAG.w * s) / 2 - 0.05, 0, z + r + 0.2 + 2 * TAG_DEPTH * s),
          V(x + (TAG.w * s) / 2 + 0.05, 0, z + r + 0.2 + 2 * TAG_DEPTH * s),
          V(x, 0.9, z - r),
        );
      }
      pitch = 1.24;
      fov = 40;
    } else {
      pts = [
        V(MONITOR.x + 0.25, 3.85, MONITOR.z - 0.4),
        V(LAMP.head[0] - 0.5, LAMP.head[1] + 0.55, LAMP.head[2]),
        V(LAMP.base[0] - 0.8, 0, LAMP.base[1]),
      ];
      for (const id of ids) {
        const [x, z] = L[id];
        const r = 0.75;
        pts.push(
          V(x - (TAG.w * s) / 2, 0, z + r + 0.15 + 2 * TAG_DEPTH * s),
          V(x + (TAG.w * s) / 2, 0, z + r + 0.15 + 2 * TAG_DEPTH * s),
        );
      }
      pitch = 0.62;
      fov = 30;
    }
    // on a phone any spare height goes to the wall above, never to a void below the desk
    const f = fit(pts, pitch, fov, safeRect(open), tall && !open);
    view.target.copy(f.target);
    view.dist = f.dist;
    view.pitch = pitch;
    view.fov = fov;
  }
  cardListeners.add(() =>
    requestAnimationFrame(() => requestAnimationFrame(framing)),
  );
  // the card slides in, so measure it again once it has landed
  card.addEventListener("transitionend", (e) => {
    if (e.target === card && e.propertyName === "transform") framing();
  });

  // ---------------------------------------------------------------- render pipeline
  let composer = null,
    bloomPass = null,
    gtaoPass = null,
    finishPass = null,
    aaPass = null;
  function pixelRatio() {
    return Math.min(devicePixelRatio || 1, T.dpr) * (softwareGl ? 0.5 : 1);
  }
  function buildPipeline() {
    if (composer) {
      for (const p of composer.passes) p.dispose?.();
      composer.dispose();
      composer = bloomPass = gtaoPass = finishPass = aaPass = null;
    }
    const pr = pixelRatio();
    renderer.setPixelRatio(pr);
    renderer.setSize(W, H, false);
    screen.setDpr(pr);
    body.dataset.quality = T.name;
    body.classList.toggle("has-post", T.post);
    applyShadowSize();
    if (!T.post) return;
    const rt = new THREE.WebGLRenderTarget(
      Math.max(1, W * pr),
      Math.max(1, H * pr),
      { type: THREE.HalfFloatType },
    );
    composer = new EffectComposer(renderer, rt);
    composer.setPixelRatio(pr);
    composer.setSize(W, H);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new ShaderPass(ClampShader));
    if (T.ao) {
      gtaoPass = new GTAOPass(scene, camera, W * pr, H * pr);
      gtaoPass.blendIntensity = 0.9;
      gtaoPass.updateGtaoMaterial({
        radius: 0.5,
        distanceExponent: 1.6,
        thickness: 1.2,
        scale: 1.25,
        samples: 16,
        distanceFallOff: 1,
      });
      gtaoPass.updatePdMaterial({
        lumaPhi: 10,
        depthPhi: 2,
        normalPhi: 3,
        radius: 6,
        rings: 2,
        samples: 16,
      });
      // glows, glass and the light shafts are not solid: keep them out of the occlusion buffer
      const base = gtaoPass._overrideVisibility.bind(gtaoPass);
      gtaoPass._overrideVisibility = function () {
        base();
        const cache = this._visibilityCache;
        this.scene.traverse((o) => {
          if (
            o.visible &&
            (o.isSprite || (o.isMesh && o.material.transparent))
          ) {
            o.visible = false;
            cache.push(o);
          }
        });
      };
      composer.addPass(gtaoPass);
    }
    bloomPass = new UnrealBloomPass(new THREE.Vector2(W, H), 0.55, 0.6, 1.35);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());
    finishPass = new ShaderPass(FinishShader);
    finishPass.uniforms.uBlur.value = T.blur ? 0.0065 : 0;
    finishPass.uniforms.uGrain.value = T.grain;
    composer.addPass(finishPass);
    aaPass = T.aa === "smaa" ? new SMAAPass() : new FXAAPass();
    composer.addPass(aaPass);
    composer.setSize(W, H);
  }

  function resize() {
    W = innerWidth;
    H = innerHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    const wasTall = tall;
    tall = W / H < 0.85 || W <= 640;
    camera.updateProjectionMatrix();
    applyLayout(tall ? "tall" : "wide", layoutKey !== null && wasTall !== tall);
    if (composer) {
      composer.setPixelRatio(pixelRatio());
      composer.setSize(W, H);
    }
    if (finishPass)
      finishPass.uniforms.uRes.value.set(W * pixelRatio(), H * pixelRatio());
    framing();
  }
  addEventListener("resize", resize);
  W = innerWidth;
  H = innerHeight;
  tall = W / H < 0.85 || W <= 640;
  buildPipeline();
  resize();
  cam.target.copy(view.target);
  cam.dist = view.dist;
  cam.pitch = view.pitch;
  camera.fov = view.fov;
  camera.updateProjectionMatrix();

  // ---------------------------------------------------------------- frame-time watchdog: step down a tier after sustained slow frames
  const perf = { acc: 0, n: 0, slow: 0, since: performance.now() + 4000 };
  function watch(rawDt, now) {
    if (forcedTier || tierName === "low" || rawDt > 0.5 || now < perf.since)
      return;
    perf.acc += rawDt;
    perf.n++;
    if (perf.acc < 2) return;
    const avg = perf.acc / perf.n;
    perf.acc = 0;
    perf.n = 0;
    perf.slow = avg > 1 / 28 ? perf.slow + 1 : 0;
    if (perf.slow >= 2) {
      tierName = ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(tierName) + 1)];
      T = TIERS[tierName];
      perf.slow = 0;
      perf.since = now + 4000;
      buildPipeline();
      resize();
    }
  }

  // ---------------------------------------------------------------- frame loop
  let last = performance.now(),
    time = 0;
  const pos = moteGeo.attributes.position,
    col = moteGeo.attributes.color;
  const moonDir = D.moon.aim.clone().sub(D.moon.from).normalize();
  const moonTan = Math.tan(moon.angle) * 0.92;
  const moteWarm = new THREE.Color(),
    moteCool = new THREE.Color("#b8ccff");
  // any failure while drawing, on the first frame or the thousandth, swaps the desk for the list
  function frame(now) {
    if (body.dataset.desk === "fallback") return;
    try {
      drawFrame(now);
    } catch (err) {
      reportDeskFailure(err);
      fallBack();
      return;
    }
    if (!body.dataset.desk) body.dataset.desk = "ready";
    requestAnimationFrame(frame);
  }
  function drawFrame(now) {
    // the first rAF timestamp can predate the clock reading taken at start-up, so never step backwards
    const rawDt = Math.max(0, (now - last) / 1000);
    const dt = Math.min(1 / 20, rawDt);
    last = now;
    time += dt;
    const t = time;
    watch(rawDt, now);

    // hover
    if (!held && !press && pointer.inside) {
      const h = pick();
      hovered = h.body || null;
      canvasEl.style.cursor = h.body ? "grab" : h.click ? "pointer" : "";
    } else if (held) canvasEl.style.cursor = "grabbing";

    // physics, two substeps
    step(dt / 2);
    step(dt / 2);

    // visuals per toy
    for (const b of bodies) {
      const isHov =
        (hovered === b && b.state !== "fly") || (held && held.body === b);
      b.hover = damp(b.hover, isHov ? 1 : 0, 12, dt);
      const lift = b.state === "held" ? 0 : b.hover * 0.38;
      b.squash = Math.max(0, b.squash - dt * 3.5);
      const sq = reduced ? 0 : Math.sin(b.squash * Math.PI) * 0.16;
      b.root.position.set(b.x, b.y + lift, b.z);
      b.tiltG.rotation.set(b.tx + b.flip, 0, b.tz);
      b.yawG.rotation.y = b.yaw;
      b.squashG.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5);
      b.toy.update({
        t,
        dt,
        body: b,
        hover: b.hover,
        docked: b.state === "docked",
        reduced,
        sound,
      });
      // contact shadow: tight and dark on the desk, spreading and fading as the toy rises
      const gnd = b.state === "fall" ? -10 : groundAt(b.x, b.z);
      const h = Math.max(0, b.y + lift - gnd);
      b.blob.visible = b.state !== "fall" && b.y > -0.5;
      b.blob.position.set(b.x, gnd + 0.046, b.z);
      const s = b.r * 2.2 * (1 + h * 0.5);
      b.blob.scale.set(s, s, 1);
      b.blob.material.opacity = 0.62 * clamp(1 - h / 2.4, 0.12, 1);
    }
    placeTags(dt);

    // pad: glows harder when a toy hovers over it
    const overPad =
      held &&
      Math.hypot(held.body.x - PAD.x, held.body.z - PAD.z) < PAD.r + 0.15;
    padWant = damp(padWant, overPad ? 1 : held ? 0.45 : 0, 8, dt);
    ringFlash = Math.max(0, ringFlash - dt * 1.6);
    const pulse = reduced ? 0.5 : 0.5 + Math.sin(t * 3) * 0.5;
    D.ringMat.emissiveIntensity =
      1.2 + padWant * (1.5 + pulse) + ringFlash * 4 + (docked ? 0.3 : 0);
    D.padTopMat.emissiveIntensity = 0.45 + padWant * 1.2 + ringFlash * 2;
    D.padGlow.material.opacity =
      0.14 + padWant * 0.35 + ringFlash * 0.6 + (docked ? 0.15 : 0);
    const rs = 1 + padWant * 0.05 + ringFlash * 0.08;
    D.ring.scale.set(rs, rs, 1);
    const glowCol = docked
      ? docked.game.colors[0] === "#f5efe0"
        ? docked.game.colors[1]
        : docked.game.colors[0]
      : "#38e1ff";
    tmpC.set(glowCol);
    D.ringMat.emissive.lerp(tmpC, 0.1);
    D.ringMat.color.lerp(tmpC, 0.1);
    D.padGlow.material.color.lerp(tmpC, 0.1);

    // lamp mood
    const M = MOODS[moodIdx];
    const k = reduced ? 1 : 1 - Math.exp(-4 * dt);
    for (const key of COLOR_KEYS) cur[key].lerp(tmpC.set(M[key]), k);
    for (const key of NUM_KEYS) cur[key] = lerp(cur[key], M[key], k);
    lampFlick = Math.max(0, lampFlick - dt * 2.5);
    const flick = reduced
      ? 1
      : 1 - (lampFlick > 0.6 ? (Math.sin(t * 90) > 0 ? 0.6 : 0) : 0);
    spot.color.copy(cur.spot);
    spot.intensity = cur.spotI * flick;
    spot.shadow.autoUpdate = spot.intensity > 0.5;
    hemi.color.copy(cur.sky);
    hemi.groundColor.copy(cur.ground);
    hemi.intensity = cur.hemiI;
    rim.color.copy(cur.rim);
    rim.intensity = cur.rimI;
    fill.intensity = cur.fill;
    moon.intensity = cur.moonI;
    moon.shadow.autoUpdate = cur.moonI > 0.05;
    D.moon.shaftMat.uniforms.uOpacity.value = cur.shaft;
    rimM.intensity = cur.rimMI;
    rimC.intensity = cur.rimCI;
    scene.background.copy(cur.bg);
    scene.fog.color.copy(cur.bg);
    D.wallMat.color.copy(wallBase).multiply(cur.wall);
    D.skyMat.color.setScalar(cur.skyK);
    for (const m of tagMats) m.emissiveIntensity = cur.tagGlow;
    D.bulbMat.emissive.copy(cur.bulb);
    D.bulbMat.emissiveIntensity = cur.bulbI * flick;
    D.bulbGlow.material.color.copy(cur.bulb);
    D.bulbGlow.material.opacity =
      (composer ? 0.35 : 0.7) * Math.min(1, cur.bulbI / 3) * flick;
    D.innerShade.material.uniforms.uColor.value.copy(cur.bulb);
    D.innerShade.material.uniforms.uI.value = cur.shade * flick;
    coneMat.uniforms.uColor.value.copy(cur.spot);
    coneMat.uniforms.uOpacity.value = cur.cone * flick;
    scene.environmentIntensity = cur.envI;
    renderer.toneMappingExposure = cur.exposure;
    lampNod = Math.max(0, lampNod - dt * 2.2);
    D.head.position.set(
      LAMP.head[0],
      LAMP.head[1] +
        (reduced ? 0 : Math.sin(lampNod * Math.PI * 3) * 0.06 * lampNod),
      LAMP.head[2],
    );
    if (finishPass) {
      const u = finishPass.uniforms;
      u.uShadow.value.copy(cur.gradeShadow);
      u.uHigh.value.copy(cur.gradeHigh);
      u.uSat.value = cur.sat;
      u.uTime.value = reduced ? 0 : t;
      u.uVig.value = 0.5;
    }

    // monitor
    const sc = screen.update(t, Math.min(0.12, rawDt), {
      level: 1.35 + (cur.mon - 1) * 0.45,
    });
    const lvl = sc.level + sc.flare * 1.5;
    D.bloom.material.color.lerp(tmpC, 0.1);
    D.bloom.material.opacity = damp(
      D.bloom.material.opacity,
      composer
        ? 0.02 + lvl * 0.035 * cur.mon + sc.flare * 0.25
        : 0.1 + lvl * 0.32 * cur.mon + sc.flare * 0.4,
      10,
      dt,
    );
    // up close the big bright tube would haze the whole frame, so the bloom eases off while a toy is docked
    if (bloomPass)
      bloomPass.strength = damp(
        bloomPass.strength,
        docked ? 0.28 : 0.55,
        3,
        dt,
      );
    monLight.color.lerp(tmpC, 0.1);
    monLight.intensity = damp(
      monLight.intensity,
      (1.4 + lvl * 4.5) * cur.mon,
      8,
      dt,
    );
    D.ledMat.emissive.set(sc.on ? "#4dff8a" : "#ff4a5a");
    D.ledMat.color.copy(D.ledMat.emissive);

    // dust motes: lit inside the lamp cone, or inside the moonbeam
    const dir = D.lampDir;
    const tanA = Math.tan(0.7) * 0.85;
    const lampW = Math.min(1, cur.spotI / 30),
      moonW = Math.min(1, cur.moonI / 4);
    moteWarm.copy(cur.spot);
    for (let i = 0; i < NM; i++) {
      const j = i * 3;
      const ph = mseed[j],
        spd = mseed[j + 1];
      if (!reduced) {
        mp[j] += Math.sin(t * 0.3 * spd + ph) * 0.0025;
        mp[j + 1] += (Math.sin(t * 0.21 + ph * 2) * 0.5 + 0.15) * 0.0016 * spd;
        mp[j + 2] += Math.cos(t * 0.27 * spd + ph) * 0.0025;
        if (mp[j + 1] > 5.6) mp[j + 1] = 0.2;
        if (mp[j + 1] < 0.15) mp[j + 1] = 5.4;
      }
      let br = 0,
        bm = 0;
      {
        const vx = mp[j] - headPos.x,
          vy = mp[j + 1] - headPos.y,
          vz = mp[j + 2] - headPos.z;
        const along = vx * dir.x + vy * dir.y + vz * dir.z;
        if (along > 0.3) {
          const rx = vx - dir.x * along,
            ry = vy - dir.y * along,
            rz = vz - dir.z * along;
          br = clamp(
            1 - Math.sqrt(rx * rx + ry * ry + rz * rz) / (along * tanA),
            0,
            1,
          );
        }
      }
      if (moonW > 0.01) {
        const vx = mp[j] - moon.position.x,
          vy = mp[j + 1] - moon.position.y,
          vz = mp[j + 2] - moon.position.z;
        const along = vx * moonDir.x + vy * moonDir.y + vz * moonDir.z;
        if (along > 0.3 && mp[j + 2] > DESK.minZ) {
          const rx = vx - moonDir.x * along,
            ry = vy - moonDir.y * along,
            rz = vz - moonDir.z * along;
          bm = clamp(
            1 - Math.sqrt(rx * rx + ry * ry + rz * rz) / (along * moonTan),
            0,
            1,
          );
        }
      }
      const tw = 0.55 + 0.45 * Math.sin(t * (1 + mseed[j + 2] * 2) + ph);
      br = br * br * tw * lampW;
      bm = Math.min(1, bm * 2) * tw * moonW * 0.8;
      col.array[j] = moteWarm.r * br + moteCool.r * bm;
      col.array[j + 1] = moteWarm.g * br + moteCool.g * bm;
      col.array[j + 2] = moteWarm.b * br + moteCool.b * bm;
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;

    // steam
    for (const s of D.steam) {
      const p = (s.phase + t * 0.22) % 1;
      s.s.position.set(
        s.x + Math.sin(p * 5 + t * 0.8 + s.phase * 6) * 0.14 * p,
        0.85 + p * 1.7,
        s.z + Math.cos(p * 4 + s.phase * 3) * 0.08 * p,
      );
      s.s.material.opacity = Math.sin(p * Math.PI) * 0.16 * (reduced ? 0.6 : 1);
      s.s.scale.setScalar(0.3 + p * 0.8);
    }
    // fairy lights twinkle
    for (const f of D.fairy) {
      const tw = reduced ? 0.8 : 0.65 + Math.sin(t * 1.4 + f.phase) * 0.35;
      f.m.emissiveIntensity = (1.4 + tw * 1.8) * cur.fairy;
      f.gl.material.opacity =
        (composer ? 0.16 : 0.3) * (0.5 + tw * 0.6) * Math.min(1.6, cur.fairy);
    }

    updateCat(t, dt);

    // camera: ease toward the framing, sway with the pointer
    const ck = reduced ? 1 : 1 - Math.exp(-3.2 * dt);
    cam.target.lerp(view.target, ck);
    cam.dist = lerp(cam.dist, view.dist, ck);
    cam.pitch = lerp(cam.pitch, view.pitch, ck);
    if (Math.abs(camera.fov - view.fov) > 0.01) {
      camera.fov = lerp(camera.fov, view.fov, ck);
      camera.updateProjectionMatrix();
    }
    const sway = reduced ? 0 : 1;
    cam.px = damp(cam.px, pointer.nx * sway, 2.5, dt);
    cam.py = damp(cam.py, pointer.ny * sway, 2.5, dt);
    const yaw = cam.px * 0.05,
      pitch = cam.pitch - cam.py * 0.025;
    camera.position.set(
      cam.target.x + Math.sin(yaw) * Math.cos(pitch) * cam.dist,
      cam.target.y + Math.sin(pitch) * cam.dist,
      cam.target.z + Math.cos(yaw) * Math.cos(pitch) * cam.dist,
    );
    camera.lookAt(cam.target);

    if (composer) composer.render(dt);
    else renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);

  body.classList.add("is-ready");
  return {
    bootById(id) {
      const b = bodies.find((x) => x.id === id);
      if (!b) {
        // a game without a toy on the desk still gets its card
        if (docked) {
          const d = docked;
          undock(d);
          sendHome(d);
        }
        showCard(byId.get(id));
        return;
      }
      if (b.state === "held") return;
      if (b.state === "fall") respawn(b);
      requestBoot(b);
    },
    eject() {
      if (!docked) {
        hideCard();
        return;
      }
      const b = docked;
      undock(b);
      sendHome(b);
    },
  };
}
