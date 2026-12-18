function buildProps() {
  const coin = new Batch(),
    crest = new Batch(),
    arch = new Batch(),
    vent = new Batch();
  for (let i = 0; i < 4; i++) {
    const w = i % 2 ? 0.075 : 0.101;
    const a = i * PI * 0.5,
      dx = sin(a),
      y = cos(a);
    sweep(
      coin,
      0xfff3b1,
      [
        [0, 0, 0],
        [dx * 0.141, y * 0.141, 0],
        [dx * (y ? 0.18 : 0.28), y * 0.295, 0],
      ],
      [w, 0.045, 0.002],
      3,
      1,
      7
    );
  }
  coin.oval(0xffc470, 0, 0, 0, 0.14, 0.143, 0.105, null, 4);
  coin.oval(0xfffbc9, 0, 0, 0.091, 0.08, 0.079, 0.035, null, 3);
  for (let i = -7; i <= 7; i++) {
    const x = 0.361 * i,
      h = 0.44 + 0.34 * (0.5 + 0.5 * cos(x * 4.12)),
      a = -i * 0.037;
    crest.shape(
      new T.CylinderGeometry(0.104, 0.293, h + 0.3, 5),
      0xc84538,
      x,
      h * 0.5 - 0.143,
      0,
      1,
      1,
      1,
      [0, 0.2 * i, a],
      0
    );
    crest.shape(
      new T.ConeGeometry(0.129, 0.194, 5),
      0xffb369,
      x + sin(-a) * 0.42,
      h + 0.084,
      0,
      1,
      1,
      1,
      [0, 0.2 * i, a],
      3
    );
  }
  for (let x of [-1.63, 0, 1.63]) {
    for (let s of [-1, 1]) {
      crest.box(0xfff1b8, x + 0.109 * s, 0.658, 0.28, 0.336, 0.071, 0.054, [0, 0, -s * 0.714], 3);
      arch.box(0xfff4ce, x + 0.178 * s, 1.667, 0.223, 0.498, 0.101, 0.053, [0, 0, s * 0.731], 3);
    }
  }
  for (let side of [-1, 1]) {
    const path = [
      [side * 2.82, -0.7, 0],
      [side * 2.921, 1.09, 0],
      [side * 2.68, 2.38, 0],
      [side * 1.878, 3.034, 0],
      [0, 3.23, 0],
    ];
    sweep(arch, 0xffc369, path, [0.116, 0.087, 0.164, 0.088, 0.096], 4, 1, 28);
    sweep(
      arch,
      0xffdbc6,
      path.map(([x, y]) => [x * 0.937, y * 0.961, 0]),
      [0.024, 0.014, 0.032, 0.016, 0.008],
      3,
      1,
      24
    );
  }
  sweep(
    arch,
    0xec6241,
    [
      [-2.78, 1.38, 0],
      [0, 1.211, 0],
      [2.78, 1.38, 0],
    ],
    [0.116, 0.084, 0.116],
    3,
    1,
    26
  );
  for (let i = -10; i <= 10; i++) {
    const x = 0.246 * i;
    arch.shape(
      new T.OctahedronGeometry(1),
      0xc4433f,
      x,
      1.83 + 0.18 * cos(i * 0.77),
      0,
      0.192,
      0.588 + 0.131 * cos(i * 0.77),
      0.145,
      [0, i * 0.23, 0.039 * i],
      0
    );
  }
  for (let j = 0; j < 3; j++)
    vent.ring(
      j === 1 ? 0xff6c29 : 0xffca7f,
      0,
      0.04 + 0.018 * j,
      0,
      0.495 + j * 0.125,
      0.029,
      [-PI / 2, 0, 0],
      3
    );
  const pool = {},
    tmp = new T.Object3D();
  for (let [name, b] of Object.entries({ coin, crest, arch, vent })) {
    let m = new T.InstancedMesh(b.geometry(), baseMat, 48);
    m.frustumCulled = false;
    scene.add(m);
    pool[name] = m;
  }
  const orb = Array.from({ length: 36 }, () => glow(scene, 1.43, 0xffad31, 0.872));
  const jets = [];
  for (let i = 0; i < 2; i++) {
    let o = group(),
      b = new Batch(),
      r = rand(i + 48);
    for (let j = 0; j < 32; j++) {
      let a = j * 2.4,
        h = 0.61 + 1.76 * r(),
        rad = 0.31 + r() * 0.32;
      let x = sin(a) * rad,
        z = cos(a) * rad;
      sweep(
        b,
        j % 4 ? 0x46c7ed : 0xf5fcff,
        [
          [x * 0.3, -0.081, z * 0.3],
          [x * 0.54, h * 0.52, z * 0.54],
          [x, h * 0.94, z],
          [x * 1.17, h, z * 1.17],
        ],
        [0.075, 0.052, 0.024, 0.001],
        j % 4 ? 1 : 3,
        1.13,
        6,
        5
      );
      b.oval(0xcef3ff, x * 1.04, h + 0.064 + r() * 0.48, z, 0.033, 0.071, 0.031, null, 3);
    }
    b.mesh(o);
    glow(o, 3.36, 0x74edff, 0.7).position.y = 0.83;
    jets.push(o);
  }
  const trails = [],
    trailPoints = Array.from({ length: 25 }, () => V());
  for (let i = 0; i < 3; i++) {
    const m = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { pulse: { value: 0 }, hue: { value: i } },
      vertexShader: `varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st;uniform float hue,pulse;
   void main(){gl_FragColor=vec4(hue<.5?vec3(1.,.59,.23):vec3(.076,.87,1.),pulse*(1.-st.x)*.79);}`,
    });
    const o = new T.Mesh(new T.PlaneGeometry(1, 1, 24, 1), m);
    o.frustumCulled = false;
    scene.add(o);
    trails.push(o);
  }
  const strike = boltField();
  const mark = group();
  const hoop = new Batch();
  for (let j = 0; j < 3; j++)
    hoop.ring(
      j === 2 ? 0xffd386 : 0x80f7ed,
      0,
      2.03,
      -j * 0.326,
      2.87 + j * 0.124,
      j ? 0.023 : 0.081,
      null,
      3
    );
  hoop.mesh(mark);
  return (g, t, home) => {
    strike(g, t);
    for (let o of Object.values(pool)) o.count = 0;
    let h = 0,
      j = 0;
    if (!home)
      for (let a of g.actors) {
        const d = a.z - g.s;
        if (a.type === "bolt" || d > 49 || d < -0.88 || a.passed) continue;
        const b = frameAt(d, a.lane * LANE),
          o = pool[a.type];
        place(tmp, b, a.type === "coin" ? a.h + 0.069 * sin(t * 2.43 + a.z) : 0.014);
        if (a.type === "coin") {
          if (a.z % SPAN > RUN) {
            tmp.quaternion.identity();
            tmp.position.copy(b.p);
            tmp.position.y += a.h;
          }
          tmp.rotateY(0.38 * sin(3 * t + a.z));
          tmp.rotateZ(0.25 * sin(t + 1.1 * a.z));
          orb[h].position.copy(tmp.position);
          orb[h++].visible = true;
        } else if (a.type === "vent") {
          let water = jets[j++];
          place(water, b);
          water.rotateY(t * 2.2);
          water.visible = true;
          water.scale.y = 0.086 + smooth(13.3, 8, d) * (0.912 + 0.072 * sin(t * 12));
          tmp.rotateY(-t);
        }
        tmp.updateMatrix();
        o.setMatrixAt(o.count++, tmp.matrix);
      }
    while (h < orb.length) orb[h++].visible = false;
    while (j < jets.length) jets[j++].visible = false;
    for (let o of Object.values(pool)) {
      o.visible = o.count > 0;
      if (o.visible) o.instanceMatrix.needsUpdate = true;
    }
    const force = max(smooth(0, 0.51, g.arc), smooth(0, 0.46, g.rush));
    if (force > 0.001)
      for (let n = 0; n <= 24; n++)
        trailPoints[n].copy(worldPoint(g.s - ((n / 24) * 6.4 + 0.58), g.playerX)).sub(origin);
    trails.forEach((o, i) => {
      o.visible = force > 0.001 && (i === 0 || budget.step < 2);
      if (!o.visible) return;
      o.material.uniforms.pulse.value = force;
      const p = o.geometry.attributes.position;
      for (let n = 0; n <= 24; n++) {
        let u = n / 24,
          d = u * 6.4 + 0.58;
        const v = trailPoints[n];
        let a = i * 2.094 + 0.47 * t + 1.05 * d;
        const y = v.y + 0.83 + g.jump * 0.74 + 0.281 * cos(a);
        const x = v.x + sin(a) * (0.41 + u * 0.38);
        p.setXYZ(n, x, y - 0.029, v.z);
        p.setXYZ(n + 25, x, y + 0.029, v.z);
      }
      p.needsUpdate = true;
    });
    let d = RUN - g.progress;
    mark.visible = !home && !g.flying && d > -0.71 && d < 36 && (g.index !== 13 || g.endless);
    if (mark.visible) place(mark, frameAt(d - 0.28));
  };
}
