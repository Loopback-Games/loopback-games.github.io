// The monitor's picture. A 2D canvas draws the content (standby, boot card, game picture);
// a shader on the tube face turns it into a CRT: barrel bulge, scanlines, an aperture mask,
// edge falloff, phosphor glow and a boot sequence with a degauss wobble.
import * as THREE from "three";
import { seeded } from "./kit.js";

const TAU = Math.PI * 2;
const W = 640,
  H = 480;
const SANS = '"Adwaita Sans", "Cantarell", "Segoe UI", system-ui, sans-serif';

const crtVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const crtFragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform float uTime, uLevel, uFlare, uWarp, uOn, uDpr, uMask;
  uniform vec3 uTint;
  varying vec2 vUv;

  vec2 barrel(vec2 uv, float k) {
    vec2 c = uv * 2.0 - 1.0;
    c *= 1.0 + k * dot(c, c);
    return c * 0.5 + 0.5;
  }

  void main() {
    vec2 uv = barrel(vUv, 0.075);
    // degauss wobble while the tube settles after power-on
    uv.x += uWarp * sin(uv.y * 38.0 + uTime * 26.0) * 0.006;
    uv.y += uWarp * sin(uv.x * 9.0 + uTime * 17.0) * 0.003;
    vec2 inb = step(vec2(0.0), uv) * step(uv, vec2(1.0));
    float inside = inb.x * inb.y;

    float ca = 0.0011 + uWarp * 0.006;
    vec3 col;
    col.r = texture2D(uTex, uv + vec2(ca, 0.0)).r;
    col.g = texture2D(uTex, uv).g;
    col.b = texture2D(uTex, uv - vec2(ca, 0.0)).b;

    // scanlines: dark gaps that bright phosphor bleeds over
    float lum = dot(col, vec3(0.299, 0.587, 0.114));
    float sl = 0.5 + 0.5 * cos(uv.y * 240.0 * 6.2831853);
    col *= mix(1.0, mix(0.62, 0.9, lum), sl);

    // aperture grille, locked to screen pixels so it never shimmers into moire
    float px = mod(gl_FragCoord.x / max(uDpr, 1.0), 3.0);
    vec3 mask = vec3(px < 1.0 ? 1.0 : 0.78, (px >= 1.0 && px < 2.0) ? 1.0 : 0.78, px >= 2.0 ? 1.0 : 0.78);
    col *= mix(vec3(1.0), mask, uMask);

    // the tube's corners fall off into the bezel
    vec2 e = uv * (1.0 - uv);
    float edge = clamp(pow(e.x * e.y * 16.0, 0.32), 0.0, 1.0);
    col *= edge;

    // a faint grey-teal glow of the lit phosphor, then brightness and the boot flash
    col += vec3(0.012, 0.03, 0.035) * uOn * edge;
    col *= uLevel;
    col += uFlare * mix(vec3(0.8, 0.95, 1.0), uTint, 0.25) * edge * 2.2;
    col *= inside;
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export function createScreen(mesh, games, { dpr = 1, mask = 1 } = {}) {
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: tex },
      uTime: { value: 0 },
      uLevel: { value: 1 },
      uFlare: { value: 0 },
      uWarp: { value: 0 },
      uOn: { value: 0 },
      uDpr: { value: dpr },
      uMask: { value: mask },
      uTint: { value: new THREE.Color("#38e1ff") },
    },
    vertexShader: crtVertex,
    fragmentShader: crtFragment,
    toneMapped: false,
  });
  mesh.material = material;

  // offscreen layer for the current picture
  const pic = document.createElement("canvas");
  pic.width = W;
  pic.height = H;
  const pc = pic.getContext("2d");

  const images = new Map();
  for (const g of games) {
    if (!g.shot) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = g.shot;
    images.set(g.id, img);
  }

  // boot runs 0..1 over BOOT seconds: dot, line, raster opens on a boot card, progress, then the picture
  const BOOT = 1.7;
  const st = {
    mode: "standby",
    game: null,
    t: 0,
    boot: 1,
    off: 0,
    next: null,
    quick: false,
    lastDraw: -1,
  };

  // the shots are wide and the tube is 4:3: show the whole shot inside the curved glass, over a
  // dimmed, blurred copy of itself, so logos at the edges are never cropped
  function cover(img) {
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const w = img.naturalWidth * s,
      h = img.naturalHeight * s;
    pc.save();
    pc.filter = "blur(14px)";
    pc.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    pc.restore();
    pc.fillStyle = "rgba(4,8,14,0.62)";
    pc.fillRect(0, 0, W, H);
    const c = Math.min(
      (W * 0.86) / img.naturalWidth,
      (H * 0.6) / img.naturalHeight,
    );
    const cw = img.naturalWidth * c,
      ch = img.naturalHeight * c;
    pc.drawImage(img, (W - cw) / 2, 76, cw, ch);
  }

  function art(g, t) {
    const [a, b, dark] = g.colors;
    const grd = pc.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, dark);
    grd.addColorStop(1, b);
    pc.fillStyle = grd;
    pc.fillRect(0, 0, W, H);
    const r = seeded(g.id);
    if (g.id === "null-protocol") {
      for (let i = 0; i < 140; i++) {
        const z = (r() + t * 0.08) % 1;
        const x = W / 2 + (r() - 0.5) * W * 1.6 * z,
          y = H / 2 - 40 + (r() - 0.5) * H * 1.4 * z;
        pc.fillStyle = `rgba(200,250,255,${z})`;
        pc.fillRect(x, y, 1 + z * 3, 1 + z * 3);
      }
      pc.save();
      pc.translate(W / 2, H / 2 - 50);
      pc.rotate(Math.sin(t) * 0.08);
      pc.fillStyle = a;
      pc.beginPath();
      pc.moveTo(0, -60);
      pc.lineTo(110, 40);
      pc.lineTo(20, 24);
      pc.lineTo(0, 50);
      pc.lineTo(-20, 24);
      pc.lineTo(-110, 40);
      pc.closePath();
      pc.fill();
      pc.fillStyle = "#ffffff";
      pc.beginPath();
      pc.ellipse(0, -8, 12, 24, 0, 0, TAU);
      pc.fill();
      pc.restore();
    } else if (g.id === "roots-of-iron") {
      pc.fillStyle = "#ffd88a";
      pc.beginPath();
      pc.arc(W * 0.72, 120, 46, 0, TAU);
      pc.fill();
      for (let row = 0; row < 4; row++) {
        const y = 230 + row * 44;
        pc.fillStyle = row % 2 ? "#5a3c24" : "#4a3020";
        pc.fillRect(0, y, W, 44);
        for (let i = 0; i < 9; i++) {
          const x = 40 + i * 72 + (row % 2) * 30;
          const h = 10 + ((i + row) % 3) * 8 + Math.sin(t * 2 + i) * 2;
          pc.fillStyle = a;
          pc.beginPath();
          pc.ellipse(x - 9, y + 10 - h * 0.4, 10, 5, -0.5, 0, TAU);
          pc.fill();
          pc.beginPath();
          pc.ellipse(x + 9, y + 10 - h * 0.5, 10, 5, 0.5, 0, TAU);
          pc.fill();
        }
      }
    } else {
      // treeline: layered pines and a pair of headlights
      for (let layer = 0; layer < 3; layer++) {
        pc.fillStyle =
          layer === 0 ? "#244d30" : layer === 1 ? "#1b3a25" : "#10241a";
        for (let i = 0; i < 12; i++) {
          const x =
            ((((i * 70 + layer * 30 - t * (10 + layer * 18)) % (W + 80)) +
              W +
              80) %
              (W + 80)) -
            40;
          const h = 120 + layer * 40 + (i % 3) * 20,
            y = 300 + layer * 20;
          pc.beginPath();
          pc.moveTo(x, y - h);
          pc.lineTo(x + 36 + layer * 6, y);
          pc.lineTo(x - 36 - layer * 6, y);
          pc.fill();
        }
      }
      pc.fillStyle = "#16231a";
      pc.fillRect(0, 320, W, H);
      const hl = pc.createRadialGradient(W / 2, 340, 4, W / 2, 340, 160);
      hl.addColorStop(0, "rgba(255,220,140,0.9)");
      hl.addColorStop(1, "rgba(255,220,140,0)");
      pc.fillStyle = hl;
      pc.fillRect(0, 200, W, 280);
    }
  }

  function loopMark(cx, cy, rad, spin, c1, c2) {
    pc.save();
    pc.shadowColor = c1;
    pc.shadowBlur = 24;
    pc.strokeStyle = c1;
    pc.lineWidth = rad * 0.22;
    pc.lineCap = "round";
    pc.beginPath();
    pc.arc(cx, cy, rad, spin + 0.5, spin + TAU - 0.4);
    pc.stroke();
    pc.fillStyle = c2;
    pc.shadowColor = c2;
    pc.beginPath();
    pc.arc(
      cx + Math.cos(spin + 0.5) * rad,
      cy + Math.sin(spin + 0.5) * rad,
      rad * 0.26,
      0,
      TAU,
    );
    pc.fill();
    pc.restore();
  }

  function standby(t) {
    pc.strokeStyle = "rgba(56,225,255,0.08)";
    pc.lineWidth = 1;
    for (let x = 0; x < W; x += 32) {
      pc.beginPath();
      pc.moveTo(x, 0);
      pc.lineTo(x, H);
      pc.stroke();
    }
    for (let y = 0; y < H; y += 32) {
      pc.beginPath();
      pc.moveTo(0, y);
      pc.lineTo(W, y);
      pc.stroke();
    }
    const cx = W / 2,
      cy = 190;
    loopMark(cx, cy, 62, t * 1.4, "#38e1ff", "#ff3dbb");
    pc.fillStyle = "#aef4ff";
    pc.font = `700 36px ${SANS}`;
    pc.textAlign = "center";
    pc.fillText("Drop a toy on the pad", cx, 330);
    pc.font = `500 25px ${SANS}`;
    pc.fillStyle = "rgba(174,244,255,0.62)";
    pc.fillText("or click one to boot it", cx, 370);
    pc.font = `700 36px ${SANS}`;
    const tw = pc.measureText("Drop a toy on the pad").width;
    if (Math.floor(t * 2) % 2) {
      pc.fillStyle = "#aef4ff";
      pc.fillRect(cx + tw / 2 + 8, 304, 14, 30);
    }
    pc.textAlign = "left";
  }

  /** The boot card: the game's colors, a spinning loop and a quick progress bar. */
  function bootCard(g, p, t) {
    const [a, b, dark] = g.colors;
    pc.fillStyle = dark;
    pc.fillRect(0, 0, W, H);
    const glow = pc.createRadialGradient(
      W / 2,
      H / 2 - 30,
      10,
      W / 2,
      H / 2 - 30,
      320,
    );
    glow.addColorStop(0, `${b}66`);
    glow.addColorStop(1, `${b}00`);
    pc.fillStyle = glow;
    pc.fillRect(0, 0, W, H);
    const ink = g.colors[0] === "#f5efe0" ? g.colors[1] : a;
    loopMark(W / 2, 170, 52, t * 5, ink, "#ffffff");
    pc.fillStyle = "#ffffff";
    pc.font = `800 40px ${SANS}`;
    pc.textAlign = "center";
    pc.fillText(g.title, W / 2, 300);
    pc.font = `600 22px ${SANS}`;
    pc.fillStyle = "rgba(255,255,255,0.7)";
    pc.fillText("Booting", W / 2, 340);
    pc.textAlign = "left";
    const bw = 300,
      bx = (W - bw) / 2,
      by = 372;
    pc.fillStyle = "rgba(255,255,255,0.16)";
    roundRect(pc, bx, by, bw, 14, 7);
    pc.fill();
    pc.fillStyle = ink;
    roundRect(pc, bx, by, Math.max(14, bw * p), 14, 7);
    pc.fill();
  }

  function gamePicture(g, t) {
    const img = images.get(g.id);
    if (img && img.complete && img.naturalWidth) cover(img);
    else art(g, t);
    const band = pc.createLinearGradient(0, H * 0.7, 0, H);
    band.addColorStop(0, "rgba(0,0,0,0)");
    band.addColorStop(1, "rgba(0,0,0,0.7)");
    pc.fillStyle = band;
    pc.fillRect(0, H * 0.7, W, H * 0.3);
    pc.save();
    pc.shadowColor = g.colors[0];
    pc.shadowBlur = 18;
    pc.fillStyle = "#ffffff";
    let size = 46;
    pc.font = `800 ${size}px ${SANS}`;
    while (pc.measureText(g.title).width > W - 80 && size > 30) {
      size -= 2;
      pc.font = `800 ${size}px ${SANS}`;
    }
    pc.fillText(g.title, 40, H - 62);
    pc.restore();
    pc.fillStyle = "rgba(255,255,255,0.82)";
    pc.font = `500 25px ${SANS}`;
    pc.fillText(g.tagline, 40, H - 28);
    const label =
      g.status === "play"
        ? "Ready to play"
        : g.status === "source"
          ? "Source on GitHub"
          : "Coming soon";
    pc.font = `700 21px ${SANS}`;
    const lw = pc.measureText(label).width + 30;
    pc.fillStyle = g.status === "soon" ? "rgba(255,255,255,0.18)" : g.colors[0];
    roundRect(pc, W - lw - 30, 28, lw, 38, 19);
    pc.fill();
    pc.fillStyle = g.status === "soon" ? "#ffffff" : "#0b0f1a";
    pc.fillText(label, W - lw - 15, 54);
  }

  function picture(t) {
    pc.globalCompositeOperation = "source-over";
    pc.fillStyle = "#04100f";
    pc.fillRect(0, 0, W, H);
    const g = st.game;
    if (st.mode === "standby" || !g) {
      standby(t);
      return;
    }
    const p = st.boot;
    if (!st.quick && p < 0.72)
      bootCard(g, Math.min(1, Math.max(0, (p - 0.3) / 0.38)), t);
    else gamePicture(g, t);
  }

  function draw(t) {
    picture(t);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (st.off > 0) {
      // collapsing to a line, then a dot
      const k = st.off;
      const h = Math.max(2, H * (1 - Math.min(1, k * 1.6)));
      const w = k > 0.62 ? Math.max(4, W * (1 - (k - 0.62) / 0.38)) : W;
      ctx.drawImage(pic, 0, 0, W, H, (W - w) / 2, (H - h) / 2, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.fillStyle = `rgba(220,250,255,${0.4 + k * 0.5})`;
      ctx.fillRect((W - w) / 2, (H - h) / 2, w, h);
    } else if (st.boot < 1) {
      const p = st.boot;
      if (st.quick) {
        ctx.globalAlpha = p;
        ctx.drawImage(pic, 0, 0);
        ctx.globalAlpha = 1;
      } else if (p < 0.05) {
        // a hot dot in the middle
        const r = 4 + (p / 0.05) * 6;
        const g = ctx.createRadialGradient(
          W / 2,
          H / 2,
          0,
          W / 2,
          H / 2,
          r * 4,
        );
        g.addColorStop(0, "#ffffff");
        g.addColorStop(0.3, "rgba(220,250,255,0.9)");
        g.addColorStop(1, "rgba(220,250,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      } else if (p < 0.14) {
        // the dot stretches into a line
        const w = W * ((p - 0.05) / 0.09);
        ctx.fillStyle = "#eafcff";
        ctx.fillRect((W - w) / 2, H / 2 - 2, w, 4);
        ctx.fillStyle = "rgba(200,245,255,0.35)";
        ctx.fillRect((W - w) / 2, H / 2 - 10, w, 20);
      } else if (p < 0.3) {
        // the raster opens vertically, over-bright
        const q = (p - 0.14) / 0.16;
        const ease = 1 - Math.pow(1 - q, 3);
        const h = Math.max(4, H * ease);
        ctx.drawImage(pic, 0, (H - h) / 2, W, h, 0, (H - h) / 2, W, h);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(230,252,255,${(1 - q) * 0.85})`;
        ctx.fillRect(0, (H - h) / 2, W, h);
      } else if (p >= 0.72 && p < 0.8) {
        // cut from the boot card to the game with a white flash
        ctx.drawImage(pic, 0, 0);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255,255,255,${(1 - (p - 0.72) / 0.08) * 0.7})`;
        ctx.fillRect(0, 0, W, H);
      } else {
        ctx.drawImage(pic, 0, 0);
      }
    } else {
      ctx.drawImage(pic, 0, 0);
    }
    ctx.globalCompositeOperation = "source-over";
    // a slow rolling bar, the one thing the shader does not do
    const by = ((t * 70) % (H + 200)) - 100;
    const bar = ctx.createLinearGradient(0, by - 70, 0, by + 70);
    bar.addColorStop(0, "rgba(255,255,255,0)");
    bar.addColorStop(0.5, "rgba(255,255,255,0.045)");
    bar.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = bar;
    ctx.fillRect(0, by - 70, W, 140);
    tex.needsUpdate = true;
  }

  const u = material.uniforms;
  let warp = 0;
  return {
    state: st,
    material,
    /** Show a game. Switching from one game to another collapses the old picture first. */
    show(game, { quick = false } = {}) {
      st.quick = quick;
      if (st.mode === "on" && st.game && !quick) {
        st.next = game;
        st.off = 0.0001;
      } else {
        st.game = game;
        st.mode = "on";
        st.boot = quick ? 0.0001 : 0;
        st.off = 0;
      }
    },
    standby({ quick = false } = {}) {
      st.quick = quick;
      if (st.mode === "on" && !quick) {
        st.next = "standby";
        st.off = 0.0001;
      } else {
        st.mode = "standby";
        st.game = null;
        st.boot = quick ? 0.0001 : 0;
        st.off = 0;
      }
    },
    setDpr(v) {
      u.uDpr.value = v;
    },
    /** Returns the screen brightness (0..1.6) for the bloom and spill light. */
    update(t, dt, { level = 1 } = {}) {
      st.t = t;
      let flare = 0;
      if (st.off > 0) {
        st.off += dt / 0.28;
        if (st.off >= 1) {
          st.off = 0;
          if (st.next === "standby") {
            st.mode = "standby";
            st.game = null;
          } else if (st.next) {
            st.game = st.next;
            st.mode = "on";
          }
          st.next = null;
          st.boot = 0;
        }
        flare = 0.25;
      } else if (st.boot < 1) {
        st.boot = Math.min(1, st.boot + dt / (st.quick ? 0.2 : BOOT));
        const p = st.boot;
        if (!st.quick) {
          flare =
            p < 0.3
              ? Math.max(0, 1 - Math.abs(p - 0.12) * 6) * 0.9
              : p > 0.72 && p < 0.8
                ? (1 - (p - 0.72) / 0.08) * 0.5
                : 0;
          if (p > 0.1 && p < 0.32) warp = 1;
        }
      }
      warp = st.quick ? 0 : Math.max(0, warp - dt * 1.6);
      const animating = st.off > 0 || st.boot < 1;
      if (animating || t - st.lastDraw > 1 / 20) {
        draw(t);
        st.lastDraw = t;
      }
      const base =
        st.mode === "on" && st.off === 0 ? Math.min(1, st.boot * 1.5) : 0.55;
      u.uTime.value = t;
      u.uFlare.value = flare;
      u.uWarp.value = warp * warp;
      u.uOn.value = 1;
      u.uLevel.value = level * (st.mode === "on" ? 0.82 : 0.9);
      if (st.game)
        u.uTint.value.set(
          st.game.colors[0] === "#f5efe0"
            ? st.game.colors[1]
            : st.game.colors[0],
        );
      return { level: base, flare, on: st.mode === "on" };
    },
  };
}

function roundRect(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
