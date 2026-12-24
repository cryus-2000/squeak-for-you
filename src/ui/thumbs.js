// 货架上的小图：直接拿窝里的模型拍一张
import { AmbientLight, Box3, CylinderGeometry, Group, DirectionalLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, SphereGeometry, SRGBColorSpace, Vector3, WebGLRenderTarget, NoToneMapping } from 'three';
import { makeFurniture } from '../home/furniture.js';
import { TREATS, treatMesh } from '../home/treats.js';
import { trinket } from '../home/trinkets.js';
import { listLooks } from '../home/samples.js';
import { LOOK } from '../sim/styles.js';

// 西兰花一朵就够：短梗上挤着一团小球
function floret() {
  const g = new Group(), ball = new SphereGeometry(1, 14, 10), leaf = [0x5f8f3e, 0x6b9c47, 0x55833a].map((color) => new MeshStandardMaterial({ color, roughness: 0.95 })), put = (geo, mat, x, y, z, k) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.scale.setScalar(k); g.add(m); };
  put(new CylinderGeometry(0.06, 0.045, 0.2, 14), new MeshStandardMaterial({ color: 0xb5cc83, roughness: 0.8 }), 0, 0.02, 0, 1); put(ball, leaf[0], 0, 0.17, 0, 0.11);
  for (let i = 0; i < 26; i++) { const h = 1 - (i + 0.5) / 20, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - h * h)); if (h > -0.35) put(ball, leaf[i % 3], Math.cos(a) * r * 0.13, 0.17 + h * 0.1, Math.sin(a) * r * 0.13, 0.046 + 0.012 * (i % 2)); }
  return g;
}
// 零食是一小撮
function pile(key) {
  if (key === 'broccoli' && !TREATS[key]) return floret();
  const g = new Group();
  [[0, 0, 0], [0.15, 0, 0.05], [-0.13, 0, 0.09], [0.02, 0, 0.17], [0.03, 0.1, 0.07]].forEach(([x, y, z], i) => { const m = treatMesh(key); m.position.set(x, y, z); m.rotation.set(i ? 0.3 : 1.2, i * 1.3, 0.5 * i); g.add(m); });
  return g;
}

// 特写的布置想要拍出来的小图：THINGS['scene:toy:ball'] = () => 一个 Object3D。没登记的画色卡（见 swatch.js）
export const THINGS = {}; listLooks(THINGS, LOOK);

export function createThumbs(renderer) {
  const N = 208, done = new Map(), BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; let filling = 0;
  let kit;
  function shoot(kind, key, id) {
    kit ||= (() => {
      const scene = new Scene(), sun = new DirectionalLight(0xfff0d8, 2.9), rim = new DirectionalLight(0xffe2c4, 0.7);
      sun.position.set(-3, 6, 5); rim.position.set(5, 3, -2);
      scene.add(sun, rim, new AmbientLight(0xffecd6, 1.25));
      return { scene, camera: new PerspectiveCamera(20, 1, 0.05, 200), target: new WebGLRenderTarget(N, N, { samples: 4, colorSpace: SRGBColorSpace }) };
    })();
    const { scene, camera, target } = kit;
    const [what, style] = key.split(':'), thing = THINGS[id]?.() || (kind === 'furniture' ? makeFurniture(what, 1, style) : kind === 'treat' ? pile(key) : trinket(key));
    if (thing.userData.food) thing.userData.food.forEach((k) => (k.visible = true));
    scene.add(thing);
    thing.updateMatrixWorld(true);
    const box = new Box3().setFromObject(thing), mid = box.getCenter(new Vector3()), r = box.getSize(new Vector3()).length() / 2;
    const view = thing.userData.view, dir = view ? new Vector3(...view) : kind === 'gift' ? new Vector3(0.35, 1.1, 1) : new Vector3(0.62, 0.62, 1), d = (r / Math.sin((10 * Math.PI) / 180)) * (kind === 'treat' ? 0.8 : thing.userData.close || 0.93);
    camera.position.copy(mid).addScaledVector(dir.normalize(), d);
    camera.near = d / 20; camera.far = d * 4; camera.lookAt(mid); camera.updateProjectionMatrix();
    const kept = [renderer.toneMapping, renderer.shadowMap.enabled, renderer.getClearAlpha(), renderer.shadowMap.needsUpdate];
    renderer.toneMapping = NoToneMapping; renderer.shadowMap.enabled = false;
    renderer.setClearAlpha(0); renderer.setRenderTarget(target); renderer.clear(); renderer.render(scene, camera);
    const px = new Uint8Array(N * N * 4);
    renderer.readRenderTargetPixels(target, 0, 0, N, N, px);
    renderer.setRenderTarget(null); renderer.setClearAlpha(kept[2]);
    renderer.toneMapping = kept[0]; renderer.shadowMap.enabled = kept[1]; renderer.shadowMap.needsUpdate = true;
    scene.remove(thing);
    thing.traverse((o) => { if (!o.userData.shared) o.geometry?.dispose(); if (kind === 'gift' || o.material?.userData.once) o.material?.dispose(); });
    // 上下翻过来；边缘的颜色是预乘过透明度的，还原一下才不发黑
    const canvas = document.createElement('canvas'), c = canvas.getContext('2d');
    canvas.width = canvas.height = N;
    const img = c.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = ((N - 1 - y) * N + x) * 4, b = (y * N + x) * 4, al = px[a + 3];
      for (let k = 0; k < 3; k++) img.data[b + k] = al ? Math.min(255, (px[a + k] * 255) / al) : 0;
      img.data[b + 3] = al;
    }
    c.putImageData(img, 0, 0);
    return canvas.toDataURL();
  }
  return {
    has: (id) => id in THINGS,
    url(kind, key) {
      const id = `${kind}:${key}`;
      if (!done.has(id)) { try { done.set(id, shoot(kind, key, id)); } catch (e) { console.warn(e); return ''; } }
      return done.get(id);
    },
    img(kind, key) { const u = this.url(kind, key); return `<img class="thumb" src="${u}" alt="" draggable="false">`; },
    // 一屏的小图别一口气拍完：先把格子摆出来，再一张一张补上
    later(kind, key) { const id = `${kind}:${key}`; return done.has(id) ? this.img(kind, key) : `<img class="thumb" data-shoot="${id}" src="${BLANK}" alt="" draggable="false">`; },
    fill(box) {
      cancelAnimationFrame(filling); const step = () => { const e = box.querySelector('[data-shoot]'); if (!e) return; const id = e.dataset.shoot, i = id.indexOf(':'); delete e.dataset.shoot; e.src = this.url(id.slice(0, i), id.slice(i + 1)) || BLANK; filling = requestAnimationFrame(step); };
      filling = requestAnimationFrame(step);
    },
    dispose() { kit?.target.dispose(); kit = null; }, // 显卡重置后要重做
  };
}
