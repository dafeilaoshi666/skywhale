// Local lighting for fur, obsidian eyes, enamel, chiffon and the gold clasp.
const simpleVertex = `
 attribute vec3 tint;attribute float detail;varying vec3 local,n,w,c;varying float k;
 void main(){
  mat4 m=modelMatrix;
  #ifdef USE_INSTANCING
   m=m*instanceMatrix;
  #endif
  local=position;c=tint;k=detail;n=normalize(mat3(m)*normal);vec4 p=m*vec4(position,1.);w=p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
 }`;
const baseMat = new T.ShaderMaterial({
  uniforms,
  vertexShader: simpleVertex,
  side: T.DoubleSide,
  fragmentShader:
    noiseG +
    `
 varying vec3 local,n,w,c;varying float k;uniform float clock,boost,sunset,film,storm,dawn,thunder;
 void main(){
  vec3 normal=normalize(n),V=normalize(cameraPosition-w),L=normalize(vec3(.56,.88,-.46));
  float f=pow(1.-clamp(dot(normal,V),0.,1.),2.46);
  float h=max(.0,dot(normal,normalize(V+L)));
  float diff=dot(normal,normalize(vec3(-.57,.46,.68)));
  float sky=dot(normal,L);
  float a=N(vec2(local.x+local.z*.67,local.y+local.z*.21)*vec2(139.,39.));
  float b=H(floor(gl_FragCoord.xy));
  vec3 outp=c*(vec3(.706,.661,.701)*(.87+.2*normal.y)+vec3(.547,.477,.35)*(.49+.5*diff));
  outp+=vec3(1.,.639,.217)*(.39*pow(max(0.,sky),3.)+.43*f*max(.2,sky+.44));
  outp+=vec3(.174,.416,.612)*f*.46;
  outp*=1.+(a-.5)*.182+(b-.5)*.061;
  if(k>.5&&k<1.5)outp=c*(.71+.23*normal.y+.36*diff)+vec3(.043,.17,.26)*f+vec3(.894,.77,.59)*pow(h,32.)*.59;
  if(k>1.5&&k<2.5)outp=c+vec3(.132,.217,.286)*smoothstep(.34,.85,normal.y);
  if(k>2.5&&k<3.5)outp=c*1.18;
  if(k>3.5&&k<4.5){
    float y=reflect(-V,normal).y;
    outp=mix(vec3(.52,.201,.048),vec3(1.,.85,.461),smoothstep(-.41,.35,y))+f*vec3(.81,.44,.061)+.31*pow(h,16.);
  }
  if(k>4.5&&k<5.5){
    outp=c*(.68+.42*diff+.15*sky)+f*vec3(.19,.69,.89)+.016*sin(local.y*488.);
  }
  if(k>5.5)outp=c*(.74+.44*diff+.2*normal.y)+vec3(.973,.616,.231)*(.81*max(.0,sky)*f+.44*pow(max(.0,sky),4.));
  outp=mix(outp,outp*vec3(.867,.854,1.)+vec3(.014,.056,.096)*f,sunset*.81);
  outp+=boost*vec3(.183,.691,.94)*f*.42;
  if(film>.01) {
    vec3 lightWrap=mix(vec3(1.,.633,.224),vec3(.31,.62,1.),max(storm,sunset));
    outp+=film*lightWrap*f*(.17+.31*dawn+.71*storm*thunder)*smoothstep(-.35,.71,sky);
    if(k<.5||k>5.5) {
      float strand=N((local.xy+vec2(.43,.26)*local.z)*vec2(235.,57.)+vec2(a*1.1,.0));
      outp+=film*((strand-.5)*.075+lightWrap*.093*smoothstep(.65,.97,strand)*f);
    }
  }
  gl_FragColor=vec4(outp,1.);
 }`,
});
function makeFox() {
  const root = group(),
    body = group(root),
    head = group(body, 0, 0.469, 0.64);
  const ginger = 0xd84908,
    flame = 0xf65d07,
    cream = 0xffedd0,
    char = 0x321b23,
    tip = 0x221922,
    umber = 0xa73208,
    cyan = 0x0e9ca6;
  const rng = rand(417);
  // Tapered guard hairs following the local ellipsoid, part of the same draw call.
  function pelt(b, col, x, y, z, w, h, d, count, len = 0.052) {
    b.ball(col, x, y, z, w, h, d);
    for (let i = 0; i < count * 0.72; i++) {
      let vy = rng() * 2 - 1,
        r = sqrt(1 - vy * vy),
        a = rng() * TAU,
        vx = sin(a) * r,
        vz = cos(a) * r;
      const px = x + w * vx,
        py = y + h * vy,
        pz = z + d * vz,
        dx = cos(a) * 0.0052,
        dz = -sin(a) * 0.0052;
      let t = len * (0.36 + rng() * 0.62),
        base = b.k.length,
        shade = 0.84 + rng() * 0.293;
      b.p.push(
        px - dx,
        py,
        pz - dz,
        px + dx,
        py,
        pz + dz,
        px + vx * t,
        py + (vy - 0.56) * t,
        pz + (vz - 0.32) * t
      );
      for (let j = 0; j < 3; j++) {
        b.n.push(vx, vy, vz);
        b.k.push(6);
        b.c.push(...rgb(col).map((n) => n * shade));
      }
      b.i.push(base, base + 1, base + 2);
    }
  }
  const coat = new Batch();
  pelt(coat, ginger, 0, 0.043, -0.08, 0.403, 0.448, 0.819, 3977);
  pelt(coat, flame, 0, 0.136, 0.329, 0.427, 0.539, 0.46, 1578);
  pelt(coat, cream, 0, -0.121, 0.433, 0.344, 0.461, 0.391, 3902, 0.06);
  coat.mesh(body);
  const face = new Batch();
  pelt(face, flame, 0, 0.058, 0, 0.583, 0.542, 0.544, 11350, 0.047);
  pelt(face, cream, 0, -0.17, 0.302, 0.478, 0.25, 0.336, 2300, 0.036);
  const ears = [],
    eyes = [];
  for (let s of [-1, 1]) {
    pelt(face, cream, s * 0.336, -0.117, 0.24, 0.246, 0.184, 0.236, 1264, 0.045);
    for (let i = 0; i < 6; i++) {
      const x = s * (0.58 + 0.083 * rng()),
        y = -0.071 - 0.046 * i;
      sweep(
        face,
        i < 2 ? flame : cream,
        [
          [s * 0.375, y + 0.093, 0.232],
          [s * 0.492, y + 0.052, 0.239],
          [x, y + (i < 2 ? 0.097 : 0.026), 0.114],
        ],
        [0.14, 0.117, 0.002],
        0,
        0.74,
        8,
        8
      );
    }
    // Upright, dark-tipped ears with a recessed inner ear and pale tufts.
    const ear = group(head, s * 0.303, 0.374, -0.063),
      b = new Batch();
    function shell(z, col, k, x, y, size) {
      loft(
        b,
        (f, a) => {
          let q = (1 - f) ** 0.768 * (0.232 + 0.149 * sin(PI * f));
          return [
            x + (s * 0.204 * f + q * cos(a)) * size,
            y + size * f * 0.683,
            z + size * (0.012 + 0.023 * f + sin(a) * q * 0.651),
          ];
        },
        16,
        20,
        col,
        k
      );
    }
    shell(0, tip, 0, 0, 0, 1);
    shell(0.037, ginger, 0, -s * 0.021, -0.032, 0.946);
    shell(0.094, 0x6b2e28, 0, 0, 0.008, 0.776);
    shell(0.124, 0xf99868, 0, s * 0.004, 0.018, 0.63);
    for (let j = 0; j < 21; j++) {
      let x = (rng() - 0.42) * 0.235;
      sweep(
        b,
        j % 3 ? 0xffdcad : 0xffae75,
        [
          [x, 0.031, 0.112],
          [x + s * 0.04, 0.132, 0.176],
          [x + s * 0.083, 0.217 + 0.11 * rng(), 0.187],
        ],
        [0.047, 0.036, 0.001],
        0,
        0.53,
        5,
        5
      );
    }
    b.mesh(ear);
    ears.push(ear);
    // Layered irises, pupils, catchlights and the two small brow markings.
    let eye = group(head, s * 0.264, 0.054, 0.473),
      e = new Batch();
    eye.rotation.y = s * 0.375;
    e.ball(0x32131a, 0, 0, 0, 0.124, 0.162, 0.073, null, 2);
    e.ball(0xba5013, 0, -0.01, 0.034, 0.104, 0.127, 0.055, null, 2);
    e.ball(0xff9424, 0, -0.048, 0.036, 0.097, 0.091, 0.056, null, 2);
    e.ball(0x120f19, 0, 0.009, 0.057, 0.084, 0.123, 0.049, null, 2);
    e.ball(0xfdfbff, -0.028, 0.066, 0.092, 0.039, 0.042, 0.019, null, 3);
    e.oval(0xffedbd, 0.053, -0.049, 0.097, 0.016, 0.016, 0.012, null, 3);
    e.mesh(eye);
    eyes.push(eye);
    face.oval(0xffda94, s * 0.245, 0.257, 0.439, 0.078, 0.036, 0.029, [0, s * 0.31, -s * 0.241]);
    face.oval(cream, s * 0.066, -0.124, 0.621, 0.123, 0.091, 0.104);
    sweep(
      face,
      char,
      [
        [0, -0.172, 0.691],
        [s * 0.061, -0.204, 0.689],
        [s * 0.114, -0.177, 0.673],
      ],
      [0.009, 0.009, 0.003],
      2,
      1,
      7
    );
    for (let k = 0; k < 3; k++) {
      let y = -0.139 - k * 0.034;
      sweep(
        face,
        0xfff4d9,
        [
          [s * 0.19, y, 0.624],
          [s * 0.418, y + 0.031, 0.651],
          [s * (0.649 + 0.054 * rng()), y + 0.168 - 0.062 * k, 0.553],
        ],
        [0.0046, 0.003, 0.001],
        3,
        1,
        7,
        4
      );
    }
  }
  face.ball(0x1e1721, 0, -0.087, 0.709, 0.098, 0.067, 0.064, null, 1);
  face.oval(0x866967, -0.023, -0.052, 0.754, 0.036, 0.014, 0.011, null, 2);
  sweep(
    face,
    char,
    [
      [0, -0.13, 0.721],
      [0, -0.181, 0.699],
    ],
    [0.009, 0.008],
    2,
    1,
    4
  );
  face.mesh(head);
  const trim = new Batch();
  trim.oval(0x0d6777, 0, 0.127, 0.415, 0.49, 0.212, 0.473, [0.098, 0, 0], 5);
  trim.oval(cyan, 0, 0.162, 0.416, 0.504, 0.183, 0.482, [0.202, 0, 0], 5);
  trim.oval(0x12bec6, 0, 0.19, 0.391, 0.498, 0.115, 0.481, [0.186, -0.027, 0.052], 5);
  trim.oval(0xffb943, 0, 0.023, 0.895, 0.11, 0.114, 0.043, null, 4);
  trim.oval(0x005a6b, 0, 0.023, 0.919, 0.076, 0.076, 0.026, null, 5);
  trim.box(0xffdb7b, 0, 0.023, 0.946, 0.061, 0.061, 0.013, [0, 0, 0.786], 3);
  trim.mesh(body);
  const ribbon = [],
    legs = [];
  let link = group(body, 0.334, 0.298, 0.205);
  for (let j = 0; j < 13; j++) {
    let part = group(link, 0, 0, j ? -0.094 : 0);
    let b = new Batch(),
      w = 0.14 * (1 - smooth(9, 14, j) * 0.45);
    b.box(
      j === 10 || j === 12 ? 0xffbf58 : 0x0fb0b6,
      0,
      0,
      -0.052,
      0.032,
      w,
      0.115,
      null,
      j === 10 ? 4 : 5
    );
    b.mesh(part);
    ribbon.push(part);
    link = part;
  }
  for (let hind of [0, 1])
    for (let s of [-1, 1]) {
      const top = group(body, s * 0.249, -0.022, hind ? -0.485 : 0.372);
      const shin = group(top, 0, -0.356, hind ? 0.099 : -0.039),
        paw = group(shin, 0, -0.328, 0);
      let b = new Batch();
      b.oval(
        hind ? ginger : flame,
        0,
        -0.13,
        hind ? 0.082 : 0,
        hind ? 0.193 : 0.139,
        0.322,
        hind ? 0.265 : 0.156,
        [hind ? -0.39 : 0.18, 0, 0]
      );
      b.oval(umber, 0, -0.298, hind ? 0.09 : -0.024, 0.104, 0.15, 0.115);
      b.mesh(top);
      let l = new Batch();
      l.oval(char, 0, -0.132, 0, 0.11, 0.244, 0.104);
      l.oval(0x56201a, 0, -0.026, 0, 0.105, 0.12, 0.103);
      l.mesh(shin);
      let p = new Batch();
      p.oval(tip, 0, -0.008, 0.066, 0.128, 0.098, 0.184);
      for (let a of [-1, 0, 1]) p.oval(0x362129, 0.066 * a, -0.026, 0.181, 0.051, 0.06, 0.064);
      p.mesh(paw);
      legs.push({ top, shin, paw, s, hind });
    }
  // A flexible brush with spring lag. The fur is bound to its changing cross sections.
  const tail = group(body, 0, 0.036, -0.647),
    tb = new Batch();
  let sweepU = { value: 0 },
    sway = { value: 0 },
    waveU = { value: 0 },
    drop = { value: 0 },
    welcome = { value: 0 };
  // Bend one continuous mesh and its attached guard hairs in the vertex stage.
  const tailMat = baseMat.clone();
  tailMat.uniforms = { ...uniforms, sweepU, sway, waveU, drop, welcome };
  tailMat.vertexShader =
    "uniform float sweepU,sway,waveU,drop,welcome;" +
    simpleVertex
      .replace(
        "mat4 m=modelMatrix;",
        `
  float f=clamp(-position.z/1.63,0.,1.);
  float weight=(.71+.29*f)*f;
  vec3 qtail=position;
  float dx=mix(.56+.37*sin(2.7*f+sweepU)+sway,1.2+.18*sin(2.3*f+sweepU),welcome);
  qtail.x+=weight*dx;
  qtail.y+=weight*(.113*sin(3.3*f+waveU)+.25+welcome*.93-drop*.45)+.071*sin(f*5.2);
  qtail.z+=welcome*pow(f,2.)*.45;
  mat4 m=modelMatrix;`
      )
      .replace("m*vec4(position,", "m*vec4(qtail,");
  function radius(f) {
    return (0.098 + 0.188 * pow(sin(PI * clamp(f)), 0.63)) * (1 - 0.964 * smooth(0.732, 1, f));
  }
  for (let j = 0; j < 2; j++) {
    loft(
      tb,
      (u, a) => {
        let f = j ? 0.719 + 0.281 * u : 0.719 * u,
          r = radius(f);
        return [sin(a) * r, cos(a) * r, -1.63 * f];
      },
      23,
      22,
      j ? cream : flame,
      0
    );
  }
  for (let j = 0; j < 7650; j++) {
    let f = rng() * 0.986,
      a = rng() * TAU,
      r = radius(f),
      x = r * sin(a),
      y = r * cos(a),
      z = -1.63 * f,
      ix = tb.k.length;
    let w = 0.006 + rn() * 0.009,
      d = 0.021 + rn() * 0.039;
    function rn() {
      return rng();
    }
    tb.p.push(
      x - w * cos(a),
      y + w * sin(a),
      z,
      x + w * cos(a),
      y - w * sin(a),
      z,
      x + d * sin(a),
      y + d * cos(a),
      z - 0.068 - rng() * 0.091
    );
    let shade = 0.77 + rng() * 0.29;
    for (let k = 0; k < 3; k++) {
      tb.n.push(sin(a), cos(a), -0.122);
      tb.k.push(6);
      tb.c.push(...rgb(f > 0.69 + rng() * 0.045 ? cream : flame).map((n) => n * shade));
    }
    tb.i.push(ix, ix + 1, ix + 2);
  }
  tb.mesh(tail, tailMat).frustumCulled = false;
  const shadow1 = shadow(scene, 2.26, 3.56, 0.86),
    shadow2 = shadow(scene, 1.19, 2.14, 0.78);
  let lag = 0,
    fall = 0,
    vel = 0,
    last = 0;
  function pose(g, t, home, turn, won) {
    let b = frameAt(0, g.playerX),
      f = g.arc,
      air = max(smooth(0, 0.52, g.jump), smooth(0, 0.32, f)),
      slide = g.slide;
    const wave = sin(g.phase),
      run = (1 - home) * (1 - air) * (1 - slide) * (1 - won) * (1 - clamp(g.over * 4)),
      greet = home + won;
    const h = g.jump + 0.033 + 0.033 * air;
    place(root, b, h);
    root.quaternion.slerp(new T.Quaternion(), 0.24 + 0.76 * max(home, air));
    root.rotateY(
      PI + (PI - 0.744) * max(turn, won) + g.heading * 0.27 * (1 - home) + 0.053 * sin(t * 1.23) * greet
    );
    if (g.flying) root.rotateY(-0.59 * g.steer * f);
    root.rotateZ(-0.39 * g.bank * (g.stable ? 1 : 0.43));
    root.scale.setScalar(mix(0.878, 1.205, home));
    body.position.y =
      0.822 + 0.087 * wave * run + 0.023 * cos(t * 2.7) * greet - 0.422 * slide - 0.109 * clamp(g.land * 4);
    body.rotation.set(
      0.118 * cos(g.phase) * run +
        0.017 * sin(2.7 * t) -
        0.115 * air +
        0.147 * slide +
        0.094 * clamp(g.land * 3),
      0,
      0.085 * g.dx + 0.25 * clamp(g.over * 4)
    );
    body.scale.y = 1 - 0.262 * slide;
    head.rotation.set(
      -0.054 * cos(g.phase) * run + 0.059 * sin(2 * t) * greet - 0.145 * greet + 0.197 * slide,
      0.505 * greet + 0.165 * sin(t * 0.956) * greet,
      -0.084 * cos(t * 1.61) * greet + 0.034 * g.dx
    );
    eyes.forEach((o) => (o.scale.y = 1 - 0.97 * pow(max(0, cos(t * 2.19 - 0.814)), 141)));
    ears.forEach((o, i) =>
      o.rotation.set(
        -0.136 - 0.23 * air - 0.103 * run + 0.054 * sin(t * 7 + i * 3),
        0.09 * (i ? 1 : -1),
        (i ? 1 : -1) * (-0.021 - 0.051 * sin(t * 2.66 + i) - 0.25 * slide)
      )
    );
    for (let { top, shin, paw, s, hind } of legs) {
      const a = g.phase + (s < 0 ? 0.94 : 0) + (hind ? PI - 0.21 : 0);
      let k = sin(a),
        u = cos(a);
      let sw =
        (hind ? -0.09 : 0.045) +
        0.988 * k * run +
        (hind ? 0.79 : -0.89) * air +
        (hind ? 0.97 : -0.976) * slide;
      let knee =
        (hind ? 0.31 : -0.21) + (hind ? 0.72 : -0.88) * max(0, u) * run + (hind ? 0.16 : -0.11) * air;
      top.rotation.x = sw - 0.42 * knee;
      shin.rotation.x = knee;
      paw.rotation.x = -(sw + 0.58 * knee) * (0.75 - 0.31 * air) + 0.17 * run;
      top.rotation.z = s * (0.036 + 0.114 * slide + 0.146 * air);
      let low =
        0.356 * cos(top.rotation.x) +
        0.328 * cos(top.rotation.x + knee) +
        0.129 +
        (hind ? 0.09 : -0.033) * sin(top.rotation.x);
      top.position.y = -0.022 + max(0, low - body.position.y) * 0.91;
    }
    let dt = clamp(t - last, 0, 0.047);
    last = t;
    vel += (g.dx * 0.45 - lag) * dt * 65 - vel * dt * 9;
    lag += vel * dt;
    fall = mix(fall, clamp(g.vy / 10, -1, 1), clamp(dt * 9));
    sweepU.value = t * 3.1;
    waveU.value = g.phase * 0.7 + t;
    sway.value = lag * 0.57;
    drop.value = fall;
    welcome.value = greet;
    ribbon.forEach((o, i) =>
      o.rotation.set(
        i ? 0.063 * sin(t * 9 - i * 0.5) : 0.17,
        0.057 * cos(t * 8 - i * 0.59) - (i ? 0 : 0.98),
        0.104 * sin(t * 8.3 - i * 0.56)
      )
    );
    for (let s of [shadow1, shadow2]) {
      s.visible = !g.flying;
      place(s, b, 0.038);
      s.rotateX(-PI / 2);
      s.material.uniforms.alpha.value = (s === shadow1 ? 0.87 : 0.65) * (1 - 0.68 * air);
    }
  }
  return { root, pose };
}
