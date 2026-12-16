/* ============================================================
   STIMHEAD — Scroll-driven 3D hero
   Scene 1: Neon cyan wireframe brain (0-20%)
   Scene 2: Zoom in (20-35%)
   Scene 3: STIMHEAD text reveal inside brain (35-45%)
   Scene 4: Particles morph to can (45-55%)
   Scene 5: Can 4-face spin (55-95%)
   Scene 6: Door reveal (95-100%)
   ============================================================ */

async function initHero() {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas || typeof THREE === 'undefined') return;

  // Low-power devices (phones / touch screens): lighter scene + skip post-FX
  // so the WebGL hero loads reliably on every device instead of stalling.
  const LOW_POWER = window.matchMedia('(max-width: 768px)').matches
                 || window.matchMedia('(pointer: coarse)').matches;

  // Load font + TextGeometry up front — wordmark MUST be a single solid mesh.
  const FONT_URL = 'https://unpkg.com/three@0.160.0/examples/fonts/helvetiker_bold.typeface.json';
  let FontLoader, TextGeometry, font;
  try {
    const [flMod, tgMod] = await Promise.all([
      import('https://esm.sh/three@0.160.0/examples/jsm/loaders/FontLoader.js?deps=three@0.160.0'),
      import('https://esm.sh/three@0.160.0/examples/jsm/geometries/TextGeometry.js?deps=three@0.160.0'),
    ]);
    FontLoader = flMod.FontLoader;
    TextGeometry = tgMod.TextGeometry;
    font = await new Promise((resolve, reject) => {
      new FontLoader().load(FONT_URL, resolve, undefined, reject);
    });
  } catch (e) {
    console.error('[hero] Font/TextGeometry failed to load — wordmark will be empty.', e);
    font = null;
  }

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, LOW_POWER ? 1.25 : 1.75));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearColor(0x000000, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x000000, 0.04);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 0, 8);

  // ============================================================
  // Stars / particle dust
  // ============================================================
  const starsGeo = new THREE.BufferGeometry();
  const starCount = LOW_POWER ? 1200 : 2400;
  const starPos = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 15 + Math.random() * 45;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos((Math.random() * 2) - 1);
    starPos[i*3]   = r * Math.sin(phi) * Math.cos(theta);
    starPos[i*3+1] = r * Math.sin(phi) * Math.sin(theta);
    starPos[i*3+2] = r * Math.cos(phi);
    const tint = Math.random();
    if (tint > 0.92) { starColors[i*3]=0; starColors[i*3+1]=0.94; starColors[i*3+2]=1; }
    else if (tint > 0.88) { starColors[i*3]=1; starColors[i*3+1]=0; starColors[i*3+2]=0.43; }
    else { const g = 0.85 + Math.random() * 0.15; starColors[i*3]=g; starColors[i*3+1]=g; starColors[i*3+2]=g; }
  }
  starsGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starsGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const stars = new THREE.Points(starsGeo, new THREE.PointsMaterial({
    size: 0.035,
    vertexColors: true,
    transparent: true,
    opacity: 0.8,
    sizeAttenuation: true,
    blending: THREE.AdditiveBlending,
  }));
  scene.add(stars);

  // ============================================================
  // NEBULA — GLSL fbm shader backdrop, breathes behind everything
  // ============================================================
  const nebulaUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 1.0 },
  };
  const nebulaMat = new THREE.ShaderMaterial({
    uniforms: nebulaUniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 5; i++) {
          v += a * noise(p);
          p = p * 2.03 + vec2(13.7, 7.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 p = (vUv - 0.5) * 3.0;
        float t = uTime * 0.04;
        // domain-warped fbm — slow churning cosmic gas
        vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
        vec2 r = vec2(fbm(p + 2.0 * q + vec2(1.7, 9.2) + t * 0.7),
                      fbm(p + 2.0 * q + vec2(8.3, 2.8) - t * 0.5));
        float f = fbm(p + 2.5 * r);

        vec3 cyan    = vec3(0.0, 0.94, 1.0);
        vec3 violet  = vec3(0.48, 0.0, 1.0);
        vec3 magenta = vec3(1.0, 0.0, 0.43);

        vec3 col = mix(violet * 0.30, cyan * 0.45, smoothstep(0.25, 0.85, f));
        col = mix(col, magenta * 0.35, q.y * q.y * 0.8);
        // hot filaments
        float fil = smoothstep(0.62, 0.72, f) * 0.5;
        col += cyan * fil;

        // radial falloff so edges melt to black
        float d = length(vUv - 0.5);
        float vign = smoothstep(0.72, 0.25, d);
        float alpha = vign * (0.10 + f * 0.32) * uIntensity;

        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const nebulaPlane = new THREE.Mesh(new THREE.PlaneGeometry(70, 40), nebulaMat);
  nebulaPlane.position.z = -18;
  scene.add(nebulaPlane);

  // ============================================================
  // BRAIN — dense, anatomical, continuous wireframe
  // ============================================================
  const brainGroup = new THREE.Group();
  scene.add(brainGroup);

  function makeWireMesh(geometry, color, opacity) {
    const wire = new THREE.WireframeGeometry(geometry);
    const mat = new THREE.LineBasicMaterial({
      color: color,
      transparent: true,
      opacity: opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.LineSegments(wire, mat);
  }

  // Subdivision bumped 5 → 6 (~40k triangles)
  const cerebralGeo = new THREE.IcosahedronGeometry(1.0, 6);
  {
    const pos = cerebralGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      x *= 1.28;
      y *= 1.05;
      z *= 1.15;
      const fissureDepth = Math.exp(-Math.pow(x / 0.10, 2)) * 0.14 * (y > -0.3 ? 1 : 0.3);
      const hemi = Math.sign(x) || 1;
      const arcLong = 0.06 * Math.sin((y * 4.5 + Math.abs(x) * 3.0) * hemi);
      const arcLat  = 0.03 * Math.cos(z * 5.5);
      const fold = arcLong + arcLat;
      const frontalBulge = (z > 0.4 && y > 0) ? 0.09 * Math.exp(-Math.pow((z - 0.7) / 0.4, 2)) : 0;

      const n = new THREE.Vector3(x, y, z).normalize();
      const disp = fold + frontalBulge;

      pos.setXYZ(i,
        x + n.x * disp - fissureDepth * Math.sign(x),
        y + n.y * disp,
        z + n.z * disp
      );
    }
    cerebralGeo.computeVertexNormals();
  }

  const cerebralMesh = makeWireMesh(cerebralGeo, 0x00F0FF, 0.9);
  brainGroup.add(cerebralMesh);

  const leftLobe = cerebralMesh;
  const rightLobe = cerebralMesh;

  const fissureCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.1, 0.3),
    new THREE.Vector3(0, 0.7, 0.6),
    new THREE.Vector3(0, 0.2, 0.7),
    new THREE.Vector3(0, -0.3, 0.55),
    new THREE.Vector3(0, -0.8, 0.3),
  ]);
  const fissureGeo = new THREE.TubeGeometry(fissureCurve, 32, 0.012, 6, false);
  const fissureMat = new THREE.MeshBasicMaterial({
    color: 0x00F0FF,
    transparent: true,
    opacity: 0.7,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  brainGroup.add(new THREE.Mesh(fissureGeo, fissureMat));

  const cerebGeo = new THREE.IcosahedronGeometry(0.48, 3);
  {
    const pos = cerebGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
      const ridge = 0.04 * Math.sin(y * 22);
      const n = new THREE.Vector3(x, y, z).normalize();
      pos.setXYZ(i, x + n.x * ridge, y + n.y * ridge * 0.3, z + n.z * ridge);
    }
    cerebGeo.computeVertexNormals();
  }
  const cereb = makeWireMesh(cerebGeo, 0x00F0FF, 0.85);
  cereb.position.set(0, -0.9, -0.35);
  cereb.scale.set(1.35, 0.75, 1.05);
  brainGroup.add(cereb);

  const stemGeo = new THREE.CylinderGeometry(0.1, 0.15, 0.55, 14, 4);
  const stem = makeWireMesh(stemGeo, 0x00F0FF, 0.65);
  stem.position.set(0, -1.25, -0.25);
  brainGroup.add(stem);

  // ============================================================
  // SYNAPSE NETWORK — 420 nodes, k=6 nearest neighbors
  // ============================================================
  const synapseCount = LOW_POWER ? 220 : 420;
  const synapsePositions = new Float32Array(synapseCount * 3);
  const synapseTimes = new Float32Array(synapseCount);
  const synapseSizes = new Float32Array(synapseCount);
  const synapseVecs = [];

  const cpos = cerebralGeo.attributes.position;
  const cerebPos = cerebGeo.attributes.position;
  for (let i = 0; i < synapseCount; i++) {
    let vx, vy, vz;
    if (i < synapseCount * 0.78) {
      const idx = Math.floor(Math.random() * cpos.count);
      vx = cpos.getX(idx);
      vy = cpos.getY(idx);
      vz = cpos.getZ(idx);
      vx *= 0.97; vy *= 0.97; vz *= 0.97;
    } else {
      const idx = Math.floor(Math.random() * cerebPos.count);
      vx = cerebPos.getX(idx) * 1.35;
      vy = cerebPos.getY(idx) * 0.75 - 0.9;
      vz = cerebPos.getZ(idx) * 1.05 - 0.35;
    }
    synapsePositions[i*3]   = vx;
    synapsePositions[i*3+1] = vy;
    synapsePositions[i*3+2] = vz;
    synapseTimes[i] = Math.random() * 100;
    synapseSizes[i] = 0.04 + Math.random() * 0.05;
    synapseVecs.push(new THREE.Vector3(vx, vy, vz));
  }

  const synapseGeo = new THREE.BufferGeometry();
  synapseGeo.setAttribute('position', new THREE.BufferAttribute(synapsePositions, 3));
  const synapseMat = new THREE.PointsMaterial({
    color: 0x00F0FF,
    size: 0.085,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const synapses = new THREE.Points(synapseGeo, synapseMat);
  brainGroup.add(synapses);

  const connections = [];
  for (let i = 0; i < synapseCount; i++) {
    const dists = [];
    for (let j = 0; j < synapseCount; j++) {
      if (i === j) continue;
      const d = synapseVecs[i].distanceTo(synapseVecs[j]);
      if (d < 0.6) dists.push({ j, d });
    }
    dists.sort((a, b) => a.d - b.d);
    const k = Math.min(6, dists.length);
    for (let n = 0; n < k; n++) {
      const j = dists[n].j;
      if (j > i) connections.push([i, j, dists[n].d]);
    }
  }

  const linePositions = new Float32Array(connections.length * 6);
  const lineAlphas = new Float32Array(connections.length * 2);
  for (let c = 0; c < connections.length; c++) {
    const [i, j] = connections[c];
    linePositions[c*6]   = synapseVecs[i].x;
    linePositions[c*6+1] = synapseVecs[i].y;
    linePositions[c*6+2] = synapseVecs[i].z;
    linePositions[c*6+3] = synapseVecs[j].x;
    linePositions[c*6+4] = synapseVecs[j].y;
    linePositions[c*6+5] = synapseVecs[j].z;
    lineAlphas[c*2] = Math.random();
    lineAlphas[c*2+1] = Math.random();
  }
  const connGeo = new THREE.BufferGeometry();
  connGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  const connMat = new THREE.LineBasicMaterial({
    color: 0x00F0FF,
    transparent: true,
    opacity: 0.35,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const connections3D = new THREE.LineSegments(connGeo, connMat);
  brainGroup.add(connections3D);

  // Lights
  const magentaRim = new THREE.PointLight(0xFF006E, 2.5, 10);
  magentaRim.position.set(-2, 1, -3);
  scene.add(magentaRim);
  const cyanFront = new THREE.PointLight(0x00F0FF, 1.5, 8);
  cyanFront.position.set(2, 0.5, 2);
  scene.add(cyanFront);
  // Hemisphere fill
  scene.add(new THREE.HemisphereLight(0x88ccff, 0x442266, 0.6));

  // ============================================================
  // STIMHEAD wordmark — TWO solid extruded TextGeometry meshes.
  // No plane stack. No fallback. If the font failed to load, the
  // group stays empty.
  // ============================================================
  const textPlane = new THREE.Group();
  textPlane.position.set(0, 0, 2);
  scene.add(textPlane);

  let textMeshes = [];
  let stimMat = null;
  let headMat = null;
  let wordmarkWidth = 6; // measured below; used to fit the wordmark to the viewport width

  if (font) {
    const stimShapes = font.generateShapes("stim", 1.08);
    const headShapes = font.generateShapes("head", 1.08);
    const stimGeo = new THREE.ExtrudeGeometry(stimShapes, {
      depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2, curveSegments: 12,
    });
    const headGeo = new THREE.ExtrudeGeometry(headShapes, {
      depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2, curveSegments: 12,
    });
    stimGeo.computeBoundingBox();
    headGeo.computeBoundingBox();
    stimGeo.translate(-stimGeo.boundingBox.max.x - 0.06, -stimGeo.boundingBox.max.y / 2, -0.025);
    headGeo.translate(0.06, -headGeo.boundingBox.max.y / 2, -0.025);
    stimMat = new THREE.MeshPhysicalMaterial({
      color: 0xffd966, metalness: 0.0, roughness: 0.45,
      clearcoat: 0.6, clearcoatRoughness: 0.2,
      emissive: 0xffcf57, emissiveIntensity: 0.9,
      transparent: true, side: THREE.DoubleSide,
    });
    headMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff, metalness: 0.0, roughness: 0.5,
      clearcoat: 0.6, clearcoatRoughness: 0.2,
      emissive: 0xf2f2f2, emissiveIntensity: 0.8,
      transparent: true, side: THREE.DoubleSide,
    });
    const stimMesh = new THREE.Mesh(stimGeo, stimMat);
    const headMesh = new THREE.Mesh(headGeo, headMat);
    while (textPlane.children.length) textPlane.remove(textPlane.children[0]);
    textPlane.add(stimMesh);
    textPlane.add(headMesh);
    textMeshes = [stimMesh, headMesh];
    // Measure the wordmark's unscaled width so we can fit it to any viewport.
    const _wmBox = new THREE.Box3().setFromObject(textPlane);
    wordmarkWidth = (_wmBox.max.x - _wmBox.min.x) || wordmarkWidth;
  }

  // Pulsing rings around text
  const ringGroup = new THREE.Group();
  scene.add(ringGroup);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const ringGeo = new THREE.RingGeometry(1.5 + i * 0.3, 1.52 + i * 0.3, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x00F0FF,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ringGroup.add(ring);
    rings.push(ring);
  }

  // ============================================================
  // Can — procedural fallback; GLB upgrade attempted async
  // ============================================================
  const canGroup = new THREE.Group();
  canGroup.visible = false;
  canGroup.rotation.x = -0.05;
  canGroup.rotation.z = 0.16;
  scene.add(canGroup);

  const canCanvas = document.createElement('canvas');
  canCanvas.width = 2048; canCanvas.height = 1024;
  const cctx = canCanvas.getContext('2d');

  function drawCanLabel() {
    cctx.clearRect(0, 0, 2048, 1024);
    // Vertical metallic gradient (top→bottom of can)
    const bg = cctx.createLinearGradient(0, 0, 0, 1024);
    bg.addColorStop(0, '#b8bdc5');
    bg.addColorStop(0.25, '#e0e3e8');
    bg.addColorStop(0.5, '#f0f2f5');
    bg.addColorStop(0.75, '#d4d8df');
    bg.addColorStop(1, '#a8aeb8');
    cctx.fillStyle = bg;
    cctx.fillRect(0, 0, 2048, 1024);
    // Subtle vertical brushed-metal striations
    for (let i = 0; i < 60; i++) {
      cctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
      const x = (i / 60) * 2048;
      cctx.fillRect(x, 0, 1.5, 1024);
    }
    // Draw STIMHEAD VERTICALLY (rotated 90°), one on each side, exactly opposite.
    // Texture wraps 360°: u=0..1. u=0.25 and u=0.75 = opposite sides of the can.
    const drawWord = (cx) => {
      cctx.save();
      cctx.translate(cx, 512);
      cctx.rotate(-Math.PI / 2);
      cctx.font = '900 180px Inter, "Helvetica Neue", Arial, sans-serif';
      cctx.fillStyle = '#0a0a0a';
      cctx.textAlign = 'center';
      cctx.textBaseline = 'middle';
      try { cctx.letterSpacing = '0px'; } catch (e) {}
      cctx.fillText('STIMHEAD', 0, 0);
      cctx.font = '600 28px Inter, sans-serif';
      cctx.fillStyle = '#2a2e35';
      const w = cctx.measureText('STIMHEAD').width;
      cctx.fillText('™', w / 2 + 22, -68);
      // Tagline running parallel
      cctx.font = '500 24px "JetBrains Mono", monospace';
      cctx.fillStyle = '#3a3e45';
      cctx.fillText('NEURAL · STIMULANT · 12 fl oz', 0, 110);
      cctx.restore();
    };
    drawWord(512);   // u=0.25 — one side
    drawWord(1536);  // u=0.75 — opposite side
  }
  drawCanLabel();
  const canTex = new THREE.CanvasTexture(canCanvas);
  canTex.anisotropy = 16;
  canTex.wrapS = THREE.RepeatWrapping;

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xd8dfe8, metalness: 1.0, roughness: 0.15,
    clearcoat: 1.0, clearcoatRoughness: 0.05,
    envMapIntensity: 2.4,
  });
  const labelMat = new THREE.MeshPhysicalMaterial({
    map: canTex, metalness: 0.4, roughness: 0.28,
    clearcoat: 0.8, clearcoatRoughness: 0.1,
    envMapIntensity: 1.2,
  });

  const canBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.40, 2.6, 128, 1, false),
    bodyMat
  );
  canGroup.add(canBody);

  const labelRing = new THREE.Mesh(
    new THREE.CylinderGeometry(0.422, 0.402, 2.35, 128, 1, true),
    labelMat
  );
  canGroup.add(labelRing);

  const canTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.41, 0.42, 0.04, 96),
    new THREE.MeshStandardMaterial({ color: 0x3a4048, metalness: 1.0, roughness: 0.2 })
  );
  canTop.position.y = 1.32;
  canGroup.add(canTop);
  const canTopRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.415, 0.012, 8, 64),
    new THREE.MeshStandardMaterial({ color: 0xb8bdc5, metalness: 1, roughness: 0.2 })
  );
  canTopRim.rotation.x = Math.PI / 2;
  canTopRim.position.y = 1.34;
  canGroup.add(canTopRim);
  const tab = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.018, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xa0a5ad, metalness: 0.95, roughness: 0.2 })
  );
  tab.rotation.x = Math.PI / 2;
  tab.position.set(0.18, 1.36, 0);
  canGroup.add(tab);
  const canBot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.405, 0.405, 0.04, 96),
    new THREE.MeshStandardMaterial({ color: 0x4a5058, metalness: 1.0, roughness: 0.25 })
  );
  canBot.position.y = -1.32;
  canGroup.add(canBot);

  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.05,
    transmission: 0.9,
    thickness: 0.5,
    ior: 1.33,
    transparent: true,
    opacity: 0.85,
    clearcoat: 1.0,
  });
  for (let i = 0; i < 70; i++) {
    const angle = Math.random() * Math.PI * 2;
    const yy = (Math.random() - 0.5) * 4.8;
    const sz = 0.008 + Math.random() * 0.025;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(sz, 8, 6), dropMat);
    drop.position.set(
      Math.cos(angle) * 0.428,
      Math.max(-2.4, Math.min(2.4, yy)),
      Math.sin(angle) * 0.428
    );
    drop.scale.y = 1 + Math.random() * 0.8;
    canGroup.add(drop);
  }
  for (let i = 0; i < 12; i++) {
    const angle = Math.random() * Math.PI * 2;
    const yStart = 0.7 + Math.random() * 0.55;
    const streak = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.003, 0.15 + Math.random() * 0.2, 6),
      dropMat
    );
    streak.position.set(
      Math.cos(angle) * 0.429,
      yStart - 0.1,
      Math.sin(angle) * 0.429
    );
    canGroup.add(streak);
  }

  // Note: GLTFLoader import is wired up below, but no public CC0 aluminum-can
  // GLB URL is reliably resolvable, so we keep the procedural can. The loader
  // import is performed (so failure is silent) without invoking on a fake URL.
  (async () => {
    try {
      await import('https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js');
      // No verified public CC0 URL — intentionally do not call loader.load().
    } catch (e) { /* silent */ }
  })();

  const canLightL = new THREE.PointLight(0x00F0FF, 0, 6);
  canLightL.position.set(-2.5, 0.5, 1.5);
  scene.add(canLightL);
  const canLightR = new THREE.PointLight(0xFF006E, 0, 6);
  canLightR.position.set(2.5, 0.5, 1.5);
  scene.add(canLightR);
  const canKey = new THREE.DirectionalLight(0xffffff, 0);
  canKey.position.set(0, 3, 4);
  scene.add(canKey);
  const canAmb = new THREE.AmbientLight(0x1a1e26, 1.2);
  scene.add(canAmb);

  // Cyan + magenta rim lights for chamber moodiness
  const rimL = new THREE.PointLight(0x00F0FF, 0, 5);
  rimL.position.set(-2.5, 0, 0.5);
  scene.add(rimL);
  const rimR = new THREE.PointLight(0xff006e, 0, 5);
  rimR.position.set(2.5, 0, 0.5);
  scene.add(rimR);

  // sweepLight: now a continuous cyan rim light (camera-right), gentle breathing
  const sweepLight = new THREE.PointLight(0x00F0FF, 0, 6);
  sweepLight.position.set(3, 0, 2);
  scene.add(sweepLight);

  // ============================================================
  // HEX CHAMBER — 8 cyan radial panels + top/bot bars + halo + sparks
  // ============================================================
  const chamberGroup = new THREE.Group();
  chamberGroup.visible = false;
  scene.add(chamberGroup);

  const panelMatProto = () => new THREE.MeshBasicMaterial({
    color: 0x00F0FF, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false,
    side: THREE.DoubleSide,
  });

  const chamberPanels = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.12), panelMatProto());
    panel.position.set(Math.cos(angle) * 2.5, 0, Math.sin(angle) * 2.5);
    panel.lookAt(0, 0, 0);
    chamberGroup.add(panel);
    chamberPanels.push(panel);
  }
  // Top + bottom horizontal hex bars
  for (let yy = -1.8; yy <= 1.8; yy += 3.6) {
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.08), panelMatProto());
    bar.position.set(0, yy, 0);
    chamberGroup.add(bar);
    chamberPanels.push(bar);
  }

  // Halo ring behind the can
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.05, 16, 100),
    new THREE.MeshBasicMaterial({
      color: 0x00F0FF, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  halo.position.z = -1.5;
  chamberGroup.add(halo);

  // Background floating cyan sparks
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(300);
  for (let i = 0; i < 100; i++) {
    sparkPos[i*3]   = (Math.random() - 0.5) * 6;
    sparkPos[i*3+1] = (Math.random() - 0.5) * 6;
    sparkPos[i*3+2] = -1 - Math.random() * 3;
  }
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({
    color: 0x00F0FF, size: 0.06, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, sizeAttenuation: true, depthWrite: false,
  }));
  chamberGroup.add(sparks);

  // Lightning sprites — procedurally drawn bolts: soft outer cyan glow,
  // mid cyan body, crisp white-cyan core, plus tapered forked branches.
  // Seeded RNG so the bolts look identical on every load.
  function makeLightningTexture(seed) {
    let st = seed >>> 0;
    const rnd = () => { st = (st * 1664525 + 1013904223) >>> 0; return st / 4294967296; };
    const W = 512, H = 2048;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const lctx = cv.getContext('2d');
    lctx.clearRect(0, 0, W, H);
    lctx.lineJoin = 'round';
    lctx.lineCap = 'round';

    // Midpoint-displacement bolt between two points
    function boltPath(x0, y0, x1, y1, displace, detail) {
      let pts = [[x0, y0], [x1, y1]];
      let d = displace;
      for (let it = 0; it < detail; it++) {
        const next = [pts[0]];
        for (let i = 0; i < pts.length - 1; i++) {
          const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
          const mx = (ax + bx) / 2 + (rnd() - 0.5) * d;
          const my = (ay + by) / 2 + (rnd() - 0.5) * d * 0.25;
          next.push([mx, my], [bx, by]);
        }
        pts = next;
        d *= 0.55;
      }
      return pts;
    }

    const main = boltPath(W * 0.5, 0, W * 0.5 + (rnd() - 0.5) * 60, H, 150, 7);

    // Forked secondary branches sprouting off the main channel
    const branches = [];
    const branchCount = 5;
    for (let b = 0; b < branchCount; b++) {
      const idx = Math.floor(main.length * (0.15 + 0.7 * ((b + rnd() * 0.6) / branchCount)));
      const [sx, sy] = main[idx];
      const dir = rnd() < 0.5 ? -1 : 1;
      const len = 220 + rnd() * 320;
      const ex = sx + dir * (70 + rnd() * 110);
      const ey = Math.min(H, sy + len);
      const pts = boltPath(sx, sy, ex, ey, 70, 5);
      branches.push(pts);
      // occasional small tertiary twig
      if (rnd() < 0.6 && pts.length > 6) {
        const j = Math.floor(pts.length * 0.5);
        const [tx, ty] = pts[j];
        branches.push(boltPath(tx, ty, tx - dir * (30 + rnd() * 50), ty + 80 + rnd() * 120, 40, 4));
      }
    }

    const stroke = (pts, style, width, blur, blurColor) => {
      lctx.strokeStyle = style;
      lctx.lineWidth = width;
      lctx.shadowBlur = blur;
      lctx.shadowColor = blurColor || 'transparent';
      lctx.beginPath();
      lctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) lctx.lineTo(pts[i][0], pts[i][1]);
      lctx.stroke();
    };

    // 1) wide outer cyan glow
    stroke(main, 'rgba(0,240,255,0.55)', 26, 90, '#00F0FF');
    stroke(main, 'rgba(0,240,255,0.75)', 14, 46, '#00F0FF');
    for (const br of branches) stroke(br, 'rgba(0,240,255,0.5)', 8, 34, '#00F0FF');
    // 2) mid cyan body
    lctx.shadowBlur = 0;
    stroke(main, 'rgba(120,248,255,0.95)', 7, 18, '#00F0FF');
    for (const br of branches) stroke(br, 'rgba(90,245,255,0.85)', 3, 10, '#00F0FF');
    // 3) crisp white-cyan core
    stroke(main, '#F2FEFF', 2.6, 8, '#B8FBFF');
    for (const br of branches) stroke(br, 'rgba(235,254,255,0.9)', 1.3, 5, '#B8FBFF');

    // fade the bolt out softly at the very top and bottom edges
    lctx.shadowBlur = 0;
    lctx.globalCompositeOperation = 'destination-in';
    const fade = lctx.createLinearGradient(0, 0, 0, H);
    fade.addColorStop(0, 'rgba(0,0,0,0)');
    fade.addColorStop(0.06, 'rgba(0,0,0,1)');
    fade.addColorStop(0.94, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = fade;
    lctx.fillRect(0, 0, W, H);
    lctx.globalCompositeOperation = 'source-over';

    const tex = new THREE.CanvasTexture(cv);
    tex.anisotropy = 8;
    return tex;
  }
  const boltL = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 3.2),
    new THREE.MeshBasicMaterial({
      map: makeLightningTexture(1337),
      transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  boltL.position.set(-1.8, 0, 0.5);
  boltL.rotation.z = 0.4;
  chamberGroup.add(boltL);
  const boltR = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 3.2),
    new THREE.MeshBasicMaterial({
      map: makeLightningTexture(4242),
      transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  boltR.position.set(1.8, 0, 0.5);
  boltR.rotation.z = -0.4;
  chamberGroup.add(boltR);

  // Lightning flicker timers
  const boltState = [
    { mesh: boltL, next: 0, off: 0 },
    { mesh: boltR, next: 0.6, off: 0 },
  ];

  // ============================================================
  // ENERGY ARCS — 3 electric rings orbiting the can on skew axes
  // ============================================================
  const arcGroup = new THREE.Group();
  arcGroup.visible = false;
  scene.add(arcGroup);
  const energyArcs = [];
  const arcSpecs = [
    { radius: 0.95, tube: 0.012, arc: Math.PI * 0.85, tiltX: Math.PI / 2.2, speed: 1.6,  color: 0x00F0FF },
    { radius: 1.15, tube: 0.009, arc: Math.PI * 0.6,  tiltX: Math.PI / 1.8, speed: -1.1, color: 0x00F0FF },
    { radius: 1.35, tube: 0.007, arc: Math.PI * 0.45, tiltX: Math.PI / 2.6, speed: 0.7,  color: 0xFF006E },
  ];
  arcSpecs.forEach(spec => {
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(spec.radius, spec.tube, 8, 80, spec.arc),
      new THREE.MeshBasicMaterial({
        color: spec.color, transparent: true, opacity: 0.85,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    arc.rotation.x = spec.tiltX;
    arcGroup.add(arc);
    energyArcs.push({ mesh: arc, speed: spec.speed });
  });

  // ============================================================
  // IBL environment (HDR) — applied only when canGroup.visible
  // ============================================================
  let envMap = null;
  (async () => {
    try {
      const rgbeMod = await import('https://unpkg.com/three@0.160.0/examples/jsm/loaders/RGBELoader.js');
      if (!rgbeMod || !rgbeMod.RGBELoader) return;
      const RGBELoader = rgbeMod.RGBELoader;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const hdr = await new Promise((resolve, reject) => {
        new RGBELoader().load(
          'https://raw.githubusercontent.com/mrdoob/three.js/r160/examples/textures/equirectangular/royal_esplanade_1k.hdr',
          resolve,
          undefined,
          reject
        );
      });
      if (!hdr) return;
      envMap = pmrem.fromEquirectangular(hdr).texture;
      hdr.dispose();
      pmrem.dispose();
    } catch (e) {
      envMap = null;
    }
  })();

  // ============================================================
  // Morph particles
  // ============================================================
  const morphCount = LOW_POWER ? 480 : 900;
  const morphGeo = new THREE.BufferGeometry();
  const morphPos = new Float32Array(morphCount * 3);
  const morphStart = new Float32Array(morphCount * 3);
  const morphEnd = new Float32Array(morphCount * 3);
  for (let i = 0; i < morphCount; i++) {
    const t = Math.acos(2 * Math.random() - 1);
    const p = Math.random() * Math.PI * 2;
    const r = 1.1 + Math.random() * 0.3;
    morphStart[i*3] = r * Math.sin(t) * Math.cos(p);
    morphStart[i*3+1] = r * Math.cos(t) * 1.2;
    morphStart[i*3+2] = r * Math.sin(t) * Math.sin(p);
    const angle = Math.random() * Math.PI * 2;
    const yc = (Math.random() - 0.5) * 1.9;
    morphEnd[i*3] = 0.6 * Math.cos(angle);
    morphEnd[i*3+1] = yc;
    morphEnd[i*3+2] = 0.6 * Math.sin(angle);
    morphPos[i*3] = morphStart[i*3];
    morphPos[i*3+1] = morphStart[i*3+1];
    morphPos[i*3+2] = morphStart[i*3+2];
  }
  morphGeo.setAttribute('position', new THREE.BufferAttribute(morphPos, 3));
  // Soft circular glow sprite so morph particles read as round, electric
  // points of light (like the synapse nodes) instead of hard squares.
  function makeGlowSpriteTexture() {
    const S = 128;
    const cv = document.createElement('canvas');
    cv.width = S; cv.height = S;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grad.addColorStop(0.00, 'rgba(255,255,255,1)');
    grad.addColorStop(0.18, 'rgba(210,253,255,0.95)');
    grad.addColorStop(0.40, 'rgba(0,240,255,0.55)');
    grad.addColorStop(0.70, 'rgba(0,240,255,0.14)');
    grad.addColorStop(1.00, 'rgba(0,240,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    return new THREE.CanvasTexture(cv);
  }
  const morphMat = new THREE.PointsMaterial({
    color: 0x00F0FF,
    size: 0.075,
    map: makeGlowSpriteTexture(),
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
    depthWrite: false,
  });
  const morphParticles = new THREE.Points(morphGeo, morphMat);
  scene.add(morphParticles);

  // ============================================================
  // POST-PROCESSING — EffectComposer + Bloom + ChromaticAberration + Film
  // Falls back to direct renderer.render() on any import failure.
  // ============================================================
  let composer = null;
  let bloomPass = null;
  let chromaticPass = null;
  let filmPass = null;

  const ChromaticAberrationShader = {
    uniforms: {
      tDiffuse: { value: null },
      offset:   { value: 0.0008 },
      direction: { value: new THREE.Vector2(1.0, 0.0) },
    },
    vertexShader: /* glsl */`
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse;
      uniform float offset;
      uniform vec2 direction;
      varying vec2 vUv;
      void main() {
        vec2 dir = normalize(direction + vec2(0.0001));
        vec2 d = dir * offset;
        float r = texture2D(tDiffuse, vUv + d).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - d).b;
        float a = texture2D(tDiffuse, vUv).a;
        gl_FragColor = vec4(r, g, b, a);
      }
    `,
  };

  (async () => {
    if (LOW_POWER) return; // mobile: skip post-FX, use the lighter direct-render path
    try {
      const [composerMod, renderPassMod, bloomMod, filmMod, shaderPassMod] = await Promise.all([
        import('https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/EffectComposer.js'),
        import('https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/RenderPass.js'),
        import('https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/UnrealBloomPass.js'),
        import('https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/FilmPass.js'),
        import('https://unpkg.com/three@0.160.0/examples/jsm/postprocessing/ShaderPass.js'),
      ]);
      const { EffectComposer } = composerMod;
      const { RenderPass } = renderPassMod;
      const { UnrealBloomPass } = bloomMod;
      const { FilmPass } = filmMod;
      const { ShaderPass } = shaderPassMod;

      const c = new EffectComposer(renderer);
      c.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
      c.setSize(window.innerWidth, window.innerHeight);

      c.addPass(new RenderPass(scene, camera));

      const bp = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.6,   // strength
        0.4,   // radius
        0.85   // threshold
      );
      c.addPass(bp);

      const cp = new ShaderPass(ChromaticAberrationShader);
      cp.uniforms.offset.value = 0.0008;
      c.addPass(cp);

      const fp = new FilmPass(0.18, 256, false);
      c.addPass(fp);

      composer = c;
      bloomPass = bp;
      chromaticPass = cp;
      filmPass = fp;
    } catch (e) {
      composer = null;
    }
  })();

  // ============================================================
  // Helpers
  // ============================================================
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (v) => v * v * (3 - 2 * v);
  function range(p, a, b) { return clamp((p - a) / (b - a), 0, 1); }
  function sRange(p, a, b) { return smooth(range(p, a, b)); }

  // ============================================================
  // Scroll
  // ============================================================
  let scrollProgress = 0;
  const heroEl = document.querySelector('.hero');

  function updateScroll() {
    if (!heroEl) return;
    const rect = heroEl.getBoundingClientRect();
    const total = heroEl.offsetHeight - window.innerHeight;
    const y = -rect.top;
    scrollProgress = Math.max(0, Math.min(1, y / total));
  }

  const heroOverlay = document.querySelector('.hero-overlay');
  function setOverlayStage(stage) {
    if (!heroOverlay) return;
    if (heroOverlay.dataset.stage !== stage) {
      heroOverlay.dataset.stage = stage;
    }
  }

  // ============================================================
  // Animate
  // ============================================================
  const clock = new THREE.Clock();

  function setTextOpacity(o) {
    if (stimMat) stimMat.opacity = o;
    if (headMat) headMat.opacity = o;
    for (const m of textMeshes) {
      if (!m || !m.material) continue;
      m.material.transparent = true;
      m.material.opacity = o;
    }
  }

  function render() {
    const t = clock.getElapsedTime();
    updateScroll();
    const p = scrollProgress;

    // ---------- TITLE ----------
    const titleSpin = sRange(p, 0.0, 0.20) * Math.PI * 2;
    textPlane.rotation.y = titleSpin;
    const titleRecedeT = sRange(p, 0.12, 0.28);
    textPlane.position.z = 2 - titleRecedeT * 2.5;
    // Responsive fit: keep the wordmark at full size on wide screens, but shrink
    // it on narrow / portrait screens so it never overflows the viewport width.
    const _fovR = camera.fov * Math.PI / 180;
    const _visW = 2 * Math.tan(_fovR / 2) * 6 * camera.aspect; // 6 = camera→text distance at the opening frame
    const _baseScale = Math.min(0.65, (_visW * 0.82) / wordmarkWidth);
    const titleScale = _baseScale - sRange(p, 0.05, 0.25) * (_baseScale * 0.538);
    textPlane.scale.setScalar(titleScale);
    const titleFade1 = 1 - sRange(p, 0.18, 0.33) * 1.0;
    setTextOpacity(titleFade1);
    // base lift raises the wordmark into the upper third so it clears the
    // clarity HUD ("NEW · FREE · iOS 16+" and below); eases away as it recedes
    const titleLift = 1.05 * (1 - sRange(p, 0.10, 0.30));
    textPlane.position.y = titleLift + Math.sin(t * 0.8) * 0.03 * (1 - sRange(p, 0.05, 0.2));

    // ---------- BRAIN ----------
    const brainFadeIn = sRange(p, 0.05, 0.20);
    const brainFadeOut = 1 - sRange(p, 0.40, 0.55);
    const brainOpacity = brainFadeIn * brainFadeOut;
    const brainVisible = brainOpacity > 0.01;
    brainGroup.visible = brainVisible;
    if (brainVisible) {
      brainGroup.rotation.y = t * 0.18;
      brainGroup.rotation.x = Math.sin(t * 0.3) * 0.08;
      const zoomScale = 1 + sRange(p, 0.20, 0.55) * 4.0;
      brainGroup.scale.setScalar(zoomScale);

      const flick = Math.sin(t * 9) * 0.02 + Math.sin(t * 17 + 1.3) * 0.012;
      synapseMat.size = 0.085 + flick;

      cerebralMesh.material.opacity = 0.9 * brainOpacity;
      cereb.material.opacity = 0.85 * brainOpacity;
      stem.material.opacity = 0.65 * brainOpacity;
      synapseMat.opacity = brainOpacity;
      fissureMat.opacity = 0.7 * brainOpacity;
      connMat.opacity = (0.35 + Math.sin(t * 2.3) * 0.08) * brainOpacity;
    }

    // ---------- NEBULA ----------
    nebulaUniforms.uTime.value = t;
    // brightest behind the brain, dims while inside, returns for the can chamber
    nebulaUniforms.uIntensity.value = 0.55 + brainOpacity * 0.55 + (canGroup.visible ? 0.35 : 0.0);

    // ---------- CAMERA ----------
    let camZ;
    if (p < 0.20) camZ = 8;
    else if (p < 0.55) camZ = 8 - sRange(p, 0.20, 0.55) * 6.5;
    else              camZ = 4.5 + sRange(p, 0.55, 0.75) * 1.5;
    camera.position.set(0, 0.2, camZ);
    camera.lookAt(0, 0, 0);

    // ---------- MORPH ----------
    const morphT = sRange(p, 0.40, 0.58);
    morphMat.opacity = (morphT > 0.02 && morphT < 0.98) ? 1 : 0;
    if (morphMat.opacity > 0) {
      const pos = morphGeo.attributes.position;
      for (let i = 0; i < morphCount; i++) {
        const mix = morphT;
        pos.array[i*3]   = morphStart[i*3]   * (1 - mix) + morphEnd[i*3]   * mix;
        pos.array[i*3+1] = morphStart[i*3+1] * (1 - mix) + morphEnd[i*3+1] * mix;
        pos.array[i*3+2] = morphStart[i*3+2] * (1 - mix) + morphEnd[i*3+2] * mix;
      }
      pos.needsUpdate = true;
    }

    ringGroup.visible = false;

    // ---------- CAN ----------
    const canIn = sRange(p, 0.48, 0.58);
    const canRise = sRange(p, 0.93, 1.0);
    canGroup.visible = canIn > 0.01;
    // IBL toggle: only apply environment when can is on stage
    scene.environment = (canGroup.visible && envMap) ? envMap : null;

    chamberGroup.visible = canGroup.visible;
    arcGroup.visible = canGroup.visible;
    if (canGroup.visible) {
      canLightL.intensity = canIn * 2.2;
      canLightR.intensity = canIn * 1.8;
      canKey.intensity = canIn * 2.0;
      rimL.intensity = canIn * 1.6;
      rimR.intensity = canIn * 0.9;

      // 180° oscillation: rotates from -90° to +90° and back, around the static -0.32 base tilt
      canGroup.rotation.y = -0.32 + Math.sin(t * 0.5) * (Math.PI / 2);

      canGroup.scale.setScalar(canIn * (1 - canRise * 0.3));
      canGroup.position.y = canRise * 4;

      // Continuous gentle cyan rim breathing
      sweepLight.intensity = 1.4 + Math.sin(t * 1.2) * 0.6;
      sweepLight.position.set(3, 0, 2);

      // Hex chamber panel breathing
      for (let i = 0; i < chamberPanels.length; i++) {
        chamberPanels[i].material.opacity = 0.55 + Math.sin(t * 1.4 + i * 0.7) * 0.4;
      }
      // Halo pulse
      halo.material.opacity = 0.4 + Math.sin(t * 1.2) * 0.3;
      // Sparks shimmer
      sparks.material.opacity = 0.6 + Math.sin(t * 2) * 0.3;

      // Energy arcs — electric orbits, each on its own axis & speed
      arcGroup.position.y = canGroup.position.y;
      arcGroup.scale.copy(canGroup.scale);
      for (let i = 0; i < energyArcs.length; i++) {
        const ea = energyArcs[i];
        ea.mesh.rotation.z = t * ea.speed;
        ea.mesh.material.opacity = 0.5 + Math.sin(t * 3 + i * 2.1) * 0.35;
      }

      // Lightning flickers
      for (const bs of boltState) {
        if (t >= bs.next) {
          bs.mesh.material.opacity = 1;
          bs.off = t + (0.08 + Math.random() * 0.10);
          bs.next = bs.off + 1.0 + Math.random() * 0.4;
        } else if (t >= bs.off) {
          bs.mesh.material.opacity = 0;
        }
      }
    } else {
      canLightL.intensity = 0;
      canLightR.intensity = 0;
      canKey.intensity = 0;
      rimL.intensity = 0;
      rimR.intensity = 0;
      sweepLight.intensity = 0;
      boltL.material.opacity = 0;
      boltR.material.opacity = 0;
    }

    // ---------- OVERLAY ----------
    if (p < 0.04)        setOverlayStage('title');
    else if (p < 0.40)   setOverlayStage('p1');
    else if (p < 0.55)   setOverlayStage('p2');
    else if (p < 0.90)   setOverlayStage('can');
    else if (p < 0.94)   setOverlayStage('p4');
    else                 setOverlayStage('door');

    stars.rotation.y = t * 0.008;
    stars.rotation.x = t * 0.004;

    magentaRim.intensity = brainVisible ? (2.2 + Math.sin(t * 1.2) * 0.3) : 0;
    cyanFront.intensity = brainVisible ? 1.4 : 0;

    // ---------- POST-FX SCRUB ----------
    if (composer && bloomPass && chromaticPass) {
      // bloom: 0.4 (p<0.05) → 0.95 at p=0.65 → 0.55 at p=1.0
      let bloomS;
      if (p < 0.05) bloomS = 0.4;
      else if (p < 0.65) bloomS = 0.4 + sRange(p, 0.05, 0.65) * (0.95 - 0.4);
      else              bloomS = 0.95 - sRange(p, 0.65, 1.0) * (0.95 - 0.55);
      bloomPass.strength = bloomS;

      // chromatic aberration: 0.0005 → 0.0025 between p=0.45 and p=0.92, back to 0.0005 at door
      let ca;
      if (p < 0.45) ca = 0.0005;
      else if (p < 0.92) ca = 0.0005 + sRange(p, 0.45, 0.92) * (0.0025 - 0.0005);
      else              ca = 0.0025 - sRange(p, 0.92, 1.0) * (0.0025 - 0.0005);
      chromaticPass.uniforms.offset.value = ca;
    }

    if (composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }
    requestAnimationFrame(render);
  }
  render();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    if (composer) composer.setSize(window.innerWidth, window.innerHeight);
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHero);
} else {
  initHero();
}
