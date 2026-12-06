import * as THREE from "three";

/**
 * 全景查看器:单一球体,切换贴图实现多场景;DOM 热点每帧投影到屏幕。
 */
export class PanoView {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1100);
    this.camera.position.set(0, 0, 0.01);

    // 反转球体法线,纹理显示在内侧
    const geo = new THREE.SphereGeometry(500, 64, 40);
    geo.scale(-1, 1, 1);
    this.material = new THREE.MeshBasicMaterial({ color: 0x111111 });
    this.sphere = new THREE.Mesh(geo, this.material);
    this.scene.add(this.sphere);

    this.lon = 0;
    this.lat = 0;
    this.fov = 75;
    this.dragging = false;
    this._px = 0; this._py = 0;
    this._slon = 0; this._slat = 0;
    this._textureCache = new Map();
    this._hotspots = [];
    this._debug = new URLSearchParams(location.search).has("debug");
    this._debugMarkers = [];

    this._onDown = (e) => {
      this.dragging = true;
      this._px = e.clientX; this._py = e.clientY;
      this._slon = this.lon; this._slat = this.lat;
      this.container.classList.add("dragging");
      this.container.setPointerCapture(e.pointerId);
    };
    this._onMove = (e) => {
      if (this._debug) this._updateDebug(e);
      if (!this.dragging) return;
      this.lon = this._slon + (this._px - e.clientX) * 0.22;
      this.lat = this._slat + (e.clientY - this._py) * 0.22;
      this.lat = Math.max(-85, Math.min(85, this.lat));
    };
    this._onUp = (e) => {
      if (!this.dragging) return;
      this.dragging = false;
      this.container.classList.remove("dragging");
      if (this._debug && Math.hypot(e.clientX - this._px, e.clientY - this._py) < 5) {
        this._debugDrop(e);
      }
    };
    this._onWheel = (e) => {
      e.preventDefault();
      this.fov = Math.max(30, Math.min(100, this.fov + e.deltaY * 0.05));
    };
  }

  attach() {
    this.container.addEventListener("pointerdown", this._onDown);
    this.container.addEventListener("pointermove", this._onMove);
    this.container.addEventListener("pointerup", this._onUp);
    this.container.addEventListener("wheel", this._onWheel, { passive: false });
  }

  detach() {
    this.container.removeEventListener("pointerdown", this._onDown);
    this.container.removeEventListener("pointermove", this._onMove);
    this.container.removeEventListener("pointerup", this._onUp);
    this.container.removeEventListener("wheel", this._onWheel);
    this.dragging = false;
    this.container.classList.remove("dragging");
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** 切换场景:贴图 + 初始视角 + 热点 */
  async setScene(def, hotspotLayer) {
    const tex = await this._loadTexture(def.texture);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.material.map && this.material.map !== tex) this.material.map.dispose();
    this.material.map = tex;
    this.material.color.set(0xffffff);
    this.material.needsUpdate = true;
    this.lon = def.initial?.lon ?? 0;
    this.lat = def.initial?.lat ?? 0;
    this.fov = 75;
    this._buildHotspots(def.hotspots ?? [], hotspotLayer);
  }

  _loadTexture(url) {
    if (!this._textureCache.has(url)) {
      this._textureCache.set(url, new THREE.TextureLoader().loadAsync(url));
    }
    return this._textureCache.get(url);
  }

  _buildHotspots(list, layer) {
    this._hotspots.forEach(h => h.el.remove());
    this._hotspots = [];
    list.forEach(def => {
      const el = document.createElement("div");
      el.className = "hotspot" + (def.big ? " big" : "");
      el.innerHTML = `<div class="ring"></div><div class="label">${def.label}</div>`;
      el.addEventListener("click", () => def.action?.());
      layer.appendChild(el);
      const world = this._lonLatToVec3(def.lon, def.lat).multiplyScalar(480);
      this._hotspots.push({ def, el, world });
    });
  }

  addDebugMarker(lon, lat) {
    const el = document.createElement("div");
    el.className = "hotspot";
    el.innerHTML = `<div class="ring" style="background:rgba(255,80,80,.4);border-color:#ff6a6a"></div><div class="label">NEW ${lon.toFixed(0)},${lat.toFixed(0)}</div>`;
    document.getElementById("hotspot-layer").appendChild(el);
    const world = this._lonLatToVec3(lon, lat).multiplyScalar(480);
    this._debugMarkers.push({ el, world });
  }

  _lonLatToVec3(lonDeg, latDeg) {
    const phi = THREE.MathUtils.degToRad(90 - latDeg);
    const theta = THREE.MathUtils.degToRad(lonDeg);
    return new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    );
  }

  /** 由屏幕坐标反推球面 lon/lat(调试用) */
  _screenToLonLat(x, y) {
    const rect = this.container.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((x - rect.left) / rect.width) * 2 - 1,
      -((y - rect.top) / rect.height) * 2 + 1,
    );
    this._ray ||= new THREE.Raycaster();
    this._ray.setFromCamera(ndc, this.camera);
    const hit = this._ray.intersectObject(this.sphere)[0];
    if (!hit) return null;
    const p = hit.point.clone().normalize();
    const lat = 90 - THREE.MathUtils.radToDeg(Math.acos(p.y));
    let lon = THREE.MathUtils.radToDeg(Math.atan2(p.z, p.x));
    if (lon > 180) lon -= 360;
    return { lon, lat };
  }

  _updateDebug(e) {
    const d = document.getElementById("debug");
    const ll = this._screenToLonLat(e.clientX, e.clientY);
    d.textContent = ll
      ? `lon ${ll.lon.toFixed(1)}°  lat ${ll.lat.toFixed(1)}°   (点击放置标记)`
      : "指向球外";
    d.classList.add("show");
  }

  _debugDrop(e) {
    const ll = this._screenToLonLat(e.clientX, e.clientY);
    if (ll) {
      console.log(`HOTSPOT lon=${ll.lon.toFixed(1)} lat=${ll.lat.toFixed(1)}`);
      this.addDebugMarker(ll.lon, ll.lat);
    }
  }

  update() {
    const phi = THREE.MathUtils.degToRad(90 - this.lat);
    const theta = THREE.MathUtils.degToRad(this.lon);
    const target = new THREE.Vector3(
      Math.sin(phi) * Math.cos(theta),
      Math.cos(phi),
      Math.sin(phi) * Math.sin(theta),
    );
    this.camera.fov = this.fov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(target);

    // 热点投影
    const rect = this.container.getBoundingClientRect();
    const camDir = new THREE.Vector3();
    this.camera.getWorldDirection(camDir);
    for (const h of [...this._hotspots, ...this._debugMarkers]) {
      const p = h.world.clone().project(this.camera);
      const visible = p.z < 1 && h.world.clone().normalize().dot(camDir) > 0.12;
      h.el.classList.toggle("hidden", !visible);
      if (visible) {
        h.el.style.left = `${(p.x * 0.5 + 0.5) * rect.width}px`;
        h.el.style.top = `${(-p.y * 0.5 + 0.5) * rect.height}px`;
      }
    }
  }

  render(renderer) {
    renderer.render(this.scene, this.camera);
  }
}
