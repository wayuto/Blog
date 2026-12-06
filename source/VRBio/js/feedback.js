/* 字幕、提示、聚焦面板等 DOM 反馈组件 */

const subtitle = document.getElementById("subtitle");
const toast = document.createElement("div");
toast.style.cssText = `position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:55;
  font-size:13px;color:#eafcff;background:rgba(5,20,26,.88);border:1px solid rgba(103,232,249,.25);
  padding:8px 16px;border-radius:999px;backdrop-filter:blur(8px);display:none;white-space:nowrap;
  box-shadow:0 4px 20px rgba(0,0,0,.5)`;
document.body.appendChild(toast);

let subtitleTimer = 0;
export function showSubtitle(html, duration = 0) {
  clearTimeout(subtitleTimer);
  if (!html) { subtitle.classList.remove("show"); return; }
  subtitle.innerHTML = html;
  subtitle.classList.add("show");
  if (duration > 0) subtitleTimer = setTimeout(() => subtitle.classList.remove("show"), duration);
}
export function hideSubtitle() { showSubtitle("", 0); }

let toastTimer = 0;
export function showToast(text, duration = 2600) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.style.display = "block";
  toastTimer = setTimeout(() => toast.style.display = "none", duration);
}

const panel = document.getElementById("focus-panel");
export function showFocusPanel(info, onClose) {
  panel.innerHTML = `
    <h3>${info.name}</h3>
    <div class="tags">${(info.tags ?? []).map(t => `<span>${t}</span>`).join("")}</div>
    <p>${info.text}</p>
    <button class="close">退出聚焦(Esc)</button>`;
  panel.querySelector(".close").onclick = onClose;
  panel.classList.add("show");
}
export function hideFocusPanel() {
  panel.classList.remove("show");
  panel.innerHTML = "";
}
