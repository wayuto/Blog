import * as THREE from "three";

/* ============ 写实材质/环境共享工具 ============ */

/** 细胞膜凹凸贴图:画布随机凸块。preset: smooth | villi | ruffle | medium */
export function membraneBumpTexture(preset = "medium", seed = 1) {
  const P = {
    smooth: { size: 512, blobs: 130, minR: 8, maxR: 26, contrast: 0.35 },
    medium: { size: 512, blobs: 340, minR: 4, maxR: 14, contrast: 0.5 },
    villi: { size: 512, blobs: 620, minR: 2, maxR: 7, contrast: 0.55 },
    ruffle: { size: 512, blobs: 150, minR: 16, maxR: 52, contrast: 0.62 },
  }[preset];
  const cv = document.createElement("canvas");
  cv.width = cv.height = P.size;
  const c = cv.getContext("2d");
  const base = 128;
  c.fillStyle = `rgb(${base},${base},${base})`;
  c.fillRect(0, 0, P.size, P.size);
  let s = (seed * 7919 + 31) % 233280;
  const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < P.blobs; i++) {
    const x = rnd() * P.size, y = rnd() * P.size;
    const r = P.minR + rnd() * (P.maxR - P.minR);
    const dark = rnd() > 0.5;
    const v = dark ? base - P.contrast * base : base + P.contrast * (255 - base);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${v | 0},${v | 0},${v | 0},0.6)`);
    g.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

/** 渐变环境贴图(PMREM),赋予材质真实的湿润反射 */
export function makeEnvironment(renderer) {
  const cv = document.createElement("canvas");
  cv.width = 16; cv.height = 128;
  const c = cv.getContext("2d");
  const g = c.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, "#f2fbff");
  g.addColorStop(0.42, "#a9d3de");
  g.addColorStop(0.58, "#2e5561");
  g.addColorStop(1, "#08161c");
  c.fillStyle = g; c.fillRect(0, 0, 16, 128);
  const tex = new THREE.CanvasTexture(cv);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromEquirectangular(tex);
  pmrem.dispose();
  tex.dispose();
  return rt.texture;
}

/** 二十面体细分球面的不重复顶点(衣壳粒分布) */
function icosaPoints() {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
    seen.set(v.toArray().map(n => n.toFixed(3)).join(","), v);
  }
  geo.dispose();
  return [...seen.values()]; // 42 个点
}

/** HPV 衣壳模型(电镜质感):基体 + 42 组五聚体衣壳粒 */
export function makeHPVModel(radius) {
  const g = new THREE.Group();
  const bump = membraneBumpTexture("medium", 7);
  const body = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.9, 32, 24),
    new THREE.MeshStandardMaterial({ color: 0xb2a08c, roughness: 0.6, bumpMap: bump, bumpScale: radius * 0.05 }),
  );
  g.add(body);
  const capsomereMat = new THREE.MeshStandardMaterial({ color: 0x8e8072, roughness: 0.48 });
  const sGeo = new THREE.SphereGeometry(radius * 0.155, 8, 6);
  const pts = icosaPoints();
  const inst = new THREE.InstancedMesh(sGeo, capsomereMat, pts.length * 5);
  const dummy = new THREE.Object3D();
  let idx = 0;
  for (const center of pts) {
    const dir = center.clone();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + dir.x * 3.1;
      const off = new THREE.Vector3(Math.cos(a), Math.sin(a), 0)
        .multiplyScalar(radius * 0.16).applyQuaternion(q);
      dummy.position.copy(dir).multiplyScalar(radius * 0.9).add(off);
      dummy.scale.setScalar(0.85 + ((k * 37 + dir.y * 100) % 10) / 40);
      dummy.updateMatrix();
      inst.setMatrixAt(idx++, dummy.matrix);
    }
  }
  g.add(inst);
  return g;
}
