import * as THREE from "three";

/* ============ 通用弹窗 ============ */
const root = document.getElementById("modal-root");
const modal = document.getElementById("modal");
let onClose = null;

export function openModal(html) {
  modal.innerHTML = `<button class="close-btn" title="关闭">✕</button>` + html;
  root.classList.add("show");
  modal.querySelector(".close-btn").onclick = closeModal;
  root.onclick = (e) => { if (e.target === root) closeModal(); };
}

export function closeModal() {
  root.classList.remove("show");
  if (onClose) { onClose(); onClose = null; }
  modal.innerHTML = "";
}

/** 展示大图区域(支持用全景图局部做占位) */
export function figure(url, caption, crop, aspect) {
  let style = "";
  if (crop) {
    // crop: [fx, fy, fw, fh] 显示图片的局部区域
    const [fx, fy, fw, fh] = crop;
    style = `width:100%;aspect-ratio:${aspect};background-image:url(${url});` +
      `background-size:${100 / fw}% ${100 / fh}%;` +
      `background-position:${(fx / (1 - fw)) * 100}% ${(fy / (1 - fh)) * 100}%;`;
  } else {
    style = `width:100%;aspect-ratio:${aspect};background:url(${url}) center/contain no-repeat;`;
  }
  return `<div class="figure"><div class="img" style="${style}"></div><div class="cap">${caption}</div></div>`;
}

export function openInfo({ title, html }) {
  stopVaccineAR();
  openModal(`<h2>${title}</h2>${html}`);
}

export function openVideo(src, title, desc = "") {
  stopVaccineAR();
  openModal(`<h2>${title}</h2><video src="${src}" controls autoplay></video><p>${desc}</p>`);
}

/* ============ 疫苗 AR 模型弹窗 ============ */
let ar = null;

export function openVaccineAR() {
  stopVaccineAR();
  openModal(`
    <h2>HPV 疫苗 · AR 模型观察</h2>
    <div class="ar-wrap">
      <canvas id="vaccine-canvas" width="520" height="380"></canvas>
      <div class="ar-side">
        <p><b>预防性疫苗的原理</b></p>
        <p>HPV 疫苗采用基因工程重组的 <b>L1 衣壳蛋白</b>,在体外自动装配成不含遗传物质的<b>病毒样颗粒(VLP)</b>。它只有病毒的外形、却没有致病能力。</p>
        <p>接种后,VLP 作为抗原训练免疫系统,刺激机体产生<b>特异性中和抗体</b>。当真正的 HPV 试图入侵时,抗体抢先与其结合并中和病毒,在感染发生之前就建立起保护——这就是预防性疫苗"先练兵、后御敌"的机制。</p>
        <p class="tip">目前我国免疫规划使用的双价疫苗主要针对 HPV16/18 型——引起约 70% 宫颈癌的两种基因型。</p>
        <div class="tip">🖱 拖拽旋转 · 滚轮缩放</div>
        <button class="expand-btn" id="expand-policy">相关政策:HPV 疫苗纳入国家免疫规划 ▾</button>
        <div class="more-section" id="policy-section">
          <div class="gallery">
            <div class="figure"><img class="img" src="assets/news-plan.jpg" alt="国家免疫规划通知"><div class="cap">中国疾控中心:自 2025 年 11 月 10 日起,HPV 疫苗纳入国家免疫规划,免费接种 2 剂次双价疫苗(HPV16/18)。</div></div>
            <div class="figure"><img class="img" src="assets/news-vaccine.jpg" alt="疫苗抵达河南"><div class="cap">河南省首批 50 万支免费双价 HPV 疫苗抵达,13 周岁女孩可免费接种(河南日报,2026-02)。</div></div>
          </div>
        </div>
      </div>
    </div>`);

  document.getElementById("expand-policy").onclick = () =>
    document.getElementById("policy-section").classList.toggle("show");

  ar = createVaccineScene(document.getElementById("vaccine-canvas"));
  onClose = stopVaccineAR;
}

export function stopVaccineAR() {
  if (ar) { ar.dispose(); ar = null; }
}

function createVaccineScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, canvas.width / canvas.height, 0.1, 100);
  camera.position.set(0, 1.1, 5.2);
  camera.lookAt(0, 0.1, 0);

  scene.add(new THREE.HemisphereLight(0xbfd8e2, 0x1a2a30, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(4, 6, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0x67e8f9, 1.0); rim.position.set(-5, 2, -4); scene.add(rim);

  const group = new THREE.Group();
  scene.add(group);

  // 玻璃西林瓶
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.55, 1.5, 40),
    new THREE.MeshPhysicalMaterial({ color: 0xd8ecf2, transparent: true, opacity: 0.3, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.1 }),
  );
  glass.position.y = -0.25;
  group.add(glass);

  // 内部药液
  const liquid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 0.5, 1.05, 40),
    new THREE.MeshStandardMaterial({ color: 0xbfe4ea, transparent: true, opacity: 0.85, roughness: 0.25 }),
  );
  liquid.position.y = -0.42;
  group.add(liquid);

  // 铝盖 + 胶塞
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.58, 0.34, 40),
    new THREE.MeshStandardMaterial({ color: 0xb8bec6, metalness: 0.9, roughness: 0.32 }),
  );
  cap.position.y = 0.75;
  group.add(cap);
  const stopper = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.4, 0.22, 32),
    new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.8 }),
  );
  stopper.position.y = 0.62;
  group.add(stopper);

  // 标签
  const labelCanvas = document.createElement("canvas");
  labelCanvas.width = 512; labelCanvas.height = 256;
  const c2d = labelCanvas.getContext("2d");
  c2d.fillStyle = "#f2f7f8"; c2d.fillRect(0, 0, 512, 256);
  c2d.fillStyle = "#0d5b68"; c2d.fillRect(0, 0, 512, 12); c2d.fillRect(0, 244, 512, 12);
  c2d.fillStyle = "#0c3c47";
  c2d.font = "bold 54px sans-serif"; c2d.textAlign = "center";
  c2d.fillText("HPV 疫苗(双价)", 256, 100);
  c2d.font = "34px sans-serif";
  c2d.fillText("重组人乳头瘤病毒", 256, 158);
  c2d.fillText("衣壳蛋白 L1(VLP)", 256, 205);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.565, 0.565, 0.72, 40, 1, true),
    new THREE.MeshStandardMaterial({ map: labelTex, roughness: 0.6 }),
  );
  label.position.y = -0.18;
  group.add(label);

  // 旁边漂浮的 HPV 病毒样颗粒模型
  const hpvGroup = makeHPVCapsid(0.42);
  hpvGroup.position.set(-1.55, 0.55, -0.3);
  scene.add(hpvGroup);
  const orbitRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.006, 8, 80),
    new THREE.MeshBasicMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.35 }),
  );
  orbitRing.rotation.x = Math.PI / 2;
  orbitRing.position.y = 0.55;
  scene.add(orbitRing);

  // 地面柔影
  const shadowCanvas = document.createElement("canvas");
  shadowCanvas.width = shadowCanvas.height = 128;
  const sc = shadowCanvas.getContext("2d");
  const grad = sc.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(0,0,0,.5)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  sc.fillStyle = grad; sc.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 32),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(shadowCanvas), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.12;
  scene.add(shadow);

  // 交互
  let dragging = false, lx = 0, ly = 0, rotY = 0, tiltX = 0, dist = 5.2;
  const down = (e) => { dragging = true; lx = e.clientX; ly = e.clientY; };
  const move = (e) => {
    if (!dragging) return;
    rotY += (e.clientX - lx) * 0.012;
    tiltX = Math.max(-0.5, Math.min(0.5, tiltX + (e.clientY - ly) * 0.008));
    lx = e.clientX; ly = e.clientY;
  };
  const up = () => dragging = false;
  const wheel = (e) => {
    e.preventDefault();
    dist = Math.max(2.6, Math.min(8, dist + e.deltaY * 0.004));
  };
  canvas.addEventListener("pointerdown", down);
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", up);
  canvas.addEventListener("wheel", wheel, { passive: false });

  let raf = 0;
  const clock = new THREE.Clock();
  (function loop() {
    raf = requestAnimationFrame(loop);
    const dt = clock.getDelta(), t = clock.elapsedTime;
    if (!dragging) rotY += dt * 0.35;
    group.rotation.y = rotY;
    group.rotation.x = tiltX;
    hpvGroup.position.set(Math.cos(t * 0.7) * 1.55, 0.55 + Math.sin(t * 1.4) * 0.1, Math.sin(t * 0.7) * 1.55);
    hpvGroup.rotation.y += dt * 0.8;
    camera.position.set(0, 1.1 * (dist / 5.2), dist);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  })();

  return {
    dispose() {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      canvas.removeEventListener("wheel", wheel);
      renderer.dispose();
    },
  };
}

/** 程序化 HPV 衣壳模型:二十面体 + 衣壳粒 */
export function makeHPVCapsid(radius = 0.6) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius, 1),
    new THREE.MeshStandardMaterial({ color: 0x8a4a38, flatShading: true, roughness: 0.55 }),
  );
  g.add(body);
  const capomer = new THREE.SphereGeometry(radius * 0.16, 10, 8);
  const capomerMat = new THREE.MeshStandardMaterial({ color: 0x6e3629, roughness: 0.5 });
  const n = 80;
  const inst = new THREE.InstancedMesh(capomer, capomerMat, n);
  const dummy = new THREE.Object3D();
  const phi = Math.PI * (3 - Math.sqrt(5)); // 斐波那契球面分布
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(1 - y * y);
    const th = phi * i;
    dummy.position.set(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(radius * 1.02);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  g.add(inst);
  return g;
}
