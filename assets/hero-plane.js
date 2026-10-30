// Hero: стеклянный лайнер появляется вдалеке за заголовком, «снижается» к камере
// и остаётся справа от текста. За ним тянется объёмный инверсионный след.
//
// <canvas data-hero-plane></canvas>
// Модуль загружается лениво из assets/hero-plane-loader.js.
import * as THREE from 'three';

const FLIGHT = 10; // секунд на подлёт
const FOV = 30;
const CAMERA_Z = 30;

// ─── Геометрия лайнера (нос по +X, верх по +Y, размах по Z) ───

// Тело вращения вдоль оси X по профилю [радиус, позиция]
function lathe(profile, segments = 72) {
  const curve = new THREE.SplineCurve(profile.map(([r, x]) => new THREE.Vector2(r, x)));
  const points = curve.getPoints(110).map((p) => new THREE.Vector2(Math.max(p.x, 0), p.y));
  const g = new THREE.LatheGeometry(points, segments);
  g.rotateZ(-Math.PI / 2);
  return g;
}

// Плоская деталь со скруглёнными кромками
function panel(points, depth) {
  const shape = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)));
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.5,
    bevelSize: Math.min(depth * 0.7, 0.05),
    bevelSegments: 5,
    curveSegments: 8,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

// Горизонтальная деталь: контур в плоскости (x вдоль фюзеляжа, s — размах)
function wingPanel(points, depth) {
  const g = panel(points, depth);
  g.rotateX(Math.PI / 2);
  return g;
}

function buildAirliner(material) {
  const plane = new THREE.Group();
  const add = (geometry, setup) => {
    const mesh = new THREE.Mesh(geometry, material);
    if (setup) setup(mesh);
    plane.add(mesh);
    return mesh;
  };

  // Фюзеляж: приподнятый хвостовой конус и чуть опущенный нос
  const body = lathe([
    [0.0, 0.0],
    [0.1, 0.12],
    [0.22, 0.5],
    [0.36, 1.2],
    [0.48, 2.1],
    [0.52, 2.9],
    [0.52, 5.0],
    [0.52, 7.8],
    [0.5, 8.5],
    [0.44, 9.05],
    [0.33, 9.5],
    [0.17, 9.86],
    [0.0, 10.0],
  ]);
  const pos = body.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    let y = pos.getY(i);
    if (x < 2.8) y += Math.pow((2.8 - x) / 2.8, 2) * 0.42;
    if (x > 8.6) y -= Math.pow((x - 8.6) / 1.4, 2) * 0.07;
    pos.setY(i, y);
  }
  add(body);

  // Обтекатель крыла
  add(new THREE.SphereGeometry(1, 48, 24), (m) => {
    m.scale.set(1.5, 0.2, 0.5);
    m.position.set(5.1, -0.31, 0);
  });

  const exhausts = [];
  [1, -1].forEach((side) => {
    // Крыло: стреловидность, сужение, поперечное V
    add(
      wingPanel(
        [
          [6.3, 0.3 * side],
          [3.75, 5.5 * side],
          [3.2, 5.5 * side],
          [4.0, 0.3 * side],
        ],
        0.07
      ),
      (m) => {
        m.position.y = -0.36;
        m.rotation.x = -0.085 * side;
      }
    );
    // Законцовка
    add(
      panel(
        [
          [3.8, 0],
          [3.42, 0.7],
          [3.24, 0.7],
          [3.2, 0],
        ],
        0.045
      ),
      (m) => {
        m.position.set(0, 0.1, 5.5 * side);
        m.rotation.x = -0.2 * side;
      }
    );
    // Двигатель на пилоне
    add(
      lathe(
        [
          [0.0, 0.0],
          [0.14, 0.05],
          [0.24, 0.3],
          [0.33, 0.85],
          [0.38, 1.45],
          [0.39, 1.72],
          [0.35, 1.88],
          [0.0, 1.9],
        ],
        56
      ),
      (m) => m.position.set(4.95, -0.78, 1.85 * side)
    );
    add(new THREE.BoxGeometry(1.1, 0.34, 0.07), (m) => m.position.set(5.6, -0.48, 1.85 * side));
    const exhaust = new THREE.Object3D();
    exhaust.position.set(4.8, -0.78, 1.85 * side);
    plane.add(exhaust);
    exhausts.push(exhaust);

    // Стабилизатор
    add(
      wingPanel(
        [
          [1.7, 0.2 * side],
          [0.62, 2.1 * side],
          [0.22, 2.1 * side],
          [0.55, 0.2 * side],
        ],
        0.05
      ),
      (m) => {
        m.position.y = 0.4;
        m.rotation.x = -0.12 * side;
      }
    );
  });

  // Киль
  add(
    panel(
      [
        [2.5, 0.0],
        [0.85, 2.3],
        [0.32, 2.3],
        [0.2, 0.0],
      ],
      0.07
    ),
    (m) => (m.position.y = 0.72)
  );

  const box = new THREE.Box3().setFromObject(plane);
  const center = box.getCenter(new THREE.Vector3());
  plane.children.forEach((c) => c.position.sub(center));
  return { plane, exhausts };
}

// Студия для отражений, как у стеклянных рендеров: белые софтбоксы-полосы,
// бирюзовые и тёмно-зелёные панели. На гладком корпусе они растягиваются
// в контрастные стеклянные блики.
function studio() {
  const env = new THREE.Scene();
  env.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(50, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0xe4f1ed, side: THREE.BackSide })
    )
  );
  const panel = (color, intensity, w, h, x, y, z) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide })
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  };
  // белые полосы света
  panel(0xffffff, 7, 30, 3, 0, 22, 6);
  panel(0xffffff, 5, 3, 26, -22, 2, 8);
  panel(0xffffff, 4, 2, 20, 16, 4, 18);
  panel(0xffffff, 3, 24, 2, -4, -6, 24);
  // бирюза и глубокая зелень — цветные прожилки в стекле
  panel(0x4fb3a0, 0.95, 16, 20, 22, -2, -6);
  panel(0x2f7f70, 0.55, 30, 7, 0, -22, -4);
  panel(0x163f37, 1, 5, 34, -14, 0, -22);
  panel(0x163f37, 1, 34, 4, 6, 10, -24);
  panel(0x3e9a88, 1, 6, 30, 8, 0, -24);
  panel(0x8fe0cf, 1.3, 12, 12, -20, -12, 6);
  return env;
}

// Стекло в духе Ellis: кристально прозрачное в тонких местах,
// аква-зелёное в толще и на кромках, с белыми бликами и перламутром
function glassMaterial() {
  const m = new THREE.MeshPhysicalMaterial({
    color: 0x10302a,
    roughness: 0.03,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.02,
    iridescence: 0.5,
    iridescenceIOR: 1.35,
    iridescenceThicknessRange: [180, 520],
    envMapIntensity: 1.35,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 V = normalize(vViewPosition);
      vec3 N = normalize(normal);
      float fres = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 2.0);
      // преломление: толстое стекло стягивает окружение в полосы
      #ifdef ENVMAP_TYPE_CUBE_UV
        vec3 rd = inverseTransformDirection(refract(-V, N, 0.67), viewMatrix);
        vec3 refr = textureCubeUV(envMap, rd, 0.04).rgb * envMapIntensity;
      #else
        vec3 refr = vec3(0.85);
      #endif
      vec3 aqua = vec3(0.45, 0.78, 0.71);
      vec3 body = refr * mix(vec3(0.94, 1.0, 0.98), aqua, 0.18 + fres * 0.45);
      // отражения сильнее к кромкам
      vec3 col = mix(body, outgoingLight, fres * 0.55);
      col += vec3(1.0) * smoothstep(0.9, 1.3, dot(outgoingLight, vec3(0.333))) * 0.25;
      float alpha = clamp(0.5 + fres * 0.45, 0.0, 0.96);
      gl_FragColor = vec4(col, alpha);
      `
    );
  };
  return m;
}

// ─── Инверсионный след: ленты, повёрнутые к камере ───

const TRAIL_MAX = 420;

function trailMaterial(color, opacity, width) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Vector3(...color.map((c) => c / 255)) },
      uOpacity: { value: opacity },
      uWidth: { value: width },
    },
    vertexShader: `
      attribute vec3 aOffset;
      attribute float aSide;
      attribute float aAlpha;
      uniform float uWidth;
      varying float vAlpha;
      varying float vSide;
      void main() {
        vAlpha = aAlpha;
        vSide = aSide;
        vec3 p = position + aOffset * aSide * uWidth;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      varying float vSide;
      void main() {
        float edge = 1.0 - abs(vSide);
        gl_FragColor = vec4(uColor, vAlpha * edge * edge * uOpacity);
      }
    `,
  });
}

function createTrail(scene) {
  const geometry = new THREE.BufferGeometry();
  const verts = TRAIL_MAX * 2;
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  geometry.setAttribute('aOffset', new THREE.BufferAttribute(new Float32Array(verts * 3), 3));
  geometry.setAttribute('aSide', new THREE.BufferAttribute(new Float32Array(verts), 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(verts), 1));
  const index = [];
  for (let i = 0; i < TRAIL_MAX - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const side = geometry.attributes.aSide.array;
  for (let i = 0; i < TRAIL_MAX; i++) {
    side[i * 2] = -1;
    side[i * 2 + 1] = 1;
  }
  // мягкая дымка и плотное ядро
  [
    [[111, 160, 146], 0.22, 2.6],
    [[69, 115, 104], 0.34, 1],
  ].forEach(([color, opacity, width]) => {
    const mesh = new THREE.Mesh(geometry, trailMaterial(color, opacity, width));
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    scene.add(mesh);
  });
  return { geometry, samples: [] };
}

const tmp = {
  t: new THREE.Vector3(),
  v: new THREE.Vector3(),
  s: new THREE.Vector3(),
};

function updateTrail(trail, camera, age0, elapsed, fade) {
  const { geometry, samples } = trail;
  const pos = geometry.attributes.position.array;
  const off = geometry.attributes.aOffset.array;
  const alpha = geometry.attributes.aAlpha.array;
  const n = samples.length;
  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const a = Math.min(n - 1, i + 1);
    const b = Math.max(0, i - 1);
    tmp.t.subVectors(samples[a].p, samples[b].p).normalize();
    tmp.v.subVectors(camera.position, s.p).normalize();
    tmp.s.crossVectors(tmp.t, tmp.v).normalize();
    const age = Math.max(age0 - s.time, 0);
    // след расширяется и колышется с возрастом
    const width = 0.05 + age * 0.09;
    const wobble = Math.sin(s.time * 3.1 + elapsed * 0.4) * Math.min(age, 6) * 0.025;
    const gap = THREE.MathUtils.smoothstep(age, 0.05, 0.45);
    for (let k = 0; k < 2; k++) {
      const j = (i * 2 + k) * 3;
      pos[j] = s.p.x + tmp.s.x * wobble;
      pos[j + 1] = s.p.y + tmp.s.y * wobble;
      pos[j + 2] = s.p.z + tmp.s.z * wobble;
      off[j] = tmp.s.x * width;
      off[j + 1] = tmp.s.y * width;
      off[j + 2] = tmp.s.z * width;
      alpha[i * 2 + k] = gap * Math.exp(-age / 1.8) * fade;
    }
  }
  geometry.setDrawRange(0, Math.max(n - 1, 0) * 6);
  geometry.attributes.position.needsUpdate = true;
  geometry.attributes.aOffset.needsUpdate = true;
  geometry.attributes.aAlpha.needsUpdate = true;
}

// ─── Сцена ───

// Отдаём управление браузеру между тяжёлыми шагами, чтобы не было длинных задач
const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

async function init(canvas) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  // на сенсорных экранах высокая плотность пикселей почти не видна на стекле, а стоит дорого
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  await nextTask();
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio(), 0.02).texture;
  pmrem.dispose();
  await nextTask();
  scene.add(new THREE.HemisphereLight(0xf7fdfd, 0x6fae9e, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 0.9);
  key.position.set(-3, 6, 5);
  scene.add(key);

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 400);
  camera.position.set(0, 0, CAMERA_Z);

  const { plane, exhausts } = buildAirliner(glassMaterial());
  const rig = new THREE.Group();
  rig.add(plane);
  scene.add(rig);
  const trails = exhausts.map(() => createTrail(scene));
  await nextTask();

  // Итоговый ракурс: три четверти снизу, нос вправо-вверх
  const finalNose = new THREE.Vector3(1, 0.42, 0.32).normalize();
  const finalQuat = (() => {
    const nose = finalNose.clone();
    const up = new THREE.Vector3(0, 0.6, -1);
    up.sub(nose.clone().multiplyScalar(up.dot(nose))).normalize();
    const span = new THREE.Vector3().crossVectors(nose, up);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(nose, up, span));
  })();

  // Траектория пересчитывается под пропорции hero
  let path = null;
  let scale = 1;
  function worldAt(nx, ny, z) {
    const h = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (CAMERA_Z - z);
    return new THREE.Vector3(nx * h * camera.aspect, ny * h, z);
  }
  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (camera.aspect < 0.9) {
      // Телефон: компактная дуга снизу-слева вверх-вправо, целиком в кадре
      scale = Math.max(camera.aspect * 0.7, 0.32);
      const start = worldAt(-0.35, -0.3, -60);
      const end = worldAt(0.28, 0.42, 0);
      path = new THREE.CubicBezierCurve3(
        start,
        start.clone().add(new THREE.Vector3(1.5, 2.5, 22)),
        end.clone().addScaledVector(finalNose, -4),
        end
      );
    } else {
      scale = Math.min(camera.aspect / 1.75, 1.15) * 0.78;
      const start = worldAt(-0.25, 0.42, -130);
      const end = worldAt(0.62, 0.17, 0);
      path = new THREE.CubicBezierCurve3(
        start,
        start.clone().add(new THREE.Vector3(8, -8, 60)),
        end.clone().addScaledVector(finalNose, -34),
        end
      );
    }
    rig.scale.setScalar(scale);
    // после посадки цикл остановлен — перерисовываем один кадр под новый размер
    if (settled) renderFinal();
  }
  let settled = false;
  new ResizeObserver(resize).observe(canvas);

  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const flightQuat = new THREE.Quaternion();
  const basis = new THREE.Matrix4();
  const world = new THREE.Vector3();
  const nose = new THREE.Vector3();
  const upW = new THREE.Vector3(0, 1, 0);
  const span = new THREE.Vector3();
  const up = new THREE.Vector3();
  const bank = new THREE.Quaternion();
  let lastSample = -1;

  function pose(k, elapsed) {
    const u = easeOut(k);
    rig.position.copy(path.getPoint(u));
    // по курсу во время полёта, к концу — разворот в итоговый ракурс
    path.getTangent(Math.min(u, 0.999), nose).normalize();
    span.crossVectors(nose, upW).normalize();
    up.crossVectors(span, nose).normalize();
    flightQuat.setFromRotationMatrix(basis.makeBasis(nose, up, span));
    bank.setFromAxisAngle(nose, -0.18 * (1 - u));
    flightQuat.premultiply(bank);
    rig.quaternion.slerpQuaternions(flightQuat, finalQuat, THREE.MathUtils.smootherstep(k, 0.25, 1));
  }

  function sample(time) {
    rig.updateMatrixWorld(true);
    exhausts.forEach((e, i) => {
      const list = trails[i].samples;
      list.push({ p: e.getWorldPosition(world).clone(), time });
      // старые участки уже растаяли — не храним их
      while (list.length && (list.length > TRAIL_MAX || time - list[0].time > 9)) list.shift();
    });
  }

  const clock = new THREE.Clock(false);
  camera.lookAt(0, 0, 0);

  // Финальный кадр: самолёт на месте, следа нет. Дальше покачивание и параллакс
  // делает CSS-трансформация холста — WebGL больше не перерисовывается каждый кадр.
  function renderFinal() {
    pose(1, 0);
    trails.forEach((t) => t.geometry.setDrawRange(0, 0));
    renderer.render(scene, camera);
  }
  function settle() {
    settled = true;
    renderer.setAnimationLoop(null);
    renderFinal();
    canvas.classList.add('is-settled');
  }

  function render() {
    const elapsed = clock.getElapsedTime();
    // след растаял — анимация закончена
    if (elapsed >= FLIGHT + 4.2) {
      settle();
      return;
    }
    const k = Math.min(elapsed / FLIGHT, 1);
    pose(k, elapsed);
    if (k < 1 && elapsed - lastSample > 1 / 40) {
      sample(elapsed);
      lastSample = elapsed;
    }
    // след тает с хвоста; остаток у самолёта растворяется после остановки
    const fade = 1 - THREE.MathUtils.smoothstep(elapsed, FLIGHT, FLIGHT + 4);
    if (fade > 0) trails.forEach((t) => updateTrail(t, camera, elapsed, elapsed, fade));
    else trails.forEach((t) => t.geometry.setDrawRange(0, 0));
    renderer.render(scene, camera);
  }

  resize();
  // шейдеры компилируются параллельно (KHR_parallel_shader_compile), не блокируя поток
  pose(0, 0);
  try {
    await renderer.compileAsync(scene, camera);
  } catch (_) {
    /* старые драйверы — скомпилируется при первом кадре */
  }
  if (reduce) {
    // статичный кадр: самолёт уже на месте, без следа
    settled = true;
    renderFinal();
    return;
  }

  // Анимируем только пока hero на экране и пока полёт не закончен
  new IntersectionObserver(([entry]) => {
    if (settled) return;
    if (entry.isIntersecting) {
      if (!clock.running) clock.start();
      renderer.setAnimationLoop(render);
    } else {
      renderer.setAnimationLoop(null);
    }
  }).observe(canvas);
}

// Запускается загрузчиком assets/hero-plane-loader.js
export function start(canvas) {
  return init(canvas);
}
