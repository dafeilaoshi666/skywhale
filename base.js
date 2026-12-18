// All geometry, sound and artwork in this edition are generated locally.
const T = THREE,
  PI = Math.PI,
  TAU = PI * 2,
  { sin, cos, abs, min, max, sqrt, floor, pow } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)),
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (a, b, x) => {
    let t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  },
  rand = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296,
  V = (...p) => new T.Vector3(...p);
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(48, 1, 0.056, 560);
function group(parent = scene, x = 0, y = 0, z = 0) {
  let o = new T.Group();
  parent.add(o);
  o.position.set(x, y, z);
  return o;
}
const uniforms = {
  film: { value: 0 },
  pixels: { value: 1 },
  menu: { value: 0 },
  flight: { value: 0 },
  boost: { value: 0 },
  clock: { value: 0 },
  travel: { value: 0 },
  sunset: { value: 0 },
  storm: { value: 0 },
  dawn: { value: 0 },
  thunder: { value: 0 },
};
const unit = new T.BoxGeometry(1, 1, 1),
  globe = new T.SphereGeometry(1, 24, 16),
  pearl = new T.SphereGeometry(1, 12, 8),
  detailBall = new T.SphereGeometry(1, 8, 5),
  rock = new T.DodecahedronGeometry(1, 0),
  stem = new T.CylinderGeometry(1, 1, 1, 10),
  pole = new T.CylinderGeometry(1, 1, 1, 6);
function leafGeo() {
  const p = [],
    idx = [];
  for (let i = 0; i <= 6; i++) {
    let t = i / 6,
      a = sin(PI * t),
      w = 0.52 * pow(a, 0.86);
    p.push(-w, t, 0.17 * a, 0, t, 0.29 * a, w, t, 0.17 * a);
    if (i) {
      let b = 3 * i;
      idx.push(b - 3, b - 2, b - 1 + 1, b, b - 2, b + 1, b - 2, b - 1, b + 1, b + 1, b - 1, b + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const leaf = leafGeo(),
  zero = V(),
  up = V(0, 1, 0);
function rgb(c) {
  return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
}
// Bake static components into one vertex-coloured mesh per group.
class Batch {
  constructor() {
    this.p = [];
    this.n = [];
    this.c = [];
    this.k = [];
    this.i = [];
  }
  shape(g, c, x, y, z, a = 1, b = 1, d = 1, rot = null, k = 0) {
    const m = new T.Matrix4().compose(
        V(x, y, z),
        !rot
          ? new T.Quaternion()
          : rot.isQuaternion
          ? rot
          : new T.Quaternion().setFromEuler(new T.Euler(...rot)),
        V(a, b, d)
      ),
      nm = new T.Matrix3().getNormalMatrix(m);
    const { position: p, normal: n } = g.attributes,
      v = V(),
      t = rgb(c),
      start = this.k.length;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m);
      this.p.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize();
      this.n.push(v.x, v.y, v.z);
      this.c.push(...t);
      this.k.push(k);
    }
    if (g.index) {
      for (const i of g.index.array) this.i.push(start + i);
    } else for (let i = 0; i < p.count; i++) this.i.push(start + i);
    return this;
  }
  ball(c, x, y, z, w, h = w, r = w, rot = null, k = 0) {
    return this.shape(globe, c, x, y, z, w, h, r, rot, k);
  }
  oval(c, x, y, z, w, h = w, r = w, rot = null, k = 0) {
    return this.shape(max(w, h, r) < 0.27 ? detailBall : pearl, c, x, y, z, w, h, r, rot, k);
  }
  box(c, x, y, z, w, h, d, rot = null, k = 0) {
    return this.shape(unit, c, x, y, z, w, h, d, rot, k);
  }
  line(c, a, b, r, k = 0, g = stem) {
    let delta = V(...b).sub(V(...a));
    return this.shape(
      g,
      c,
      ...a.map((v, i) => (v + b[i]) / 2),
      r,
      delta.length(),
      r,
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()),
      k
    );
  }
  ring(c, x, y, z, r, th, rot = null, k = 0) {
    return this.shape(new T.TorusGeometry(r, th, 8, 32), c, x, y, z, 1, 1, 1, rot, k);
  }
  geometry() {
    let g = new T.BufferGeometry();
    for (let [name, data, size] of [
      ["position", this.p, 3],
      ["normal", this.n, 3],
      ["tint", this.c, 3],
      ["detail", this.k, 1],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, size));
    g.setIndex(this.i);
    g.computeBoundingSphere();
    return g;
  }
  mesh(parent, m = baseMat) {
    let o = new T.Mesh(this.geometry(), m);
    parent.add(o);
    return o;
  }
}
function shadow(parent, w, d, opacity = 0.5) {
  const m = new T.ShaderMaterial({
    uniforms: { alpha: { value: opacity } },
    vertexShader:
      "varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 st;uniform float alpha;void main(){gl_FragColor=vec4(.144,.075,.045,alpha*pow(max(0.,1.-length(st*2.-1.)),1.5));}",
    transparent: true,
    depthWrite: false,
  });
  let o = new T.Mesh(new T.PlaneGeometry(w, d), m);
  o.rotation.x = -PI / 2;
  parent.add(o);
  return o;
}
// Tapered geometry along a transported spline frame, for tufts, whiskers and tails.
function sweep(b, c, points, radii, k = 0, squash = 1, segments = 16, sides = 8) {
  const path = new T.CatmullRomCurve3(points.map((p) => V(...p))),
    normal = [],
    pos = [],
    idx = [];
  let prev = V(0, 1, 0);
  for (let i = 0; i <= segments; i++) {
    let s = i / segments,
      pt = path.getPoint(s),
      tan = path.getTangent(s);
    if (abs(prev.dot(tan)) > 0.99) prev = V(1, 0, 0);
    let axis = V().crossVectors(tan, prev).normalize(),
      other = V().crossVectors(axis, tan).normalize();
    prev = other;
    let u = s * (radii.length - 1),
      a = min(floor(u), radii.length - 2),
      r = max(0.0001, mix(radii[a], radii[a + 1], u - a));
    for (let j = 0; j < sides; j++) {
      let t = (j * TAU) / sides,
        h = cos(t),
        v = sin(t),
        p = pt
          .clone()
          .addScaledVector(axis, r * h)
          .addScaledVector(other, r * v * squash);
      let n = axis
        .clone()
        .multiplyScalar(h)
        .addScaledVector(other, v / squash)
        .normalize();
      pos.push(...p.toArray());
      normal.push(...n.toArray());
      if (i) {
        let l = i * sides + j,
          m = i * sides + ((j + 1) % sides);
        idx.push(l - sides, l, m, m, m - sides, l - sides);
      }
    }
  }
  let geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
  geo.setIndex(idx);
  b.shape(geo, c, 0, 0, 0, 1, 1, 1, null, k);
  geo.dispose();
  return b;
}
