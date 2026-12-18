// Lofted humpbacks. Surface parametrization matches the path in sea.js.
function loft(b, fn, rows, sides, color, kind) {
  const pos = [],
    ix = [];
  for (let j = 0; j <= rows; j++)
    for (let k = 0; k < sides; k++) {
      pos.push(...fn(j / rows, (k * TAU) / sides));
      if (j) {
        let a = j * sides + k,
          h = j * sides + ((k + 1) % sides);
        ix.push(a - sides, h - sides, a, a, h - sides, h);
      }
    }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  b.shape(g, color, 0, 0, 0, 1, 1, 1, null, kind);
  g.dispose();
}
function whaleShape(low = false) {
  let b = new Batch(),
    seed = rand(88);
  const back = 0x164563,
    pale = 0xd5e4db;
  loft(
    b,
    (t, a) => {
      let u = 1 - pow(1 - t, 1.42),
        m = anatomy(u);
      return [sin(a) * m.r, m.cy + cos(a) * m.h, LENGTH * (0.5 - u)];
    },
    low ? 32 : 81,
    low ? 20 : 50,
    back,
    0
  );
  for (let side of [-1, 1]) {
    // Tail flukes, with swept outer points and a forked trailing edge.
    loft(
      b,
      (f, a) => {
        let width = 6.5 * pow(max(0.0001, 1 - f), 0.73) * (0.54 + 0.68 * smooth(0, 0.27, f));
        return [
          side * (f * 18.2),
          0.33 + 2.12 * f * f + sin(a) * width * 0.29,
          56.2 + f * 8.69 + width * cos(a) + 2.15 * sin(PI * f),
        ];
      },
      low ? 15 : 28,
      low ? 7 : 12,
      back,
      1
    );
    // Elongated pectoral fins.
    loft(
      b,
      (f, a) => {
        const r = (0.71 + 0.32 * sin(PI * f)) * 5.86 * pow(max(0.00001, 1 - f), 0.54);
        const crenel = 0.33 * sin(f * 49) * pow(max(0, -cos(a)), 5) * (1 - f);
        return [
          side * (7.63 + 20.1 * f + 3.72 * sin(f * PI) + crenel),
          -1.33 - 9.46 * sin(f * 1.86) + 1.17 * sin(f * 6.2) + r * 0.306 * sin(a),
          -17.44 + 20.26 * f + 7 * f * f + r * cos(a) + crenel,
        ];
      },
      low ? 21 : 36,
      low ? 8 : 12,
      back,
      2
    );
    function surface(u, y, e = 0.1) {
      let m = anatomy(u),
        q = y / m.h;
      return [side * (m.r * sqrt(max(0, 1 - q * q)) + e), m.cy + y, LENGTH * (0.5 - u)];
    }
    if (low) continue;
    const line = [];
    for (let j = 0; j <= 25; j++) {
      let f = j / 25,
        u = 0.743 + f * 0.25665;
      line.push(surface(u, (-0.18 + 1.09 * sin(f * 2.3) - 0.33 * f) * smooth(1, 0.996, f), 0.057));
    }
    sweep(b, 0x061930, line, [0.06, 0.18, 0.124, 0.068], 3, 0.91, 46);
    const u = 0.742,
      m = anatomy(u),
      e = surface(u, 0.73, 0.053);
    b.oval(0x102c41, ...e, 0.34, 0.709, 1.53, null, 3);
    b.oval(0x0b1321, e[0] + side * 0.14, e[1], e[2], 0.43, 0.586, 0.777, null, 3);
    b.oval(0x51e6ff, e[0] + side * 0.437, e[1], e[2] - 0.008, 0.156, 0.371, 0.462, null, 4);
    b.oval(0x072033, e[0] + side * 0.506, e[1], e[2], 0.12, 0.258, 0.31, null, 3);
    b.oval(0xfffdec, e[0] + side * 0.628, e[1] + 0.15, e[2] - 0.123, 0.05, 0.096, 0.129, null, 4);
    for (let j = 0; j < 14; j++) {
      let f = seed(),
        u = 0.751 + 0.24 * f,
        a = 0.77 + seed() * 0.552,
        m = anatomy(u),
        r = 0.052 + seed() * 0.157;
      b.oval(
        0x47768b,
        side * m.r * sin(a),
        m.cy + m.h * cos(a),
        LENGTH * (0.5 - u),
        r,
        r,
        r * 1.46,
        null,
        3
      );
    }
    for (let i = 0; i < 9; i++) {
      const f = i / 13;
      let pt = surface(0.48 + f * 0.221, 1.86 + sin(PI * f) * 1.31, -0.027);
      b.oval(0x65deec, ...pt, 0.101, 0.134, 0.246, null, 4);
    }
  }
  // Small dorsal fin aft of the landing area.
  sweep(
    b,
    back,
    [
      [0, 1.98, 35],
      [0, 3.79, 35.8],
      [0, 5.46, 38.36],
      [0, 5.72, 40.4],
    ],
    [1.03, 0.73, 0.37, 0.008],
    5,
    3.1,
    low ? 8 : 16
  );
  return b.geometry();
}
function whaleMat(ride, offset) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...uniforms, ride: { value: ride ? 1 : 0 }, phase: { value: offset }, coat: { value: 0 } },
    vertexShader: `
 attribute float detail;attribute vec3 tint;
 varying vec3 local,n,w,c;varying float k;
 uniform float clock,ride,phase;
 void main(){
  vec3 p=position;
  float t=clock*1.36+phase;
  if(ride>.5&&detail>4.5)p=vec3(0.,0.,30.);
  float u=smoothstep(23.,62.,p.z)*mix(1.,smoothstep(42.,63.,p.z)*.64,ride);
  p.y+=u*(6.29*sin(t-.047*p.z)+1.04*cos(2.*t-.12*p.z));
  p.x+=u*1.78*cos(.8*t);
  if(detail>1.5&&detail<2.5)p.y+=5.5*smoothstep(8.,31.,abs(p.x))*sin(t*.77+abs(p.x)*.071);
  if(ride<.5)p.y+=smoothstep(-8.,52.,p.z)*2.01*sin(.65*t-.048*p.z);
  vec4 pt=modelMatrix*vec4(p,1.);w=pt.xyz;local=position;n=mat3(modelMatrix)*normal;c=tint;k=detail;
  gl_Position=projectionMatrix*viewMatrix*pt;
 }`,
    fragmentShader:
      noiseG +
      `
 varying vec3 local,n,w,c;varying float k;
 uniform float ride,clock,travel,boost,sunset,flight,coat,storm,dawn,thunder,film;
 void main(){
  vec3 V=normalize(cameraPosition-w),N0=normalize(n);
  if(dot(V,N0)<0.)N0=-N0;
  vec3 L=normalize(vec3(.61,.417,-.716));
  vec2 q=vec2(local.z+local.y*.31,local.x+local.y*.83);
  float d=length(w-cameraPosition);
  float grain=N(q*19.);
  float patches=.453*N(q*.176)+.257*N(q*.647)+.152*N(q*2.62)+.073*grain+.065*N(q*4.96);
  patches+=.032*(N(q*8.)-.5);
  float pores=N(q*vec2(2.7,9.2));
  float rim=pow(1.-max(.0,dot(N0,V)),3.6);
  vec3 norm=normalize(N0+vec3(pores-.5,0.,grain-.5)*.114);
  float side=clamp((local.y+.17)/6.,-1.,1.);
  float v=smoothstep(.27,.7,patches);
  vec3 dark=mix(vec3(.016,.073,.166),vec3(.073,.306,.421),v);
  dark*=.72+.46*pores+.18*grain;
  dark+=vec3(.176,.347,.366)*smoothstep(.663,.792,patches)*.38;
  float u=.5-local.z/112.;
  float seam=local.y-.72*sin((u-.33)*3.1416)-1.67*smoothstep(.74,.989,u);
  float a=clamp((u-.743)/.25665,0.,1.);
  float j=-.18+1.09*sin(a*2.3)-.33*a;
  float edge=mix(-3.23,j,smoothstep(.49,.77,u));
  float white=1.-smoothstep(edge-.22,edge+.09,seam+.33*(pores-.5));
  if(k>.5)white=smoothstep(.11,.41,-N0.y);
  vec3 ivory=mix(vec3(.316,.503,.612),vec3(.91,.931,.874),smoothstep(.29,.76,patches)*.37+.63);
  if(k<.5){
   float pleat=abs(atan(local.x,-seam+.189));
   float wave=cos(pleat*46.+sin(u*24.)*.22);
   ivory*=.89+.114*wave-.16*pow(abs(min(.0,wave)),7.)*smoothstep(.44,.75,u);
  }
  vec3 col=mix(dark,ivory,white);
  float specks=smoothstep(.739,.804,N(q*1.4))*.36*smoothstep(.36,.63,patches);
  col+=vec3(.5,.76,.72)*specks;
  vec3 sun=vec3(.998,.674,.362);
  float light=max(0.,dot(norm,L));
  vec3 pix=col*(.64+.26*norm.y+.31*light)+vec3(.036,.109,.147)*(.46+.46*norm.y);
  pix+=sun*(pow(max(0.,dot(norm,normalize(L+V))),41.)*.47+pow(light,7.)*.089);
  pix+=mix(vec3(.32,.691,.87),sun,smoothstep(-.42,.7,dot(L,norm)))*rim*.67;
  if(k>2.5&&k<4.5)pix=c*(.83+.17*light);
  if(k>3.5&&k<4.5)pix=c*1.38;
  if(k<.5&&ride>.5&&local.y>0.){
    float x=abs(local.x+.15*sin(local.z*.59)*smoothstep(2.4,4.4,abs(local.x)));
    float m=abs(x-2.79-.17*sin(local.z*.55));
    float line=exp(-m*27.)*.52+exp(-m*6.)*.18;
    float pulse=pow(.5+.5*cos(.97*local.z+clock*1.64),4.);
    float trail=smoothstep(.117,.27,u)*(1.-smoothstep(.906,.977,u));
    pix+=vec3(.103,.677,.758)*trail*(line*(.46+.72*pulse)+.51*exp(-abs(m-.114)*63.)*pulse);
    float cr=sin(q.y*7.+sin(q.x*1.8))*.43+sin(q.x*3.8+q.y)*.58;
    pix+=vec3(.168,.51,.57)*pow(abs(cr),9.)*.21;
    pix+=vec3(.128,.929,1.)*exp(-abs(x-2.12)*6.)*boost*.54;
  }
  float haze=smoothstep(13.,134.,d)*.88;
  if(abs(coat)>.5&&coat<1.5) {
    vec3 gold=vec3(1.,.578,.149);
    vec3 dye=coat>.5?gold:vec3(.03,.96,.86);
    float river=sin(q.y*3.5+sin(q.x*.92)*1.7+patches*2.);
    float runes=pow(abs(river),16.)*(.3+.7*smoothstep(.21,.8,patches));
    if(k<2.5){
      pix=mix(pix,dye*(.35+.8*patches+.2*light),.57*(1.-white*.82));
      pix+=dye*pow(rim,2.)*.79+dye*runes*.17;
    }
    haze*=.53;
  }
  if(coat>1.5){
    vec3 ember=vec3(1.,.24,.058);
    float fissure=exp(-72.*abs(patches-.49-.125*sin(q.x*.24)));
    vec3 basalt=mix(vec3(.005,.009,.022),vec3(.14,.12,.223),patches*patches);
    pix=basalt*(.84+light)+vec3(.509,.413,.831)*rim*.71+white*.048;
    pix+=ember*(.17+.08*sin(clock*2.))*fissure;
    float eye=length((local.zy-vec2(-27.12,1.41))*vec2(.51,1.12));
    pix+=ember*exp(-eye*1.18)*1.9;
    if(k>3.5&&k<4.5)pix=vec3(2.,.639,.109);
    haze*=.22;
  }
  if(film>.01 && k<2.5) {
    // Iridescent contour bands follow the surface rather than screen-space UVs.
    float sine=sin(q.x*.32+sin(q.y*.64)+clock*.72);
    vec3 marine=mix(vec3(.048,.92,.95),vec3(.53,.36,1.),.5+.5*sine);
    vec3 tint=coat>1.5?vec3(1.,.27,.043):(coat>.5?vec3(1.,.76,.32):marine);
    float fresnel=pow(1.-clamp(dot(V,N0),0.,1.),1.75);
    float pulse=.52+.48*cos(q.x*.52+.7*sin(q.y*.75)+clock*2.1);
    float along=local.y-.91*sin(.24*local.z+local.x*.078)-1.7+sin(.62*local.z)*.29;
    float trace=exp(-abs(along)*7.)+.38*exp(-abs(along-.39)*15.);
    float stud=pow(max(0.,cos(q.x*3.73)),9.)*exp(-abs(along+.68)*5.);
    pix+=film*tint*(.32*fresnel*(.3+.7*pulse)+(1.-white)*(.38*trace+.86*stud)*(.54+.46*pulse));
    if(d<31. && film>.36) {
      vec2 uvStone=q*vec2(12.,27.);
      float fine=N(uvStone+vec2(9.*patches,6.*pores));
      float spec=pow(max(0.,dot(normalize(norm+vec3(fine-.5,.0,grain-.5)*.178),normalize(V+L))),92.);
      float shimmer=smoothstep(.791,.886,fine)*(.3+.7*pulse)*smoothstep(.45,.74,grain);
      float vein=abs(sin(2.7*q.y+1.51*sin(1.22*q.x+q.y*.62)+patches*7.));
      float caustic=exp(-vein*22.)*smoothstep(.41,.75,patches);
      pix+=film*(1.-smoothstep(14.,31.,d))*(sun*spec*.39+tint*(shimmer*.73+caustic*(.084+.12*boost))+.06*(fine-.5));
    }
  }
  pix=mix(pix,pix*vec3(.59,.69,.895)+rim*vec3(.16,.095,.32)+thunder*.16,storm);
  pix+=dawn*rim*vec3(.84,.48,.14);
  pix=mix(pix,pix*vec3(.64,.873,1.2)+vec3(0.,.019,.043),sunset*.75);
  pix=mix(pix,mix(vec3(.581,.677,.795),vec3(.124,.223,.38),max(sunset,storm)),haze);
  gl_FragColor=vec4(pix,1.);
 }`,
  });
}
function pod() {
  const shape = whaleShape(),
    lite = whaleShape(true),
    whale = (r, k) => {
      let o = new T.Mesh(!r && k !== 1.3 ? lite : shape, whaleMat(r, k));
      scene.add(o);
      return o;
    };
  const path = Array.from({ length: 4 }, (_, i) => whale(true, i * 0.9));
  const companions = Array.from({ length: 6 }, (_, i) => whale(false, 1.41 * i));
  const other = whale(true, 1.39);
  const hunter = whale(false, 1.3);
  hunter.material.uniforms.coat.value = 2;
  const flame = glow(hunter, 8.4, 0xff4d12, 0.85);
  flame.position.set(11.69, 1.6, -27.2);
  const twins = [-1, 1].map((dir) => {
    const ring = group();
    const hue = dir === 1 ? 0xffb031 : 0x5affee;
    for (let i = 0; i < 2; i++) {
      const hoop = new T.Mesh(
        new T.TorusGeometry(3.55 + 0.48 * i, i ? 0.07 : 0.16, 8, 74),
        new T.MeshBasicMaterial({ color: hue, transparent: true, opacity: i ? 0.67 : 0.97 })
      );
      ring.add(hoop);
    }
    glow(ring, 13, hue, 0.34);
    return ring;
  });
  const projected = V();
  function locateWhale(key, point) {
    const p = projected.copy(point).applyMatrix4(cam.matrixWorldInverse);
    // Use listener-relative azimuth, independent of the HUD seat offset.
    const angle = Math.atan2(p.x, -p.z);
    voicePositions[key] = clamp(1.13 * sin(angle), -0.96, 0.96);
  }
  const school = Array.from({ length: 8 }, (_, i) => whale(false, 3 + i * 1.35));
  return (g, t, home, off) => {
    path.forEach((o, j) => {
      const i = g.index + j - 1,
        b = drift(i);
      o.visible = i >= 0 && j <= 2 && (j !== 0 || g.progress < 15);
      o.material.uniforms.coat.value = g.routes.get(i) || 0;
      if (j === 2 && (g.fork || g.finale)) o.visible = false;
      if (j === 3 && g.fork) o.visible = true;
      if (!o.visible) return;
      const pose = j === 3 ? drift(g.index + 1) : b;
      o.position.copy(pose.pos).sub(origin);
      if (j === 3) {
        o.position.x += SPLIT * (1 - trackFor(g.index + 1));
        o.material.uniforms.coat.value = 1;
        o.quaternion.copy(pose.q);
        return;
      }
      o.quaternion.copy(b.q);
    });
    const next = g.index + 1;
    other.visible = g.fork;
    if (g.fork) {
      const b = drift(next);
      other.position.copy(b.pos).sub(origin);
      other.position.x += SPLIT * (-1 - trackFor(next));
      other.quaternion.copy(b.q);
      other.material.uniforms.coat.value = -1;
    }
    twins.forEach((ring, id) => {
      const dir = id ? 1 : -1;
      ring.visible = g.fork && g.progress > 54 && g.leap < 0.88;
      if (!ring.visible) return;
      ring.position.copy(skin(next, 2.1)).sub(origin);
      ring.position.x += SPLIT * (dir - trackFor(next));
      ring.position.y += 2.71;
      ring.scale.setScalar(
        (g.choice === dir ? 1.19 : 1) * smooth(54, 63, g.progress) * (1 - smooth(0.66, 0.88, g.leap))
      );
      ring.lookAt(cam.position);
    });
    hunter.visible = g.pursuit || g.escape > 0;
    if (hunter.visible) {
      // The head rises beside the left shoulder, the rest of the animal trails behind.
      const near = 1 - g.gap / 40;
      const dive = g.pursuit ? smooth(244, 271, g.s) : g.escape;
      const arc = g.arc;
      const yaw = -0.39 + 0.067 * sin(t * 0.92);
      const scale = 0.91 + 0.21 * near;
      const eye = V(11.5, 1.5, -27.15);
      hunter.rotation.set(0.04 + 0.084 * sin(t * 1.49), yaw, 0.021 + 0.104 * cos(t * 0.72), "YXZ");
      const vx = aspect < 1.2 ? 5.8 : aspect < 2.12 ? 11.8 : 17.1;
      const reveal = [2, 5, 8].includes(g.index) && !steady && aspect > 1.1 ? arc : 0;
      hunter.position.set(
        -vx - (1 - near) * 5.3,
        1 + 1.34 * sin(t * 1.29) + 1.8 * near - 29 * (1 - dive) - (g.fork ? 23 : 11) * arc + reveal * 8,
        -14 + near * 7.8 + arc * 10 + reveal * 22
      );
      hunter.scale.setScalar(scale);
      hunter.position.sub(eye.applyQuaternion(hunter.quaternion).multiplyScalar(scale));
      locateWhale("hunter", flame.getWorldPosition(projected));
      flame.material.opacity = 0.73 + 0.22 * sin(t * 4);
    }
    school.forEach((o, i) => {
      o.visible = g.dawn > 0 && i < (budget.step >= 2 ? 4 : 8);
      if (!o.visible) return;
      let side = i % 2 ? -1 : 1,
        k = i >> 1;
      let f = clamp((g.s - 1547 - k * 6 - (i % 2) * 3) / 109);
      let arch = sin(f * PI),
        angle = 1.08 - 1.81 * f;
      const size = 0.169 + 0.047 * (3 - k);
      o.scale.setScalar(size * (1 - smooth(END, END + 45, g.s)));
      o.position.set(
        side * (23 + k * 13.4 + 3 * cos(PI * f)),
        -26 + arch * (32 + 3.79 * k) + 2.1 * sin(t + k),
        -42 - 10.2 * k + f * 28
      );
      if (i < 2) locateWhale(i ? "left" : "right", o.position);
      o.rotation.set(angle, side * (1.71 + 0.37 * sin(f * PI)), side * (0.08 + 0.63 * arch), "YXZ");
    });
    // A mother and calf flank the moving route. Distant pods cross the light.
    companions.forEach((o, i) => {
      o.visible = i < (budget.step >= 2 ? 3 : 5) && g.dawn < 0.96;
      if (!o.visible) return;
      let s = i % 2 ? -1 : 1;
      const near = i < 2,
        k = i >> 1,
        angle = t * (0.34 + i * 0.011) + 0.871 * i;
      let x = s * ((near ? 39 : 57 + 25 * k) + 6.4 * cos(angle)) + 2.14 * sin(t * 0.54 + i);
      let y =
        (near ? 3.1 : 5 + 3 * k) + (near ? 8.94 : 11.7) * sin(0.95 * angle + 2.1 * i) - origin.y * 0.56;
      let z = -(near ? 35 : 75 + 16 * k) - 14 * sin(angle * 0.81 + i);
      let scale = near ? 0.414 + 0.066 * sin(1.71 * angle) : 0.261 + 0.114 * cos(i * 2.7);
      let yaw = s * (1.031 + 0.34 * sin(angle * 0.7 + i));
      let pitch = 0.369 * sin(angle * 1.395 + i),
        bank = -0.357 * s + 0.34 * sin(angle * 1.8);
      if (i === 0) {
        const a = clamp((aspect - 1.4) / 1.77);
        x = mix(x, off + mix(8.58, 15.5, a), home);
        y = mix(y, 3.34 + 0.67 * sin(0.61 * t), home);
        z = mix(z, -14.5, home);
        scale = mix(scale, mix(0.102, 0.161, a), home);
        yaw = mix(yaw, 1.141 + 0.093 * sin(t * 0.56), home);
        pitch = mix(pitch, -0.184 + 0.099 * cos(t * 0.522), home);
        bank = mix(bank, -0.329, home);
      } else if (i === 1) {
        x = mix(x, -33, home);
        y = mix(y, 1.14 + 0.91 * sin(0.8 * t), home);
        z = mix(z, -22, home);
        scale = mix(scale, 0.132, home);
      } else if (i === 2) {
        x = mix(x, off + 14, home);
        y = mix(y, 0.331 + 1.16 * sin(0.45 * t), home);
        z = mix(z, -35, home);
        scale = mix(scale, 0.09, home);
        yaw = mix(yaw, 1.228, home);
      } else {
        y -= home * (15 + 5 * i);
      }
      // Keep the pod below the path of the jump and leave room for the landing.
      const fly = smooth(0, 1, g.arc);
      if (near) y -= fly * (i ? 14 : 11);
      if (i > 4) {
        z -= 68;
        y -= 27;
      }
      if (g.pursuit && s < 0 && near) y -= 33;
      if (g.fork && near) y -= (1 - home) * smooth(43, 72, g.progress) * 16;
      if (g.dawn > 0) y -= g.dawn * 26;
      o.position.set(x, y, z);
      if (i < 2 && g.dawn <= 0) locateWhale(i ? "left" : "right", o.position);
      o.rotation.set(pitch, yaw, bank, "YXZ");
      o.scale.setScalar(scale);
    });
  };
}
