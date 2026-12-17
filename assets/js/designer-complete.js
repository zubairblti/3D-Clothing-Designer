(() => {
  const { THREE, OrbitControls, GLTFLoader } = window.MGOISThree || {};
  const root = document.querySelector('.mgois-designer');

  if (!root || !THREE || !OrbitControls || !GLTFLoader) {
    return;
  }

  const cfg = window.MGOISDesigner.config;
  const models = window.MGOISDesigner.models;
  const fields = root.querySelector('.mgois-fields');
  const stage = root.querySelector('.mgois-stage');
  const status = root.querySelector('.mgois-status');

  const state = {
    outfit: 'gala',
    piece: 'full-outfit',
    fabric: 'lawn',
    colour: 'ivory',
    neckline: 'round',
    sleeve: 'half',
    embroidery: 'plain',
  };

  const defs = [
    { key: 'outfit', label: 'Outfit', items: cfg.outfits },
    { key: 'piece', label: 'Garment Piece', items: cfg.pieces },
    { key: 'fabric', label: 'Fabric', items: cfg.fabrics },
    {
      key: 'colour',
      label: 'Colour',
      items: Object.fromEntries(
        Object.entries(cfg.colours).map(([key, value]) => [
          key,
          value.label,
        ])
      ),
    },
    { key: 'neckline', label: 'Neckline', items: cfg.necklines },
    { key: 'sleeve', label: 'Sleeve Length', items: cfg.sleeves },
    { key: 'embroidery', label: 'Embroidery', items: cfg.embroidery },
  ];

  let scene;
  let camera;
  let renderer;
  let controls;
  let garments = new THREE.Group();
  let loadedModel = false;

  function renderFields() {
    fields.innerHTML = '';

    defs.forEach((definition) => {
      const wrapper = document.createElement('label');
      wrapper.className = 'mgois-field';
      wrapper.dataset.field = definition.key;

      wrapper.innerHTML = `
        <span>${definition.label}</span>
        <select
          name="${definition.key}"
          aria-label="${definition.label}"
        ></select>
      `;

      const select = wrapper.querySelector('select');
      Object.entries(definition.items).forEach(([value, label]) => {
        const option = new Option(label, value);
        const unavailable =
          (definition.key === 'neckline' && state.outfit !== 'gala') ||
          (
            definition.key === 'sleeve' &&
            (state.outfit !== 'bazoo' || value === 'quarter')
          );
        option.disabled = unavailable;
        if (unavailable) {
          option.textContent += ' - unavailable for this selection';
        }
        select.add(option);
      });
      select.value = state[definition.key];
      select.addEventListener('change', () => {
        state[definition.key] = select.value;
        update(definition.key);
      });
      fields.appendChild(wrapper);
    });
  }

  function material() {
    return new THREE.MeshStandardMaterial({
      color: cfg.colours[state.colour].hex,
      roughness: state.fabric === 'net' ? 0.72 : 0.9,
    });
  }

  function recolour() {
    garments.traverse((object) => {
      if (!object.isMesh) {
        return;
      }

      const name = (object.name || '').toLowerCase();
      if (state.piece === 'full-outfit' || name.includes(state.piece)) {
        object.material = material();
      }
    });
  }

  function fallback() {
    const fallbackMaterial = material();
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.62, 2.1, 8, 24),
      fallbackMaterial
    );
    body.position.y = 1.55;
    garments.add(body);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 24, 16),
      new THREE.MeshStandardMaterial({ color: 0xc69278 })
    );
    head.position.y = 3.15;
    garments.add(head);
    const skirt = new THREE.Mesh(
      new THREE.ConeGeometry(1.18, 1.8, 32, 1, true),
      fallbackMaterial
    );
    skirt.position.y = 0.7;
    garments.add(skirt);
    scene.add(garments);
    status.textContent =
      'Fallback mannequin active - GLB asset unavailable.';
  }

  function variant() {
    const neckline = state.neckline === 'v' ? 'v' : 'round';
    const sleeve = state.sleeve === 'full' ? 'full' : 'half';
    return `${neckline}-${sleeve}`;
  }

  function loadModel() {
    const url = models[variant()];
    if (!url) {
      status.textContent = 'This geometry variant is unavailable.';
      return;
    }

    status.textContent = 'Loading 3D outfit...';
    new GLTFLoader().load(
      url,
      (gltf) => {
        scene.remove(garments);
        garments = gltf.scene;
        scene.add(garments);
        loadedModel = true;
        recolour();
        status.textContent =
          '3D outfit loaded: qamees, shalwar and draped dupatta.';
      },
      undefined,
      () => {
        status.textContent =
          `Could not load ${url}; fallback mannequin remains visible.`;
      }
    );
  }

  function update(key) {
    renderFields();
    if (key === 'neckline' || key === 'sleeve') {
      loadModel();
    } else if (loadedModel) {
      recolour();
    } else {
      status.textContent =
        'Preview updated - fallback mannequin active.';
    }
  }

  function view(action) {
    if (action === 'reset') {
      camera.position.set(4, 2.5, 6);
    }

    if (action === 'front') {
      camera.position.set(0, 2, 7);
    }

    if (action === 'back') {
      camera.position.set(0, 2, -7);
    }

    if (action === 'side') {
      camera.position.set(7, 2, 0);
    }

    if (action === 'zoomIn') {
      camera.position.multiplyScalar(0.82);
    }

    if (action === 'zoomOut') {
      camera.position.multiplyScalar(1.2);
    }

    controls.update();
  }

  function resize() {
    const rect = stage.getBoundingClientRect();
    camera.aspect = rect.width / Math.max(rect.height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(
      rect.width,
      Math.max(rect.height, 420),
      false
    );
  }

  function init() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf4f0ea);
    camera = new THREE.PerspectiveCamera(35, 1, 0.1, 100);
    camera.position.set(4, 2.5, 6);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    stage.appendChild(renderer.domElement);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.4, 0);
    controls.enableDamping = true;
    scene.add(
      new THREE.HemisphereLight(0xffffff, 0x9b8b7d, 2.4)
    );
    const light = new THREE.DirectionalLight(0xffffff, 2.5);
    light.position.set(4, 6, 5);
    scene.add(light);
    fallback();
    resize();
    addEventListener('resize', resize);
    root.querySelectorAll('[data-view]').forEach((button) => {
      button.addEventListener('click', () => {
        view(button.dataset.view);
      });
    });
    loadModel();

    (function loop() {
      requestAnimationFrame(loop);
      controls.update();
      renderer.render(scene, camera);
    })();
  }

  renderFields();
  try {
    init();
  } catch (error) {
    status.textContent = '3D preview unavailable. Please check WebGL support.';
    stage.classList.add('mgois-error');
  }
})();