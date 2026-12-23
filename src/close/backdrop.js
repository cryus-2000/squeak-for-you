import {
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  RepeatWrapping,
  SRGBColorSpace,
  ShaderMaterial,
  SphereGeometry,
  TextureLoader,
  Vector3,
} from 'three';
import { createBedding } from './bedding.js';
import PHOTO from '../../assets/room.webp';
import CLOTH from '../../assets/cloth.webp';

export function createBackdrop(i) {
  let e = new TextureLoader().load(PHOTO),
    t = new TextureLoader().load(CLOTH);
  ((t.wrapS = t.wrapT = RepeatWrapping), (t.anisotropy = 4));
  let n = createBedding(i, t),
    s = {
      treat: {
        value: new Vector3(),
      },
      paws: {
        value: [new Vector3(), new Vector3()],
      },
      photo: {
        value: e,
      },
      cloth: {
        value: t,
      },
      dim: {
        value: 0,
      },
      bed: {
        value: 0,
      },
      decor: {
        value: new Vector3(),
      },
      angle: {
        value: 0,
      },
      aspect: {
        value: 1,
      },
    };
  s.size = {
    value: 1,
  };
  // 离地多高（影子变淡）、有没有长尾巴
  s.air = { value: 0 };
  s.rear = { value: 0 }; // 站起来了，影子缩到屁股底下
  s.tailed = { value: 1 };
  let r = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: !1,
      depthWrite: !1,
      uniforms: s,
      vertexShader: `
 varying vec2 vUv;
 void main(){vUv=uv;gl_Position=vec4(position.xy,.99999,1.);}
 `,
      fragmentShader: `
 varying vec2 vUv;
 uniform float dim,angle,aspect;
 uniform sampler2D photo;
 uniform vec3 decor;
 void main(){
   vec2 q=vUv-.5;
   q*=min(vec2(1.),vec2(aspect/1.78,1.78/aspect));
   q=q*.931+vec2(.49+.033*sin(angle+.77),.481);
   vec3 tex=texture2D(photo,q).rgb;
   tex=mix(tex,tex*vec3(.63,.50,.56)+vec3(.02,.013,.008),dim);
   gl_FragColor=vec4(tex,1.);
 }`,
    }),
  );
  ((r.frustumCulled = !1), (r.renderOrder = -1e3), i.add(r));
  let a = new Mesh(
    new PlaneGeometry(38, 38),
    new ShaderMaterial({
      uniforms: s,
      depthWrite: !1,
      transparent: !0,
      vertexShader: `
 varying vec3 world;
 void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader: `
 varying vec3 world;
 uniform sampler2D cloth;
 uniform float dim,angle,bed,size,air,tailed,rear;
 uniform vec3 paws[2];
 uniform vec3 treat;
 uniform vec3 decor;
 float oc(vec2 p,vec2 width){return exp(-dot(p/width,p/width));}
 void main(){
  float c=cos(angle),s=sin(angle);
  vec2 p=mat2(c,s,-s,c)*world.xz;
  vec2 q=p;q.x+=.03*sin(p.y*3.8)+.04*sin(p.x*2.7);q.y+=.023*sin(p.x*5.);
  vec3 col=texture2D(cloth,q*.30).rgb;
  float edge=smoothstep(2.0,4.2,length(world.xz));
  col=mix(col,vec3(.97,.902,.82),.21+edge*.42);
  col*=.945-.045*sin(q.y*5.+sin(q.x*3.))-.022*sin(8.*q.x)-.05*sin(q.x*3.2+sin(q.y*2.));
  col*=mix(vec3(1.),vec3(.62,.779,.67),decor.x);
  p/=size;
  float grounding=oc(p-vec2(0.,-.19-.55*rear),vec2(1.34,2.36-.9*rear));
  float dark=oc(p-vec2(0.,-.25-.65*rear),vec2(.94,1.80-.95*rear))+.64*(1.-rear)*oc(p-vec2(.075,1.1),vec2(.72,.715));
  float feet=oc(p-paws[0].xy,vec2(.136,.193))*paws[0].z+oc(p-paws[1].xy,vec2(.136,.193))*paws[1].z;
  feet+=oc(p-treat.xy,vec2(.168,.134))*treat.z;
  float curl=length(vec2((p.x-.18)*.95,(p.y+.45)*.672));
  float tail=exp(-pow(abs(curl-1.17)*10.,2.))*smoothstep(.15,.91,p.x)*(1.-smoothstep(.4,1.24,p.y));
  vec2 w=mat2(cos(angle+.805),sin(angle+.805),-sin(angle+.805),cos(angle+.805))*world.xz;
  float rim=length(w*vec2(1.,1.09-.16*smoothstep(.06,.92,w.y*.45)));
  float ring=exp(-pow(abs(rim-2.17)*3.8,2.))*bed;
  float shadow=clamp((.28*grounding+.87*dark)*(1.-.62*air)+(.48*feet*(1.-rear)+.31*tail*tailed)*(1.-air)+.55*ring,0.,.87);
  col*=mix(vec3(1.),vec3(.36,.24,.208),shadow);
  col*=mix(vec3(1.),vec3(.69,.53,.478),dim);
  gl_FragColor=vec4(col,(1.-edge)*smoothstep(-4.,-1.74,world.z));
 }`,
    }),
  );
  ((a.rotation.x = -Math.PI / 2), (a.position.y = 0.006), (a.renderOrder = -50), i.add(a));
  let o = new HemisphereLight(16774894, 15253417, 1.36),
    l = new DirectionalLight(16772059, 1.96);
  l.position.set(-4, 5, 2);
  let c = new DirectionalLight(16773074, 2.12);
  (c.position.set(-3, 3, -4), i.add(o, l, c));
  let h = new Group(),
    u = new Group();
  i.add(h, u);
  let d = new MeshStandardMaterial({
      color: 16764592,
      roughness: 1,
    }),
    f = document.createElement('canvas');
  f.width = f.height = 128;
  let g = f.getContext('2d');
  ((g.fillStyle = '#fff4dc'),
    g.fillRect(0, 0, 128, 128),
    (g.fillStyle = 'rgba(175,74,47,.35)'),
    g.fillRect(0, 0, 54, 128),
    g.fillRect(0, 0, 128, 54),
    (g.strokeStyle = '#ba785991'),
    (g.lineWidth = 3),
    g.strokeRect(63, 63, 55, 55));
  let x = new CanvasTexture(f);
  ((x.wrapS = x.wrapT = RepeatWrapping), x.repeat.set(10, 5), (x.colorSpace = SRGBColorSpace), (d.map = x));
  let m = new SphereGeometry(1, 40, 24),
    p = m.attributes.position;
  for (let S = 0; S < p.count; S++) {
    let C = p.getX(S),
      P = p.getY(S),
      v = p.getZ(S),
      b = (R) => Math.sign(R) * Math.pow(Math.abs(R), 0.58);
    p.setXYZ(S, b(C) * 1.55, b(P) * 1.03, b(v) * 0.52);
  }
  (m.computeVertexNormals(), h.add(new Mesh(m, d)), h.rotation.set(-0.27, -0.39, -0.23));
  let T = new MeshStandardMaterial({
      color: 9724228,
      roughness: 0.58,
    }),
    M = new MeshStandardMaterial({
      color: 16763265,
      emissive: 16756022,
      emissiveIntensity: 0.6,
    });
  for (let [S, C, P, v, b] of [
    [0.3, 0.37, 0.11, 0.075, T],
    [0.044, 0.07, 1.04, 0.61, T],
    [0.33, 0.58, 0.62, 1.26, M],
  ]) {
    let R = new Mesh(new CylinderGeometry(S, C, P, 36), b);
    ((R.position.y = v), u.add(R));
  }
  let _ = new PointLight(16758627, 2, 5);
  ((_.position.y = 1.08), u.parent.add(_), (_.intensity = 0)); // 灯一直在场，关着就调到零：灯数一变所有着色器都要重编，会顿一下
  let E = 0;
  return {
    track(S, C) {
      ((s.paws.value = S), (s.treat.value = C));
    },
    light(S) {
      E = S ? 1 : 0;
    },
    decor(S) {
      (n.show(S),
        (s.bed.value = +!!S.nest),
        s.decor.value.set(+S.blanket, +S.cushion, +S.lamp),
        (u.visible = !!S.lamp), (_.intensity = S.lamp ? 2 : 0),
        (h.visible = S.cushion));
    },
    update(S, C, P, v, air = 0, tailed = 1, rear = 0) {
      ((s.size.value = v), (s.air.value = Math.min(1, air * 1.6)), (s.tailed.value = tailed), (s.rear.value = Math.min(1, rear * 1.25)), n.update(performance.now() / 1e3, S + 0.805));
      let b = (s.dim.value = MathUtils.damp(s.dim.value, E, 6, P));
      ((s.angle.value = S),
        (s.aspect.value = C),
        (o.intensity = 1.55 - b * 0.84),
        (l.intensity = 1.74 - b * 0.55),
        (c.intensity = 1.82 - b * 0.81));
      let R = Math.min(2.8, C * 2.06 + 0.94);
      return (u.position.set(-Math.min(R, 2.58), 0, -2.7), _.position.set(u.position.x, 1.08, -2.7), h.position.set(R, 0.82, -2.72), b);
    },
  };
}
