(function () {
  const canvas = document.querySelector("[data-hero-liberty]");
  if (!canvas) return;

  const FOV = 26;
  const MIRROR = true;
  const POSE = { yaw: Math.PI + 1, torch: 1, book: -0.5, face: 0.35 };
  const FRAME = {
    wide: { zoom: 1.05, at: 0.64, shift: 0 },
    tall: { top: 96, bottom: 0, shift: 0 },
  };
  const SWAY = { yaw: 0.09, tilt: 0.015, lift: 0.006 };
  const GLASS = { tint: [0.74, 0.94, 0.93], deep: [0.2, 0.45, 0.45] };

  const VS = `
attribute vec3 aPos;
attribute vec3 aNor;
uniform mat4 uModel;
uniform mat4 uProj;
uniform mat3 uNormal;
uniform vec3 uCenter;
uniform vec3 uHalf;
uniform vec3 uEye;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
void main() {
  vec3 p = aPos * uHalf + uCenter;
  vec4 w = uModel * vec4(p, 1.0);
  vN = uNormal * aNor;
  vV = uEye - w.xyz;
  vP = p / uHalf.y;
  gl_Position = uProj * w;
}`;

  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec3 uTint, uDeep;
uniform float uTime;
varying vec3 vN;
varying vec3 vV;
varying vec3 vP;
float band(float x, float c, float w) {
  return smoothstep(w, 0.0, abs(x - c));
}
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(vV);
  float F = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 1.6);
  vec3 R = reflect(-V, N);
  float env = smoothstep(0.3, 1.0, R.y) * 0.25
    + band(R.x, 0.55, 0.12) * smoothstep(-0.2, 0.5, R.y)
    + band(R.x, 0.15, 0.05) * 0.7
    + band(R.x, -0.7, 0.08) * 0.6;
  float spec = pow(max(dot(N, normalize(V + vec3(-0.35, 0.8, 0.45))), 0.0), 60.0);
  float c = sin(vP.y * 9.0 + uTime * 0.9 + sin(vP.x * 7.0 - uTime * 0.6) * 1.6)
    * sin(vP.x * 8.0 - vP.z * 6.0 + uTime * 0.7);
  float caustic = pow(max(c, 0.0), 3.0) * (1.0 - F);
  vec3 col = mix(uTint, uDeep, smoothstep(0.05, 0.75, F));
  col = mix(col, vec3(1.0), clamp(env + spec + caustic * 0.6, 0.0, 1.0));
  float a = clamp(0.05 + F * 0.85 + env * 0.45 + spec * 0.6 + caustic * 0.2, 0.0, 0.95);
  gl_FragColor = vec4(col * a, a);
}`;

  const mobile = window.matchMedia("(max-width: 760px)");
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function mul(a, b) {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++)
      for (let r = 0; r < 4; r++)
        o[c * 4 + r] =
          a[r] * b[c * 4] +
          a[4 + r] * b[c * 4 + 1] +
          a[8 + r] * b[c * 4 + 2] +
          a[12 + r] * b[c * 4 + 3];
    return o;
  }

  function rotY(t) {
    const c = Math.cos(t),
      s = Math.sin(t);
    return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  }

  function rotX(t) {
    const c = Math.cos(t),
      s = Math.sin(t);
    return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  }

  function translate(x, y, z) {
    return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  }

  function perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const nf = 1 / (near - far);
    return [
      f / aspect,
      0,
      0,
      0,
      0,
      f,
      0,
      0,
      0,
      0,
      (far + near) * nf,
      -1,
      0,
      0,
      2 * far * near * nf,
      0,
    ];
  }

  function shader(gl, type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(s));
    return s;
  }

  function init(data) {
    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: true,
      depth: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
      failIfMajorPerformanceCaveat: true,
    });
    if (!gl) return canvas.remove();

    const head = new DataView(data, 0, 32);
    const center = [0, 1, 2].map((i) => head.getFloat32(i * 4, true));
    const half = [3, 4, 5].map((i) => head.getFloat32(i * 4, true));
    const nv = head.getUint32(24, true);
    const ni = head.getUint32(28, true);
    const posBytes = nv * 6;
    const norOff = 32 + posBytes + ((4 - (posBytes % 4)) % 4);
    const idxOff = norOff + nv * 4;
    const wide = nv >= 65536;
    if (wide && !gl.getExtension("OES_element_index_uint"))
      return canvas.remove();

    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const u = {};
    [
      "uModel",
      "uProj",
      "uNormal",
      "uCenter",
      "uHalf",
      "uEye",
      "uTint",
      "uDeep",
      "uTime",
    ].forEach((n) => (u[n] = gl.getUniformLocation(prog, n)));

    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Uint8Array(data, 32, idxOff - 32),
      gl.STATIC_DRAW,
    );
    const aPos = gl.getAttribLocation(prog, "aPos");
    const aNor = gl.getAttribLocation(prog, "aNor");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.SHORT, true, 6, 0);
    gl.enableVertexAttribArray(aNor);
    gl.vertexAttribPointer(aNor, 3, gl.BYTE, true, 4, norOff - 32);
    const ibo = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.bufferData(
      gl.ELEMENT_ARRAY_BUFFER,
      new Uint8Array(data, idxOff, ni * (wide ? 4 : 2)),
      gl.STATIC_DRAW,
    );
    const indexType = wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;

    gl.uniform3fv(u.uCenter, center);
    gl.uniform3fv(u.uHalf, half);
    gl.uniform3fv(u.uTint, GLASS.tint);
    gl.uniform3fv(u.uDeep, GLASS.deep);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.frontFace(MIRROR ? gl.CW : gl.CCW);
    gl.clearColor(0, 0, 0, 0);

    const H = half[1];
    const toOrigin = translate(-center[0], -center[1], -center[2]);
    const flip = [MIRROR ? -1 : 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
    let frameMs = 33;
    let raf = 0;
    let last = 0;
    let visible = true;
    let fitW = 0;

    function fit() {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      fitW = canvas.clientWidth;
      const small = mobile.matches;
      const dpr = Math.min(window.devicePixelRatio || 1, small ? 2 : 1.5);
      frameMs = small ? 50 : 33;
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      gl.viewport(0, 0, canvas.width, canvas.height);

      const f = small ? FRAME.tall : FRAME.wide;
      let view, cy;
      if (f.zoom) {
        const vh = Math.min(window.innerHeight, r.height);
        view = (r.height / (f.zoom * vh)) * H;
        cy = (POSE.face + f.at / f.zoom) * H - view / 2;
      } else {
        const span = (POSE.torch - POSE.book) * H;
        view = (span * r.height) / Math.max(r.height - f.top - f.bottom, 1);
        cy = POSE.book * H - (f.bottom / r.height) * view + view / 2;
      }
      const fov = (FOV * Math.PI) / 180;
      const dist = view / 2 / Math.tan(fov / 2);
      const cx = -f.shift * H;
      gl.uniformMatrix4fv(
        u.uProj,
        false,
        mul(
          perspective(fov, r.width / r.height, dist * 0.2, dist * 3),
          translate(-cx, -cy, -dist),
        ),
      );
      gl.uniform3fv(u.uEye, [cx, cy, dist]);
      return true;
    }

    function draw(t) {
      const lin = mul(
        flip,
        mul(
          rotX(Math.sin(t * 0.23) * SWAY.tilt),
          rotY(POSE.yaw + Math.sin(t * 0.3) * SWAY.yaw),
        ),
      );
      gl.uniformMatrix4fv(
        u.uModel,
        false,
        mul(
          translate(0, Math.sin(t * 0.4) * SWAY.lift * H, 0),
          mul(lin, toOrigin),
        ),
      );
      gl.uniformMatrix3fv(u.uNormal, false, [
        lin[0],
        lin[1],
        lin[2],
        lin[4],
        lin[5],
        lin[6],
        lin[8],
        lin[9],
        lin[10],
      ]);
      gl.uniform1f(u.uTime, t);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.colorMask(false, false, false, false);
      gl.drawElements(gl.TRIANGLES, ni, indexType, 0);
      gl.enable(gl.BLEND);
      gl.depthMask(false);
      gl.colorMask(true, true, true, true);
      gl.drawElements(gl.TRIANGLES, ni, indexType, 0);
    }

    function loop(now) {
      raf = 0;
      if (!visible || document.hidden) return;
      if (now - last >= frameMs) {
        last = now;
        draw(now / 1000);
      }
      raf = requestAnimationFrame(loop);
    }

    function run() {
      if (!reduce && !raf && visible && !document.hidden)
        raf = requestAnimationFrame(loop);
    }

    canvas.addEventListener("webglcontextlost", () => canvas.remove());

    new ResizeObserver(() => {
      // на мобильных высота «плавает» вместе с панелями браузера — реагируем только на ширину
      if (mobile.matches && canvas.clientWidth === fitW) return;
      if (fit()) draw(last / 1000);
    }).observe(canvas);

    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting;
      run();
    }).observe(canvas);

    document.addEventListener("visibilitychange", run);

    fit();
    draw(0);
    canvas.classList.add("is-ready");
    run();
  }

  function start() {
    if (navigator.connection && navigator.connection.saveData)
      return canvas.remove();
    fetch("/assets/liberty.bin", { priority: "low" })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
      .then(init)
      .catch(() => canvas.remove());
  }

  const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 300));
  if (document.readyState === "complete") idle(start, { timeout: 1500 });
  else
    window.addEventListener("load", () => idle(start, { timeout: 1500 }), {
      once: true,
    });
})();
