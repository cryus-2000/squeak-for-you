import {
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

// 窝垫前沿在这一点有多高（鼠鼠坐标乘过个头以后的 x、z），reach 以内都算；没碰到就是 0
export function lipTop(x, z, reach = 0) {
  const a = Math.atan2(x, z) - 0.805, S = Math.cos(a), ss = MathUtils.smoothstep;
  const P = 0.35 - 0.112 * ss(S, 0.23, 1), v = 0.336 - 0.235 * S - 0.05 * ss(S, 0.31, 0.92) + 0.009, mid = 2.17 + (0.335 * ss(S, 0.06, 0.92) - 0.19) * S * S;
  const d = Math.max(0, Math.abs(Math.hypot(x, z) - mid) - reach) / P;
  return d >= 1 ? 0 : Math.max(0, v - 0.037 + (v + 0.045) * Math.sqrt(1 - d * d) + 0.02);
}
export function createBedding(i, e) {
  let t = new Group(),
    n = new Group();
  (i.add(t, n), (t.visible = n.visible = !1));
  let s = (T) =>
      new MeshStandardMaterial({
        color: T,
        map: e,
        side: DoubleSide,
        roughness: 1,
      }),
    r = s(16772053),
    a = s(15637661),
    o = s(11849624),
    l = s(9874046),
    c = (T, M, _) => {
      let E = new Mesh(M, _);
      return (T.add(E), E);
    },
    h = (...T) => new Vector3(...T),
    u = Math.PI * 2;
  function d(T, M, _, E, S, C, P) {
    let v = [],
      b = [],
      R = [];
    for (let F = 0; F <= E; F++)
      for (let V = 0; V <= _; V++) {
        let U = V / _,
          O = F / E;
        (v.push(...P(U, O)), b.push(S * U, C * O));
        let H = F * (_ + 1) + V;
        F < E && V < _ && R.push(H, H + 1, H + _ + 2, H, H + _ + 2, H + _ + 1);
      }
    let L = new BufferGeometry();
    return (
      L.setIndex(R),
      L.setAttribute('position', new Float32BufferAttribute(v, 3)),
      L.setAttribute('uv', new Float32BufferAttribute(b, 2)),
      L.computeVertexNormals(),
      c(T, L, M)
    );
  }
  function f(T, M, _, E, S = !0) {
    let C = new CatmullRomCurve3(
        Array.from(
          {
            length: S ? 100 : 101,
          },
          (b, R) => E(R / 100),
        ),
        S,
      ),
      P = new TubeGeometry(C, 170, _, 12, S),
      v = P.attributes.uv;
    for (let b = 0; b < v.count; b++) v.setXY(b, v.getX(b) * 9, v.getY(b) * _ * 3);
    return c(T, P, M);
  }
  function g(T, M) {
    let _ = T * u,
      E = M * u,
      S = Math.cos(_),
      C = Math.sin(_),
      P =
        0.35 -
        0.112 * MathUtils.smoothstep(S, 0.23, 1) +
        0.014 * Math.sin(19 * _) +
        0.012 * Math.sin(32 * _ + E * 0.4),
      v = 0.336 - 0.235 * S + 0.009 * Math.cos(_ * 22) - 0.05 * MathUtils.smoothstep(S, 0.31, 0.92),
      b = 2.17 + P * Math.cos(E);
    return h(
      C * b,
      v - 0.037 + (v + 0.045) * Math.sin(E),
      S * (b - 0.19 + 0.335 * MathUtils.smoothstep(S, 0.06, 0.92)),
    );
  }
  (d(t, a, 196, 32, 8, 1, g), f(t, r, 0.021, (T) => g(T, 0.109)), f(t, r, 0.013, (T) => g(T, 0.386)));
  function x(T, M) {
    let _ = Math.PI * (0.02 + 0.96 * T),
      E = M * Math.PI * 0.5,
      S = Math.sin(_),
      C = Math.cos(_),
      P = 1 + 0.013 * Math.sin(_ * 19) * Math.sin(E * 2) + 0.006 * Math.cos(25 * _ + 6 * M);
    return h(
      2.19 * C * Math.cos(E) * P,
      2.434 * Math.pow(S, 0.85) * Math.cos(E) * P - 0.058,
      -0.372 + S * 0.294 - 2.34 * Math.sin(E),
    );
  }
  (d(n, l, 96, 30, 5, 2, x),
    f(n, o, 0.162, (T) => x(T, 0), !1),
    f(n, r, 0.036, (T) => x(T, 0).add(h(0, 0, 0.155)), !1));
  for (let T of [-1, 1]) {
    let M = c(n, new SphereGeometry(1, 28, 18), o);
    (M.position.set(1.34 * T, 2.09, -0.237), (M.rotation.z = -T * 0.52), M.scale.set(0.277, 0.332, 0.142));
    let _ = c(n, new SphereGeometry(1, 24, 16), r);
    (_.position.copy(M.position),
      (_.position.z += 0.06),
      (_.rotation.z = M.rotation.z),
      _.scale.set(0.183, 0.243, 0.101));
  }
  let m = new Shape();
  (m.moveTo(0, 0.056),
    m.bezierCurveTo(-0.056, 0.168, -0.202, 0.04, 0, -0.09),
    m.bezierCurveTo(0.202, 0.04, 0.056, 0.168, 0, 0.056));
  let p = c(
    n,
    new ExtrudeGeometry(m, {
      depth: 0.027,
      bevelSize: 0.009,
      bevelThickness: 0.009,
      bevelSegments: 3,
    }),
    new MeshStandardMaterial({
      color: 16090742,
    }),
  );
  return (
    p.position.set(0, 2.37, 0.139),
    p.scale.setScalar(1.31),
    {
      show(T) {
        ((t.visible = !!T.nest), (n.visible = !!T.hood));
      },
      // 换个角度看的时候窝垫跟着一起转，矮的那边一直对着脸
      update(T, turn = 0) {
        t.rotation.y = turn;
        p.rotation.z = 0.091 * Math.sin(T * 2);
      },
    }
  );
}
