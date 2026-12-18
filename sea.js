// A common analytic surface for the whale, foot placement and objects.
const LENGTH = 112,
  ROOT = 26;
let epoch = 0,
  lead = 0,
  origin = V();
const bell = (v, c, w) => Math.exp(-((v - c) * (v - c)) / (w * w));
function anatomy(u) {
  const w = pow(max(0, 1 - pow(u, 10)), 0.47),
    n = 0.101 + 0.998 * smooth(0.026, 0.638, u);
  return {
    r: 10.58 * n * w * (1 - 0.105 * smooth(0.7, 1, u)),
    h: 9.18 * (0.173 + 0.922 * smooth(0.07, 0.655, u)) * pow(max(0, 1 - pow(u, 6.2)), 0.55),
    cy: 0.72 * sin((u - 0.33) * PI) + 1.67 * smooth(0.74, 0.989, u),
  };
}
const pathData = new Map();
let tide;
const SPLIT = 21.4;
function trackFor(i) {
  if (!tide) return 0;
  if (i === tide.index + 1 && tide.fork) return tide.steer;
  return tide.routes.get(i) || 0;
}
function startOf(i) {
  if (!tide) return RUN;
  const takeoff = tide.launches.get(i);
  if (takeoff) return takeoff.start;
  if (tide.index === i) return EDGE;
  return RUN;
}
function drift(i) {
  if (pathData.has(i)) return pathData.get(i);
  const a = epoch * 0.64 + i * 2.37,
    level = 3.08 * sin(a) + sin(i * 3.73) * 3.7;
  const q = new T.Quaternion().setFromEuler(
    new T.Euler(
      0.093 * cos(a),
      0.081 * sin(a * 0.72 + i),
      0.15 * sin(a * 0.88 + i * 0.32) + (tide && i === tide.index ? tide.bank : 0),
      "YXZ"
    )
  );
  if (i === 0 && uniforms.menu.value > 0)
    q.slerp(new T.Quaternion().setFromEuler(new T.Euler(-0.284, 0, -0.016)), uniforms.menu.value);
  const center = hasFork(i - 1) ? SPLIT * trackFor(i) : hasFork(i) ? 0 : i % 2 ? 7.5 : -7.5;
  const pos = V(center + 2.84 * sin(a * 0.663), level, -(i * SPAN - ROOT + LENGTH * 0.5));
  const o = { q, pos, a };
  pathData.set(i, o);
  return o;
}
function skin(i, t, x = 0) {
  const b = drift(i),
    u = (ROOT + t) / LENGTH,
    m = anatomy(u),
    f = clamp(x / max(0.01, m.r), -0.99, 0.99);
  return V(x, m.cy + m.h * sqrt(1 - f * f), LENGTH * (0.5 - u))
    .applyQuaternion(b.q)
    .add(b.pos);
}
function worldPoint(s, x = 0) {
  const i = floor(s / SPAN),
    t = s - i * SPAN;
  const start = startOf(i);
  if (t <= start) return skin(i, t, x);
  const f = (t - start) / (SPAN - start),
    h = 4 * f * (1 - f),
    info = tide && tide.launches.get(i);
  const v = skin(i, start, x),
    target = skin(i + 1, 0, x);
  const across = hasFork(i) ? smooth(0.19, 1, f) : smooth(0, 1, f);
  const side = mix(v.x, target.x, across);
  v.lerp(target, f);
  v.y += h * (info?.missed ? 4.9 : info?.perfect ? 11.9 : 9.84) + (info?.height || 0) * (1 - f);
  v.x = side + sin(f * PI) * (i % 2 ? 1 : -1) * 1.12;
  return v;
}
function frameAt(d, x = 0) {
  const u = lead + d,
    p = worldPoint(u, x).sub(origin),
    i = floor(u / SPAN),
    t = u - i * SPAN;
  let fw = worldPoint(u + 0.04, x)
    .sub(worldPoint(u - 0.04, x))
    .normalize();
  const start = startOf(i);
  if (t >= start) {
    const v = skin(i + 1, 0, x).sub(skin(i, start, x));
    v.y *= 0.28;
    const src = V(0, 0, -1).applyQuaternion(drift(t < 99 ? i : i + 1).q);
    fw = src.lerp(v.normalize(), smooth(0, 7, min(t - start, SPAN - t))).normalize();
  } else if (t < 0.07 || t > start - 0.07) {
    fw = skin(i, t + 0.041, x)
      .sub(skin(i, t - 0.041, x))
      .normalize();
  }
  const side = worldPoint(u, x + 0.04)
    .sub(worldPoint(u, x - 0.04))
    .normalize();
  const localUp = V().crossVectors(side, fw).normalize();
  const right = V().crossVectors(fw, localUp).normalize();
  const rot = new T.Quaternion().setFromRotationMatrix(
    new T.Matrix4().makeBasis(right, localUp, fw.clone().negate())
  );
  return { p, fw, localUp, right, rot };
}
function place(o, b, h = 0) {
  o.position.copy(b.p).addScaledVector(b.localUp, h);
  o.quaternion.copy(b.rot);
}
function oceanTime(g, clock) {
  tide = g;
  uniforms.storm.value = g.storm;
  uniforms.thunder.value = g.thunder;
  uniforms.dawn.value = g.dawn;
  lead = g.s;
  epoch = clock;
  pathData.clear();
  origin = worldPoint(lead);
  uniforms.clock.value = clock;
  uniforms.travel.value = lead;
  uniforms.sunset.value = smooth(275, 490, lead) * (1 - smooth(824, 1134, lead));
  uniforms.flight.value = smooth(954, 1280, lead);
  if (g.endless) {
    uniforms.sunset.value = smooth(0.2, 0.9, sin((lead - END) * 0.009));
    uniforms.flight.value = 1 - uniforms.sunset.value;
  }
  uniforms.boost.value = clamp(g.rush * 3);
}
const skyAsset = "sky.webp";
function glowMap() {
  let c = document.createElement("canvas");
  c.width = c.height = 128;
  let b = c.getContext("2d"),
    g = b.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let [i, a] of [
    [0, 1],
    [0.11, 0.65],
    [0.32, 0.24],
    [0.67, 0.056],
    [1, 0],
  ])
    g.addColorStop(i, "rgba(255,255,255," + a + ")");
  b.fillStyle = g;
  b.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
const glowTex = glowMap();
function glow(parent, size, col, amount = 1) {
  const p = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTex,
      color: col,
      opacity: amount,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    })
  );
  p.scale.setScalar(size);
  parent.add(p);
  return p;
}
const noiseG = `
float H(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
`;
function makeSky() {
  const tex = new T.TextureLoader().load(skyAsset, () => {
    if (mode === "home" && !document.hidden) render(0);
  });
  tex.minFilter = T.LinearFilter;
  tex.generateMipmaps = false;
  tex.wrapS = T.RepeatWrapping;
  let sky = new T.Mesh(
    new T.SphereGeometry(450, 52, 31),
    new T.ShaderMaterial({
      uniforms: { ...uniforms, field: { value: tex } },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
      fragmentShader:
        noiseG +
        `
 varying vec3 ray;uniform sampler2D field;uniform float clock,travel,sunset,flight,storm,dawn,thunder,film;
 void main(){
 vec3 n=normalize(ray);
 vec2 uv=vec2(atan(n.x,-n.z)*.15915494,asin(n.y)*.31830989)+.5;
 uv.x+=sin(clock*.095+travel*.002)*.016;
 uv.y+=sin(clock*.196+travel*.008)*.009;
 vec3 c=texture2D(field,uv).rgb;
 float stars=H(floor(uv*vec2(1150.,570.)));
 float spark=smoothstep(.9962,1.,stars)*exp(-length(fract(uv*vec2(1150.,570.))-.5)*6.);
 float rim=clamp(1.13-abs((uv.y-.51)*5.),0.,1.);
 float band=exp(-abs(uv.y-.568-.047*sin(uv.x*20.+clock*.05))*26.);
 float aur=band*(.21+.79*N(uv*vec2(359.,27.)+clock*.037));
 vec3 night=c*vec3(.153,.36,.668)*(.65+.35*c.g)+vec3(.007,.018,.072);
 night+=vec3(.028,.791,.856)*aur*.83;
 night+=vec3(.32,.19,.53)*rim*.33;
 float moon=length((uv-vec2(.56717,.5267))*vec2(2.,1.));
 night+=vec3(.71,.938,.95)*((1.-smoothstep(.0144,.0154,moon))+.44*exp(-moon*32.));
 c=mix(c,mix(c*vec3(1.11,.83,.961),vec3(.927,.39,.47),rim*.26),flight);
 c=mix(c,night,sunset);
 c+=spark*(.27+sunset*2.5)*smoothstep(.425,.61,uv.y);
 if(storm>.001){
    vec2 u=uv*vec2(24.,12.)+vec2(clock*.118,-clock*.037);
    float clouds=.58*N(u)+.265*N(u*2.12)+.115*N(u*5.67)+.04*N(u*13.47);
    float backlight=pow(max(0.,1.-abs(n.y+.023)*2.45),3.);
    vec3 lightning=vec3(.456,.557,.91)*thunder*thunder*(.086+.34*clouds);
    vec3 deep=mix(vec3(.016,.039,.109),vec3(.219,.262,.457),smoothstep(.19,.88,clouds));
    deep+=vec3(.44,.29,.66)*backlight*(.129+.54*clouds);
    c=mix(c,deep*(.38+.91*c)+lightning,storm);
 }
 float halo=length((uv-vec2(.534,.52))*vec2(2.,1.));
 c+=dawn*vec3(1.,.73,.28)*(.14+.73*exp(-halo*11.));
 // Radiance in sky coordinates keeps the sun and shafts together as the camera banks.
 if(film>.01){
   vec2 delta=(uv-vec2(.56716,.52674))*vec2(2.,1.);
   float r=length(delta);
   float clearSky=(1.-sunset)*(1.-storm);
   if(clearSky>.005 && r<.48){
     float angle=atan(delta.y,delta.x);
     vec2 radial=delta/max(r,.00001);
     float gaps=N(radial*4.2+vec2(clock*.051,.2));
     float rays=.48*gaps+.29*N(radial*16.9-clock*.043)+.23*N(radial*36.+clock*.105);
     float beam=smoothstep(.39,.78,rays)*exp(-r*9.3)*smoothstep(.013,.052,r);
     beam*=smoothstep(.16,.67,gaps)*(.62-.30*sin(angle));
     float corona=exp(-r*24.)+.23*exp(-abs(r-.027)*156.)+.10*exp(-abs(r-.076)*580.);
     c+=film*clearSky*vec3(1.,.78,.42)*(.23*corona+beam*(.39+.19*dawn));
   }
   if(sunset>.01){
     float a=uv.x*47.+clock*.089;
     float h=uv.y-.538-.024*sin(a*.51)-.009*sin(a*1.47+.907*sin(a*.75));
     float stream=sin(a*8.+.84*sin(a*13.)+h*17.+clock*.22)*.25+.75;
     float ribbons=exp(-abs(h)*27.)*smoothstep(-.011,.004,h)*stream;
     ribbons+=.24*exp(-abs(h-.009)*152.);
     vec3 jade=mix(vec3(.05,.97,.76),vec3(.47,.263,.97),smoothstep(.0,.065,h));
     c+=jade*ribbons*film*sunset*(.42+.31*sin(2.27*a));
   }
   if(storm>.01) {
     float edge=smoothstep(.056,.28,c.b)*(1.-smoothstep(.298,.55,c.b));
     c+=film*storm*edge*vec3(.066,.073,.18)*(.52+thunder);
   }
 }
 gl_FragColor=vec4(c,1.);
 }`,
    })
  );
  sky.renderOrder = -45;
  sky.frustumCulled = false;
  scene.add(sky);
  let haze = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
 varying vec2 q;varying float fade;varying vec2 seed;
 void main(){vec4 view=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 seed=instanceMatrix[1].xy;q=uv;float d=-view.z;
 fade=smoothstep(5.,19.,d)*(1.-smoothstep(92.,210.,d));
 if(fade<.003){gl_Position=vec4(2.,2.,2.,1.);return;}
 view.xy+=position.xy*vec2(52.,17.)*instanceMatrix[0].x;
 gl_Position=projectionMatrix*view;}`,
    fragmentShader:
      noiseG +
      `
 varying vec2 q,seed;varying float fade;uniform float clock,sunset,flight,storm,thunder;
 void main(){float shape=1.-smoothstep(.044,.504,length(q-.5));
 vec2 p=q*vec2(7.,3.7)+vec2(clock*.076,clock*.052)+seed*17.;
 float v=.57*N(p)+.26*N(p*2.617)+.126*N(p*5.71)+.073*N(p*13.);
 vec3 c=mix(vec3(.203,.381,.652),vec3(1.,.877,.813),smoothstep(.19,.94,q.y*.56+v*.58));
 c=mix(c,c*vec3(.32,.47,.78),sunset);
 c=mix(c,c*vec3(.18,.27,.5)+thunder*vec3(.06,.085,.179),storm);
 gl_FragColor=vec4(c,shape*fade*smoothstep(.16,.764,v)*.81);}`,
  });
  const mist = new T.InstancedMesh(new T.PlaneGeometry(1, 1), haze, 37);
  mist.frustumCulled = false;
  mist.renderOrder = -5;
  scene.add(mist);
  const rng = rand(558),
    tmp = new T.Object3D();
  const pieces = Array.from({ length: mist.count }, (_, i) => [
    rng() * 174,
    (i % 2 ? 1 : -1) * (5 + rng() * 78),
    rng() * 21 - 18,
    0.45 + rng() * 1.63,
  ]);
  let sparks = new T.BufferGeometry(),
    p = Array.from({ length: 850 * 3 }, () => rng());
  sparks.setAttribute("position", new T.Float32BufferAttribute(p, 3));
  let dots = new T.Points(
    sparks,
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float travel,clock,boost;varying float v,a;void main(){v=position.y;
 vec3 q=vec3(position.x*60.-30.+.74*sin(clock+48.*v),mod(position.y*23.+clock*.31,23.)-9.,5.-mod(position.z*48.-travel-clock*.74,48.));
 vec4 p=modelViewMatrix*vec4(q,1.);gl_Position=projectionMatrix*p;
 gl_PointSize=clamp((23.+164.*v+boost*60.)/max(1.,-p.z),1.,32.);
 a=smoothstep(1.,5.,-p.z)*(1.-smoothstep(22.,46.,-p.z))*(.49+.37*sin(clock*2.+v*784.));}`,
      fragmentShader: `varying float a,v;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float k=length(p);gl_FragColor=vec4(mix(vec3(.16,.759,1.),vec3(1.,.68,.246),step(.57,v)),a*(exp(-k*3.3)+exp(-k*k*39.)));}`,
    })
  );
  dots.frustumCulled = false;
  scene.add(dots);
  // A pair of expanding sheets of spray pass both shoulders in world space.
  // The mesh is immutable. The vertex shader integrates the ballistic arc.
  const mistSeed = rand(87112),
    wakeMesh = new T.BufferGeometry();
  wakeMesh.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      Array.from({ length: 1536 * 3 }, () => mistSeed()),
      3
    )
  );
  const spray = new T.Points(
    wakeMesh,
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: { ...uniforms, lift: { value: 0 } },
      vertexShader: `uniform float clock,travel,boost,film,pixels,lift,dawn,storm;
    varying float energy;varying vec3 hue;
    void main(){
      vec3 seed=position;
      float s=sign(seed.x-.5);
      float age=fract(seed.z+clock*.59+travel*.018);
      float crest=4.*age*(1.-age);
      float arc=sin(seed.y*64.+clock*.51+age*.93);
      float x=s*(5.4+12.*age+seed.y*6.+2.7*arc);
      float y=-5.2+crest*(3.+4.*seed.y+arc+3.2*lift+1.3*boost)+2.*(fract(seed.x*91.)-.5);
      vec3 q=vec3(x,y,age*29.-22.+6.*seed.x);
      vec4 p=modelViewMatrix*vec4(q,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(pixels*(.014+.154*pow(seed.x,6.)+.06*lift)/max(1.,-p.z),1.,22.);
      energy=film*smoothstep(.4,4.,-p.z)*crest*(.26+.79*lift+.95*boost+.4*dawn+.33*storm)*(.68+.32*sin(clock*4.+seed.y*194.));
      hue=mix(vec3(.27,.81,1.),vec3(1.,.74,.3),smoothstep(.55,.72,seed.x+dawn*.33-storm));
    }`,
      fragmentShader: `varying float energy;varying vec3 hue;
    void main(){
      vec2 v=abs(gl_PointCoord-.5)*2.;
      float a=dot(v,v);
      float glint=exp(-5.*(v.x+v.y)-40.*v.x*v.y);
      gl_FragColor=vec4(hue,energy*(exp(-a*21.)+.21*exp(-a*3.9)+.91*glint));
    }`,
    })
  );
  spray.frustumCulled = false;
  scene.add(spray);
  return (g, t) => {
    spray.visible = uniforms.film.value > 0.4;
    spray.material.uniforms.lift.value = g.arc;
    wakeMesh.setDrawRange(0, budget.step === 0 || still ? 1536 : 840);
    mist.count = [37, 28, 19, 12][budget.step];
    sparks.setDrawRange(0, [850, 630, 422, 260][budget.step]);
    for (let j = 0; j < mist.count; j++) {
      const [z, x, y, k] = pieces[j];
      tmp.position.set(
        x - origin.x * 0.8 + 1.32 * sin(0.41 * t + j),
        y - origin.y * 0.7,
        ((z + g.s * 0.91 + t * 4) % 174) - 160
      );
      tmp.scale.set(k, 1 + j * 0.041, 1);
      tmp.updateMatrix();
      mist.setMatrixAt(j, tmp.matrix);
    }
    mist.instanceMatrix.needsUpdate = true;
  };
}
