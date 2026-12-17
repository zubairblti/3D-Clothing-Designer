
(() => {
  const { THREE, OrbitControls, GLTFLoader } = window.MGOISThree || {};
  const root = document.querySelector(".mgois-designer");

  if (!root || !THREE) return;

  const cfg = MGOISDesigner.config;
  const fields = root.querySelector(".mgois-fields");
  const toolButtons = [...root.querySelectorAll("[data-tool]")];
  const toolTitle = root.querySelector(".mgois-tool-title");
  const templatePanel = root.querySelector(".mgois-templates");
  const swatches = root.querySelector(".mgois-swatches");
  const colourPiece = root.querySelector(".mgois-colour-piece");
  let activeTool = "outfit";
  const stage = root.querySelector(".mgois-stage");
  const status = root.querySelector(".mgois-status");
  const models = MGOISDesigner.models;
  const defaults = MGOISDesigner.defaults || {};

  const state = {
    outfit: defaults.outfit || "two-piece",
    piece: defaults.piece || "qamees",

    pieces: {
      qamees: {
        fabric: defaults.fabric || "lawn",
        colour: defaults.colour || "ivory",
        sleeveColour: "ivory",
        sleeveColourMode: "same",
        neckline: "round",
        sleeve: "half",
        sleeveFinish: "cuff",
        embroidery: "plain",
      },

      shalwar: {
        fabric: "cotton",
        colour: "ivory",
        bottomType: "Classic Shalwar",
        bottomPocket: "without",
      },

      dupatta: {
        fabric: "net",
        colour: "ivory",
        embroidery: "plain",
      },
    },
  };

  const savedPreview = MGOISDesigner.savedPreview;
  if (savedPreview) {
    state.outfit = savedPreview.outfit;
    for (const [piece, garment] of Object.entries(savedPreview.garments)) {
      Object.assign(state.pieces[piece], garment);
    }
  }

  root.getMgoisDesign = () => Object.fromEntries(
    Object.entries(state.pieces).map(([piece, garment]) => [piece, { ...garment }])
  );
  root.captureMgoisPreview = () => {
    if (!renderer || !fitState || !root.dataset.modelVariant) return '';
    if (savedPreview && state.pieces.shalwar.bottomType !== 'Classic Shalwar' && !bottomRoot) return '';
    const box = bounds();
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const width = 1024;
    const height = 1280;
    const halfHeight = Math.max(size.y, size.x * height / width) * 0.57;
    const halfWidth = halfHeight * width / height;
    const snapshot = new THREE.OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, 0.01, 20);
    snapshot.position.copy(center).add(new THREE.Vector3(0.30, 0.10, 4));
    snapshot.lookAt(center);
    const image = document.createElement('canvas');
    image.width = width;
    image.height = height;
    const originalSize = renderer.getSize(new THREE.Vector2());
    const pixelRatio = renderer.getPixelRatio();
    try {
      renderer.setPixelRatio(1);
      renderer.setSize(width, height, false);
      renderer.render(scene, snapshot);
      image.getContext('2d').drawImage(renderer.domElement, 0, 0, width, height);
      return image.toDataURL('image/jpeg', 0.94);
    } finally {
      renderer.setPixelRatio(pixelRatio);
      renderer.setSize(originalSize.x, originalSize.y, false);
      renderer.render(scene, camera);
    }
  };

  let scene,
    camera,
    renderer,
    controls,
    garments = new THREE.Group(),
    fitState = null,
    modelRequest = 0,
    bottomRequest = 0,
    bottomRoot = null,
    classicBottomMeshes = [];

  const bottomCache = new Map();
  const bottomPending = new Map();

  const bottomModels = {
    Patiala: "bottom-patiala.glb",
    "Straight pajama": "bottom-straight-pajama.glb",
    Churidar: "bottom-churidar.glb",
    "Straight trouser": "bottom-straight-trouser.glb",
    "Wide-leg trouser": "bottom-wide-leg-trouser.glb",
  };

  const pieces = {
    qamees: "Qamees",
    shalwar: "Shalwar / Bottom",
    dupatta: "Dupatta",
  };

  const embroideryTemplates = {
    qamees: [
      { name: "Gulab Gala", motif: "flower", thread: "#f3c3cb", base: "#773750" },
      { name: "Resham Paisley", motif: "paisley", thread: "#ffe1a3", base: "#2c594b" },
      { name: "Neel Kamal", motif: "lotus", thread: "#387caa", base: "#f4e4d5" },
      { name: "Sheesha Gala", motif: "diamond", thread: "#f6dc96", base: "#352750" },
    ],
    dupatta: [
      { name: "Chambeli Border", motif: "flower", thread: "#fff0cb", base: "#384765" },
      { name: "Zari Diamond", motif: "diamond", thread: "#f6cc72", base: "#633c57" },
      { name: "Mehndi Bel", motif: "paisley", thread: "#ffdf9a", base: "#455735" },
      { name: "Kamal Kinari", motif: "lotus", thread: "#ffc5d3", base: "#6b3146" },
    ],
  };
  const embroideryAssets = new Map();
  const dupattaStitching = new WeakMap();
  const embroideryShaders = new WeakMap();
  const mannequinArms = new WeakMap();
  const sleevelessBodices = new WeakMap();
  const galaFinishes = { patti: 1, "open-patti": 2, square: 3, sweetheart: 4 };
  const cuffFinishes = { plain: 1, cuff: 2 };
  const qameesPlacements = { gala: "Gala / neckline", daman: "Daman / hem", sleeves: "Bazoo / sleeves" };

  function drawSprig(ctx, x, y, angle, scale, template) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.strokeStyle = template.thread;
    ctx.fillStyle = template.thread;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.bezierCurveTo(-19, 29, 13, 9, 0, -14);
    ctx.stroke();
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.ellipse(side * 9, 12 + i * 11, 11, 3.5, side * -0.65, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (template.motif === "paisley") {
      ctx.beginPath();
      ctx.moveTo(11, -41);
      ctx.bezierCurveTo(-24, -37, -24, -7, -5, -4);
      ctx.bezierCurveTo(12, 1, 17, -19, 4, -24);
      ctx.quadraticCurveTo(-2, -33, 11, -41);
      ctx.stroke();
    } else if (template.motif === "lotus") {
      for (const angle of [-0.85, -0.42, 0, 0.42, 0.85]) {
        ctx.beginPath();
        ctx.ellipse(Math.sin(angle) * 14, -21, 4.5, 15, angle, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const petals = template.motif === "diamond" ? 4 : 8;
      for (let i = 0; i < petals; i++) {
        const a = i * 2 * Math.PI / petals;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * 13, -16 + Math.sin(a) * 13, 9, 4, a, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.beginPath();
    ctx.arc(0, -16, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function placementTexture(template) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext("2d");
    ctx.strokeStyle = template.thread;
    ctx.lineWidth = 3;
    for (const offset of [0, 11, 19]) {
      ctx.beginPath();
      ctx.moveTo(126 - offset, 18);
      ctx.bezierCurveTo(126 - offset, 103, 192, 122 + offset, 256, 154 + offset);
      ctx.bezierCurveTo(320, 122 + offset, 386 + offset, 103, 386 + offset, 18);
      ctx.stroke();
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        drawSprig(ctx, 256 + side * (52 + i * 25), 124 - i * 19, side * (0.72 + i * 0.12), 0.72, template);
      }
    }
    drawSprig(ctx, 256, 190, Math.PI, 1.16, template);
    for (let x = 36; x < 512; x += 62) {
      drawSprig(ctx, x, 340, x % 4 ? 0.65 : -0.65, 0.84, template);
      drawSprig(ctx, x, 467, x % 4 ? 0.6 : -0.6, 0.8, template);
    }
    for (const y of [386, 394, 502, 510]) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  function embroideryAsset(template) {
    if (embroideryAssets.has(template)) return embroideryAssets.get(template);

    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d");
    ctx.translate(64, 64);
    ctx.strokeStyle = template.thread;
    ctx.fillStyle = template.thread;
    ctx.lineWidth = 3;
    ctx.setLineDash([4, 2]);
    ctx.beginPath();

    if (template.motif === "flower") {
      for (let petal = 0; petal < 6; petal++) {
        const angle = petal * Math.PI / 3;
        ctx.moveTo(Math.cos(angle) * 41, Math.sin(angle) * 41);
        ctx.ellipse(Math.cos(angle) * 22, Math.sin(angle) * 22, 19, 8, angle, 0, Math.PI * 2);
      }
    } else if (template.motif === "paisley") {
      ctx.moveTo(30, -38);
      ctx.bezierCurveTo(-17, -48, -45, -12, -39, 19);
      ctx.bezierCurveTo(-32, 51, 18, 51, 25, 19);
      ctx.bezierCurveTo(34, -11, 4, -15, 30, -38);
      ctx.closePath();
    } else if (template.motif === "lotus") {
      drawSprig(ctx, 0, 4, 0, 0.92, template);
    } else {
      ctx.moveTo(0, -43);
      ctx.lineTo(39, 0);
      ctx.lineTo(0, 43);
      ctx.lineTo(-39, 0);
      ctx.closePath();
    }

    ctx.stroke();
    ctx.beginPath();
    ctx.arc(template.motif === "paisley" ? -10 : 0, template.motif === "paisley" ? 14 : 0, 6, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false;
    const stitched = placementTexture(template);
    let thumbnail;
    if (embroideryTemplates.dupatta.includes(template)) {
      const card = document.createElement("canvas");
      card.width = card.height = 128;
      const background = card.getContext("2d");
      background.fillStyle = template.base;
      background.fillRect(0, 0, 128, 128);
      background.drawImage(canvas, 0, 0);
      thumbnail = card.toDataURL();
    } else {
      thumbnail = garmentThumbnail(template, stitched.image);
    }
    const asset = { texture, stitched, thumbnail };
    embroideryAssets.set(template, asset);
    return asset;
  }

  function garmentThumbnail(template, artwork) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = template.base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(artwork, 65, 0, 382, 270, 0, 8, 256, 198);
    ctx.drawImage(artwork, 0, 295, 512, 106, 0, 206, 256, 43);
    return canvas.toDataURL();
  }

  function current() {
    return state.pieces[state.piece];
  }

  function fieldsFor() {
    const pieceItems = Object.fromEntries(
      Object.entries(pieces).filter(
        ([key]) =>
          state.outfit === "three-piece" || key !== "dupatta"
      )
    );

    const d = [
      {
        key: "outfit",
        label: "Outfit",
        items: cfg.outfits,
      },
      {
        key: "piece",
        label: "Garment Piece",
        items: pieceItems,
      },
    ];

    if (state.piece === "qamees") {
      d.push(
        {
          key: "fabric",
          label: "Fabric",
          items: cfg.fabrics,
        },
        {
          key: "colour",
          label: "Colour",
          items: Object.fromEntries(
            Object.entries(cfg.colours).map(([key, value]) => [
              key,
              value.label,
            ])
          ),
        },
        {
          key: "neckline",
          label: "Front gala",
          items: cfg.necklines,
        },
        {
          key: "sleeve",
          label: "Sleeve Length",
          items: {
            sleeveless: "Sleeveless",
            quarter: "Quarter",
            half: "Half",
            "three-quarter": "Three-quarter",
            full: "Full",
          },
        },
        {
          key: "sleeveFinish",
          label: "Sleeve finish",
          items: {
            cuff: "Button Kaff",
            plain: "Plain Kaff",
            open: "Open sleeves",
          },
        },
        {
          key: "embroidery",
          label: "Embroidery",
          items: {
            off: "Off",
            on: "On",
          },
        }
      );
    }

    if (state.piece === "shalwar") {
      d.push(
        {
          key: "bottomType",
          label: "Bottom type",
          items: {
            "Classic Shalwar": "Classic Shalwar",
            Patiala: "Patiala",
            "Straight pajama": "Straight pajama",
            Churidar: "Churidar",
            "Straight trouser": "Straight trouser",
            "Wide-leg trouser": "Wide-leg trouser",
          },
        },
        {
          key: "bottomPocket",
          label: "Shalwar pocket",
          items: { without: "Without pocket", with: "With pocket" },
        },
        {
          key: "fabric",
          label: "Fabric",
          items: cfg.fabrics,
        },
        {
          key: "colour",
          label: "Colour",
          items: Object.fromEntries(
            Object.entries(cfg.colours).map(([key, value]) => [
              key,
              value.label,
            ])
          ),
        }
      );
    }

    if (state.piece === "dupatta") {
      d.push(
        {
          key: "fabric",
          label: "Fabric",
          items: cfg.fabrics,
        },
        {
          key: "colour",
          label: "Colour",
          items: Object.fromEntries(
            Object.entries(cfg.colours).map(([key, value]) => [
              key,
              value.label,
            ])
          ),
        },
        {
          key: "dupattaSize",
          label: "Size",
          items: {
            standard: "Standard",
            custom: "Custom",
          },
        },
        {
          key: "embroidery",
          label: "Embroidery",
          items: { off: "Off", on: "On" },
        }
      );
    }

    return d;
  }

  function showTool(tool) {
    activeTool = tool;
    templatePanel.hidden = tool !== "templates";
    root.querySelector(".mgois-colours").hidden = tool !== "fabric";
    root.querySelector(".mgois-style-details").hidden = tool !== "style";
    toolButtons.forEach((button) => {
      const active = button.dataset.tool === tool;
      button.setAttribute("aria-pressed", active);
      if (active) toolTitle.textContent = button.textContent.trim();
    });
    fields.querySelectorAll(".mgois-field").forEach((field) => {
      field.hidden = field.dataset.toolGroup !== tool ||
        (field.dataset.field === "sleeveFinish" && state.pieces.qamees.sleeve === "sleeveless");
    });
  }

  toolButtons.forEach((button) => {
    button.addEventListener("click", () => showTool(button.dataset.tool));
  });

  function renderTemplates() {
    templatePanel.replaceChildren();
    const templates = embroideryTemplates[state.piece];
    const description = document.createElement("p");
    if (!templates) {
      description.textContent = "Select Qamees or Dupatta in Outfit to see embroidery templates.";
      templatePanel.append(description);
      return;
    }

    const select = fields.querySelector('[aria-label="Embroidery"]');
    const enabled = select.value === "on";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "mgois-embroidery-toggle";
    toggle.setAttribute("aria-pressed", enabled);
    toggle.textContent = enabled ? "Embroidery on" : "Embroidery off";
    toggle.addEventListener("click", () => {
      select.value = enabled ? "off" : "on";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      templatePanel.querySelector(".mgois-embroidery-toggle").focus();
    });
    description.textContent = enabled
      ? (state.piece === "qamees" ? "Choose a design and where to stitch it." : "Choose a design for the dupatta border.")
      : "Turn on embroidery to choose a template.";
    templatePanel.append(toggle, description);
    if (!enabled) return;

    const garment = current();
    function updatePreview() {
      applyVisibility();
      root.dispatchEvent(new Event("mgois:embroidery-template"));
    }
    if (state.piece === "qamees") {
      garment.placements ??= { gala: true, daman: false, sleeves: false };
      const placement = document.createElement("fieldset");
      placement.className = "mgois-placement";
      const legend = document.createElement("legend");
      legend.textContent = "Embroidery placement";
      placement.append(legend);
      const inputs = [];
      Object.entries(qameesPlacements).forEach(([key, name]) => {
        const label = document.createElement("label");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = garment.placements[key];
        input.disabled = key === "sleeves" && garment.sleeve === "sleeveless";
        input.addEventListener("change", () => {
          garment.placements[key] = input.checked;
          updatePlacementControls();
          updatePreview();
        });
        inputs.push({ key, input });
        label.append(input, name);
        placement.append(label);
      });
      function updatePlacementControls() {
        const active = inputs.filter(({ key, input }) =>
          input.checked && !(key === "sleeves" && garment.sleeve === "sleeveless")
        );
        inputs.forEach(({ key, input }) => {
          input.disabled = (key === "sleeves" && garment.sleeve === "sleeveless") ||
            (active.length === 1 && active[0].input === input);
        });
      }
      if (garment.sleeve === "sleeveless" && !garment.placements.gala && !garment.placements.daman) {
        garment.placements.gala = true;
        inputs[0].input.checked = true;
      }
      updatePlacementControls();
      templatePanel.append(placement);
    }

    const grid = document.createElement("div");
    grid.className = "mgois-template-grid";
    function choose(index) {
      current().embroideryTemplate = index;
      [...grid.children].forEach((button, position) => {
        button.setAttribute("aria-pressed", position === index);
      });
      updatePreview();
      status.textContent = templates[index].name + " applied to " + pieces[state.piece] + ".";
    }
    templates.forEach((template, index) => {
      const button = document.createElement("button");
      const image = document.createElement("img");
      button.type = "button";
      button.setAttribute("aria-pressed", current().embroideryTemplate === index);
      image.src = embroideryAsset(template).thumbnail;
      image.alt = "";
      image.width = image.height = 128;
      button.append(image, template.name);
      button.addEventListener("click", () => choose(index));
      grid.append(button);
    });
    templatePanel.append(grid);
  }

  function sleeveEndCentres(geometry) {
    const position = geometry.getAttribute("position");
    const uv = geometry.getAttribute("uv");
    const ends = [new THREE.Vector3(), new THREE.Vector3()];
    const samples = [0, 0];
    const point = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      if (uv.getY(i) > 0.001) continue;
      point.fromBufferAttribute(position, i);
      const side = point.x < 0 ? 0 : 1;
      ends[side].add(point);
      samples[side]++;
    }
    return ends.map((end, i) => end.divideScalar(samples[i] || 1));
  }

  function applyQameesStitching(object, material, sleeve) {
    const garment = state.pieces.qamees;
    const template = garment.embroidery !== "plain" && embroideryTemplates.qamees[garment.embroideryTemplate];
    const galaFinish = !sleeve ? galaFinishes[garment.neckline] || 0 : 0;
    const cuffFinish = sleeve && garment.sleeve !== "sleeveless" ? cuffFinishes[garment.sleeveFinish] || 0 : 0;
    if (!template && !galaFinish && !cuffFinish && !embroideryShaders.has(material)) return;
    if (!embroideryShaders.has(material)) {
      object.geometry.computeBoundingBox();
      const bottom = object.geometry.boundingBox.min.y;
      const uniforms = {
        stitchMap: { value: null },
        stitchMotif: { value: null },
        stitchPlacement: { value: new THREE.Vector3() },
        stitchBottom: { value: bottom },
        stitchVNeck: { value: 0 },
        garmentFinish: { value: new THREE.Vector2() },
        cuffCentres: { value: sleeve ? sleeveEndCentres(object.geometry) : [new THREE.Vector3(), new THREE.Vector3()] },
        insetSkin: { value: new THREE.Color(0xb98772) },
      };
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>
            varying vec3 stitchPosition;
            varying vec2 finishUv;
            uniform vec2 garmentFinish;
            uniform vec3 cuffCentres[2];`)
          .replace("#include <begin_vertex>", `#include <begin_vertex>
            stitchPosition = position;
            finishUv = uv;
            if (garmentFinish.y > 0.5 && dot(cuffCentres[0], cuffCentres[0]) > 0.0
                && dot(cuffCentres[1], cuffCentres[1]) > 0.0) {
              vec3 centre = position.x < 0.0 ? cuffCentres[0] : cuffCentres[1];
              float gather = (1.0 - smoothstep(0.15, 0.29, uv.y)) * 0.17;
              transformed = mix(transformed, centre, gather);
            }`);
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>
            varying vec3 stitchPosition;
            uniform sampler2D stitchMap;
            uniform sampler2D stitchMotif;
            uniform vec3 stitchPlacement;
            uniform float stitchBottom;
            uniform float stitchVNeck;
            uniform vec2 garmentFinish;
            varying vec2 finishUv;
            uniform vec3 insetSkin;`)
          .replace("#include <map_fragment>", `#include <map_fragment>
            vec3 p = stitchPosition;
            vec2 pattern = vec2(-1.0);
            float necklineDepth = stitchVNeck * max(0.0, 1.0 - abs(p.x) / 0.10);
            float galaY = p.y + necklineDepth;
            if (stitchPlacement.x > 0.5 && garmentFinish.x == 0.0 && p.z > 0.025 && abs(p.x) < 0.125
                && galaY > 1.37 && galaY < 1.552) {
              pattern = vec2(p.x / 0.25 + 0.5, 1.0 - (1.552 - galaY) / 0.182 * 0.53);
            }
            if (stitchPlacement.y > 0.5 && p.y < stitchBottom + 0.13) {
              pattern = vec2(fract(p.x / 0.60 + 0.5), 0.42 - (stitchBottom + 0.13 - p.y) / 0.13 * 0.19);
            }
            if (pattern.x >= 0.0 && pattern.x <= 1.0 && pattern.y >= 0.0) {
              vec4 stitching = texture2D(stitchMap, pattern);
              diffuseColor.rgb = mix(diffuseColor.rgb, stitching.rgb, stitching.a);
            }
            float sleeveStart = garmentFinish.y > 0.5 ? 0.215 : 0.035;
            if (stitchPlacement.z > 0.5 && finishUv.y > sleeveStart && finishUv.y < sleeveStart + 0.20) {
              vec4 stitching = texture2D(stitchMotif, vec2(fract(finishUv.x * 6.0), (finishUv.y - sleeveStart) / 0.20));
              diffuseColor.rgb = mix(diffuseColor.rgb, stitching.rgb, stitching.a);
            }
            if (garmentFinish.x == 1.0 && p.z > 0.06 && p.y > 1.365 && p.y < 1.51 && abs(p.x) < 0.023) {
              float edge = smoothstep(0.018, 0.022, abs(p.x));
              float seam = 1.0 - smoothstep(0.0005, 0.0015, abs(p.x - 0.003));
              float button = 1.0 - smoothstep(0.003, 0.0045,
                length(vec2(p.x + 0.007, mod(p.y - 1.378, 0.035) - 0.0175)));
              diffuseColor.rgb *= 0.83 - 0.17 * edge - 0.16 * seam;
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.39, 0.19), button);
            }
            if (garmentFinish.x == 1.0 && stitchPlacement.x > 0.5 && p.z > 0.055 &&
                p.y > 1.365 && p.y < 1.51 && abs(p.x) >= 0.025 && abs(p.x) < 0.046) {
              vec4 motif = texture2D(stitchMotif, vec2((abs(p.x) - 0.025) / 0.021, fract(p.y * 45.0)));
              diffuseColor.rgb = mix(diffuseColor.rgb, motif.rgb, motif.a);
            }
            if (garmentFinish.x >= 2.0 && p.z > 0.035 && p.y > 1.335) {
              float x = abs(p.x);
              float depth = 1.51 - p.y;
              float opening;
              float along = p.y;
              float trim = 0.009;
              if (garmentFinish.x == 2.0) {
                float side = x - mix(0.043, 0.011, clamp(depth / 0.139, 0.0, 1.0));
                float base = depth - 0.139;
                opening = length(max(vec2(side, base) + 0.005, 0.0))
                  + min(max(side, base) + 0.005, 0.0) - 0.005;
                if (base > side) along = p.x + 1.371;
                trim = stitchPlacement.x > 0.5 ? 0.024 : 0.017;
              } else if (garmentFinish.x == 3.0) {
                vec2 corner = vec2(x - 0.068, depth - 0.084) + 0.014;
                opening = length(max(corner, 0.0)) + min(max(corner.x, corner.y), 0.0) - 0.014;
                if (corner.y > corner.x) along = p.x + 1.426;
              } else {
                float innerWidth = mix(0.103, 0.078, smoothstep(-0.02, 0.071, depth));
                float t = clamp(x / 0.078, 0.0, 1.0);
                float curve = 0.066 + 0.073 * pow(1.0 - t, 2.3);
                float side = x - innerWidth;
                float base = depth - curve;
                const float cornerRadius = 0.013;
                opening = length(max(vec2(side, base) + cornerRadius, 0.0))
                  + min(max(side, base) + cornerRadius, 0.0) - cornerRadius;
                if (base > side) along = p.x + 1.42;
              }
              float edge = 1.0 - smoothstep(trim - 0.004, trim + 0.001, opening);
              vec3 binding = garmentFinish.x == 2.0 ? mix(diffuseColor.rgb, vec3(0.34, 0.045, 0.085), 0.49)
                : diffuseColor.rgb * 0.72;
              diffuseColor.rgb = mix(diffuseColor.rgb, binding, edge);
              if (stitchPlacement.x > 0.5) {
                float start = garmentFinish.x == 2.0 ? 0.002 : trim + 0.002;
                float width = garmentFinish.x == 2.0 ? trim - 0.004 : 0.024;
                if (opening > start && opening < start + width) {
                  vec4 motif = texture2D(stitchMotif, vec2((opening - start) / width, fract(along * 43.0)));
                  diffuseColor.rgb = mix(diffuseColor.rgb, motif.rgb, motif.a);
                }
              } else if (garmentFinish.x == 2.0 && opening > 0.0 && opening < trim) {
                float stitch = 1.0 - smoothstep(0.31, 0.44,
                  length(vec2((opening / trim - 0.53) * 1.25, fract(p.y * 66.0) - 0.5)));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.50, 0.26), stitch);
              }
              diffuseColor.rgb = mix(diffuseColor.rgb, insetSkin * mix(0.64, 1.0, smoothstep(0.0, 0.030, -opening)),
                1.0 - smoothstep(-0.002, 0.001, opening));
            }
            if (garmentFinish.y > 0.5 && finishUv.y < 0.205) {
              float seam = 1.0 - smoothstep(0.003, 0.012, min(abs(finishUv.y - 0.025), abs(finishUv.y - 0.183)));
              diffuseColor.rgb *= 0.87 - 0.20 * seam;
              if (garmentFinish.y == 2.0) {
                float button = 1.0 - smoothstep(0.72, 1.0, length(vec2(
                  (finishUv.x - 0.62) / 0.035, (finishUv.y - 0.065) / 0.027)));
                button = max(button, 1.0 - smoothstep(0.72, 1.0, length(vec2(
                  (finishUv.x - 0.62) / 0.035, (finishUv.y - 0.137) / 0.027))));
                diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.65, 0.43), button);
              }
            }`);
      };
      embroideryShaders.set(material, uniforms);
      material.needsUpdate = true;
    }
    const uniforms = embroideryShaders.get(material);
    uniforms.garmentFinish.value.set(galaFinish, cuffFinish);
    uniforms.stitchVNeck.value = garment.neckline === "v" ? 0.085 : 0;
    if (template) {
      const asset = embroideryAsset(template);
      uniforms.stitchMap.value = asset.stitched;
      uniforms.stitchMotif.value = asset.texture;
    }
    uniforms.stitchPlacement.value.set(
      Boolean(template && !sleeve && garment.placements?.gala),
      Boolean(template && !sleeve && garment.placements?.daman),
      Boolean(template && sleeve && garment.placements?.sleeves)
    );
  }

  function renderSwatches(select) {
    colourPiece.textContent = pieces[state.piece];
    swatches.replaceChildren();
    Object.entries(cfg.colours).forEach(([value, colour]) => {
      const button = document.createElement("button");
      button.type = "button";
      button.title = colour.label;
      button.setAttribute("aria-label", colour.label);
      button.setAttribute("aria-pressed", select.value === value);
      button.style.setProperty("--swatch-colour", colour.hex);
      button.addEventListener("click", () => {
        if (select.value === value) return;
        select.value = value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        swatches.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
        button.setAttribute("aria-pressed", "true");
      });
      swatches.append(button);
    });
  }

  function renderOptionCards(field, select) {
    const cards = document.createElement("div");
    cards.className = "mgois-option-cards";
    cards.setAttribute("role", "group");
    cards.setAttribute("aria-label", select.getAttribute("aria-label"));
    for (const option of select.options) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.optionValue = option.value;
      button.disabled = option.disabled;
      button.setAttribute("aria-pressed", option.selected);
      button.textContent = option.textContent;
      button.addEventListener("click", () => {
        if (select.value === option.value) return;
        select.value = option.value;
        select.dispatchEvent(new Event("change", { bubbles: true }));
        if (button.isConnected) {
          cards.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
          button.setAttribute("aria-pressed", "true");
        } else {
          const replacement = fields.querySelector(`select[name="${select.name}"]`);
          replacement?.nextElementSibling.querySelector('[aria-pressed="true"]')?.focus();
        }
      });
      cards.append(button);
    }
    select.hidden = true;
    field.append(cards);
  }

  function renderFields() {
    fields.innerHTML = "";

    fieldsFor().forEach((d) => {
      const w = document.createElement("div");

      w.className = "mgois-field";
      w.dataset.field = d.key;
      if (d.key === "outfit" || d.key === "piece") {
        w.dataset.toolGroup = "outfit";
      } else if (d.key !== "colour" && d.key !== "embroidery") {
        w.dataset.toolGroup = d.key === "fabric" ? "fabric" : "style";
      }

      w.innerHTML = `
                <span>${d.label}</span>
                <select aria-label="${d.label}"></select>
            `;

      const s = w.querySelector("select");
      s.name = d.key;

      Object.entries(d.items).forEach(([value, label]) => {
        const o = new Option(label, value);

        if (
          d.key === "sleeve" &&
          value !== "sleeveless" &&
          !models[
          (state.pieces.qamees.neckline === "v"
            ? "v"
            : "round") +
          "-" +
          value
          ]
        ) {
          o.disabled = true;
          o.textContent += " - matching GLB unavailable";
        }

        s.add(o);
      });

      let value =
        d.key === "outfit"
          ? state.outfit
          : d.key === "piece"
            ? state.piece
            : d.key === "sleeve" &&
              current()[d.key] === "half"
              ? "half"
              : d.key === "embroidery"
                ? current().embroidery === "plain"
                  ? "off"
                  : "on"
                : d.key === "bottomType"
                  ? state.pieces.shalwar.bottomType ||
                  "Classic Shalwar"
                  : d.key === "dupattaSize"
                    ? state.pieces.dupatta.size || "standard"
                    : d.key === "fabric"
                      ? current().fabric || "lawn"
                      : d.key === "colour"
                        ? current().colour || "ivory"
                        : current()[d.key];

      s.value = value;
      if (d.key !== "colour" && d.key !== "embroidery") renderOptionCards(w, s);

      s.addEventListener("change", () => {
        change(d.key, s.value);
      });

      fields.appendChild(w);
      if (d.key === "colour") renderSwatches(s);
    });
    showTool(activeTool);
    renderTemplates();
  }

  function materialRole(nodeName, materialName) {
    if (/^qameessleeves(?:\.\d+)?$/.test(materialName)) {
      return "sleeve";
    }

    if (/^qameesbody(?:\.\d+)?$/.test(materialName)) {
      return "qamees";
    }

    if (/mannequin_(arm|hand|neck|head)/.test(nodeName)) {
      return "skin";
    }

    if (
      /^(qameestrim|qameesembroidery|shalwarcufftrim|dupattaborder)/.test(
        materialName
      )
    ) {
      return null;
    }

    if (/^qamees_sleeve/.test(nodeName)) {
      return "sleeve";
    }

    if (
      nodeName.includes("qamees") ||
      materialName.includes("qameesbody")
    ) {
      return "qamees";
    }

    if (
      nodeName.includes("shalwar") ||
      materialName.includes("shalwar")
    ) {
      return "shalwar";
    }

    if (
      nodeName.includes("dupatta") ||
      materialName.includes("dupatta")
    ) {
      return "dupatta";
    }

    return null;
  }

  function showClassicBottom(show) {
    classicBottomMeshes.forEach((mesh) => {
      mesh.visible = show;
    });
  }

  function applyBottomVariant() {
    const choice =
      state.pieces.shalwar.bottomType || "Classic Shalwar";

    const file = bottomModels[choice];

    if (!file) {
      ++bottomRequest;

      if (bottomRoot) {
        garments.remove(bottomRoot);
        bottomRoot = null;
      }

      showClassicBottom(true);

      root.dataset.bottomPreview = "Classic Shalwar";
      root.dataset.bottomType = "Classic Shalwar";

      root.dataset.bottomMeshCount = String(
        classicBottomMeshes.filter((mesh) => mesh.visible).length
      );

      status.textContent = "Classic Shalwar preview restored.";

      return;
    }

    if (bottomRoot) {
      garments.remove(bottomRoot);
    }

    const request = ++bottomRequest;

    const attach = (source) => {
      if (request !== bottomRequest) return;

      bottomRoot = source.clone(true);

      let count = 0;

      bottomRoot.traverse((o) => {
        if (!o.isMesh) return;

        count++;

        if (!o.material) return;

        const mats = Array.isArray(o.material)
          ? o.material
          : [o.material];

        mats.forEach((m) => {
          if ((m.name || "").toLowerCase() === "shalwarfabric") {
            m.color.set(
              cfg.colours[state.pieces.shalwar.colour].hex
            );

            m.roughness =
              state.pieces.shalwar.fabric === "net" ? 0.72 : 0.9;
          }

          if (
            (m.name || "").toLowerCase() === "shalwarcufftrim"
          ) {
            m.color.set(0xb99a4a);
          }
        });
      });

      garments.add(bottomRoot);

      showClassicBottom(false);

      root.dataset.bottomPreview = choice;
      root.dataset.bottomType = choice;
      root.dataset.bottomMeshCount = String(count);

      status.textContent = "Bottom preview updated: " + choice + ".";
    };

    if (bottomCache.has(file)) {
      attach(bottomCache.get(file));
      return;
    }

    const failed = () => {
      if (request !== bottomRequest) return;

      showClassicBottom(true);

      root.dataset.bottomPreview = "Classic Shalwar";

      root.dataset.bottomMeshCount = String(
        classicBottomMeshes.filter((mesh) => mesh.visible).length
      );

      status.textContent =
        "Could not load " +
        choice +
        " preview. Classic Shalwar remains visible.";
    };

    if (bottomPending.has(file)) {
      bottomPending.get(file).push({
        attach,
        failed,
      });

      return;
    }

    const url =
      MGOISDesigner.bottoms?.[choice] ||
      MGOISDesigner.url +
      "assets/models/bottoms/" +
      file +
      "?ver=" +
      encodeURIComponent(MGOISDesigner.version || "1.0.4");

    bottomPending.set(file, [
      {
        attach,
        failed,
      },
    ]);

    new GLTFLoader().load(
      url,
      (g) => {
        bottomCache.set(file, g.scene);

        const callbacks = bottomPending.get(file) || [];

        bottomPending.delete(file);

        callbacks.forEach((callback) => {
          callback.attach(g.scene);
        });
      },
      undefined,
      () => {
        const callbacks = bottomPending.get(file) || [];

        bottomPending.delete(file);

        callbacks.forEach((callback) => {
          callback.failed();
        });
      }
    );
  }

  function applyDupattaStitching(material) {
    const garment = state.pieces.dupatta;
    const template = garment.embroidery === "plain"
      ? null
      : embroideryTemplates.dupatta[garment.embroideryTemplate];
    if (!template && !dupattaStitching.has(material)) return;

    if (!dupattaStitching.has(material)) {
      const uniforms = {
        borderMotif: { value: embroideryAsset(template).texture },
        borderEnabled: { value: 1 },
      };
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, uniforms);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", "#include <common>\nvarying vec2 borderUv;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nborderUv = uv;");
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", `#include <common>
            varying vec2 borderUv;
            uniform sampler2D borderMotif;
            uniform float borderEnabled;`)
          .replace("#include <map_fragment>", `#include <map_fragment>
            if (borderEnabled > 0.5) {
              float side = min(borderUv.x, 1.0 - borderUv.x);
              float end = min(borderUv.y, 1.0 - borderUv.y);
              vec2 motifUv = vec2(-1.0);
              if (end > 0.075 && side > 0.035 && side < 0.20) {
                motifUv = vec2((side - 0.035) / 0.165, fract(borderUv.y * 20.0));
              } else if (end > 0.012 && end < 0.075) {
                motifUv = vec2(fract(borderUv.x * 5.0), (end - 0.012) / 0.063);
              }
              if (motifUv.x >= 0.0) {
                vec4 motif = texture2D(borderMotif, motifUv);
                diffuseColor.rgb = mix(diffuseColor.rgb, motif.rgb, motif.a);
              }
            }`);
      };
      dupattaStitching.set(material, uniforms);
      material.needsUpdate = true;
    }
    const uniforms = dupattaStitching.get(material);
    uniforms.borderEnabled.value = template ? 1 : 0;
    if (template) uniforms.borderMotif.value = embroideryAsset(template).texture;
  }

  function fitMannequinArm(mesh, sleeveless) {
    let arm = mannequinArms.get(mesh);
    if (!arm && !sleeveless) return;
    if (!arm) {
      const original = mesh.geometry;
      original.computeBoundingBox();
      const side = Math.sign(original.boundingBox.getCenter(new THREE.Vector3()).x);
      const wrist = new THREE.Vector3(side * 0.389, 0.989, -0.047);
      const shoulderCenter = new THREE.Vector3(side * 0.160, 1.463, -0.017);
      const axis = shoulderCenter.clone().sub(wrist);
      const length = axis.length();
      const profile = [
        new THREE.Vector2(0, -0.012),
        new THREE.Vector2(0.021, -0.006),
        new THREE.Vector2(0.024, 0.012),
        new THREE.Vector2(0.031, 0.109),
        new THREE.Vector2(0.037, 0.234),
        new THREE.Vector2(0.043, 0.352),
        new THREE.Vector2(0.047, length - 0.058),
        new THREE.Vector2(0.051, length),
      ];
      for (let step = 1; step <= 8; step++) {
        const angle = step * Math.PI / 16;
        profile.push(new THREE.Vector2(0.051 * Math.cos(angle), length + 0.055 * Math.sin(angle)));
      }
      const roundedProfile = new THREE.SplineCurve(profile).getPoints(72);
      roundedProfile.forEach((point) => { point.x = Math.max(0, point.x); });
      roundedProfile[roundedProfile.length - 1].x = 0;
      const shoulder = new THREE.LatheGeometry(roundedProfile, 48);
      const rotation = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize());
      shoulder.applyQuaternion(rotation);
      shoulder.translate(wrist.x, wrist.y, wrist.z);
      shoulder.computeBoundingBox();
      shoulder.computeBoundingSphere();
      arm = { original, shoulder };
      mannequinArms.set(mesh, arm);
    }
    mesh.geometry = sleeveless ? arm.shoulder : arm.original;
  }

  function fitSleevelessBodice(mesh, sleeveless) {
    let bodice = sleevelessBodices.get(mesh);
    if (!bodice && !sleeveless) return;
    if (!bodice) {
      const original = mesh.geometry;
      const fitted = original.clone();
      const positions = fitted.getAttribute("position");
      for (let index = 0; index < positions.count; index++) {
        const x = positions.getX(index);
        const y = positions.getY(index);
        const side = THREE.MathUtils.smoothstep(Math.abs(x), 0.095, 0.16);
        const underarm = THREE.MathUtils.smoothstep(y, 1.22, 1.30)
          * (1 - THREE.MathUtils.smoothstep(y, 1.31, 1.41));
        const shoulder = THREE.MathUtils.smoothstep(y, 1.44, 1.52);
        positions.setXY(
          index,
          x - Math.sign(x) * side * (0.022 * underarm + 0.012 * shoulder),
          y - 0.010 * side * shoulder
        );
      }
      fitted.computeBoundingBox();
      fitted.computeBoundingSphere();
      bodice = { original, fitted };
      sleevelessBodices.set(mesh, bodice);
    }
    mesh.geometry = sleeveless ? bodice.fitted : bodice.original;
  }

  function applyVisibility() {
    classicBottomMeshes = [];

    root.dataset.qameesEmbroidery =
      state.pieces.qamees.embroidery === "plain" ? "off" : "on";
    for (const [piece, templates] of Object.entries(embroideryTemplates)) {
      const garment = state.pieces[piece];
      root.dataset[piece + "Template"] = garment.embroidery === "plain"
        ? ""
        : templates[garment.embroideryTemplate]?.name || "";
    }
    const qamees = state.pieces.qamees;
    root.dataset.qameesPlacement = root.dataset.qameesTemplate
      ? Object.entries(qameesPlacements).filter(([key]) =>
        qamees.placements?.[key] && (key !== "sleeves" || qamees.sleeve !== "sleeveless")
      ).map(([, label]) => label).join(", ")
      : "";

    root.dataset.qameesColour = state.pieces.qamees.colour;
    root.dataset.sleeveLength = state.pieces.qamees.sleeve;

    root.dataset.bottomType =
      state.pieces.shalwar.bottomType || "Classic Shalwar";

    garments.traverse((object) => {
      const name = (object.name || "").toLowerCase();

      if (!object.isMesh) return;
      if (/^mannequin_arm_[lr]$/.test(name)) {
        fitMannequinArm(object, qamees.sleeve === "sleeveless");
      }

      if (
        /mannequin_base|ground|shadow|pedestal|floor/.test(name)
      ) {
        object.visible = false;
        return;
      }

      const isDupatta = name.includes("dupatta");
      const isEmbroidery = name.includes("qamees_embroidery");
      const isNeckTrim = name.includes("qamees_necktrim");
      const isSleeveCuff = name.includes("qamees_cuff");
      const showModelGala = qamees.embroidery !== "plain" &&
        !root.dataset.qameesTemplate && !galaFinishes[qamees.neckline];

      object.visible =
        !(isDupatta && state.outfit !== "three-piece") &&
        (!(isEmbroidery || isNeckTrim) || showModelGala) &&
        !isSleeveCuff;

      if (/shalwar_(leg|cuff)/i.test(object.name)) {
        classicBottomMeshes.push(object);

        object.visible =
          state.pieces.shalwar.bottomType === "Classic Shalwar";
      }

      if (!object.material) return;

      for (const material of Array.isArray(object.material)
        ? object.material
        : [object.material]) {
        if (name === "dupatta_main") applyDupattaStitching(material);

        const role = materialRole(
          name,
          (material.name || "").toLowerCase()
        );
        if (role === "qamees" || role === "sleeve") {
          if (role === "qamees") fitSleevelessBodice(object, qamees.sleeve === "sleeveless");
          applyQameesStitching(object, material, role === "sleeve");
        }

        if (role === "skin") {
          material.color?.set(0xb98772);
          material.roughness = 0.92;
        } else if (role === "sleeve") {
          material.visible =
            state.pieces.qamees.sleeve !== "sleeveless";

          if (material.color) {
            const qamees = state.pieces.qamees;

            const colour =
              qamees.sleeveColourMode === "contrast"
                ? qamees.sleeveColour
                : qamees.colour;

            material.color.set(cfg.colours[colour].hex);

            material.roughness =
              qamees.fabric === "net" ? 0.72 : 0.9;
          }
        } else if (role && material.color) {
          const piece =
            state.pieces[
            role === "sleeve" ? "qamees" : role
            ];

          const colour =
            role === "sleeve"
              ? piece.sleeveColourMode === "contrast"
                ? piece.sleeveColour
                : piece.colour
              : piece.colour;

          material.color.set(cfg.colours[colour].hex);

          material.roughness =
            piece.fabric === "net" ? 0.72 : 0.9;
        }
      }
    });

    applyBottomVariant();
  }

  function bounds() {
    const b = new THREE.Box3();
    const visible = [];

    garments.traverse((o) => {
      const n = (o.name || "").toLowerCase();

      if (
        o.visible &&
        o.isMesh &&
        !n.includes("mannequin_base") &&
        !n.includes("ground") &&
        !n.includes("shadow") &&
        !n.includes("pedestal") &&
        !n.includes("floor")
      ) {
        visible.push(o);
      }
    });

    visible.forEach((o) => {
      b.expandByObject(o);
    });

    return b;
  }

  function fit(preserve = false) {
    const b = bounds();

    if (b.isEmpty()) return;

    const size = b.getSize(new THREE.Vector3());
    const center = b.getCenter(new THREE.Vector3());

    const aspect =
      stage.clientWidth / Math.max(stage.clientHeight, 1);

    const vfov = THREE.MathUtils.degToRad(camera.fov);

    const hfov = 2 * Math.atan(
      Math.tan(vfov / 2) * aspect
    );

    const distance = Math.max(
      size.y / 2 / Math.tan(vfov / 2),
      size.x / 2 / Math.tan(hfov / 2)
    ) * 1.32;

    controls.target.copy(center);

    if (!preserve) {
      camera.position
        .copy(center)
        .add(
          new THREE.Vector3(
            distance * 0.24,
            distance * 0.08,
            distance
          )
        );

      camera.near = Math.max(0.01, distance / 100);
      camera.far = distance * 10;

      camera.updateProjectionMatrix();
      controls.update();
    }

    fitState = {
      target: center.clone(),
      position: camera.position.clone(),
      near: camera.near,
      far: camera.far,
    };
  }

  function loadModel(preserve = true) {
    const request = ++modelRequest;

    const { neckline } = state.pieces.qamees;

    const sleeve =
      state.pieces.qamees.sleeve === "sleeveless"
        ? "half"
        : state.pieces.qamees.sleeve;

    const key =
      (neckline === "v" ? "v" : "round") + "-" + sleeve;

    const url = models[key];

    if (!url) {
      status.textContent =
        "No matching 3D asset for this sleeve length.";

      return;
    }

    status.textContent = "Loading outfit model…";

    new GLTFLoader().load(
      url,
      (result) => {
        if (request !== modelRequest) return;

        const saved =
          preserve && fitState
            ? {
              pos: camera.position.clone(),
              target: controls.target.clone(),
            }
            : null;

        scene.remove(garments);

        garments = result.scene;

        scene.add(garments);

        applyVisibility();
        fit(Boolean(saved));

        if (saved) {
          camera.position.copy(saved.pos);
          controls.target.copy(saved.target);
          controls.update();
        }

        root.dataset.modelVariant = key;

        status.textContent =
          "3D outfit ready: " +
          (state.outfit === "three-piece"
            ? "Qamees, Shalwar and Dupatta"
            : "Qamees and Shalwar");
      },
      undefined,
      () => {
        if (request === modelRequest) {
          status.textContent = "Could not load " + url;
        }
      }
    );
  }

  function change(key, value) {
    if (key === "outfit") {
      state.outfit = value;

      if (
        value === "two-piece" &&
        state.piece === "dupatta"
      ) {
        state.piece = "qamees";
      }

      renderFields();
      applyVisibility();
      fit(true);

      return;
    }

    if (key === "piece") {
      state.piece = value;

      renderFields();
      applyVisibility();

      return;
    }

    if (key === "bottomType") {
      state.pieces.shalwar.bottomType = value;

      applyBottomVariant();

      return;
    }

    if (key === "dupattaSize") {
      state.pieces.dupatta.size = value;

      return;
    }

    if (key === "embroidery") {
      current().embroidery =
        value === "off" ? "plain" : state.piece === "dupatta" ? "border" : "neckline";

      applyVisibility();
      renderTemplates();

      status.textContent =
        pieces[state.piece] + " embroidery " +
        (value === "off" ? "off" : "on");

      return;
    }

    current()[key] = value;
    if (key === "sleeve") showTool(activeTool);

    if (key === "sleeve" && value === "sleeveless") {
      renderTemplates();
      applyVisibility();

      status.textContent = "Sleeveless preview applied.";

      return;
    }

    if (key === "neckline" || key === "sleeve") {
      renderTemplates();
      loadModel(true);
    } else {
      applyVisibility();

      status.textContent =
        "Updated " + state.piece + " " + key;
    }
  }

  function resize() {
    const r = stage.getBoundingClientRect();

    camera.aspect = r.width / Math.max(r.height, 1);
    camera.updateProjectionMatrix();

    renderer.setSize(r.width, r.height, false);

    if (fitState) {
      const target = controls.target.clone();

      fitState = null;

      controls.target.copy(target);

      fit(false);
    } else {
      fit();
    }
  }

  function view(v) {
    const target = controls.target.clone();

    const distance = Math.max(
      camera.position.distanceTo(target),
      fitState?.position.distanceTo(fitState.target) || 7
    );

    if (v === "reset") {
      if (fitState) {
        camera.position.copy(fitState.position);
        controls.target.copy(fitState.target);

        camera.near = fitState.near;
        camera.far = fitState.far;

        camera.updateProjectionMatrix();
        controls.update();
      } else {
        fit();
      }
    }

    if (v === "front") {
      camera.position.set(
        target.x,
        target.y,
        target.z + distance
      );
    }

    if (v === "back") {
      camera.position.set(
        target.x,
        target.y,
        target.z - distance
      );
    }

    if (v === "side") {
      camera.position.set(
        target.x + distance,
        target.y,
        target.z
      );
    }

    if (v === "zoomIn") {
      camera.position.lerp(target, 0.16);
    }

    if (v === "zoomOut") {
      camera.position.lerp(target, -0.18);
    }

    controls.update();
  }

  function init() {
    scene = new THREE.Scene();

    scene.background = new THREE.Color(0xf4f0ea);

    camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
    });

    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 2)
    );

    stage.appendChild(renderer.domElement);

    controls = new OrbitControls(
      camera,
      renderer.domElement
    );

    controls.enableDamping = true;

    scene.add(
      new THREE.HemisphereLight(
        0xffffff,
        0x9b8b7d,
        2.4
      )
    );

    const l = new THREE.DirectionalLight(
      0xffffff,
      2.5
    );

    l.position.set(4, 6, 5);

    scene.add(l);

    const observer = new ResizeObserver(resize);

    observer.observe(stage);

    root.querySelectorAll("[data-view]").forEach((b) => {
      b.addEventListener("click", () => {
        view(b.dataset.view);
      });
    });

    resize();
    loadModel(false);

    if (!savedPreview) (function loop() {
      requestAnimationFrame(loop);

      controls.update();
      renderer.render(scene, camera);
    })();
  }

  if (!savedPreview) renderFields();

  try {
    init();
  } catch (e) {
    status.textContent =
      "3D preview unavailable. Please check WebGL support.";
  }
})();
