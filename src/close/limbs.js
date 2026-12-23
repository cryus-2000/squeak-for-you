import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  Color,
  Euler,
  Float32BufferAttribute,
  LineBasicMaterial,
  LineSegments,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';

import { clearance, HAMSTER_PROFILE, PROFILE } from './coat.js';

export const v3 = (...i) => new Vector3(...i);
export const UP = v3(0, 1, 0);
export const FORWARD = v3(0, 0, 1);
export const TAU = Math.PI * 2;
export const { smoothstep: smoothstep, lerp: lerp } = MathUtils;
export function aim(i, e) {
  let t = i.clone().normalize(),
    n = e.clone().cross(t).normalize(),
    s = t.clone().cross(n);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(n, s, t));
}
export function addMesh(i, e, t) {
  let n = new Mesh(e, t);
  return (i.add(n), n);
}
export function loft(i, e, t, n = 14) {
  let s = [],
    r = [],
    a = [];
  for (let l = 0; l < t.length; l++) {
    let [c, h, u, d, f] = t[l];
    for (let g = 0; g < n; g++) {
      let x = Math.sin((TAU * g) / n),
        m = Math.cos((TAU * g) / n);
      s.push(h * m, d + u * x, c);
      let p = f * (0.86 + 0.14 * x);
      if ((r.push(p, p, p), l)) {
        let T = l * n + g,
          M = l * n + ((g + 1) % n);
        a.push(T - n, M - n, T, T, M - n, M);
      }
    }
  }
  let o = new BufferGeometry();
  return (
    o.setAttribute('position', new Float32BufferAttribute(s, 3)),
    o.setAttribute('color', new Float32BufferAttribute(r, 3)),
    o.setIndex(a),
    o.computeVertexNormals(),
    addMesh(i, o, e)
  );
}
export function makeHand(i, e) {
  let t = new Bone();
  i.add(t);
  let n = new MeshStandardMaterial({
      color: 15839140,
      roughness: 0.77,
      vertexColors: !0,
    }),
    s = new MeshStandardMaterial({
      color: 16176566,
      roughness: 0.59,
      vertexColors: !0,
    }),
    r = loft(t, n, [
      [-0.04, 0.002, 0.002, 0.004, 0.68],
      [-0.017, 0.052, 0.045, 0.003, 0.73],
      [0.008, 0.074, 0.057, 0.002, 0.88],
      [0.04, 0.074, 0.054, 0.001, 0.98],
      [0.078, 0.076, 0.046, 0, 1],
      [0.104, 0.068, 0.035, -0.004, 0.96],
      [0.123, 0.059, 0.022, -0.009, 0.86],
      [0.134, 0.003, 0.001, -0.012, 0.72],
    ]),
    a = [];
  for (let l = 0; l < 4; l++) {
    let c = (l - 1.5) / 1.5,
      h = new Bone();
    (t.add(h),
      h.position.set(c * 0.053, -0.003, 0.084 - 0.013 * c * c),
      loft(
        h,
        n,
        [
          [-0.012, 0.021, 0.023, 0, 0.74],
          [0.018, 0.023, 0.025, 0.005, 0.94],
          [0.047, 0.021, 0.021, 0.006, 1],
          [0.069, 0.019, 0.019, 0.001, 0.96],
          [0.08, 0.014, 0.015, -0.001, 0.91],
        ],
        10,
      ));
    let u = new Bone();
    (h.add(u),
      u.position.set(0, 0.001, 0.064),
      loft(
        u,
        n,
        [
          [-0.012, 0.015, 0.017, 0.001, 0.87],
          [0.001, 0.019, 0.019, 0, 1],
          [0.024, 0.018, 0.017, -0.003, 0.98],
          [0.044, 0.014, 0.015, -0.008, 1],
          [0.052, 0.005, 0.007, -0.01, 0.98],
        ],
        10,
      ),
      loft(
        u,
        s,
        [
          [0.039, 0.007, 0.007, -0.005, 0.83],
          [0.048, 0.009, 0.008, -0.006, 0.99],
          [0.058, 0.006, 0.006, -0.011, 1],
          [0.064, 0.001, 0.001, -0.016, 0.96],
        ],
        9,
      ),
      h.scale.set(0.918 - 0.116 * c * c, 0.89, 1.018 - 0.224 * c * c + 0.049 * c * e),
      a.push({
        joint: h,
        tip: u,
        side: c,
      }));
  }
  function o(l, c) {
    for (let { joint: h, tip: u, side: d } of a)
      (h.rotation.set(0.219 + 0.5 * l + 0.052 * d * d, d * c, 0, 'YXZ'),
        (u.rotation.x = 0.29 + 0.61 * l + 0.072 * d * e));
  }
  return {
    wrist: t,
    hand: r,
    flex: o,
    digits: a,
    skin: n,
  };
}
export function makeForearm(i, e, t) {
  let r = new BufferGeometry(),
    a = [],
    o = [],
    l = new BufferAttribute(new Float32Array(342 * 3), 3),
    c = new MeshStandardMaterial({
      roughness: 1,
      vertexColors: !0,
    });
  for (let L = 0; L < 19; L++)
    for (let F = 0; F < 18; F++) {
      if (L) {
        let O = L * 18 + F,
          H = L * 18 + ((F + 1) % 18);
        a.push(O - 18, H - 18, O, O, H - 18, H);
      }
      let V = 0.52 + 0.49 * smoothstep(L, 4, 13),
        U = smoothstep(L, 14, 18);
      o.push(V, V * (0.989 - 0.28 * U), V * (0.977 - 0.31 * U));
    }
  (r.setAttribute('position', l), r.setAttribute('color', new Float32BufferAttribute(o, 3)), r.setIndex(a));
  let h = addMesh(i, r, c);
  h.frustumCulled = !1;
  let u = new BufferGeometry(),
    d = t ? 1540 : 3310,
    f = [],
    g = [],
    x = new BufferAttribute(new Float32Array(d * 6), 3),
    m = 705,
    p = () => ((m = (1664525 * m + 1013904223) >>> 0), m / 4294967296);
  for (let L = 0; L < d; L++) {
    let F = 0.6 + p() * 17.15,
      V = p() * 18,
      U = Math.floor(F),
      O = Math.floor(V);
    f.push([U * 18 + O, U * 18 + ((O + 1) % 18), F - U, V - O, 0.012 + 0.019 * p()]);
    let H = 0.38 + 0.5 * p();
    g.push(0.65 * H, 0.64 * H, 0.63 * H, 0.57, H, H, H, 0.27);
  }
  (u.setAttribute('position', x), u.setAttribute('color', new Float32BufferAttribute(g, 4)));
  let T = new LineBasicMaterial({
      vertexColors: !0,
      transparent: !0,
      depthWrite: !1,
    }),
    M = new LineSegments(u, T);
  ((M.frustumCulled = !1), i.add(M));
  let _ = Array.from(
      {
        length: 19,
      },
      () => v3(),
    ),
    E = v3(),
    S = v3(),
    C = v3(),
    P = v3();
  // stretch：新动作里手伸得远时胳膊跟着变长一点，肩膀留在身体里；原来的动作不用
  function R(L, F, V, stretch = !1, floor = 0) {
    let U = L.distanceTo(F),
      far = stretch ? Math.min(1.55, Math.max(1, U / 0.86)) : 1,
      v = 0.416 * far,
      b = 0.509 * far,
      O = F.clone().sub(L).normalize(),
      H = L.clone().addScaledVector(O, 0.055 * Math.log1p(Math.exp((U - (v + b - 0.083)) / 0.055))),
      G = Math.max(0.15, F.distanceTo(H)),
      ne = (G * G + v * v - b * b) / (2 * G),
      te = v3(0.449 * e, -0.78, -0.918).applyAxisAngle(UP, 0.42);
    te.addScaledVector(O, -te.dot(O)).normalize();
    let ue = H.clone()
      .addScaledVector(O, ne)
      .addScaledVector(te, Math.sqrt(Math.max(0, v * v - ne * ne)));
    (ue.lerp(
      fromChest(
        e * 0.413,
        0.185 + 0.275 * smoothstep(F.y, 0.365, 0.928),
        1.088 + 0.121 * smoothstep(F.y, 0.13, 0.44),
      ),
      0.5 * (1 - smoothstep(G, 0.683, 0.929)),
    ),
      (ue.y = Math.min(0.436, Math.max(0.155 + floor, ue.y))));
    let oe = ue.clone().lerp(H, 0.33),
      ae = ue.clone().lerp(F, 0.25),
      Te = v3(),
      Pe = FORWARD.clone().applyQuaternion(V);
    for (let X = 0; X < 19; X++) {
      let me = _[X];
      if (X < 5) me.lerpVectors(H, oe, X / 5);
      else if (X <= 9) {
        let xe = (X - 5) / 4;
        me.lerpVectors(oe, ue, xe).lerp(Te.lerpVectors(ue, ae, xe), xe);
      } else
        X <= 16
          ? me.lerpVectors(ae, F, (X - 9) / 7.43)
          : me.copy(F).addScaledVector(Pe, X === 17 ? 0.022 : 0.052);
    }
    for (let X = 0; X < 19; X++) {
      (C.subVectors(_[Math.min(18, X + 1)], _[Math.max(0, X - 1)]).normalize(),
        X === 0
          ? E.crossVectors(C, Math.abs(C.y) > 0.94 ? FORWARD : UP).normalize()
          : E.addScaledVector(C, -E.dot(C)).normalize(),
        S.crossVectors(C, E));
      let me =
        0.181 -
        0.053 * smoothstep(X, 0, 9) -
        0.038 * smoothstep(X, 8, 15) -
        0.018 * smoothstep(X, 15, 17) -
        0.031 * smoothstep(X, 17, 18);
      for (let xe = 0; xe < 18; xe++) {
        let ve = (xe * TAU) / 18;
        (P.copy(_[X])
          .addScaledVector(E, me * Math.cos(ve))
          .addScaledVector(S, me * Math.sin(ve)),
          l.setXYZ(X * 18 + xe, P.x, Math.max(0.013 + floor, P.y), P.z));
      }
    }
    ((l.needsUpdate = !0), r.computeVertexNormals());
    let q = l.array;
    for (let X = 0; X < f.length; X++) {
      let [me, xe, ve, W, de] = f[X],
        I = me * 3,
        ee = xe * 3,
        K = I + 54,
        Q = ee + 54;
      for (let J = 0; J < 3; J++) {
        let ge = lerp(q[I + J], q[ee + J], W),
          se = lerp(q[K + J], q[Q + J], W),
          _e = lerp(ge, se, ve),
          ze = r.attributes.normal.array[I + J];
        ((x.array[X * 6 + J] = _e), (x.array[X * 6 + 3 + J] = _e + ze * de * 0.51 + (se - ge) * de * 17));
      }
    }
    x.needsUpdate = !0;
  }
  return {
    shape: R,
    elbow: _[7],
    paint(L) {
      (c.color.set(L), T.color.set(L));
    },
  };
}
export const yaw = (i) => new Quaternion().setFromAxisAngle(UP, i);
export const CHEST_TURN = yaw(0.525);
export const fromChest = (i, e, t) =>
  v3(i, e, t - 0.54)
    .applyQuaternion(CHEST_TURN)
    .add(v3(0, 0, 0.54));
export const SNACKS = [
  [0.083, 0.166, 0.066],
  [0.167, 0.149, 0.093],
  [0.126, 0.135, 0.13],
];
export function holdSnack(i, e, t, n, s) {
  let [r, a, o] = SNACKS[e],
    l = smoothstep(i, 0.304, 0.74),
    h =
      (1 -
        (0.115 * smoothstep(i, 0.96, 1.05) +
          0.115 * smoothstep(i, 1.32, 1.43) +
          0.13 * smoothstep(i, 1.68, 1.76))) *
      smoothstep(i, 0, 0.103) *
      (1 - smoothstep(i, 1.923, 2.122)),
    u = fromChest(0, a * h + 0.013, 1.947),
    d = t.clone();
  (d.add(v3(0, -a * h + 0.019 - 0.012 * s, 0.028 + o * h * 0.39).applyQuaternion(n)), u.lerp(d, l));
  let f = CHEST_TURN.clone().slerp(n, l);
  return (
    f.multiply(
      new Quaternion().setFromEuler(new Euler(0, 0.052 * Math.sin(10 * i) * l, 0.037 * Math.sin(7 * i) * l)),
    ),
    {
      center: u,
      q: f,
      size: h,
      width: r * h,
      depth: o * h,
      lift: l,
    }
  );
}
export function reachSnack(i, e, t) {
  let { center: n, q: s, size: r, width: a, depth: o, lift: l } = e,
    c = smoothstep(t, 0.016, 0.31) * (1 - smoothstep(t, 2.112, 2.57)),
    h = smoothstep(t, 0.135, 0.32) * (1 - smoothstep(t, 2.07, 2.32)),
    u = 0.012 * Math.sin(13 * t + 0.9 * i) * l,
    d = 0.071 + Math.max(0.109, a) + 0.062 * (1 - h) + 0.009 * (1 - smoothstep(r, 0.15, 0.68)),
    g = v3(i * d, -0.036 + u + i * 0.013, -0.083 + 0.947 * o - 0.005 * smoothstep(a, 0.105, 0.156))
      .applyQuaternion(s)
      .add(n);
  g.y = Math.max(0.108, g.y);
  let x = v3(-i * (0.412 + 0.151 * r), 0.154 + i * 0.023, 0.814),
    m = v3(i * 0.844, 0.029, 0.531),
    p = s.clone().multiply(aim(x, m)),
    T = h * (0.28 + 0.14 * (1 - r) + u * 2);
  return {
    goal: g,
    turn: p,
    reach: c,
    bend: T,
    fan: 0.046,
    arc: 0.058,
  };
}
// 仓鼠的脸比大鼠宽：手到脸皮的距离跟大鼠洗脸时一样，颊囊鼓着就再让开一点
const outward = v3(), DUSK = new Color();
// 让开的量按帧跟过去（ease），不然贴着腮帮子走的时候会一跳一跳
function clearFace(p, dz, bulge, ease) {
  if (!dz) return p;
  const want = clearance(p, PROFILE) + 0.3 * bulge * smoothstep(Math.abs(p.x), 0.2, 0.5);
  p.z += dz;
  const from = p.clone();
  for (let k = 0; k < 6; k++) {
    const have = clearance(p, HAMSTER_PROFILE, outward);
    if (Math.abs(want - have) < 0.004) break;
    p.addScaledVector(outward, Math.min(0.15, Math.max(-0.05, want - have)));
  }
  return from.add(ease(p.sub(from)));
}
// 手抬起、放下的半路上会擦过下巴：手腕和指尖离头太近就往外让。h 是头的矩阵
const KNUCKLES = [0, 0.07, 0.13], inverse = new Matrix4(), spot = v3(), away = v3();
function keepOut(wrist, h, table, bulge, amount) {
  inverse.copy(h).invert();
  for (let k = 0; k < 5; k++) {
    let worst = 0;
    for (const z of KNUCKLES) {
      spot.set(0, 0, z).applyQuaternion(wrist.quaternion).add(wrist.position).applyMatrix4(inverse);
      if (spot.z < 0.95) continue;
      const lack = 0.045 + 0.26 * bulge * smoothstep(Math.abs(spot.x), 0.2, 0.5) - clearance(spot, table, outward);
      if (lack > worst) ((worst = lack), away.copy(outward));
    }
    if (worst < 0.004) break;
    wrist.position.addScaledVector(away.transformDirection(h), Math.min(0.14, worst) * amount);
  }
}
export function reachFace(i, e, t, n, s, dz = 0, bulge = 0, ease = (p) => p) {
  let r = smoothstep(e, 0.29, 0.36) * (1 - smoothstep(e, 0.87, 1.04)),
    a = (e - 0.34) * TAU * 3.18 + i * 0.19,
    o = (e - 0.975 + 0.027 * i) * TAU * 1.86,
    l = smoothstep(e, 0.93, 1.11) * (1 - smoothstep(e, 1.91, 2.108)),
    c = l * (0.5 - 0.5 * Math.cos(o)) * (i < 0 ? 0.94 : 1),
    h = 0.046 * l * Math.sin(o),
    u = 0.21 + 0.207 * c + h + 0.04 * r * Math.sin(a),
    d = 0.395 + 0.336 * c - 0.058 * r * Math.cos(a),
    f = 2.141 - 0.268 * c - 0.04 * l * Math.sin(o) - 0.027 * r * Math.sin(a),
    g = clearFace(v3(i * u, d, f), dz, bulge, ease).applyMatrix4(n),
    x = s
      .clone()
      .multiply(aim(v3(-i * (0.51 - 0.22 * c), 0.92, 0.076 - 0.33 * c), v3(i * (0.43 + 0.32 * c), 0, 0.96)));
  return {
    goal: g,
    turn: x,
    reach: t,
    bend: 0.16 + c * 0.1,
    fan: 0.07,
    arc: 0.049,
  };
}
export function createForelegs(i, e, t) {
  let n = [-1, 1].map((c) => ({
      ...makeHand(i, c),
      ...makeForearm(i, c, e),
      s: c,
    })),
    s = n.map(() => new Vector3()),
    r = new Vector3(),
    a = n.flatMap((c) => [c.elbow, v3()]),
    o = yaw(0.42);
  // hands：新动作给两只手的目标 [左, 右]；faceShift：仓鼠脸短，嘴和脸往后挪这么多
  const lag = n.map(() => ({ face: v3(), out: v3(), was: v3(), fresh: !0 }));
  function l(c, h, u, d, f, g, hands, faceShift = 0, floor = 0, dt = 0.016) {
    const follow = 1 - Math.exp(-dt * 34);
    let x = holdSnack(c.eatTime, c.food, v3(0, 0.486, 2.089 + faceShift).applyMatrix4(h), u, d),
      m = c.returnAmount ?? 1;
    r.set(x.center.x, x.center.z, x.size * (1 - x.lift) * m);
    for (let p = 0; p < 3; p++) {
      let T = t[p];
      ((T.visible = p === c.food && x.size * m > 0.005),
        T.visible && (T.position.copy(x.center), T.quaternion.copy(x.q), T.scale.setScalar(x.size * m)));
    }
    for (let [p, T] of n.entries()) {
      let { s: M, wrist: _ } = T,
        E = fromChest(M * 0.35, 0.462 + 0.103 * c.feed + 0.028 * f, 1.089),
        S = v3(M * (0.206 - 0.046 * c.sleep), 0.074, 0.941 - 0.109 * c.sleep)
          .applyQuaternion(o)
          .add(v3(0, 0, 0.54)),
        C = yaw(0.42 - M * (0.605 - 0.118 * c.sleep)),
        P;
      if (c.feed > 0) P = reachSnack(M, x, c.eatTime);
      else if (f > 0) P = reachFace(M, g, f, h, u, faceShift, c.pouch?.[p] || 0, (q) => {
        const k = lag[p];
        if (k.fresh) k.face.copy(q);
        else k.face.lerp(q, follow);
        k.fresh = !1;
        return k.face;
      });
      else if (hands?.[p]) P = hands[p];
      else if (c.wave > 0 && M === 1) {
        let R = c.waveTime,
          L = smoothstep(R, 0.085, 0.564) * (1 - smoothstep(R, 2.122, 2.673)),
          F = smoothstep(R, 0.243, 0.647) * (1 - smoothstep(R, 2.084, 2.52)),
          V = 0.031 * Math.exp(-((R - 0.75) ** 2) / 0.025) + 0.011 * Math.sin((R - 0.8) * 5),
          U = c.grip || 0,
          O = fromChest(0.489 - 0.064 * F, 0.54 + V - 0.078 * U, 1.723 + 0.22 * F + 0.043 * U),
          H = yaw(0.525).multiply(aim(v3(0.207, 0.18 + 0.181 * (1 - F) - 0.055 * U, 1), v3(0.102, 1, 0.04)));
        P = {
          goal: O,
          turn: H,
          reach: L,
          bend: 0.204 - 0.152 * F + 0.63 * U,
          fan: 0.079,
          arc: 0.117,
        };
      }
      // 缩着的时候胳膊从下巴底下伸出来，不从脸边上绕
      if (P?.low) E.add(v3(-M * 0.06, -0.34, 0.5).applyQuaternion(CHEST_TURN).multiplyScalar(P.low * P.reach));
      let v = (P?.reach || 0) * (f > 0 ? 1 : m);
      const k = lag[p];
      if (!(f > 0)) k.fresh = !0;
      if (!(v > 0)) k.out.setScalar(0);
      (_.position.copy(S),
        _.quaternion.copy(C),
        v > 0 &&
          (_.position.lerp(P.goal, v),
          (_.position.y += 4 * v * (1 - v) * P.arc),
          _.quaternion.slerp(P.turn, v),
          k.was.copy(_.position),
          keepOut(_, h, faceShift ? HAMSTER_PROFILE : PROFILE, c.pouch?.[p] || 0, smoothstep(v, 0.02, 0.3)),
          k.out.lerp(_.position.sub(k.was), follow),
          _.position.copy(k.was).add(k.out)),
        T.flex(v * (P?.bend || 0), lerp(0.128, P?.fan || 0.128, v)),
        T.shape(E, _.position, _.quaternion, !!hands, floor));
      let b = a[p * 2 + 1].copy(FORWARD).applyQuaternion(_.quaternion).multiplyScalar(0.137).add(_.position);
      s[p].set(b.x, b.z, 1 - smoothstep(b.y, 0.1, 0.53));
    }
  }
  return {
    update: l,
    shadows: s,
    snackShadow: r,
    limbs: n,
    contact: a,
    paint(c) {
      for (let h of n) h.paint(c);
    },
    // 夜灯下身上的毛是偏暖的，胳膊跟着暖一点，不然发灰发绿
    tint(base, k) {
      const c = DUSK.setRGB(1 + 0.1 * k, 1 - 0.17 * k, 1 - 0.3 * k).multiply(new Color(base));
      for (let h of n) h.paint(c);
      return c;
    },
    // 爪子的肉色，乘在原来的粉色上
    skin(c) {
      for (let h of n) h.skin.color.set(15839140).multiply(new Color(c));
    },
  };
}
