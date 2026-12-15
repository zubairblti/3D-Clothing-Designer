(() => {
  const { THREE, OrbitControls, GLTFLoader } = window.MGOISThree || {};

  if (!THREE || !OrbitControls || !GLTFLoader) {
    return;
  }

  const root = document.querySelector(".mgois-designer");

  if (!root) {
    return;
  }

  const cfg = window.MGOISDesigner.config;
  const fields = root.querySelector(".mgois-fields");
  const stage = root.querySelector(".mgois-stage");
  const status = root.querySelector(".mgois-status");

  const state = {
    outfit: "gala",
    piece: "full-outfit",
    fabric: "lawn",
    colour: "ivory",
    neckline: "round",
    sleeve: "half",
    embroidery: "plain",
  };

  const defs = [
    {
      key: "outfit",
      label: "Outfit",
      items: cfg.outfits,
    },
    {
      key: "piece",
      label: "Garment Piece",
      items: cfg.pieces,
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
    },
    {
      key: "neckline",
      label: "Neckline (Gala)",
      items: cfg.necklines,
    },
    {
      key: "sleeve",
      label: "Sleeve Length (Bazoo)",
      items: cfg.sleeves,
    },
    {
      key: "embroidery",
      label: "Embroidery",
      items: cfg.embroidery,
    },
  ];

  let scene;
  let camera;
  let renderer;
  let controls;
  let garments = new THREE.Group();

  function renderFields() {
    fields.innerHTML = "";

    defs.forEach((definition) => {
      const wrapper = document.createElement("label");

      wrapper.className = "mgois-field";
      wrapper.dataset.field = definition.key;

      wrapper.innerHTML = `
        <span>${definition.label}</span>
        <select
          name="${definition.key}"
          aria-label="${definition.label}"
        ></select>
      `;

      const select = wrapper.querySelector("select");

      Object.entries(definition.items).forEach(([value, label]) => {
        const option = document.createElement("option");

        option.value = value;
        option.textContent = label;

        const necklineUnavailable =
          definition.key === "neckline" &&
          state.outfit !== "gala";

        const sleeveUnavailable =
          definition.key === "sleeve" &&
          state.outfit !== "bazoo";

        option.disabled =
          necklineUnavailable || sleeveUnavailable;

        if (option.disabled) {
          option.textContent +=
            " — not available for this outfit";
        }

        select.appendChild(option);
      });

      select.value = state[definition.key];

      if (select.value !== state[definition.key]) {
        select.selectedIndex = 0;
      }

      select.addEventListener("change", () => {
        state[definition.key] = select.value;
        update();
      });

      fields.appendChild(wrapper);
    });

    const necklineField = fields.querySelector(
      '[data-field="neckline"]'
    );

    const sleeveField = fields.querySelector(
      '[data-field="sleeve"]'
    );

    if (necklineField) {
      necklineField.hidden = state.outfit !== "gala";
    }

    if (sleeveField) {
      sleeveField.hidden = state.outfit !== "bazoo";
    }
  }

  function material() {
    return new THREE.MeshStandardMaterial({
      color: cfg.colours[state.colour].hex,
      roughness: state.fabric === "net" ? 0.72 : 0.9,
      metalness: 0,
    });
  }

  function fallback() {
    garments.clear();

    const garmentMaterial = material();

    const darkMaterial = new THREE.MeshStandardMaterial({
      color: 0x292b35,
    });

    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.62, 2.1, 8, 24),
      garmentMaterial
    );

    body.position.y = 1.55;
    garments.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      new THREE.MeshStandardMaterial({
        color: 0xc69278,
      })
    );

    head.position.y = 3.15;
    garments.add(head);

    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(1.18, 1.8, 32, 1, true),
      garmentMaterial
    );

    skirt.position.y = 0.7;
    garments.add(skirt);

    const legGeometry = new THREE.CylinderGeometry(
      0.18,
      0.2,
      1.4,
      16
    );

    [-0.3, 0.3].forEach((xPosition) => {
      const leg = new THREE.Mesh(
        legGeometry,
        darkMaterial
      );

      leg.position.set(xPosition, -0.85, 0);
      garments.add(leg);
    });

    const dupatta = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 2.4),
      material()
    );

    dupatta.position.set(0.8, 2.1, -0.25);
    dupatta.rotation.y = -0.35;
    dupatta.rotation.x = -0.18;

    garments.add(dupatta);
    scene.add(garments);

    status.textContent =
      "Preview ready · supplied GLB pack not found; " +
      "showing interactive fallback mannequin.";
  }

  function init() {
    scene = new THREE.Scene();

    scene.background = new THREE.Color(0xf4f0ea);

    camera = new THREE.PerspectiveCamera(
      35,
      1,
      0.1,
      100
    );

    camera.position.set(4, 2.5, 6);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
    });

    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 2)
    );

    stage.appendChild(renderer.domElement);

    controls = new OrbitControls(
      camera,
      renderer.domElement
    );

    controls.target.set(0, 1.4, 0);
    controls.enableDamping = true;

    const hemisphereLight = new THREE.HemisphereLight(
      0xffffff,
      0x9b8b7d,
      2.4
    );

    scene.add(hemisphereLight);

    const keyLight = new THREE.DirectionalLight(
      0xffffff,
      2.5
    );

    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    fallback();
    resize();

    window.addEventListener("resize", resize);

    root
      .querySelectorAll("[data-view]")
      .forEach((button) => {
        button.addEventListener("click", () => {
          view(button.dataset.view);
        });
      });

    animate();
    loadPack();
  }

  function loadPack() {
    const loader = new GLTFLoader();

    const modelUrl =
      window.MGOISDesigner.assetBase +
      "mgois-qamees-round-half.glb";

    loader.load(
      modelUrl,
      (gltf) => {
        scene.remove(garments);

        garments = gltf.scene;
        scene.add(garments);

        status.textContent =
          "Preview ready · supplied MGOIS asset pack loaded.";
      },
      undefined,
      () => {
        status.textContent =
          "Could not load the supplied GLB asset.";
      }
    );
  }

  function resize() {
    const rectangle = stage.getBoundingClientRect();

    const width = rectangle.width;
    const height = Math.max(rectangle.height, 420);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    renderer.setSize(width, height, false);
  }

  function view(viewName) {
    if (viewName === "reset") {
      camera.position.set(4, 2.5, 6);
      controls.target.set(0, 1.4, 0);
    }

    if (viewName === "front") {
      camera.position.set(0, 2, 7);
    }

    if (viewName === "back") {
      camera.position.set(0, 2, -7);
    }

    if (viewName === "side") {
      camera.position.set(7, 2, 0);
    }

    if (viewName === "zoomIn") {
      camera.position.multiplyScalar(0.82);
    }

    if (viewName === "zoomOut") {
      camera.position.multiplyScalar(1.2);
    }

    controls.update();
  }

  function update() {
    renderFields();

    if (garments) {
      garments.traverse((object) => {
        if (object.isMesh) {
          object.material = material();
        }
      });
    }

    const necklineText =
      state.neckline === "v"
        ? "V neckline"
        : "Round neckline";

    status.textContent =
      "Preview updated · " +
      cfg.colours[state.colour].label +
      " " +
      cfg.fabrics[state.fabric] +
      " · " +
      necklineText +
      " · " +
      state.sleeve +
      " sleeves";
  }

  function animate() {
    requestAnimationFrame(animate);

    controls?.update();
    renderer?.render(scene, camera);
  }

  renderFields();

  try {
    init();
  } catch (error) {
    status.textContent =
      "3D preview unavailable. Please check WebGL support.";

    stage.classList.add("mgois-error");

    console.error(error);
  }
})();