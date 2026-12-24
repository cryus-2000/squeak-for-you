import {
  Bone,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Euler,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Sphere,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { bodyPoint, createCoat, HAMSTER_PROFILE, PROFILE, skinAt } from './coat.js';
import { createForelegs } from './limbs.js';
import { createActs } from './acts.js';
import { PETS } from '../pets.js';

export const v3 = (...i) => new Vector3(...i);
export const TAU = Math.PI * 2;
export const smoothstep = (i, e, t) => MathUtils.smoothstep(i, e, t);
export const standard = (i, e = 0.72, t = {}) =>
  new MeshStandardMaterial({
    color: i,
    roughness: e,
    ...t,
  });
export function attach(i, e, t) {
  return (i.add(e), t && e.position.set(...t), e);
}
export function joint(i, ...e) {
  return attach(i, new Bone(), e);
}
export const UNIT_SPHERE = new SphereGeometry(1, 32, 22);
export function ellipsoid(i, e, t, n) {
  let s = attach(i, new Mesh(UNIT_SPHERE, e), t);
  return (s.scale.set(...n), s);
}
export function tube(i, e, t, n, s = 10, r = 7) {
  let a = new CatmullRomCurve3(t.map((l) => v3(...l))),
    o = new TubeGeometry(a, s, n, r);
  return attach(i, new Mesh(o, e));
}
export function makeEar(i, e, t) {
  const fold = standard(15905182); // 耳朵里那道小褶，颜色跟着耳朵走
  let n = joint(i, e * 0.55, 1.184, 1.085),
    s = [],
    r = [],
    a = [],
    o = 48,
    l = 15;
  for (let u = 0; u <= l; u++)
    for (let d = 0; d < o; d++) {
      let f = (d / o) * TAU,
        g = u / l,
        x = g * Math.sin(f),
        m = g * Math.cos(f),
        p =
          0.089 * g * g +
          0.039 * Math.exp(-((g - 0.89) ** 2 / 0.004)) -
          0.034 * g ** 15 +
          0.024 * Math.sin(4 * f) * g * g;
      s.push(0.251 * x * (1 + 0.14 * m), 0.294 * m + 0.224, p + 0.013 * x);
      let T = new Color('#aa6158').lerp(new Color('#e7a696'), g * 0.77 + 0.16 + 0.16 * m);
      (T.lerp(new Color('#ffdbbb'), smoothstep(g, 0.82, 1) * 0.88), a.push(T.r, T.g, T.b));
      let M = d + u * o,
        _ = ((d + 1) % o) + u * o;
      u < l && r.push(M, _, M + o, _, _ + o, M + o);
    }
  let c = new BufferGeometry();
  (c.setAttribute('position', new Float32BufferAttribute(s, 3)),
    c.setAttribute('color', new Float32BufferAttribute(a, 3)),
    c.setIndex(r),
    c.computeVertexNormals());
  let h = attach(n, new Mesh(c, t));
  return (
    tube(
      n,
      fold,
      [
        [-0.104 * e, 0.072, 0.074],
        [-0.108 * e, 0.154, 0.076],
        [-0.071 * e, 0.182, 0.05],
        [-0.024 * e, 0.155, 0.026],
      ],
      0.019,
    ),
    addDown(h, !0),
    {
      pivot: n,
      fold,
      panel: h,
    }
  );
}
export function makeEye(i, e, table) {
  let t = bodyPoint(0.726, e * 0.982, table),
    n = v3(0.6 * e, 0.42, 0.673).normalize(),
    s = joint(i, ...t);
  (s.scale.set(0.78, 0.844, 0.74), s.quaternion.setFromUnitVectors(v3(0, 0, 1), n));
  let r = standard(3350554, 0.65),
    a = standard(2299664, 0.22, {
      metalness: 0.1,
    }),
    o = standard(460811, 0.13, {
      metalness: 0.125,
    }),
    l = joint(s, 0, 0, 0);
  ellipsoid(l, r, [0, 0, 0.005], [0.121, 0.116, 0.093]);
  let c = joint(l, 0, 0, 0.012);
  (ellipsoid(c, a, [0, 0, 0], [0.111, 0.108, 0.108]),
    ellipsoid(c, o, [-e * 0.01, 0.009, 0.022], [0.101, 0.096, 0.094]));
  let h = new MeshBasicMaterial({
      color: 16775134,
    }),
    u = new MeshBasicMaterial({
      color: 13426413,
      transparent: !0,
      opacity: 0.79,
    });
  const glints = joint(c, 0, 0, 0); // 眼睛里那几点亮光
  ((ellipsoid(glints, u, [-0.017, 0.051, 0.095], [0.044, 0.016, 0.015]).rotation.z = 0.28),
    ellipsoid(glints, h, [-0.032, 0.047, 0.103], [0.013, 0.015, 0.009]),
    ellipsoid(glints, h, [0.018, 0.058, 0.097], [0.007, 0.007, 0.007]),
    ellipsoid(glints, u, [0.036, -0.044, 0.091], [0.009, 0.006, 0.006]));
  let d = tube(
      s,
      r,
      [
        [-0.113, 0.004, 0.021],
        [-0.068, -0.017, 0.025],
        [0, -0.025, 0.023],
        [0.067, -0.011, 0.02],
        [0.118, 0.014, 0.018],
      ],
      0.008,
    ),
    f = tube(
      l,
      r,
      [
        [-0.13, -0.019, 0.022],
        [-0.078, 0.078, 0.065],
        [0, 0.103, 0.061],
        [0.08, 0.073, 0.048],
        [0.128, -0.011, 0.012],
      ],
      0.009,
    );
  return {
    socket: s,
    lid: l,
    line: d,
    pupil: c,
    glints,
    side: e,
    water: f,
    iris: o,
    inner: a,
    rim: r,
  };
}
export function makeMuzzle(i, dz = 0) {
  let e = joint(i, 0, 0.58, 1.944 + dz * 0.62),
    t = standard(8468788),
    n = standard(16376518);
  (addDown(ellipsoid(e, n, [0, -0.117, 0.019], [0.104, 0.05, 0.084])),
    tube(
      e,
      t,
      [
        [-0.069, -0.088, 0.113],
        [-0.044, -0.097, 0.125],
        [0, -0.089, 0.132],
        [0.04, -0.096, 0.125],
        [0.07, -0.088, 0.111],
      ],
      0.006,
    ));
  let s = joint(i, 0, 0.646, 2.069 + dz),
    r = standard(15111824, 0.68);
  s.scale.set(0.794, 0.78, 0.764);
  let a = ellipsoid(s, r, [0, -0.003, 0.017], [0.121, 0.094, 0.086]);
  ((a.rotation.x = -0.1),
    tube(
      s,
      standard(12146515),
      [
        [0, -0.108, 0.022],
        [0, -0.066, 0.081],
        [0, -0.014, 0.102],
      ],
      0.005,
    ));
  for (let l of [-1, 1]) {
    ellipsoid(s, r, [l * 0.071, 0.006, 0.019], [0.058, 0.069, 0.071]);
    let c = ellipsoid(s, t, [l * 0.055, -0.011, 0.09], [0.026, 0.013, 0.012]);
    ((c.rotation.z = l * 0.5),
      tube(
        s,
        r,
        [
          [l * 0.028, -0.016, 0.089],
          [l * 0.051, -0.026, 0.091],
          [l * 0.083, -0.014, 0.077],
        ],
        0.008,
      ));
  }
  tube(
    e,
    standard(11233635),
    [
      [0, -0.088, 0.132],
      [0, -0.046, 0.154],
      [0, -0.002, 0.171],
    ],
    0.0029,
  );
  let o = [];
  for (let l of [-1, 1]) {
    let c = joint(i, l * 0.212, 0.621, 1.92 + dz);
    o.push(c);
    let h = [],
      u = [],
      d = [];
    for (let g = 0; g < 21; g++) {
      let x = g / 20,
        m = 0.52 + 0.4 * (0.5 + 0.5 * Math.sin(g * 32.79)),
        p = (x - 0.5) * 0.13 + 0.038 * Math.cos(g * 19.13),
        T = 0.038 * Math.cos(g * 31.47) - 0.068,
        M = new Color(g % 3 === 0 ? 10050880 : 16775659);
      for (let _ = 0; _ < 12; _++)
        for (let E of [_ / 12, (_ + 1) / 12]) {
          h.push(
            l * (-0.058 + E * m),
            p +
              (0.68 * x - 0.28 + 0.053 * Math.sin(g * 8.24)) * E +
              (0.052 + 0.05 * Math.cos(18.74 * g)) * Math.sin(Math.PI * E) -
              0.07 * E * E,
            T + E * (0.27 * Math.cos(g * 7.61) + 0.09) - 0.17 * E * E,
          );
          let S = E * 6.65 + g * 4.12;
          (u.push(
            l * (-0.058 + 0.68 * E * m + 0.098 * E * Math.sin(S)),
            p + (0.54 * x - 0.18) * E + 0.118 * E * Math.cos(S),
            T - 0.077 * E + 0.086 * E * Math.sin(S + 0.75),
          ),
            d.push(M.r, M.g, M.b, (0.27 + (0.42 * (g % 4)) / 3) * Math.min(1, E * 6) * (1 - E ** 3)));
        }
    }
    let f = new BufferGeometry();
    (f.setAttribute('position', new Float32BufferAttribute(h, 3)),
      f.setAttribute('color', new Float32BufferAttribute(d, 4)),
      (f.morphAttributes.position = [new Float32BufferAttribute(u, 3)]),
      attach(
        c,
        new LineSegments(
          f,
          new LineBasicMaterial({
            transparent: !0,
            vertexColors: !0,
            depthWrite: !1,
          }),
        ),
      ));
  }
  return {
    jaw: e,
    nose: s,
    hairs: o,
    jawFur: n,
    noseMat: r,
    tip: a,
  };
}
export function makeStub(i) {
  const m = ellipsoid(i, standard(15245464), [0, 0.4, -1.62], [0.075, 0.066, 0.13]);
  const wag = (t) => (m.rotation.y = 0.12 * Math.sin(t * 2.1));
  wag.paint = () => {};
  return wag;
}
// 尾巴每个点的颜色按这只鼠鼠重新刷一遍：root 是尾根色，越往尾尖越接近 tip
export function makeTail(i) {
  let e = [
      [0, 0.48, -1.79],
      [0.36, 0.217, -2.02],
      [0.847, 0.104, -1.972],
      [1.285, 0.099, -1.6],
      [1.434, 0.077, -0.94],
      [1.405, 0.061, -0.29],
      [1.192, 0.06, 0.41],
      [1.003, 0.066, 0.753],
      [0.97, 0.07, 0.933],
    ],
    t = new CatmullRomCurve3(e.map((l) => v3(...l))),
    n = new TubeGeometry(t, 218, 1, 12, !1),
    s = n.attributes.position,
    r = [];
  for (let l = 0; l <= 218; l++) {
    let c = l / 218,
      h = t.getPointAt(c),
      u = (0.117 - 0.1 * c) * (0.983 + 0.017 * Math.cos(Math.PI * l));
    for (let d = 0; d <= 12; d++) {
      let f = l * 13 + d,
        g = v3().fromBufferAttribute(s, f).sub(h).multiplyScalar(u).add(h);
      s.setXYZ(f, ...g);
      let x = new Color(l % 2 ? 14261909 : 14919580);
      (x.multiplyScalar(0.67 + 0.33 * smoothstep(g.y, 0, 0.088)), r.push(x.r, x.g, x.b));
    }
  }
  n.setAttribute('color', new Float32BufferAttribute(r, 3));
  let a = attach(
      i,
      new Mesh(
        n,
        standard(16777215, 0.73, {
          vertexColors: !0,
        }),
      ),
    ),
    o = new Float32Array(s.array),
    pink = new Float32Array(r);
  // 秤台边上悬空的那截尾巴搭下去；edge 是秤台半径，drop 是要落下的高度
  let wave = (l, edge = 0, drop = 0) => {
    if (drop || wave.dropped) {
      for (let c = 0; c < 1105; c++) s.setY(c, o[c * 3 + 1] - drop * smoothstep(Math.hypot(o[c * 3], o[c * 3 + 2]), edge - 0.02, edge + 0.42));
      wave.dropped = drop > 0;
    }
    for (let c = 1105; c < s.count; c++) {
      let h = c * 3,
        u = smoothstep(c / s.count, 0.39, 1);
      s.setXYZ(
        c,
        o[h] +
          u *
            (Math.sin(l * 1.7 + c * 0.001) * 0.084 +
              0.055 * Math.sin(4 * l) * Math.max(0, Math.sin(0.94 * l))),
        o[h + 1] + 0.018 * u * (1 + Math.sin(l * 2.4)),
        o[h + 2] + u * 0.093 * Math.sin(0.84 * l),
      );
    }
    if (drop) for (let c = 1105; c < s.count; c++) s.setY(c, s.getY(c) - drop * smoothstep(Math.hypot(s.getX(c), s.getZ(c)), edge - 0.02, edge + 0.42));
    s.needsUpdate = !0;
  };
  wave.paint = (root, tip) => {
    const c = n.attributes.color, a1 = new Color(root || 0xffffff), b1 = new Color(tip || 0xffffff), m = new Color();
    for (let v = 0; v < c.count; v++) {
      m.copy(a1).lerp(b1, smoothstep(v / c.count, 0.02, 0.72));
      c.setXYZ(v, pink[v * 3] * m.r, pink[v * 3 + 1] * m.g, pink[v * 3 + 2] * m.b);
    }
    c.needsUpdate = !0;
  };
  return wave;
}
export function addDown(i, e = !1) {
  let t = 381,
    n = () => ((t = (1664525 * t + 1013904223) >>> 0), t / 4294967296),
    s = [],
    r = [];
  for (let o = 0; o < (e ? 1550 : 4700); o++) {
    let l = n() * TAU,
      c = n() * 2 - 1,
      h = Math.sqrt(1 - c * c),
      u = h * Math.cos(l),
      d = h * Math.sin(l);
    if (!e && c < -0.6) continue;
    if (e) {
      let g = Math.sqrt(n()),
        x = g * Math.sin(l),
        m = g * Math.cos(l),
        p = 0.251 * x * (1 + 0.14 * m),
        T = 0.294 * m + 0.224,
        M =
          0.089 * g * g +
          0.039 * Math.exp(-((g - 0.89) ** 2 / 0.004)) -
          0.034 * g ** 15 +
          0.024 * Math.sin(4 * l) * g * g +
          0.013 * x;
      s.push(p, T, M + 0.001, p + 0.008 * x, T + 0.008 * m + 0.006, M + 0.005 * n());
    } else s.push(u, c, d, u * 1.1 + (n() - 0.5) * 0.09, c * 1.072 + 0.071, d - 0.127 * n());
    let f = 0.29 + 0.71 * n();
    r.push(f * 0.87, f * 0.73, f * 0.61, e ? 0.147 : 0.38, f, f * 0.93, f * 0.81, e ? 0.045 : 0.081);
  }
  let a = new BufferGeometry();
  (a.setAttribute('position', new Float32BufferAttribute(s, 3)),
    a.setAttribute('color', new Float32BufferAttribute(r, 4)),
    attach(
      i,
      new LineSegments(
        a,
        new LineBasicMaterial({
          transparent: !0,
          vertexColors: !0,
          depthWrite: !1,
        }),
      ),
    ));
}
export function makeHindFoot(i, e) {
  let t = joint(i, e * 0.738, 0.094, -0.62),
    n = standard(15245464),
    s = standard(16307135);
  ellipsoid(t, n, [0, 0, 0.071], [0.135, 0.086, 0.182]);
  let r = ellipsoid(t, standard(16773083), [e * 0.118, 0.103, -0.166], [0.158, 0.148, 0.252]);
  ((r.rotation.x = 0.33), addDown(r));
  const down = r.children[r.children.length - 1];
  for (let a = 0; a < 5; a++) {
    let o = (a - 2) * 0.045,
      l = 0.285 + 0.04 * Math.cos(o * 21);
    (tube(
      t,
      n,
      [
        [o, -0.01, 0.125],
        [o * 1.25, 0.001, 0.19],
        [o * 1.48, -0.032, l - 0.028],
        [o * 1.49, -0.063, l],
      ],
      0.024,
      8,
      6,
    ),
      (ellipsoid(t, s, [o * 1.49, -0.061, l + 0.007], [0.016, 0.019, 0.03]).rotation.x = 0.37));
  }
  return {
    palm: t,
    down,
    skin: n,
    s: e,
    sleeve: r,
  };
}
// hamster = true 时换成仓鼠的身子：脸往后收，尾巴只剩一小截
export function createPet(i, hamster = false) {
  const table = hamster ? HAMSTER_PROFILE : PROFILE, noseZ = hamster ? 1.9 : 2.069;
  let e = new Group(),
    t = joint(e, 0, 0, 0),
    front = joint(t, 0, 0, 0), // 站起来时跟着抬的前半身：头和两只手
    n = joint(front, 0, 0, 0),
    s = createCoat(t, i, table),
    r = s.uniforms,
    a = standard(16777215, 0.77, {
      side: DoubleSide,
      vertexColors: !0,
      emissive: 7352359,
      emissiveIntensity: 0.37,
    }),
    o = hamster ? makeStub(t) : makeTail(t),
    l = makeMuzzle(n, noseZ - 2.069),
    c = [],
    h = [],
    u = [];
  for (let oe of [-1, 1]) (h.push(makeEar(n, oe, a)), c.push(makeEye(n, oe, table)), u.push(makeHindFoot(t, oe)));
  let d = joint(front, 0, 0.36, 1.82);
  (ellipsoid(d, standard(0x5b4f46), [0, 0, 0], [0.084, 0.17, 0.065]),
    ellipsoid(d, standard(0xf0e6d2), [0, 0, 0.041], [0.035, 0.159, 0.032]),
    (d.rotation.z = -0.31));
  let f = joint(front, 0, 0, 0),
    g = joint(front, 0, 0, 0),
    x = standard(12728366, 0.48),
    m = standard(16772541),
    p = standard(5265800, 0.62);
  (ellipsoid(f, x, [0, 0, 0], [0.17, 0.137, 0.096]),
    ellipsoid(f, m, [0.005, 0.036, 0.014], [0.158, 0.116, 0.087]),
    ellipsoid(g, p, [0, 0.012, 0], [0.13, 0.127, 0.131]));
  let T = standard(2695491);
  ellipsoid(g, T, [0, 0.029, 0.126], [0.037, 0.038, 0.007]);
  for (let oe = 0; oe < 5; oe++) {
    let ae = (oe * TAU) / 5;
    ellipsoid(g, p, [0.039 * Math.cos(ae), 0.029 + 0.039 * Math.sin(ae), 0.129], [0.018, 0.016, 0.01]);
  }
  let M = createForelegs(front, i, [d, f, g]);
  const shadowPoints = M.contact.map((p) => p.clone());
  r.forelegs.value = shadowPoints;
  const HAUNCH = v3(0, 0.25, -0.95);
  let _ = v3(0, 0.81, 0.54),
    E = new Matrix4().makeTranslation(-_.x, -_.y, -_.z),
    S = new Matrix4(),
    C = new Euler(0, 0, 0, 'YXZ'),
    P = 0,
    v = PETS[0],
    b = new SphereGeometry(1, 54, 56),
    R = b.attributes.position,
    L = [];
  for (let oe = 0; oe <= 56; oe++)
    for (let ae = 0; ae <= 54; ae++) L.push(bodyPoint(oe / 56, (ae / 54) * TAU, table));
  let F = attach(
    t,
    new Mesh(
      b,
      new MeshBasicMaterial({
        side: DoubleSide,
      }),
    ),
  );
  ((F.visible = !1), (b.boundingSphere = new Sphere(v3(), 3.8)));
  let V = v3(),
    U = v3(),
    O = new Matrix4();
  function H() {
    for (let oe = 0; oe < L.length; oe++) {
      let ae = L[oe],
        Te = neck(ae.z),
        Pe = r.breath.value * G(ae.y * 0.66),
        q = r.back.value;
      (V.set(ae.x * q.x * (1 + 0.031 * Pe), ae.y * q.y + 0.041 * Pe, ae.z * q.z),
        V.lerp(U.copy(ae).applyMatrix4(S), Te),
        rise(V, ae.z),
        R.setXYZ(oe, V.x, V.y, V.z));
    }
  }
  function neck(z) {
    return smoothstep(z, -0.72, 1.05);
  }
  // 跟着色器里的 bend 同一套算法
  function rise(p, z) {
    const a = r.rear.value * smoothstep(z, -1.45, 0.35);
    if (!a) return p;
    const c = Math.cos(a), s = Math.sin(a), y = p.y - HAUNCH.y, d = p.z - HAUNCH.z;
    p.y = HAUNCH.y + y * c + d * s;
    p.z = HAUNCH.z + d * c - y * s;
    return p;
  }
  // 静止身体上的一点，现在在哪儿（鼠鼠自己的坐标）
  function place(p, out = v3()) {
    const q = r.back.value;
    out.set(p.x * q.x, p.y * q.y + 0.041 * r.breath.value * G(p.y * 0.66), p.z * q.z);
    out.lerp(U.copy(p).applyMatrix4(S), neck(p.z));
    return rise(out, p.z);
  }
  const acts = createActs({ root: e, spine: t, front, head: n, muzzle: l, hamster, noseZ });
  function G(oe) {
    return Math.max(0, Math.min(1, oe));
  }
  function ne(oe) {
    return (
      (0.5 + 0.5 * Math.cos((oe - 0.804) * Math.PI * 11)) ** 1.34 *
      smoothstep(oe, 0.65, 0.8) *
      (1 - smoothstep(oe, 1.965, 2.125))
    );
  }
  function te(oe, ae, dt = 0.016) {
    let Te = oe * v.tempo + P * 2.17,
      Pe = ae.sleep || 0,
      q = 1 - Pe,
      X = ae.wave || 0,
      me =
        (Math.sin(Te * 5.14 + 0.21 * Math.sin(2 * Te)) * 0.76 + Math.sin(Te * 2.3) * 0.24) * q +
        Math.sin(Te * 3.39) * Pe,
      xe = (0.5 + 0.5 * Math.sin(1.66 * Te)) ** 2,
      ve = 0.003 * Math.sin(Te * 9) + xe * 0.018 * Math.sin(33 * Te),
      W = (0.5 + 0.5 * Math.cos(Te * 1.45 - 3.3)) ** 645,
      de = ae.brux,
      boggle = hamster ? 0 : 0.7 * de, // 磨牙时眼睛一鼓一鼓，大鼠才这样；仓鼠一直眯着
      peep = hamster ? 0 : 0.46 * ae.peep,
      I = ae.feed,
      ee = ae.cleanTime,
      K = ae.wash,
      Q = ne(ae.eatTime),
      J = smoothstep(ae.eatTime, 0.296, 0.74) * I,
      ge = I * (1 - J),
      act = acts.tick(ae, dt),
      se = Math.max(K, I, X, act.hold),
      _e = ae.hover,
      ze = (0.5 + 0.5 * Math.sin(Te * 1.32)) ** 7,
      ke = P === 3 ? ze : 0,
      A =
        0.59 +
        (0.087 * Math.sin(Te * 1.34) + 0.165 * _e.x + 0.18 * ke + 0.105 * (P === 1 ? ze : 0)) * q +
        0.097 * ae.nuzzle * ae.side +
        0.076 * Math.sin(Te * 0.641),
      y =
        -0.143 +
        0.056 * Math.sin(Te * 1.19) +
        0.065 * _e.y * q +
        0.071 * ae.rub -
        0.257 * ae.chin -
        0.027 * me -
        0.084 * ae.nuzzle -
        0.136 * ke +
        (P === 2 ? 0.074 : P === 4 ? -0.07 : 0),
      k =
        0.063 +
        0.074 * Math.sin(Te * 0.771) +
        ae.side * (ae.rub * 0.181 + ae.nuzzle * 0.18) +
        (P === 1 ? 0.149 * ze : P === 4 ? -0.126 * ae.rub : 0),
      Z = MathUtils.lerp;
    ((C.y = Z(Z(A, 0.525 + 0.019 * Math.sin(5 * Te), se), 0.443, Pe)),
      (C.x = Z(Z(y, 0.082 * ge - 0.068 * J + 0.032 * K - 0.16 * X + 0.009 * Q, se), 0.088 - 0.008 * me, Pe)),
      (C.z = Z(Z(k, 0.021 * I + 0.028 * K * Math.sin(10 * ee) + 0.117 * X, se), -0.134, Pe)));
    C.y += act.yaw;
    C.x += act.pitch;
    C.z += act.roll;
    let re = (0.024 * Math.sin(Te * 1.2) + 0.068 * ae.nuzzle * ae.side) * q - 0.045 * X,
      j =
        0.043 -
        0.071 * Pe +
        0.089 * X +
        0.022 * me * (1 - 0.87 * Pe - 0.62 * se) +
        0.014 * Math.cos(Te * 1.96) * q +
        0.054 * ae.nuzzle +
        0.141 * J +
        0.101 * K -
        0.012 * Q +
        0.08 * ke * q * (1 - se),
      De = (0.072 * ae.nuzzle + 0.037 * xe) * q - 0.037 * I - 0.029 * K;
    (S.makeTranslation(_.x + re + act.x, _.y + j + act.y, _.z + De + act.z)
      .multiply(O.makeRotationFromEuler(C))
      .multiply(E),
      S.decompose(n.position, n.quaternion, n.scale),
      r.head.value.copy(S),
      (r.breath.value = me),
      (r.press.value = ae.depth),
      r.contact.value.copy(ae.hit),
      r.slide.value.copy(ae.slide),
      (t.rotation.y = act.turn),
      (r.clock.value = Te),
      (r.rear.value = act.rear),
      front.rotation.set(-act.rear, 0, 0),
      front.position.copy(HAUNCH).applyEuler(front.rotation).negate().add(HAUNCH),
      r.pouch.value.set(ae.pouch?.[0] || 0, ae.pouch?.[1] || 0),
      (t.rotation.z = 0.008 * me - 0.04 * ae.slide.x * ae.depth + 0.023 * X + act.tilt),
      (t.rotation.x = -act.pitchBody),
      t.position.set(act.outX, act.lift, act.outZ),
      t.scale.set(1 + 0.45 * act.squash, 1 - act.squash, 1 + 0.45 * act.squash),
      (ve += act.sniff * (0.012 * Math.sin(oe * 47) + 0.008)),
      (l.nose.position.y = 0.646 + ve + 0.009 * de + 0.009 * Q),
      (l.nose.position.z = noseZ + 0.45 * ve),
      (l.nose.scale.x = 0.794 + 1.33 * ve),
      (l.jaw.position.y = 0.578 - 0.022 * de - 0.028 * Q - 0.023 * ae.chirp - 0.03 * act.jaw),
      (l.jaw.rotation.x = de * 0.056 + 0.062 * ae.chirp + 0.07 * act.jaw));
    for (let ce = 0; ce < 2; ce++) {
      let { lid: Ae, line: Ie, pupil: le, side: Me, glints, iris, inner } = c[ce],
        Fe = Math.max(
          Pe,
          W,
          Math.min(
            1,
            0.061 +
              (P === 2 ? 0.105 : 0) +
              (0.825 * ae.rub + 0.14 * ae.chin + 0.97 * K + 0.06 * Math.sin(Te * 2.6)) * (1 - peep) +
              ae.nuzzle * 0.42 +
              act.squint,
          ) * (1 - act.wide),
        );
      // 眯起来时亮光跟着收掉，不然压扁成一道一道的白杠
      const shut = smoothstep(Fe, 0.28, 0.62);
      (glints.scale.set(1 - 0.75 * shut, 1, 1), (glints.visible = shut < 0.98), (iris.roughness = 0.13 + 0.42 * shut), (inner.roughness = 0.22 + 0.4 * shut));
      (Ae.scale.set(1 + 0.102 * boggle, Math.max(0.017, 1 - Fe) * (1 + 0.14 * boggle), Math.max(0.04, 1 - Fe * 0.96)),
        (Ae.visible = Fe < 0.926),
        (Ie.visible = Fe > 0.72),
        (Ae.position.z = 0.01 + 0.033 * boggle),
        (Ae.position.y = -0.016 * Fe),
        (le.rotation.y = 0.11 * _e.x + 0.035 * Math.sin(Te * 2) + 0.2 * act.look));
      let Ne = h[ce].pivot,
        We =
          Math.max(0, Math.cos(1.91 * Te + ce * 4)) ** 22 *
          Math.sin(28 * Te) *
          0.135 *
          q *
          (P === 1 ? 1.72 : 1);
      (Ne.rotation.set(
        -0.24 + 0.042 * Math.sin(Te * 1.32) - 0.25 * ae.rub - 0.39 * Pe + We - 0.55 * act.ears,
        0.28 * Me + 0.08,
        (-v.ears[3] - 0.235 * ae.rub + 0.05 * Math.sin(Te * 1.37 + ce) + We - 0.3 * act.ears) * Me,
      ),
        l.hairs[ce].rotation.set(
          0.028 * Math.sin(Te * 8) + de * 0.099 + ve * 3.9,
          Me * (0.134 * Math.sin(Te * 3) + 0.081 * de + 0.46 * xe + 0.57 * K + 0.75 * act.whiskers),
          Me * (0.07 * Math.sin(Te * 2.8) + ve * 3.3 + 0.097 * de),
        ));
    }
    return (
      M.update(ae, S, n.quaternion, Q, Math.max(K, act.wash), act.wash > K ? act.washTime : ee, act.hands, noseZ - 2.069, act.floor, dt),
      M.contact.forEach((p, k) => rise(shadowPoints[k].copy(p), 0.6)),
      acts.after(ae),
      Math.abs(r.night.value - dusk) > 0.01 && warmSleeves(),
      s.belly(act.rear > 0.03 || act.lift > 0.2),
      (a.emissiveIntensity = 0.29 + ae.rub * 0.23 + 0.057 * de),
      o(Te, act.edge, act.drop),
      {
        air: act.lift,
        rear: act.rear,
        ground: act.drop,
        squint: 1 - c[0].lid.scale.y,
        roll: C.z,
      }
    );
  }
  let dusk = 0;
  function warmSleeves() {
    dusk = r.night.value;
    const c = M.tint(v.sleeve, dusk);
    for (const k of u) (k.sleeve.material.color.copy(c), P > 4 && k.down.material.color.copy(c));
  }
  function ue(oe) {
    v = PETS[oe]; if (v.look) oe = 12; // 自己接回来的画法都一样，花色耳朵毛型看下面几个开关
    ((P = oe), (r.pet.value = oe));
    const K = v.look, rgb = (u, c) => u.value.set((c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255);
    r.mark.value = K ? K.mark : 0; r.curly.value = v.curl ? 1 : 0; r.satin.value = v.satin ? 1 : 0; r.wide.value = v.dumbo ? 1 : 0; r.ticked.value = K?.tick ? 1 : 0;
    if (K) { rgb(r.cTop, K.close[0]); rgb(r.cLow, K.close[1]); rgb(r.cBelly, K.belly || 0xffffff); rgb(r.cDark, K.dark || 0); r.flecks.value.forEach((f, i) => { const q = K.spots?.[i]; if (q) f.set(...skinAt(q[0], q[1]), q[2]); else f.w = 0; }); }
    s.update();
    let {
      back: ae,
      ears: [Te, Pe, q, , X, me],
      tail,
      size: xe,
      sleeve: ve,
      jaw: W,
    } = v;
    (e.scale.setScalar(xe), r.back.value.fromArray(ae), M.paint(ve), l.jawFur.color.set(W));
    for (let [de, I] of u.entries())
      (I.sleeve.material.color.set(ve),
        I.down.material.color.set(oe > 4 ? ve : 0xffffff),
        I.palm.position.set(I.s * 0.738 * ae[0], 0.094, -0.62 * ae[2]),
        h[de].pivot.position.set(I.s * Te, Pe, q),
        h[de].pivot.scale.set(X, me, 1),
        c[de].socket.scale.set(0.78, 0.844, 0.74).multiplyScalar(v.eyes * 1.1),
        (l.hairs[de].children[0].morphTargetInfluences[0] = v.curl ? 1 : 0));
    a.color.set({ 2: 0xcdb0b0, 4: 0xb28978, 5: 0x8f6c5e, 6: 0xcdbfc6, 9: 0xcfaa9c, 10: 0xe9d3ca, 11: 0xb99d94 }[oe] ?? K?.earTint ?? 0xffffff);
    a.emissive.set({ 5: 0x4a2c20, 6: 0x5c3f41, 9: 0x5a3426 }[oe] ?? K?.earGlow ?? 7352359);
    for (const ear of h) ear.fold.color.set({ 5: 0x9a6556, 6: 0xc7a3a4, 9: 0xd99c86, 11: 0xc08f84 }[oe] ?? 15905182);
    for (const { iris, inner, rim } of c) {
      iris.color.set(v.eye || 460811);
      inner.color.set(v.eye || 2299664);
      if (oe === 7 || K?.ruby) (iris.color.multiplyScalar(0.62), inner.color.multiplyScalar(0.9)); // 白化：红宝石色，别红得发亮
      rim.color.set(v.eyeRim || 3350554);
    }
    if (K) o.paint(K.tail?.[0] ?? 0xffffff, K.tail?.[1] ?? 0xffffff); else o.paint(oe === 5 ? 0x8a6c62 : tail ? 0x9c7a70 : oe === 6 ? 0xd6ccd2 : 0xffffff, oe === 5 ? 0xb3958a : tail ? 0xe6cfc6 : oe === 6 ? 0xeae2e4 : 0xffffff);
    acts.setPet(v);
    warmSleeves();
    l.noseMat.color.set(v.nose || 15111824);
    M.skin(oe === 5 ? 0x8f8c88 : 0xffffff); // 暹罗的四只脚和尾巴都是深可可色
    for (const k of u) k.skin.color.set(oe === 5 ? 0x8b6a60 : 15245464);
  }
  return {
    root: e,
    spine: t,
    head: n,
    h: s,
    tick: te,
    setPet: ue,
    ears: h,
    arms: M,
    refit: H,
    pick: [F, l.tip, ...M.limbs.map((oe) => oe.hand), ...h.map((oe) => oe.panel)],
    face: l,
    acts,
    place,
  };
}
