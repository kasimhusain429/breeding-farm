/**
 * HeroGL — a single-pass WebGL1 renderer for the hero photograph.
 *
 * It adds four things on top of the graded photo, all in one fragment shader:
 *  1. a slow, masked ripple on the stream so the still photograph breathes;
 *  2. an "engraving" rendition (bronze line-work whose weight follows the
 *     image's light) used by the loader, the cursor lens and the scroll exit;
 *  3. a noise-driven "develop" wipe from engraving to photograph;
 *  4. a soft edge vignette that never touches the horse (so the DOM cut-out
 *     layered above the headline stays seamless).
 *
 * The image is mapped exactly like CSS `object-fit: cover` with
 * `object-position: focal`, so DOM layers can sit pixel-aligned on top.
 */

const VERT = /* glsl */ `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = /* glsl */ `
#extension GL_OES_standard_derivatives : enable
precision highp float;

uniform sampler2D uImage;
uniform sampler2D uWater;
uniform sampler2D uHorse;
uniform vec2  uRes;
uniform vec2  uImg;
uniform vec2  uFocal;
uniform vec2  uMouse;
uniform float uTime;
uniform float uDpr;
uniform float uLens;
uniform float uLensR;
uniform float uEngrave;
uniform float uDraw;
uniform float uReveal;
uniform float uLine;
uniform float uMotion;
uniform vec3  uPaper;
uniform vec3  uInk;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
  return v;
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float s = max(uRes.x / uImg.x, uRes.y / uImg.y);
  vec2 size = uImg * s;
  vec2 uv = (frag - (uRes - size) * uFocal) / size;
  vec2 sp = frag / uRes;
  float t = uTime * uMotion;

  float horse = texture2D(uHorse, uv).a;

  // 1 — living water
  float w = texture2D(uWater, uv).r;
  vec2 uvw = uv;
  if (w > 0.01) {
    vec2 rip = vec2(
      sin(uv.y * 240.0 + t * 1.6 + sin(uv.x * 26.0 + t * 0.5) * 2.2) * 0.0010
        + (fbm(vec2(uv.x * 16.0, uv.y * 58.0 - t * 0.32)) - 0.5) * 0.0042,
      sin(uv.x * 110.0 - t * 1.1) * 0.0006
    );
    uvw += rip * w;
  }
  vec3 col = texture2D(uImage, uvw).rgb;
  if (w > 0.01) {
    float glint = smoothstep(0.62, 1.0, noise(vec2(uv.x * 70.0 + t * 0.15, uv.y * 210.0 - t * 0.7)));
    col += w * glint * vec3(0.05, 0.055, 0.045);
  }

  // 2 — engraving: line weight follows light, lines bend with form
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  // exposure lift so the dark forest still reads as line-work
  float lumE = pow(smoothstep(0.0, 0.78, lum), 0.75);
  float pitch = uLine * uDpr;
  float yy = frag.y / pitch + lumE * 1.7 + (fbm(frag / (uDpr * 420.0)) - 0.5) * 1.6;
  float d = abs(fract(yy) - 0.5);
  float wdt = clamp(lumE * 0.46 + 0.05, 0.0, 0.47);
  float aa = fwidth(yy) * 0.85;
  float ink = 1.0 - smoothstep(wdt - aa, wdt + aa, d);
  // loader: each line is engraved left-to-right with its own delay
  float lineId = floor(yy);
  float delay = hash(vec2(lineId, 3.7)) * 0.35;
  float drawn = smoothstep(0.0, 0.04, uDraw * 1.4 - delay - sp.x);
  vec3 engr = mix(uPaper, uInk * (0.55 + 0.55 * lumE), ink * drawn);

  // 3 — mix: global engraving, cursor lens, develop wipe
  float m = uEngrave;
  float dist = length(frag - uMouse);
  float r = uLensR * uDpr * uLens;
  float lens = (1.0 - smoothstep(r * 0.62, r, dist)) * (1.0 - horse);
  m = max(m, lens);

  float n = fbm(uv * vec2(3.2, 2.4) + 4.0);
  float thr = uReveal * 1.3 - 0.15;
  float dev = smoothstep(thr - 0.12, thr, n);
  m = max(m, dev);

  vec3 outc = mix(col, engr, m);

  // bronze frontier while developing
  float band = smoothstep(thr - 0.13, thr - 0.07, n) - smoothstep(thr - 0.07, thr - 0.01, n);
  outc += uInk * band * 0.45 * step(0.001, uReveal) * step(uReveal, 0.999);

  // lens ring
  float ring = (1.0 - smoothstep(0.0, 1.6 * uDpr, abs(dist - r * 0.985))) * uLens * (1.0 - uEngrave);
  outc = mix(outc, uInk, ring * 0.55);

  // 4 — edge vignette (never on the horse)
  float vig = smoothstep(1.2, 0.3, length((sp - vec2(0.55, 0.45)) * vec2(1.0, 1.25)));
  outc *= mix(1.0, mix(0.62, 1.0, vig), 1.0 - horse);

  gl_FragColor = vec4(outc, 1.0);
}
`;

export type HeroGLUniformKey = "lens" | "engrave" | "draw" | "reveal";

type Tex = { tex: WebGLTexture; w: number; h: number };

export type HeroGLOptions = {
  canvas: HTMLCanvasElement;
  image: HTMLImageElement;
  water: HTMLImageElement;
  horse: HTMLImageElement;
  focal: [number, number];
  maxDpr?: number;
  linePitch?: number;
  reducedMotion?: boolean;
};

export class HeroGL {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext;
  private program: WebGLProgram;
  private u: Record<string, WebGLUniformLocation | null> = {};
  private img: Tex;
  private textures: WebGLTexture[] = [];
  private raf = 0;
  private running = false;
  private start = performance.now();
  private dpr = 1;
  private maxDpr: number;
  private linePitch: number;
  private motion: number;
  focal: [number, number];

  /** Animated values; tween these directly (e.g. with GSAP). */
  values: Record<HeroGLUniformKey, number> = { lens: 0, engrave: 0, draw: 0, reveal: 1 };
  /** Lens radius in CSS px. */
  lensRadius = 180;
  private mouse = { x: -9999, y: -9999 };

  static isSupported(): boolean {
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl");
      return !!gl && !!gl.getExtension("OES_standard_derivatives");
    } catch {
      return false;
    }
  }

  constructor(opts: HeroGLOptions) {
    this.canvas = opts.canvas;
    this.focal = opts.focal;
    this.maxDpr = opts.maxDpr ?? 1.5;
    this.linePitch = opts.linePitch ?? 5;
    this.motion = opts.reducedMotion ? 0 : 1;

    const gl = this.canvas.getContext("webgl", {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error("WebGL unavailable");
    if (!gl.getExtension("OES_standard_derivatives")) throw new Error("Derivatives unavailable");
    this.gl = gl;

    this.program = this.link(VERT, FRAG);
    gl.useProgram(this.program);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(this.program, "aPos");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    for (const name of [
      "uImage",
      "uWater",
      "uHorse",
      "uRes",
      "uImg",
      "uFocal",
      "uMouse",
      "uTime",
      "uDpr",
      "uLens",
      "uLensR",
      "uEngrave",
      "uDraw",
      "uReveal",
      "uLine",
      "uMotion",
      "uPaper",
      "uInk",
    ]) {
      this.u[name] = gl.getUniformLocation(this.program, name);
    }

    this.img = this.texture(0, opts.image);
    this.texture(1, opts.water);
    this.texture(2, opts.horse);
    gl.uniform1i(this.u.uImage, 0);
    gl.uniform1i(this.u.uWater, 1);
    gl.uniform1i(this.u.uHorse, 2);
    gl.uniform3f(this.u.uPaper, 0.047, 0.058, 0.043);
    gl.uniform3f(this.u.uInk, 0.86, 0.76, 0.6);

    this.resize();
  }

  private link(vs: string, fs: string): WebGLProgram {
    const gl = this.gl;
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        const log = gl.getShaderInfoLog(sh);
        gl.deleteShader(sh);
        throw new Error("Shader compile failed: " + log);
      }
      return sh;
    };
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error("Program link failed: " + gl.getProgramInfoLog(p));
    }
    return p;
  }

  private texture(unit: number, image: HTMLImageElement): Tex {
    const gl = this.gl;
    const tex = gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.textures.push(tex);
    return { tex, w: image.naturalWidth, h: image.naturalHeight };
  }

  setFocal(f: [number, number]) {
    this.focal = f;
  }

  /** Pointer position in CSS px relative to the canvas' untransformed box. */
  setPointer(x: number, y: number) {
    this.mouse.x = x;
    this.mouse.y = y;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    // getBoundingClientRect includes CSS transforms; use layout size instead.
    const w = this.canvas.clientWidth || rect.width;
    const h = this.canvas.clientHeight || rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.maxDpr);
    const W = Math.max(1, Math.round(w * this.dpr));
    const H = Math.max(1, Math.round(h * this.dpr));
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.gl.viewport(0, 0, W, H);
    if (!this.running) this.render();
  }

  render = () => {
    const gl = this.gl;
    const v = this.values;
    gl.uniform2f(this.u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.u.uImg, this.img.w, this.img.h);
    gl.uniform2f(this.u.uFocal, this.focal[0], this.focal[1]);
    gl.uniform2f(this.u.uMouse, this.mouse.x * this.dpr, this.mouse.y * this.dpr);
    gl.uniform1f(this.u.uTime, (performance.now() - this.start) / 1000);
    gl.uniform1f(this.u.uDpr, this.dpr);
    gl.uniform1f(this.u.uLens, v.lens);
    gl.uniform1f(this.u.uLensR, this.lensRadius);
    gl.uniform1f(this.u.uEngrave, v.engrave);
    gl.uniform1f(this.u.uDraw, v.draw);
    gl.uniform1f(this.u.uReveal, v.reveal);
    gl.uniform1f(this.u.uLine, this.linePitch);
    gl.uniform1f(this.u.uMotion, this.motion);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  private loop = () => {
    if (!this.running) return;
    this.render();
    this.raf = requestAnimationFrame(this.loop);
  };

  play() {
    if (this.running) return;
    this.running = true;
    this.raf = requestAnimationFrame(this.loop);
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  destroy() {
    this.pause();
    // Free GPU resources but keep the context alive: React may remount on the same canvas.
    const gl = this.gl;
    for (const t of this.textures) gl.deleteTexture(t);
    gl.deleteProgram(this.program);
  }
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to load " + src));
    img.src = src;
  });
}
