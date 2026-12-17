(() => {
  const root = document.querySelector('.mgois-designer');

  if (!root) {
    return;
  }

  const panel = root.querySelector('.mgois-panel');
  const stage = root.querySelector('.mgois-stage');
  const controls = root.querySelector('.mgois-controls');

  if (controls) {
    stage.appendChild(controls);
  }

  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'mgois-measure-toggle';
  toggle.textContent = 'Measurements & tailor notes';
  toggle.setAttribute('aria-expanded', 'false');
  const box = document.createElement('div');
  box.className = 'mgois-measurements';
  box.hidden = true;

  box.innerHTML = `
    <div class="mgois-measure-head">
      <label>
        Measurement basis
        <select name="measurement_basis">
          <option>Body measurements</option>
          <option>Existing garment</option>
        </select>
      </label>

      <label>
        Units
        <select name="measurement_units">
          <option value="in">Inches</option>
          <option value="cm">Centimetres</option>
        </select>
      </label>
    </div>

    <p class="mgois-measure-help">
      Use a soft tape around the body for body measurements, or lay the
      existing garment flat. Values are for the tailor and do not change
      the 3D fit.
    </p>

    <div class="mgois-measure-grid"></div>

    <label class="mgois-field">
      <span>Special instructions</span>
      <textarea
        name="special_instructions"
        rows="3"
        placeholder="Placement, trim or tailoring notes"
      ></textarea>
    </label>
  `;

  panel.append(toggle, box);
  const grid = box.querySelector('.mgois-measure-grid');
  const measures = [
    ['Shared', 'height', 'Barefoot height'],
    ['Shared', 'bust', 'Bust / chest'],
    ['Shared', 'waist', 'Natural waist'],
    ['Shared', 'hip', 'Full hip'],

    ['Qamees', 'qamees_length', 'Qamees length from high shoulder'],
    ['Qamees', 'shoulder', 'Shoulder point to point'],
    ['Qamees', 'armhole', 'Armhole'],

    ['Bazoo', 'sleeve_length', 'Finished sleeve length'],
    ['Bazoo', 'bicep', 'Upper arm / bicep'],
    ['Bazoo', 'cuff', 'Wrist / cuff opening'],

    ['Shalwar', 'shalwar_length', 'Outside length'],
    ['Shalwar', 'rise', 'Rise'],
    ['Shalwar', 'inseam', 'Inseam'],
    ['Shalwar', 'paincha', 'Paincha opening'],

    ['Dupatta', 'dupatta_length', 'Finished dupatta length'],
    ['Dupatta', 'dupatta_width', 'Finished dupatta width'],
    ['Dupatta', 'border_width', 'Border width'],
  ];

  const saved = JSON.parse(
    sessionStorage.getItem('mgois_measurements') || '{}'
  );

  measures.forEach(([group, key, label]) => {
    const field = document.createElement('label');
    field.className = 'mgois-measure-field';
    field.dataset.group = group;
    const helpText = group === 'Shared'
      ? 'Body circumference or height as labelled.'
      : 'Enter finished garment measurement where applicable.';

    field.innerHTML = `
      <span>${label}</span>
      <input
        type="number"
        min="0"
        step="0.1"
        name="${key}"
        inputmode="decimal"
        placeholder="None"
      >
      <small>${helpText}</small>
    `;

    const input = field.querySelector('input');
    input.value = saved[key] || '';
    input.addEventListener('input', () => {
      saved[key] = input.value;
      saved.units = box.querySelector(
        '[name="measurement_units"]'
      ).value;
      sessionStorage.setItem(
        'mgois_measurements',
        JSON.stringify(saved)
      );
    });
    grid.append(field);
  });

  toggle.addEventListener('click', () => {
    box.hidden = !box.hidden;
    toggle.setAttribute('aria-expanded', String(!box.hidden));
  });

  const printButton = document.createElement('button');
  printButton.type = 'button';
  printButton.className = 'mgois-summary-button';
  printButton.textContent = 'Print tailor summary';
  panel.append(printButton);
  printButton.addEventListener('click', () => {
    const clone = panel.cloneNode(true);
    clone.querySelectorAll('button').forEach((button) => {
      button.remove();
    });

    const printWindow = window.open('', 'mgois-tailor-summary');
    if (printWindow) {
      printWindow.document.write(`
        <!doctype html>
        <title>MGOIS tailor summary</title>

        <style>
          body {
            font: 16px sans-serif;
            max-width: 760px;
            margin: 40px auto;
          }

          label {
            display: block;
            margin: 10px 0;
          }

          select,
          input,
          textarea {
            border: 0;
            font: inherit;
          }

          h1 {
            border-bottom: 1px solid #ccc;
          }
        </style>

        <h1>MGOIS tailor summary</h1>
        ${clone.innerHTML}
      `);

      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  });

  function sync() {
    const outfit = root.querySelector(
      'select[name="outfit"]'
    )?.value;

    box.querySelectorAll('[data-group="Dupatta"]').forEach((field) => {
      field.hidden = outfit === 'two-piece';
    });
  }

  new MutationObserver(sync).observe(
    root.querySelector('.mgois-fields'),
    {
      childList: true,
    }
  );

  sync();
})();