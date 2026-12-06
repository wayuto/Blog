import * as THREE from "three";
import { showSubtitle, showToast, showFocusPanel, hideFocusPanel } from "./feedback.js";

/* ================= 写实程序化细胞模型 ================= */

// 无序起伏球体(巨噬细胞等不规则膜)
function blobGeometry(radius, detail, amp, seed = 1) {
  const geo = new THREE.SphereGeometry(radius, 48, 32);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n =
      Math.sin(v.x * 2.1 + seed) * Math.cos(v.y * 1.7 + seed * 2.3) +
      Math.sin(v.y * 3.3 + v.z * 2.9 + seed * 3.1) * 0.5 +
      Math.cos(v.z * 4.1 + v.x * 1.3 + seed) * 0.25;
    v.multiplyScalar(1 + n * amp);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// 细胞膜受体(BCR 等)
function addReceptors(cell, count, radius, size, color) {
  const geo = new THREE.SphereGeometry(size, 8, 6);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  const inst = new THREE.InstancedMesh(geo, mat, count);
  const dummy = new THREE.Object3D();
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = phi * i;
    dummy.position.set(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(radius * 1.02);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  cell.add(inst);
  return inst;
}

function makeNameLabel(text) {
  const cv = document.createElement("canvas");
  cv.width = 320; cv.height = 80;
  const c = cv.getContext("2d");
  c.fillStyle = "rgba(4,18,24,.85)";
  c.beginPath(); c.roundRect(4, 14, 312, 52, 26); c.fill();
  c.strokeStyle = "rgba(103,232,249,.6)"; c.lineWidth = 2; c.stroke();
  c.fillStyle = "#dff7fb";
  c.font = "28px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
  c.fillText(text, 160, 41);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(2.6, 0.65, 1);
  return sp;
}

function makeHPV(radius) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.IcosahedronGeometry(radius, 1),
    new THREE.MeshStandardMaterial({ color: 0x8a4a38, flatShading: true, roughness: 0.55 }),
  );
  g.add(body);
  const n = 60;
  const inst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(radius * 0.17, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x6e3629, roughness: 0.5 }),
    n,
  );
  const dummy = new THREE.Object3D();
  const phi = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const th = phi * i;
    dummy.position.set(Math.cos(th) * r, y, Math.sin(th) * r).multiplyScalar(radius * 1.03);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  g.add(inst);
  return g;
}

// Y 形抗体
function makeAntibody() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xbfe3e8, roughness: 0.35, metalness: 0.1 });
  const arm = new THREE.CylinderGeometry(0.045, 0.045, 0.5, 8);
  const a1 = new THREE.Mesh(arm, mat); a1.position.set(0.11, 0.32, 0); a1.rotation.z = 0.42;
  const a2 = new THREE.Mesh(arm, mat); a2.position.set(-0.11, 0.32, 0); a2.rotation.z = -0.42;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), mat);
  stem.position.y = -0.18;
  const joint = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), mat);
  const t1 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat); t1.position.set(0.21, 0.53, 0);
  const t2 = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mat); t2.position.set(-0.21, 0.53, 0);
  g.add(a1, a2, stem, joint, t1, t2);
  return g;
}

/* ================= AR 免疫世界 ================= */

const CELL_INFO = {
  hpv: {
    name: "HPV(人乳头瘤病毒)",
    tags: ["病原体"],
    text: "无包膜的双链环状 DNA 病毒,二十面体衣壳由 L1/L2 蛋白组成。高危型(如 HPV16/18)持续感染可引起宫颈上皮内病变,与宫颈癌的发生密切相关。",
  },
  body: {
    name: "人体正常体细胞",
    tags: ["第一/二道防线之外", "非免疫细胞"],
    text: "组织液中的正常细胞。HPV 可以感染它们,但它们不是免疫细胞——面对病毒<b>没有识别能力</b>,只能被动的物理接触。这正是非特异性碰撞与特异性识别的区别。",
  },
  bcell: {
    name: "B 细胞(B 淋巴细胞)",
    tags: ["第三道防线", "体液免疫核心"],
    text: "表面有数以万计的 BCR(抗原受体)。当 BCR 与 HPV 的抗原表位<b>特异性互补结合</b>后,在辅助性 T 细胞分泌的细胞因子协助下活化,增殖分化为<b>浆细胞</b>(分泌抗体)和<b>记忆 B 细胞</b>。",
  },
  th: {
    name: "辅助性 T 细胞(CD4⁺ Th)",
    tags: ["第三道防线", "免疫指挥官"],
    text: "识别抗原呈递细胞表面的<b>抗原-MHC Ⅱ 复合物</b>后活化,分泌细胞因子。它既是<b>体液免疫</b>的协助者(辅助 B 细胞),也参与辅助<b>细胞免疫</b>(细胞毒性 T 细胞)的启动。",
  },
  macro: {
    name: "巨噬细胞",
    tags: ["第二道防线", "抗原呈递细胞"],
    text: "组成人体第二道防线的主力之一:吞噬、消化病原,并对抗原进行加工处理。活化后作为 APC 将抗原-MHC Ⅱ 呈递给辅助性 T 细胞,启动特异性免疫。",
  },
  dc: {
    name: "树突状细胞(DC)",
    tags: ["第三道防线哨兵", "最强 APC"],
    text: "抗原呈递能力最强的细胞。它摄取组织液中的病毒,迁移并把加工后的抗原呈递在膜表面(MHC Ⅱ),交给辅助性 T 细胞识别——这是适应性免疫应答的起点。",
  },
};

export class ImmuneWorld {
  constructor(container, renderer) {
    this.container = container;
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x07161c);
    this.scene.fog = new THREE.FogExp2(0x0a222b, 0.045);

    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 200);
    this.target = new THREE.Vector3(0, 0, 0);
    this.spherical = { theta: 0.3, phi: 1.45, radius: 11 };

    this.cells = [];   // 免疫/体细胞
    this.viruses = []; // HPV
    this.antibodies = [];
    this.raycaster = new THREE.Raycaster();

    this._buildEnvironment();
    this._buildEntities();

    this.demo = null;
    this.focusCell = null;
    this.labelsVisible = true;
    this.lastNonSpecificToast = 0;
    this.recognitionDone = false;

    this._setupInput();
  }

  /* ---------- 场景搭建 ---------- */
  _buildEnvironment() {
    this.scene.add(new THREE.HemisphereLight(0x9fd4e0, 0x14313a, 0.85));
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(6, 8, 4); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0x67d8ea, 0.7); rim.position.set(-6, -2, -5); this.scene.add(rim);

    // 组织液悬浮微粒
    const n = 260;
    const positions = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 30;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 16;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 30;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.dust = new THREE.Points(pg, new THREE.PointsMaterial({
      color: 0x7fc9d8, size: 0.06, transparent: true, opacity: 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.scene.add(this.dust);
  }

  _makeCell(kind, radius, color, opts = {}) {
    const group = new THREE.Group();
    let mesh;
    if (opts.blob) {
      mesh = new THREE.Mesh(blobGeometry(radius, 1, opts.blob, kind.length), new THREE.MeshStandardMaterial({
        color, roughness: 0.62, transparent: true, opacity: 0.96,
      }));
    } else {
      mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 40, 28), new THREE.MeshStandardMaterial({
        color, roughness: 0.5, transparent: true, opacity: opts.opacity ?? 0.95,
      }));
    }
    mesh.userData.cellKind = kind;
    group.add(mesh);
    if (opts.nucleus) {
      const nuc = new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.45, 24, 16),
        new THREE.MeshStandardMaterial({ color: opts.nucleus, roughness: 0.7 }),
      );
      nuc.position.set(radius * 0.18, radius * 0.1, radius * 0.1);
      nuc.userData.cellKind = kind;
      group.add(nuc);
    }
    if (opts.receptors) addReceptors(group, opts.receptors, radius, radius * 0.07, opts.receptorColor ?? 0xffffff);
    if (opts.microvilli) {
      const mv = new THREE.CylinderGeometry(0.02, 0.05, radius * 0.28, 6);
      const mvm = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
      for (let i = 0; i < 14; i++) {
        const dir = new THREE.Vector3().randomDirection();
        const m = new THREE.Mesh(mv, mvm);
        m.position.copy(dir).multiplyScalar(radius * 1.05);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        m.userData.cellKind = kind;
        group.add(m);
      }
    }
    if (opts.dendrites) {
      const dm = new THREE.MeshStandardMaterial({ color, roughness: 0.6 });
      for (let i = 0; i < 11; i++) {
        const dir = new THREE.Vector3().randomDirection();
        dir.y = Math.abs(dir.y) * 0.6;
        const len = radius * (0.7 + Math.random() * 0.7);
        const geo = new THREE.CylinderGeometry(radius * 0.03, radius * 0.10, len, 6);
        const m = new THREE.Mesh(geo, dm);
        m.position.copy(dir).multiplyScalar(radius + len * 0.45);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        m.userData.cellKind = kind;
        group.add(m);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(radius * 0.10, 8, 6), dm);
        tip.position.copy(dir).multiplyScalar(radius + len * 0.92);
        tip.userData.cellKind = kind;
        group.add(tip);
      }
    }
    const label = makeNameLabel(CELL_INFO[kind].name.replace(/（.*/, ""));
    label.position.y = radius + 0.9;
    label.visible = true;
    group.add(label);
    return { group, mesh, label, kind, radius };
  }

  _buildEntities() {
    const add = (cell, pos, speed) => {
      cell.group.position.copy(pos);
      cell.base = pos.clone();
      cell.phase = Math.random() * Math.PI * 2;
      cell.bobSpeed = 0.4 + Math.random() * 0.3;
      cell.rotSpeed = (Math.random() - 0.5) * 0.15;
      cell.speed = speed;
      cell.r = cell.radius;
      this.scene.add(cell.group);
      this.cells.push(cell);
    };

    add(this._makeCell("bcell", 1.15, 0x9a86c8, { receptors: 46, receptorColor: 0x7a66a8, opacity: 0.97 }), new THREE.Vector3(-3.4, 0.4, -1.6), 0.05);
    add(this._makeCell("th", 1.0, 0x8fb59a, { microvilli: true }), new THREE.Vector3(3.5, 0.7, -2.3), 0.05);
    add(this._makeCell("macro", 1.85, 0xc2a06a, { blob: 0.14 }), new THREE.Vector3(-1.1, -0.5, 3.3), 0.04);
    add(this._makeCell("dc", 1.25, 0xc78f5e, { dendrites: true }), new THREE.Vector3(2.7, -0.2, 2.7), 0.04);
    add(this._makeCell("body", 1.7, 0xd8b8b0, { opacity: 0.82, nucleus: 0x8a5a50 }), new THREE.Vector3(0.9, 1.8, -4.6), 0.03);
    add(this._makeCell("body", 1.5, 0xd8b8b0, { opacity: 0.82, nucleus: 0x8a5a50 }), new THREE.Vector3(-4.8, -1.0, 1.9), 0.03);

    // HPV 病毒
    const hpvSpots = [new THREE.Vector3(1.9, 0.2, 0.7), new THREE.Vector3(-1.5, 1.2, -0.5), new THREE.Vector3(0.5, -1.3, -2.1)];
    hpvSpots.forEach((p, i) => {
      const g = makeHPV(0.62);
      g.position.copy(p);
      const label = makeNameLabel("HPV");
      label.position.y = 1.15;
      g.add(label);
      this.scene.add(g);
      this.viruses.push({
        group: g, label, r: 0.62,
        base: p.clone(), phase: Math.random() * Math.PI * 2,
        vel: new THREE.Vector3().randomDirection().multiplyScalar(0.35),
        waypoint: p.clone(), waypointT: 0,
        state: "free", // free | docking | bound | neutralized
        boundTo: null, boundDir: null, dimmed: false,
        index: i,
      });
    });
  }

  /* ---------- 输入 ---------- */
  _setupInput() {
    this._onDown = (e) => {
      this._downXY = [e.clientX, e.clientY];
      this._downT = performance.now();
      this.dragging = true;
      this.container.classList.add("dragging");
    };
    this._onMove = (e) => {
      if (!this.dragging) return;
      const dx = e.movementX ?? 0, dy = e.movementY ?? 0;
      this.spherical.theta -= dx * 0.005;
      this.spherical.phi = Math.max(0.15, Math.min(Math.PI - 0.15, this.spherical.phi - dy * 0.005));
    };
    this._onUp = (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      this.container.classList.remove("dragging");
      const moved = Math.hypot(e.clientX - this._downXY[0], e.clientY - this._downXY[1]);
      if (moved < 6 && performance.now() - this._downT < 500) this._handleClick(e);
    };
    this._onWheel = (e) => {
      e.preventDefault();
      const s = this.spherical;
      s.radius = Math.max(this.focusCell ? 1.6 : 2.5, Math.min(this.focusCell ? 8 : 16, s.radius * (1 + e.deltaY * 0.001)));
    };
    this._onKey = (e) => {
      if (e.key === "Escape") this.clearFocus();
    };
  }

  attach() {
    this.container.addEventListener("pointerdown", this._onDown);
    this.container.addEventListener("pointermove", this._onMove);
    this.container.addEventListener("pointerup", this._onUp);
    this.container.addEventListener("wheel", this._onWheel, { passive: false });
    window.addEventListener("keydown", this._onKey);
  }

  detach() {
    this.container.removeEventListener("pointerdown", this._onDown);
    this.container.removeEventListener("pointermove", this._onMove);
    this.container.removeEventListener("pointerup", this._onUp);
    this.container.removeEventListener("wheel", this._onWheel);
    window.removeEventListener("keydown", this._onKey);
    this.dragging = false;
    this.container.classList.remove("dragging");
  }

  _handleClick(e) {
    const rect = this.container.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const objects = [...this.cells.map(c => c.group), ...this.viruses.map(v => v.group)];
    const hits = this.raycaster.intersectObjects(objects, true);
    if (hits.length) {
      let obj = hits[0].object;
      const kind = obj.userData.cellKind;
      const virus = kind ? null : this.viruses.find(v => v.group === obj || v.group.children.includes(obj));
      if (kind) {
        const cell = this.cells.find(c => c.group === obj.parent || c.group.children.includes(obj));
        this.focus(cell, CELL_INFO[kind]);
      } else if (virus) {
        this.focus(null, CELL_INFO.hpv);
      }
    } else {
      this.clearFocus();
    }
  }

  focus(cell, info) {
    this.focusCell = cell || null;
    if (cell) {
      this.spherical.radius = Math.max(3.2, cell.radius * 3.4);
      this.spherical.phi = 1.35;
    }
    showFocusPanel(info, () => this.clearFocus());
  }

  clearFocus() {
    this.focusCell = null;
    hideFocusPanel();
    this.spherical.radius = 11;
  }

  setLabelsVisible(v) {
    this.labelsVisible = v;
    this.cells.forEach(c => c.label.visible = v);
    this.viruses.forEach(x => x.label.visible = v);
  }

  /* ---------- 交互规则 ---------- */
  _recognition(virus, cell) {
    virus.state = "docking";
    virus.boundTo = cell;
    // 结合点:B 细胞膜上朝向病毒一侧
    const dir = virus.group.position.clone().sub(cell.group.position).normalize();
    virus.boundDir = dir;
    // 膜识别变化:微弱的金色识别斑 + 膜轻微起伏
    const patch = new THREE.Mesh(
      new THREE.SphereGeometry(cell.radius * 0.24, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xd8a840, emissive: 0xb8860b, emissiveIntensity: 0.0,
        transparent: true, opacity: 0.0, roughness: 0.4,
      }),
    );
    const worldPoint = cell.group.position.clone().add(dir.clone().multiplyScalar(cell.radius * 0.98));
    patch.position.copy(cell.group.worldToLocal(worldPoint));
    cell.group.add(patch);
    virus.recogPatch = patch;
    showSubtitle("<b>特异性结合</b> —— B 细胞的 BCR 识别 HPV 表面的抗原表位,二者互补结合,细胞膜出现识别反应,启动特异性识别。体液免疫由此拉开序幕。", 6000);
    virus.dockT = 0;
  }

  _handleCollisions(dt) {
    for (const v of this.viruses) {
      if (v.state === "docking") {
        // 向 B 细胞表面贴合
        v.dockT = (v.dockT ?? 0) + dt;
        const target = v.boundTo.group.position.clone()
          .add(v.boundDir.clone().multiplyScalar(v.boundTo.r * 0.94));
        v.group.position.lerp(target, Math.min(1, dt * 3));
        // 识别斑淡入
        if (v.recogPatch) {
          const m = v.recogPatch.material;
          m.emissiveIntensity = Math.min(0.9, m.emissiveIntensity + dt * 0.5);
          m.opacity = Math.min(0.85, m.opacity + dt * 0.5);
        }
        if (v.dockT > 3.2 && v.state === "docking") {
          v.state = "bound";
          if (!this.recognitionDone) {
            this.recognitionDone = true;
            setTimeout(() => showSubtitle(
              "识别完成后,B 细胞需要辅助性 T 细胞的确认才能完全活化——试着点击右侧【抗体结合演示】观察后续过程。", 6000), 6200);
          }
        }
        continue;
      }
      if (v.state === "bound") {
        // 跟随 B 细胞
        v.group.position.copy(v.boundTo.group.position)
          .add(v.boundDir.clone().multiplyScalar(v.boundTo.r * 0.94));
        continue;
      }
      if (v.state === "neutralized") continue;
      if (v.state !== "free") continue; // demo 等受控状态由 update() 驱动
      v.waypointT -= dt;
      if (v.waypointT <= 0 || v.group.position.distanceTo(v.waypoint) < 0.3) {
        v.waypoint = new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 10);
        v.waypointT = 5 + Math.random() * 5;
      }
      const desired = v.waypoint.clone().sub(v.group.position).normalize().multiplyScalar(0.35);
      v.vel.lerp(desired, dt * 0.5);

      // 与细胞碰撞
      for (const cell of this.cells) {
        const dist = v.group.position.distanceTo(cell.group.position);
        const minDist = v.r + cell.r * 0.92;
        if (dist < minDist) {
          const n = v.group.position.clone().sub(cell.group.position).normalize();
          v.group.position.copy(cell.group.position).add(n.clone().multiplyScalar(minDist + 0.02));
          v.vel.copy(n.clone().multiplyScalar(0.35));
          if (cell.kind === "bcell" && v.state === "free") {
            this._recognition(v, cell);
          } else if (performance.now() - this.lastNonSpecificToast > 9000) {
            this.lastNonSpecificToast = performance.now();
            showToast("非特异性接触:仅为物理碰撞,不发生识别反应", 3200);
          }
          break;
        }
      }
      // 病毒间碰撞
      for (const o of this.viruses) {
        if (o === v || o.state !== "free" || v.state !== "free") continue;
        const dist = v.group.position.distanceTo(o.group.position);
        if (dist < v.r * 2) {
          const n = v.group.position.clone().sub(o.group.position).normalize().multiplyScalar(0.35);
          v.vel.copy(n); o.vel.copy(n.clone().negate());
        }
      }
    }
  }

  /* ---------- 演示 ---------- */
  runDemo(which) {
    if (this.demo) this.reset();
    this.clearFocus();
    const steps = which === "demo1" ? this._demoPresentation() : this._demoAntibody();
    this.demo = { name: which, t: 0, steps, cursor: 0 };
    document.querySelectorAll("#ar-hud button").forEach(b => {
      if (b.dataset.cmd !== "exit" && b.dataset.cmd !== "reset") b.disabled = true;
    });
  }

  _camTo(pos, radius = 8) {
    const w = this;
    w._camTween = { from: w.target.clone(), to: pos.clone(), fromR: w.spherical.radius, toR: radius, t: 0 };
  }

  _demoPresentation() {
    const dc = this.cells.find(c => c.kind === "dc");
    const th = this.cells.find(c => c.kind === "th");
    const hpv = this.viruses.find(v => v.state === "free") ?? this.viruses[0];
    hpv.state = "demo";
    this._camTo(dc.group.position, 8.5);
    return [
      { at: 0.2, caption: "<b>抗原呈递</b> —— 树突状细胞(哨兵)捕获组织液中的 HPV。", fn: () => { hpv.demoTarget = dc; hpv.demoPhase = 0; } },
      { at: 3.0, caption: "病毒被吞噬、降解,抗原被加工处理。", fn: () => { hpv.demoPhase = 1; } },
      { at: 5.6, caption: "加工后的抗原与 MHC Ⅱ 分子结合,呈递到树突状细胞表面。", fn: () => this._showPatch(dc) },
      { at: 8.6, caption: "辅助性 T 细胞识别抗原-MHC Ⅱ 复合物,与树突状细胞结合并活化。", fn: () => { th.demoMoveTo = dc; } },
      { at: 12.5, caption: "活化的 Th 细胞分泌细胞因子,将辅助 B 细胞(体液免疫)并协助激活细胞毒性 T 细胞(细胞免疫)。", fn: () => this._finishDemo() },
    ];
  }

  _showPatch(dc) {
    if (dc.patch) return;
    dc.patch = new THREE.Mesh(
      new THREE.SphereGeometry(dc.radius * 0.26, 16, 12),
      new THREE.MeshStandardMaterial({
        color: 0xd8a840, emissive: 0xb8860b, emissiveIntensity: 0.8,
        transparent: true, opacity: 0.9, roughness: 0.4,
      }),
    );
    dc.patch.position.copy(new THREE.Vector3(0.7, 0.45, 0.55).normalize().multiplyScalar(dc.radius * 0.98));
    dc.group.add(dc.patch);
  }

  _demoAntibody() {
    const b = this.cells.find(c => c.kind === "bcell");
    this._camTo(b.group.position, 7.5);
    return [
      { at: 0.2, caption: "<b>抗体结合</b> —— B 细胞经 BCR 识别 HPV,在 Th 细胞辅助下活化,增殖分化为浆细胞。", fn: () => {
        const m = b.mesh.material;
        m.emissive = new THREE.Color(0x5a4a8a); m.emissiveIntensity = 0.35;
      } },
      { at: 4.0, caption: "浆细胞分泌大量针对 HPV 的特异性抗体。", fn: () => this._spawnAntibodies(b) },
      { at: 7.5, caption: "抗体与 HPV 表面的抗原表位特异性结合,中和病毒。", fn: () => this._bindAntibodies() },
      { at: 11.5, caption: "被中和的病毒失去感染细胞的能力,最终由吞噬细胞清除——这就是体液免疫的效应阶段。", fn: () => this._finishDemo() },
    ];
  }

  _spawnAntibodies(b) {
    for (let i = 0; i < 6; i++) {
      const ab = makeAntibody();
      const dir = new THREE.Vector3().randomDirection();
      ab.position.copy(b.group.position).add(dir.clone().multiplyScalar(b.r * 1.05));
      this.scene.add(ab);
      const target = this.viruses.find(v => v.state === "free" && !this.antibodies.some(a => a.target === v)) ?? null;
      this.antibodies.push({
        group: ab, from: ab.position.clone(), t: 0, delay: i * 0.35,
        target, docked: false, hold: true, // 等待"抗体结合"指令起飞
      });
    }
  }

  _bindAntibodies() {
    for (const ab of this.antibodies) {
      if (!ab.target) continue;
      ab.hold = false;
      ab.t = 0;
      ab.from = ab.group.position.clone();
    }
  }

  _finishDemo() {
    this.demo = null;
    document.querySelectorAll("#ar-hud button").forEach(b => b.disabled = false);
  }

  /** 抗体中和病毒:变色、停止、标记 */
  _neutralize(v) {
    v.state = "neutralized";
    v.label.material.opacity = 0.35;
    if (!v.origColors) {
      v.origColors = [];
      v.group.traverse(o => {
        if (o.material?.color && o.material.emissive) v.origColors.push([o.material, o.material.color.clone()]);
      });
      v.origLabelOpacity = v.label.material.opacity;
    }
    v.origColors.forEach(([m]) => {
      m.color.lerp(new THREE.Color(0x777777), 0.65);
    });
  }

  reset() {
    this._finishDemo();
    showSubtitle("", 0);
    // 清除抗体
    this.antibodies.forEach(a => this.scene.remove(a.group));
    this.antibodies = [];
    // 复位病毒
    this.viruses.forEach((v, i) => {
      if (v.recogPatch) { v.boundTo?.group.remove(v.recogPatch); v.recogPatch = null; }
      v.state = "free"; v.boundTo = null; v.boundDir = null; v.demoTarget = null; v.demoPhase = 0;
      v.group.position.copy(v.base);
      v.group.scale.setScalar(1);
      v.group.visible = true;
      if (v.origColors) {
        v.origColors.forEach(([m, c]) => { m.color.copy(c); });
        v.origColors = null;
      }
      v.label.material.opacity = 1;
      v.vel.randomDirection().multiplyScalar(0.35);
      v.waypoint = v.base.clone(); v.waypointT = 0;
    });
    // 复位细胞
    this.cells.forEach(c => {
      c.group.position.copy(c.base);
      c.demoMoveTo = null;
      const m = c.mesh.material;
      m.emissive = new THREE.Color(0x000000); m.emissiveIntensity = 0;
      if (c.patch) { c.group.remove(c.patch); c.patch = null; }
    });
    this.recognitionDone = false;
    this.clearFocus();
    this._camTween = null;
    showToast("场景已重置", 1600);
  }

  /* ---------- 每帧更新 ---------- */
  update(dt, elapsed) {
    // 细胞漂浮
    for (const c of this.cells) {
      c.group.position.y = c.base.y + Math.sin(elapsed * c.bobSpeed + c.phase) * 0.18;
      c.group.rotation.y += c.rotSpeed * dt;
      if (c.demoMoveTo) {
        // Th 向 DC 靠拢
        const tgt = c.demoMoveTo.group.position.clone()
          .add(new THREE.Vector3(0, 0, 0));
        const dir = c.base.clone().sub(c.demoMoveTo.group.position).normalize();
        tgt.add(dir.multiplyScalar((c.r + c.demoMoveTo.r) * 0.9));
        c.group.position.lerp(tgt, Math.min(1, dt * 0.8));
      }
    }
    // 病毒漂浮(自由态)
    for (const v of this.viruses) {
      v.group.rotation.y += dt * 0.3;
      v.group.rotation.x += dt * 0.12;
      if (v.state === "free") {
        v.group.position.addScaledVector(v.vel, dt);
      } else if (v.state === "demo" && v.demoTarget) {
        // 演示:飞向树突状细胞并被吞噬
        const tgt = v.demoTarget.group.position.clone()
          .add(v.group.position.clone().sub(v.demoTarget.group.position).normalize().multiplyScalar(v.demoTarget.radius + v.r));
        if (v.demoPhase === 0) {
          v.group.position.lerp(tgt, Math.min(1, dt * 1.2));
        } else if (v.demoPhase === 1) {
          v.group.scale.multiplyScalar(Math.max(0.0, 1 - dt * 0.7));
          v.group.position.lerp(v.demoTarget.group.position, Math.min(1, dt * 0.5));
          if (v.group.scale.x < 0.02) { v.group.visible = false; v.demoPhase = 1.5; }
        }
      } else if (v.state === "neutralized") {
        v.group.rotation.y += 0;
      }
    }
    // 抗体飞行
    for (const ab of this.antibodies) {
      ab.delay -= dt;
      if (ab.delay > 0 || ab.hold) continue;
      if (ab.target && !ab.docked) {
        ab.t = Math.min(1, (ab.t ?? 0) + dt * 0.7);
        const tp = ab.target.group.position.clone();
        if (ab.t < 1) {
          const mid = ab.from.clone().lerp(tp, 0.5).add(new THREE.Vector3(0, 1.2, 0));
          // 二次贝塞尔
          const p1 = ab.from.clone().lerp(mid, ab.t * 2 <= 1 ? ab.t * 2 : 1);
          const p2 = mid.clone().lerp(tp, ab.t * 2 <= 1 ? ab.t * 2 : ab.t * 2 - 1);
          ab.group.position.copy(p1.lerp(p2, 1));
          ab.group.lookAt(tp);
        } else {
          // 结合:贴附在病毒表面
          const dir = ab.group.position.clone().sub(tp).normalize();
          ab.group.position.copy(tp).add(dir.multiplyScalar(ab.target.r * 0.95));
          ab.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
          ab.docked = true;
          this._neutralize(ab.target);
        }
      }
    }
    // 相机补间
    if (this._camTween) {
      const tw = this._camTween;
      tw.t = Math.min(1, tw.t + dt * 0.5);
      this.target.lerpVectors(tw.from, tw.to, tw.t);
      this.spherical.radius = tw.fromR + (tw.toR - tw.fromR) * tw.t;
      if (tw.t >= 1) this._camTween = null;
    } else if (this.focusCell) {
      this.target.copy(this.focusCell.group.position);
    } else if (!this.demo) {
      this.target.lerp(new THREE.Vector3(0, 0, 0), dt * 0.5);
    }

    this._handleCollisions(dt);
    this.dust.rotation.y += dt * 0.01;

    // 相机定位
    const { theta, phi, radius } = this.spherical;
    this.camera.position.set(
      this.target.x + radius * Math.sin(phi) * Math.sin(theta),
      this.target.y + radius * Math.cos(phi),
      this.target.z + radius * Math.sin(phi) * Math.cos(theta),
    );
    this.camera.lookAt(this.target);
  }

  /** 演示推进 */
  updateDemo(dt) {
    if (!this.demo) return;
    this.demo.t += dt;
    while (this.demo.cursor < this.demo.steps.length && this.demo.t >= this.demo.steps[this.demo.cursor].at) {
      const step = this.demo.steps[this.demo.cursor++];
      showSubtitle(step.caption, 0);
      step.fn?.();
    }
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  dispose() {
    this.detach();
    this.scene.traverse(o => {
      o.geometry?.dispose?.();
      if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
      else o.material?.dispose?.();
    });
  }
}
