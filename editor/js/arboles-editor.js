(() => {
  const $ = (id) => document.getElementById(id);
  const species = $("species"), preview = $("preview"), ctx = preview.getContext("2d");
  const controls = ["height", "crown", "branches", "spread", "leaves"];
  const originals = JSON.parse(JSON.stringify(Arboles.ESPECIES));
  const labels = {
    fresno: "Fresno", platano: "Plátano", paraiso: "Paraíso", jacaranda: "Jacarandá",
    tipa: "Tipa", otono: "Otoño", tilo: "Tilo", crespon: "Crespón", ficus: "Ficus"
  };
  const names = Object.keys(Arboles.ESPECIES);
  for (const name of names) {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = labels[name] || name;
    species.append(option);
  }
  // la luz de la vista de WeedJS: cada perilla y cómo se escribe en ArbolPreviewScene.luz (arboles-escena.js) y en pantalla
  const lightControls = {
    lightAngle: { key: "angulo", unit: "°" },
    lightDistance: { key: "distancia", unit: " px" },
    lightHeight: { key: "altura", unit: " px" },
    lightRadius: { key: "alcance", unit: " px" },
    lightBrightness: { key: "brillo", unit: "×" }
  };
  const sceneUrl = new URL("js/arboles-escena.js", location.href).href;
  let heightMap, normalMap, timer, weedTimer, weedQueue = Promise.resolve(), weedRequest = 0, weed, engine, previewScene, currentUrls = [];
  let treeFoot = { x: 0.5, y: 1 };
  /** La altura real de la punta del árbol (px de altura, como LightEmitter.elevation): la de pantalla sobre el coseno de la cámara. */
  let treeTop = 300;

  /** La luz como la dejan las perillas, en las unidades de la escena. */
  function readLight() {
    const light = { color: parseInt($("lightColor").value.slice(1), 16), sombras: $("lightShadows").checked ? 1 : 0 };
    for (const id in lightControls) light[lightControls[id].key] = +$(id).value;
    return light;
  }
  function showLightValues() {
    for (const id in lightControls) $(id + "Value").textContent = `${$(id).value}${lightControls[id].unit}`;
  }
  /** Una perilla de la luz cambió: va a la entidad con LightEmitter de la escena que ya está andando, sin cargar nada de nuevo. */
  function changeLight() {
    showLightValues();
    warnLowLight();
    if (previewScene) Object.assign(previewScene.luz, readLight());
  }
  /** Una luz más baja que la punta del árbol no puede tirar al piso la sombra de lo que está más arriba que ella, y lo que está cerca de su
   * altura cae lejísimos: la sombra de la copa se estira en rayas hasta perderse. Se avisa. */
  function warnLowLight() {
    const light = +$("lightHeight").value, top = Math.round(treeTop), low = light <= top * 1.05;
    $("lightWarning").hidden = !low;
    if (low) $("lightWarning").textContent = `La luz (${light} px) está más baja que la punta del árbol (${top} px): la sombra de la copa se estira en rayas hasta perderse. Subila por encima de ${Math.ceil(top * 1.3 / 10) * 10} px.`;
  }
  /** La altura de la luz llega hasta tres veces la del árbol (un árbol estirado necesita una luz más alta). */
  function fitLightHeightRange() {
    $("lightHeight").max = Math.max(1500, Math.ceil((treeTop * 3) / 100) * 100);
    changeLight();
  }

  function resetControls() {
    for (const id of controls) $(id).value = 1;
    $("branches").value = Math.round((originals[species.value].ramas[0] + originals[species.value].ramas[1]) / 2);
    $("whitewash").checked = false;
  }

  function render() {
    const name = species.value, base = originals[name], config = Arboles.ESPECIES[name];
    const heightScale = +$("height").value, crownScale = +$("crown").value, branchCount = +$("branches").value;
    config.alto = base.alto.map((value) => value * heightScale);
    config.copa = base.copa * crownScale;
    config.ramas = [branchCount, branchCount];
    config.abre = base.abre * +$("spread").value;
    config.hoja = base.hoja * +$("leaves").value;
    for (const id of controls) $(id + "Value").textContent = id === "branches" ? branchCount : `${$(id).value}×`;
    Arboles.clear();
    const type = name + "_" + $("variant").value + ($("whitewash").checked ? "_c" : "");
    const tree = Arboles.render(type);
    treeFoot = { x: tree.ox / tree.w, y: tree.oy / tree.h };
    treeTop = (tree.h * treeFoot.y) / R3.CZ;
    fitLightHeightRange();
    preview.width = tree.canvas.width; preview.height = tree.canvas.height;
    ctx.clearRect(0, 0, preview.width, preview.height);
    ctx.drawImage(tree.canvas, 0, 0);
    const maps = Arboles.renderMapas(type, tree);
    heightMap = maps.alto;
    normalMap = maps.normal;
    $("status").textContent = `${labels[name] || name}: ${preview.width} × ${preview.height} px`;
    scheduleWeedPreview();
  }

  function scheduleRender() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      $("weedStatus").textContent = "Generando el árbol…";
      // un cuadro de por medio, para que se vea el aviso antes de que la página quede ocupada con los mapas (lo más pesado)
      requestAnimationFrame(() => setTimeout(render, 0));
    }, 150);
  }

  function download(canvas, suffix) {
    canvas.toBlob((blob) => {
      if (!blob) { $("status").textContent = "No se pudo generar el PNG."; return; }
      const url = URL.createObjectURL(blob), link = document.createElement("a");
      link.href = url;
      link.download = `${species.value}_${$("variant").value}${$("whitewash").checked ? "_cal" : ""}${suffix}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  }

  function blobUrl(blob) { return URL.createObjectURL(blob); }
  function canvasBlob(canvas) {
    return new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("No se pudo preparar una imagen para WeedJS.")), "image/png"));
  }
  async function ensureWeed() {
    if (engine) return;
    if (!window.crossOriginIsolated || typeof SharedArrayBuffer === "undefined") {
      throw new Error("WeedJS requiere aislamiento de origen para usar SharedArrayBuffer.");
    }
    $("weedStatus").textContent = "Iniciando WeedJS…";
    weed = (await import("../../vista/weed/weed.prod.bundle.esm.min.js")).default;
    previewScene = (await import(sceneUrl)).ArbolPreviewScene;
    Object.assign(previewScene.luz, readLight());
    engine = new weed.GameEngine({ autoResize: true, injectStyles: false });
    mountWeedCanvas();
  }

  function mountWeedCanvas() {
    const canvas = engine.canvas, stage = $("weedPreview");
    if (canvas.parentElement !== stage) stage.append(canvas);
  }

  // Cambiar el árbol carga la escena de nuevo (WeedJS lee las imágenes sólo al armarla), y mientras tanto el lienzo queda en blanco:
  // se deja encima una copia del último cuadro, que se desvanece cuando el cuadro nuevo ya se dibujó.
  function freezeView() {
    if (!engine || !engine.canvas.isConnected) return null;
    try {
      const source = engine.canvas, copy = document.createElement("canvas");
      copy.width = source.width; copy.height = source.height;
      copy.getContext("2d").drawImage(source, 0, 0);
      copy.className = "frozen";
      $("weedPreview").append(copy);
      return copy;
    } catch (error) { return null; }
  }
  async function thawView(copy) {
    if (!copy) return;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    await new Promise((resolve) => setTimeout(resolve, 250));
    copy.style.opacity = "0";
    setTimeout(() => copy.remove(), 300);
  }

  function weedSceneConfig() {
    return {
      worldWidth: 4096, worldHeight: 4096, seed: 1, // el mismo MUNDO que arboles-escena.js
      physics: { enabled: false }, logic: { numberOfLogicWorkers: 1 },
      decoration: { maxDecorations: 8, maxAttachedDecorationsPerEntity: 4 },
      renderer: { backend: "webgl", ySort: true, atlasScaleMode: "nearest" },
      camera: { floorScaleY: R3.SYN, heightScaleY: R3.CZ },
      // el piso blanco, debajo de la luz, para que la sombra del árbol se vea sobre él
      layers: { piso: { zIndex: 0.5, ySorting: false, maxItems: 4 } },
      // sin sol: la única luz es la entidad con LightEmitter; la luz de fondo deja ver el piso (y la sombra) fuera de su alcance
      lighting: {
        enabled: true, lightGlow: "sprite", baseAmbient: 0.3, maxLights: 4, maxVolumes: 4,
        shadowsEnabled: true, selfShadow: true,
        resolution: 1, shadowResolution: 1,
        sun: { enabled: false }
      }
    };
  }

  async function refreshWeedPreview(request) {
    await ensureWeed();
    const colorBlob = await canvasBlob(preview), heightBlob = await canvasBlob(heightMap), normalBlob = await canvasBlob(normalMap);
    const w = preview.width, h = preview.height, frames = {
      taller: {
        frame: { x: 0, y: 0, w, h }, rotated: false, trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h }
      }
    };
    const created = [
      blobUrl(colorBlob),
      blobUrl(heightBlob),
      blobUrl(normalBlob),
      blobUrl(new Blob([JSON.stringify({ frames, animations: { taller: ["taller"] }, meta: { image: "arboles.png", size: { w, h }, scale: 1 } })], { type: "application/json" }))
    ];
    if (request !== weedRequest) { created.forEach((url) => URL.revokeObjectURL(url)); return; }
    previewScene.config = weedSceneConfig();
    previewScene.assets = { spritesheets: { arboles: {
      json: created[3], png: created[0], heightMap: created[1], normalMap: created[2]
    } } };
    // el pie del árbol en su dibujo y lo que mide en pantalla, para pararlo en el piso y encuadrarlo
    previewScene.arbol = { anclaX: treeFoot.x, anclaY: treeFoot.y, ancho: w, alto: h, alturaReal: treeTop, escalaPiso: R3.SYN };
    Object.assign(previewScene.luz, readLight());
    $("weedStatus").textContent = "Cargando el árbol en WeedJS…";
    const frozen = freezeView();
    let loaded = false;
    try {
      loaded = await engine.loadScene(previewScene, { scriptUrl: sceneUrl });
      mountWeedCanvas();
    } finally {
      if (loaded) thawView(frozen); else if (frozen) frozen.remove();
    }
    if (!loaded) throw new Error("WeedJS no pudo cambiar a la vista del árbol.");
    currentUrls.forEach((url) => URL.revokeObjectURL(url));
    currentUrls = created;
    $("weedMessage").hidden = true;
    $("weedStatus").textContent = "WeedJS · la luz se cambia en vivo; el árbol, al editarlo, vuelve a cargar la escena.";
  }

  function scheduleWeedPreview() {
    const request = ++weedRequest;
    clearTimeout(weedTimer);
    weedTimer = setTimeout(() => {
      weedQueue = weedQueue.then(() => refreshWeedPreview(request)).catch((error) => {
        const isolated = window.crossOriginIsolated && typeof SharedArrayBuffer !== "undefined";
        const detail = error instanceof Error ? error.message : String(error);
        const message = isolated
          ? `No se pudo iniciar WeedJS: ${detail}`
          : "WeedJS necesita SharedArrayBuffer. Reiniciá Live Server para aplicar los encabezados de .vscode/settings.json, o ejecutá node herramientas/servir.js 8000 y abrí http://localhost:8000/editor/arboles.html.";
        $("weedStatus").textContent = message;
        $("weedMessage").textContent = message;
        $("weedMessage").hidden = false;
      });
    }, 100);
  }

  species.addEventListener("change", () => { resetControls(); render(); });
  $("variant").addEventListener("change", render);
  for (const id of controls) $(id).addEventListener("input", scheduleRender);
  $("whitewash").addEventListener("change", render);
  // la luz: ninguna de sus perillas vuelve a cargar la escena (sólo el dibujo del árbol lo hace)
  for (const id of [...Object.keys(lightControls), "lightColor", "lightShadows"]) $(id).addEventListener("input", changeLight);
  showLightValues();
  $("reset").addEventListener("click", () => { resetControls(); render(); });
  $("saveColor").addEventListener("click", () => download(preview, ""));
  $("saveHeight").addEventListener("click", () => download(heightMap, "_height"));
  $("saveNormal").addEventListener("click", () => download(normalMap, "_normal"));
  window.addEventListener("pagehide", () => {
    clearTimeout(weedTimer);
    if (engine) engine.destroy();
    currentUrls.forEach((url) => URL.revokeObjectURL(url));
  }, { once: true });
  render();
})();
