import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const VERT = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAG = `
precision highp float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_mouse;
uniform float u_vel;
uniform float u_scroll;
uniform vec4 u_ripples[6];
uniform float u_reduced;

float hash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float heightAt(vec2 q) {
  float t = u_reduced > 0.5 ? 0.0 : u_time;
  vec2 p = q;
  p.y += u_scroll * 0.12;
  p += u_mouse * 0.04;

  float h = sin(p.x * 2.0 + t * 0.38 + cos(p.y * 1.45 - t * 0.24)) * 0.36;
  h += sin(p.y * 2.85 - t * 0.32 + p.x * 1.15) * 0.24;
  h += (valueNoise(p * 2.25 + vec2(t * 0.05, -t * 0.03)) - 0.5) * 0.20;
  h += (valueNoise(p * 4.8 + vec2(-t * 0.04, t * 0.02)) - 0.5) * 0.08;

  if (u_reduced < 0.5) {
    float dm = length(q - u_mouse);
    h += exp(-dm * dm * 22.0) * (0.04 + u_vel * 0.06);
  }

  for (int i = 0; i < 6; i++) {
    vec4 rp = u_ripples[i];
    float age = u_time - rp.z;
    if (rp.w >= 0.001 && age >= 0.0 && age <= 4.2) {
      float dist = length(q - rp.xy);
      float radius = age * 0.42;
      float x = dist - radius;
      float w = x * 6.4;
      float env = exp(-w * w) * exp(-age * 0.62);
      h += env * rp.w * 0.5;
    }
  }
  return h;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution.xy;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 q = (uv - 0.5) * vec2(aspect, 1.0);

  float e = 0.0030;
  float h = heightAt(q);
  float hx = heightAt(q + vec2(e, 0.0));
  float hy = heightAt(q + vec2(0.0, e));
  vec3 n = normalize(vec3((h - hx) / e, (h - hy) / e, 1.0));

  float s = u_reduced > 0.5 ? 0.0 : u_scroll * 0.55;
  vec3 keyDir = normalize(vec3(-0.48 + 0.26 * sin(s), 0.76, 0.42 + 0.08 * cos(s)));
  vec3 fillDir = normalize(vec3(0.66, 0.22 + 0.10 * cos(s * 0.7), 0.58));
  vec3 rimDir = normalize(vec3(0.12 * sin(s * 0.6), -0.78, 0.38));
  vec3 viewDir = normalize(vec3(0.0, 0.14, 1.0));
  vec3 refl = reflect(-viewDir, n);

  float ndk = clamp(dot(n, keyDir), 0.0, 1.0);
  float ndf = clamp(dot(n, fillDir), 0.0, 1.0);
  float ndr = clamp(dot(n, rimDir), 0.0, 1.0);
  float fres = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.0);

  vec3 col = vec3(0.011, 0.012, 0.015);
  col += vec3(0.040, 0.043, 0.050) * ndk;
  col += vec3(0.020, 0.022, 0.026) * ndf;
  col += vec3(0.055, 0.060, 0.070) * ndr;

  vec2 vg = (uv - 0.5) * vec2(1.12, 1.02);
  float vig = smoothstep(0.98, 0.22, dot(vg, vg));
  col *= mix(0.40, 1.0, vig);

  float broad = pow(clamp(dot(refl, keyDir), 0.0, 1.0), 16.0);
  float pinpoint = pow(clamp(dot(refl, keyDir), 0.0, 1.0), 110.0);
  vec3 reflR = normalize(refl + vec3(0.015, 0.0, 0.0));
  vec3 reflB = normalize(refl - vec3(0.015, 0.0, 0.0));
  float specR = pow(clamp(dot(reflR, keyDir), 0.0, 1.0), 110.0);
  float specB = pow(clamp(dot(reflB, keyDir), 0.0, 1.0), 110.0);

  float crest = smoothstep(0.02, 0.62, h);
  float sheen = crest * pow(1.0 - clamp(n.z, 0.0, 1.0), 1.15);

  float floorDim = smoothstep(0.0, 0.28, uv.y);
  col += vec3(0.42, 0.45, 0.50) * broad * 0.16 * mix(0.35, 1.0, floorDim);
  col += vec3(0.62, 0.66, 0.72) * fres * 0.14;
  col += vec3(0.58, 0.62, 0.68) * sheen * 0.22 * mix(0.4, 1.0, floorDim);
  col += vec3(specR, pinpoint, specB) * 0.28 * floorDim;

  float fillSpec = pow(clamp(dot(refl, fillDir), 0.0, 1.0), 28.0);
  col += vec3(0.22, 0.24, 0.27) * fillSpec * 0.35;

  float grainT = u_reduced > 0.5 ? 0.0 : u_time;
  float grain = hash(gl_FragCoord.xy + vec2(grainT * 17.1, grainT * 9.3)) - 0.5;
  col += grain * 0.015;

  gl_FragColor = vec4(col, 1.0);
}
`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(log || 'shader compile failed');
  }
  return shader;
}

function toQ(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const width = Math.max(rect.width, 1);
  const height = Math.max(rect.height, 1);
  const nx = (clientX - rect.left) / width;
  const ny = 1 - (clientY - rect.top) / height;
  const aspect = width / height;
  return [(nx - 0.5) * aspect, (ny - 0.5)];
}

function startSurface(canvas, { onRippleRef, apiRef }) {
  const gl = canvas.getContext('webgl', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return () => {};

  const vert = compile(gl, gl.VERTEX_SHADER, VERT);
  let frag;
  try {
    frag = compile(gl, gl.FRAGMENT_SHADER, FRAG);
  } catch (error) {
    frag = compile(gl, gl.FRAGMENT_SHADER, FRAG.replace('precision highp float;', 'precision mediump float;'));
    if (!frag) throw error;
  }
  const program = gl.createProgram();
  gl.attachShader(program, vert);
  gl.attachShader(program, frag);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program) || 'program link failed');
  }
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const attrib = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(attrib);
  gl.vertexAttribPointer(attrib, 2, gl.FLOAT, false, 0, 0);

  const loc = {
    time: gl.getUniformLocation(program, 'u_time'),
    resolution: gl.getUniformLocation(program, 'u_resolution'),
    mouse: gl.getUniformLocation(program, 'u_mouse'),
    vel: gl.getUniformLocation(program, 'u_vel'),
    scroll: gl.getUniformLocation(program, 'u_scroll'),
    reduced: gl.getUniformLocation(program, 'u_reduced'),
    ripples: Array.from({ length: 6 }, (_, i) => gl.getUniformLocation(program, `u_ripples[${i}]`)),
  };

  const ripples = Array.from({ length: 6 }, () => ({ x: 0, y: 0, birth: -20, strength: 0 }));
  let slot = 0;
  const timers = [];
  let raf = 0;
  let running = true;
  let offset = 0;
  let hiddenAt = 0;
  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reducedQuery.matches;
  let smx = 0;
  let smy = -4;
  let tx = 0;
  let ty = -4;
  let vel = 0;
  let prevX = 0;
  let prevY = -4;
  let seenPointer = false;
  let lastClient = [window.innerWidth / 2, window.innerHeight / 2];
  let lastTime = performance.now();

  const now = () => (performance.now() - offset) / 1000;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (rect.width * dpr > 2048) dpr = 2048 / Math.max(rect.width, 1);
    const width = Math.max(1, Math.floor(rect.width * dpr));
    const height = Math.max(1, Math.floor(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function spawn(clientX, clientY, strength, playSound) {
    const q = toQ(canvas, clientX, clientY);
    const ripple = ripples[slot];
    slot = (slot + 1) % ripples.length;
    ripple.x = q[0];
    ripple.y = q[1];
    ripple.birth = now();
    ripple.strength = strength;
    if (playSound) {
      const rect = canvas.getBoundingClientRect();
      const nx = (clientX - rect.left) / Math.max(rect.width, 1);
      const ny = (clientY - rect.top) / Math.max(rect.height, 1);
      onRippleRef.current?.(nx, ny);
    }
    if (!raf && running) raf = requestAnimationFrame(frame);
  }

  function pulseAt(clientX, clientY, strength = 1, playSound = true) {
    spawn(clientX, clientY, strength, playSound);
  }

  function pulseBurst(clientX, clientY) {
    [0, 120, 250].forEach((ms, index) => {
      const id = window.setTimeout(() => {
        pulseAt(clientX, clientY, [0.7, 0.5, 0.34][index], index === 0);
      }, ms);
      timers.push(id);
    });
  }

  apiRef.current = { pulseAt, pulseBurst };

  function frame(stamp) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.05, Math.max(0.001, (stamp - lastTime) / 1000));
    lastTime = stamp;
    const ease = 1 - Math.exp(-dt * 7.5);
    const dx = tx - smx;
    const dy = ty - smy;
    smx += dx * ease;
    smy += dy * ease;
    const inst = Math.hypot(tx - prevX, ty - prevY) / dt;
    prevX = tx;
    prevY = ty;
    const targetVel = seenPointer && !reduced ? Math.min(inst, 6) * 0.42 : 0;
    vel += (targetVel - vel) * (1 - Math.exp(-dt * 6));

    const rect = canvas.getBoundingClientRect();
    const scroll = window.scrollY / Math.max(rect.height, 1);
    gl.uniform1f(loc.time, now());
    gl.uniform2f(loc.resolution, canvas.width, canvas.height);
    gl.uniform2f(loc.mouse, smx, smy);
    gl.uniform1f(loc.vel, vel);
    gl.uniform1f(loc.scroll, scroll);
    gl.uniform1f(loc.reduced, reduced ? 1 : 0);
    for (let i = 0; i < ripples.length; i += 1) {
      const ripple = ripples[i];
      gl.uniform4f(loc.ripples[i], ripple.x, ripple.y, ripple.birth, ripple.strength);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    const alive = ripples.some((ripple) => now() - ripple.birth < 5.5 && ripple.strength > 0);
    const keep = !reduced || alive || Math.hypot(tx - smx, ty - smy) > 0.002;
    if (keep && running && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function onPointerMove(event) {
    const q = toQ(canvas, event.clientX, event.clientY);
    lastClient = [event.clientX, event.clientY];
    if (!seenPointer) {
      seenPointer = true;
      tx = smx = prevX = q[0];
      ty = smy = prevY = q[1];
      return;
    }
    tx = q[0];
    ty = q[1];
    if (!raf && running && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function onPointerDown(event) {
    if (event.button != null && event.button !== 0) return;
    const target = event.target;
    if (target && target.closest && (target.closest('.cv-drawer') || target.closest('[data-burst]'))) return;
    lastClient = [event.clientX, event.clientY];
    pulseAt(event.clientX, event.clientY, 0.72, true);
  }

  function onKeyDown(event) {
    if (event.code !== 'Space' || event.repeat) return;
    const tag = event.target && event.target.tagName;
    if (tag && /INPUT|TEXTAREA|SELECT|BUTTON|A/.test(tag)) return;
    if (event.target && event.target.closest && event.target.closest('.cv-drawer')) return;
    event.preventDefault();
    pulseAt(lastClient[0], lastClient[1], 0.72, true);
  }

  function onResize() {
    resize();
    if (!raf && running && !document.hidden) raf = requestAnimationFrame(frame);
  }

  function onVisibility() {
    if (document.hidden) {
      hiddenAt = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      return;
    }
    offset += performance.now() - hiddenAt;
    lastTime = performance.now();
    if (!raf) raf = requestAnimationFrame(frame);
  }

  function onReduce(event) {
    reduced = event.matches;
    if (!raf && running && !document.hidden) raf = requestAnimationFrame(frame);
  }

  resize();
  raf = requestAnimationFrame(frame);
  const openTimer = window.setTimeout(() => {
    pulseAt(window.innerWidth / 2, window.innerHeight / 2, 0.55, false);
  }, 350);

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibility);
  if (reducedQuery.addEventListener) reducedQuery.addEventListener('change', onReduce);
  else reducedQuery.addListener(onReduce);

  return () => {
    running = false;
    apiRef.current = {};
    window.clearTimeout(openTimer);
    timers.forEach((id) => window.clearTimeout(id));
    if (raf) cancelAnimationFrame(raf);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibility);
    if (reducedQuery.removeEventListener) reducedQuery.removeEventListener('change', onReduce);
    else reducedQuery.removeListener(onReduce);
  };
}

const ObsidianSurface = forwardRef(function ObsidianSurface({ onRipple }, ref) {
  const canvasRef = useRef(null);
  const onRippleRef = useRef(onRipple);
  const apiRef = useRef({});
  onRippleRef.current = onRipple;

  useImperativeHandle(ref, () => ({
    pulseAt: (clientX, clientY, strength, playSound) => {
      apiRef.current.pulseAt?.(clientX, clientY, strength, playSound);
    },
    pulseBurst: (clientX, clientY) => {
      apiRef.current.pulseBurst?.(clientX, clientY);
    },
  }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    try {
      return startSurface(canvas, { onRippleRef, apiRef });
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') console.warn(error);
      return undefined;
    }
  }, []);

  return <canvas ref={canvasRef} className="obsidian" aria-hidden="true" />;
});

export default ObsidianSurface;
