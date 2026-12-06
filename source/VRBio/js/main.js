import * as THREE from "three";
import { PanoView } from "./pano.js";
import { ImmuneWorld } from "./immune.js";
import { openInfo, openVideo, openVaccineAR, closeModal, figure } from "./ui.js";

/* ================= 弹窗内容 ================= */

const vaccineModal = () => openVaccineAR();

const therapeuticModal = () => openInfo({
  title: "治疗性 HPV 疫苗 · 前沿研究",
  html: `
    <p>与预防性疫苗不同,<b>治疗性 HPV 疫苗</b>面向已感染或已出现病变的人群,目标是<b>清除已存在的感染与癌前病变</b>。它依靠激活特异性<b>细胞免疫</b>——让细胞毒性 T 细胞识别并杀伤被病毒感染/发生恶变的细胞——来发挥效应,是课堂上"细胞免疫"应用的典型案例。</p>
    ${figure("assets/news-therapeutic.jpg", "央视网健康报道:全球首款治疗性 HPV 疫苗 VGX-3100 中国Ⅲ期临床达到主要疗效终点(环球网,2026-05-22)。", null, 1.15)}
    <p><b>当前主要研究方向:</b></p>
    <p>① <b>治疗性 DNA 疫苗</b>:如 VGX-3100,靶向 HPV16/18 的 E6/E7 致癌蛋白,2026 年 5 月公布Ⅲ期临床成功,有望成为全球首款上市的治疗性 HPV 疫苗;</p>
    <p>② <b>蛋白/多肽疫苗 + 新型佐剂</b>:诱导更强的 E6/E7 特异性 T 细胞应答;</p>
    <p>③ <b>联合策略</b>:治疗性疫苗与免疫检查点抑制剂、局部消融治疗联合使用。</p>
    <div class="cite">资料来源:央视网健康 / 环球网《三期临床成功!全球首款治疗性HPV疫苗有望上市》,2026-05-22。</div>
  `,
});

const videoModal = () => openVideo("assets/hpv-intro.mp4", "HPV 基础知识 · 科普视频",
  "视频介绍了 HPV 的结构、传播途径、与宫颈癌的关系以及疫苗的作用。观看时请留意:病毒靠什么结构识别并结合宿主细胞?");

/* ================= 场景与热点数据 ================= */
/* 坐标换算:lon = 180 - fx*360, lat = 90 - fy*180 (fx/fy 为全景图内相对位置) */

const MUCOSA_CITE = "示意图:取自本课全景素材。正式教学版请替换为权威文献显微实拍图,并在图注标注出处(如:Joura EA et al., Lancet Oncol, 2015)。";

const SCENES = [
  {
    id: 1,
    name: "场景一 · 接种门诊与科研实验室",
    texture: "assets/scene1.png",
    initial: { lon: 20, lat: 0 },
    hotspots: [
      { lon: -19, lat: -20, label: "疫苗盒 · HPV疫苗", action: vaccineModal },
      { lon: -119, lat: 0, label: "科研人员 · 治疗性HPV疫苗研究", action: therapeuticModal },
      { lon: -179, lat: 57, label: "HPV 全息屏 · 科普视频", action: videoModal },
    ],
  },
  {
    id: 2,
    name: "场景二 · 生殖道黏膜防线",
    texture: "assets/scene2.png",
    initial: { lon: 60, lat: 0 },
    hotspots: [
      {
        lon: 108, lat: -8, label: "黏膜与纤毛 · 第一道防线",
        action: () => openInfo({
          title: "生殖道黏膜 · 人体的第一道防线",
          html: `
            ${figure("assets/scene2.png", "生殖道黏膜上皮与纤毛(局部放大)。" + MUCOSA_CITE, [0.03, 0.28, 0.44, 0.5], 1.75)}
            <p>生殖道黏膜、黏液与纤毛共同构成人体抵御 HPV 的<b>第一道防线(非特异性免疫)</b>:</p>
            <p>① <b>黏膜上皮</b>——完整的机械屏障,阻止病毒接触基底层细胞;</p>
            <p>② <b>黏液层</b>——分泌型 IgA 与黏蛋白捕获病毒颗粒,使其难以附着;</p>
            <p>③ <b>纤毛</b>——定向摆动,把裹挟着病原的黏液向外排出。</p>
            <p>只有当黏膜出现微小损伤、HPV 突破屏障接触到基底层细胞时,感染才可能建立。<b>预防性 HPV 疫苗诱导的中和抗体正是要在这一步之前,在组织液中抢先中和病毒。</b></p>
          `,
        }),
      },
      {
        lon: -113, lat: 25, label: "吞噬细胞 · 第二道防线",
        action: () => openInfo({
          title: "吞噬细胞 · 人体的第二道防线",
          html: `
            ${figure("assets/scene2.png", "组织中的吞噬细胞(局部放大)。" + MUCOSA_CITE, [0.42, 0.14, 0.4, 0.55], 1.45)}
            <p>当 HPV 突破黏膜屏障进入组织,体液中的<b>吞噬细胞(巨噬细胞、树突状细胞等)</b>构成<b>第二道防线(非特异性免疫)</b>:</p>
            <p>① 直接<b>吞噬、消化</b>病原体;</p>
            <p>② 加工病原的抗原,并将其呈递到细胞表面(MHC Ⅱ);</p>
            <p>③ 把信号交给淋巴细胞,<b>启动第三道防线——特异性免疫</b>(体液免疫与细胞免疫)。</p>
            <p>前两道防线生来就有、不针对某一种特定病原;而第三道防线专一、精准,还会形成<b>记忆</b>——这正是疫苗能够提供长期保护的生物学基础。</p>
          `,
        }),
      },
    ],
  },
  {
    id: 3,
    name: "场景三 · 组织液内免疫识别",
    texture: "assets/scene3.png",
    initial: { lon: 0, lat: 0 },
    hotspots: [
      {
        lon: 0, lat: 8, label: "进入 AR 免疫交互", big: true,
        action: () => window.__app.enterImmune(),
      },
    ],
  },
];

/* ================= 应用主体 ================= */

const appEl = document.getElementById("app");
const hotspotLayer = document.getElementById("hotspot-layer");
const hint = document.getElementById("hint");
const arHud = document.getElementById("ar-hud");
const tabsEl = document.getElementById("tabs");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
appEl.appendChild(renderer.domElement);

const pano = new PanoView(appEl);
let immune = null;
let mode = "pano";
let currentScene = 0;

// 顶栏页签
SCENES.forEach((s, i) => {
  const b = document.createElement("button");
  b.textContent = s.name.split(" · ")[1];
  b.title = s.name;
  b.onclick = () => switchScene(i);
  tabsEl.appendChild(b);
});

function setTab(i) {
  [...tabsEl.children].forEach((b, k) => b.classList.toggle("active", k === i));
}

async function switchScene(i) {
  currentScene = i;
  setTab(i);
  exitImmune();
  await pano.setScene(SCENES[i], hotspotLayer);
}

function enterImmune() {
  if (mode === "immune") return;
  mode = "immune";
  pano.detach();
  hotspotLayer.style.display = "none";
  immune = new ImmuneWorld(appEl, renderer);
  immune.attach();
  immune.resize(innerWidth, innerHeight);
  arHud.classList.add("show");
  hint.textContent = "AR 交互:拖拽旋转视角 · 滚轮缩放 · 点击细胞聚焦观察";
  window.__app?.onModeChange?.("immune");
}

function exitImmune() {
  if (mode !== "immune") return;
  mode = "pano";
  immune.dispose();
  immune = null;
  arHud.classList.remove("show");
  hotspotLayer.style.display = "";
  hideFeedback();
  hint.textContent = "拖拽浏览全景 · 滚轮缩放 · 点击发光热点查看内容";
}

function hideFeedback() {
  document.getElementById("focus-panel").classList.remove("show");
  document.getElementById("subtitle").classList.remove("show");
}

// AR HUD 按钮
arHud.addEventListener("click", (e) => {
  const cmd = e.target.dataset.cmd;
  if (!cmd || !immune) return;
  if (cmd === "demo1") immune.runDemo("demo1");
  else if (cmd === "demo2") immune.runDemo("demo2");
  else if (cmd === "reset") immune.reset();
  else if (cmd === "labels") {
    immune.setLabelsVisible(!immune.labelsVisible);
    e.target.textContent = immune.labelsVisible ? "隐藏名称" : "显示名称";
  } else if (cmd === "exit") exitImmune();
});

// ESC 关闭弹窗
window.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

// 主循环
const clock = new THREE.Clock();
let elapsed = 0;
function loop() {
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;
  if (mode === "pano") {
    pano.update();
    pano.render(renderer);
  } else if (immune) {
    immune.updateDemo(dt);
    immune.update(dt, elapsed);
    immune.render();
  }
}

window.addEventListener("resize", () => {
  renderer.setSize(innerWidth, innerHeight);
  pano.resize(innerWidth, innerHeight);
  immune?.resize(innerWidth, innerHeight);
});

// 启动
window.__app = { enterImmune };
pano.attach();
switchScene(0);
loop();

// 8 秒后淡出提示
setTimeout(() => { hint.style.opacity = "0"; }, 9000);
