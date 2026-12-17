(() => {
  const root = document.querySelector(".mgois-designer");

  if (!root) {
    return;
  }

  const fields = root.querySelector(".mgois-fields");
  const panel = root.querySelector(".mgois-panel");
  const style = root.querySelector(".mgois-style-details");
  const saved = JSON.parse(
    sessionStorage.getItem("mgois_tailor_state") || "{}"
  );

  const data = {
    units: saved.units || "in",
    basis: saved.basis || "body",
    values: saved.values || {},
    choices: saved.choices || {},
    notes: saved.notes || "",
  };

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));

  const form = document.createElement("div");
  form.className = "mgois-tailor-details";

  form.innerHTML = `
    <details>
      <summary>Design basics</summary>
      <div class="mgois-advanced-grid">
        <label>
          Occasion
          <select data-k="occasion">
            <option>Everyday</option>
            <option>Festive</option>
            <option>Formal</option>
          </select>
        </label>

        <label>
          Fit
          <select data-k="fit">
            <option>Fitted</option>
            <option selected>Regular</option>
            <option>Loose</option>
            <option>Match my sample</option>
          </select>
        </label>
      </div>
    </details>

    <div class="mgois-option-groups"></div>

    <details>
      <summary>Measurements</summary>

      <div class="mgois-measure-head">
        <label>
          Basis
          <select data-meta="basis">
            <option value="body">Body</option>
            <option value="garment">Garment</option>
          </select>
        </label>

        <label>
          Units
          <select data-meta="units">
            <option value="in">Inches</option>
            <option value="cm">Centimetres</option>
          </select>
        </label>
      </div>

      <p class="mgois-measure-help">
        Circumferences go around the body. Widths are measured flat.
        Finished lengths run end to end.
      </p>

      <details open>
        <summary>Shared Body</summary>
        <div
          class="mgois-tailor-measures"
          data-measure-group="Shared"
        ></div>
      </details>

      <div
        class="mgois-tailor-measures"
        data-measure-group="active"
      ></div>

      <details>
        <summary>Advanced / Tailor to confirm</summary>
        <div
          class="mgois-tailor-measures"
          data-measure-group="advanced"
        ></div>
      </details>
    </details>

    <details>
      <summary>Custom notes</summary>

      <label class="mgois-notes-field">
        Special instructions
        <textarea
          data-k="notes"
          rows="3"
          placeholder="Add instructions for your tailor"
        ></textarea>
      </label>
    </details>

    <section
      class="mgois-live-summary"
      aria-live="polite"
    ></section>
  `;

  panel.prepend(form);
  let cartDesign;
  style.append(
    form.firstElementChild,
    form.querySelector(".mgois-option-groups")
  );

  for (const control of style.querySelectorAll("[data-k]")) {
    const value = data.choices[control.dataset.k];

    if (
      [...control.options].some(
        (option) => option.value === value
      )
    ) {
      control.value = value;
    }

    data.choices[control.dataset.k] = control.value;
  }

  const definitions = {
    qamees: [
      [
        "Cut",
        "q_cut",
        [
          "Straight — Tailoring detail",
          "A-line — Tailoring detail",
          "Flared — Tailoring detail",
          "Panelled — Tailoring detail",
        ],
      ],
      [
        "Back gala",
        "back_neck",
        ["Closed / high", "Round", "V"],
      ],
      [
        "Lining",
        "lining",
        ["None", "Partial", "Full"],
      ],
      [
        "Closure",
        "opening",
        ["Pullover", "Front placket", "Buttons"],
      ],
      [
        "Daman",
        "daman",
        ["Straight", "Rounded", "Custom"],
      ],
      [
        "Chaak",
        "chaak",
        ["No", "Yes"],
      ],
      [
        "Pockets",
        "q_pockets",
        ["None", "Side seam", "Front"],
      ],
      [
        "Sleeve shape",
        "sleeve_shape",
        ["Straight", "Fitted", "Bell", "Loose"],
      ],
      [
        "Cuff detail",
        "sleeve_finish",
        ["Plain", "Button cuff", "Elastic", "Slit cuff"],
      ],
      [
        "Embroidery technique",
        "q_technique",
        [
          "Machine thread",
          "Hand thread / resham",
          "Adda work",
          "Zari / tilla",
        ],
      ],
      [
        "Thread colour",
        "q_thread",
        ["Match garment", "Contrast", "Gold", "Silver"],
      ],
      [
        "Coverage",
        "q_coverage",
        ["Light", "Medium", "Heavy"],
      ],
      [
        "Neckline width type",
        "gala_type",
        ["Standard", "Custom"],
      ],
    ],

    shalwar: [
      [
        "Waistband",
        "waistband",
        ["Elastic", "Naara / drawstring", "Fixed band"],
      ],
      [
        "Finish",
        "bottom_finish",
        ["Plain", "Cuff", "Lace / piping"],
      ],
      [
        "Embroidery",
        "b_embroidery",
        ["Off", "On"],
      ],
      [
        "Paincha finish",
        "paincha_finish",
        ["Plain", "Embroidered", "Piping"],
      ],
      [
        "Embroidery technique",
        "b_technique",
        [
          "Machine thread",
          "Hand thread / resham",
          "Zari / tilla",
        ],
      ],
      [
        "Placement",
        "b_place",
        ["Paincha", "Waistband"],
      ],
      [
        "Thread colour",
        "b_thread",
        ["Match garment", "Contrast", "Gold"],
      ],
      [
        "Coverage",
        "b_coverage",
        ["Light", "Medium", "Heavy"],
      ],
    ],

    dupatta: [
      [
        "Edge / border finish",
        "dupatta_finish",
        [
          "Plain hem",
          "Piping",
          "Lace / gota",
          "Embroidered border",
        ],
      ],
      [
        "Tassels",
        "tassels",
        ["Off", "On"],
      ],
      [
        "Embroidery technique",
        "d_technique",
        [
          "Machine thread",
          "Hand thread / resham",
          "Zari / tilla",
        ],
      ],
      [
        "Thread colour",
        "d_thread",
        ["Match garment", "Contrast", "Gold"],
      ],
      [
        "Coverage",
        "d_coverage",
        ["Light", "Medium", "Heavy"],
      ],
    ],
  };

  const groups = style.querySelector(".mgois-option-groups");

  for (const [garment, options] of Object.entries(definitions)) {
    const details = document.createElement("details");

    details.dataset.pieceOptions = garment;
    details.innerHTML = `
      <summary>Tailoring instructions</summary>
      <div class="mgois-advanced-grid"></div>
    `;

    const grid = details.querySelector("div");

    for (const [label, key, values] of options) {
      const field = document.createElement("label");

      field.dataset.choice = key;
      field.textContent = label;

      const select = document.createElement("select");

      select.dataset.k = key;

      select.replaceChildren(
        ...values.map((value) => new Option(value, value))
      );

      select.value = values.includes(data.choices[key])
        ? data.choices[key]
        : values[0];

      data.choices[key] = select.value;

      field.append(select);
      grid.append(field);
    }

    groups.append(details);
  }

  const measures = [
    ["Shared", "bust", "Bust / chest", "circumference"],
    ["Shared", "waist", "Natural waist", "circumference"],
    ["Shared", "hips", "Hips", "circumference"],
    ["Shared", "height", "Optional height", "finished length"],
    ["qamees", "shoulder", "Shoulder width", "laid-flat width"],
    ["qamees", "q_length", "Qamees length", "finished length"],
    ["qamees", "gala_front", "Front gala depth", "finished length"],
    ["qamees", "gala_back", "Back gala depth", "finished length"],
    ["qamees", "gala_width", "Neckline width", "laid-flat width"],
    ["qamees", "sleeve", "Exact sleeve length", "finished length"],
    ["shalwar", "bottom_waist", "Waist at waistband", "circumference"],
    [
      "shalwar",
      "bottom_length",
      "Outside length (waistband to hem)",
      "finished length",
    ],
    ["shalwar", "paincha", "Paincha opening", "laid-flat width"],
    ["dupatta", "d_length", "Finished dupatta length", "finished length"],
    ["dupatta", "d_width", "Finished dupatta width", "laid-flat width"],
    ["advanced", "armhole", "Armhole", "circumference"],
    ["advanced", "bicep", "Bicep", "circumference"],
    ["advanced", "elbow", "Elbow", "circumference"],
    ["advanced", "wrist", "Wrist", "circumference"],
    ["advanced", "rise", "Rise", "finished length"],
    ["advanced", "inseam", "Inseam", "finished length"],
    ["advanced", "q_ghera", "Ghera", "laid-flat width"],
    ["advanced", "border_width", "Border width", "laid-flat width"],
  ];

  measures.forEach(([group, key, label, type]) => {
    const l = document.createElement("label");

    l.className = "mgois-measure-field";
    l.dataset.measureKey = key;
    l.dataset.piece = group;

    l.innerHTML = `
      <span>
        ${label}
        <em>(${type})</em>
      </span>

      <input
        type="number"
        min="0"
        step="0.01"
        data-measure="${key}"
        inputmode="decimal"
      >

      <small>
        ${type === "circumference"
        ? "Tape around the body or garment as labelled."
        : type === "laid-flat width"
          ? "Measure straight across the flat garment, not around the body."
          : "Measure end to end."
      }
      </small>
    `;

    const input = l.querySelector("input");

    input.value = data.values[key] ?? "";

    form
      .querySelector(
        `[data-measure-group="${group === "Shared"
          ? "Shared"
          : group === "advanced"
            ? "advanced"
            : "active"
        }"]`
      )
      .append(l);
  });

  form.querySelector('[data-meta="units"]').value = data.units;
  form.querySelector('[data-meta="basis"]').value = data.basis;
  form.querySelector('[data-k="notes"]').value = data.notes || "";

  function baseSelect(name) {
    return fields.querySelector('select[name="' + name + '"]');
  }

  function outfit() {
    return baseSelect("outfit")?.value || "two-piece";
  }

  function piece() {
    return baseSelect("piece")?.value || "qamees";
  }

  function optionApplies(key, garment, design) {
    if (key === "sleeve_finish" || key === "sleeve_shape") {
      if (design?.qamees.sleeve === "sleeveless") {
        return false;
      }

      if (
        key === "sleeve_finish" &&
        design?.qamees.sleeveFinish === "open"
      ) {
        return false;
      }
    }

    if (!/_(technique|place|thread|coverage)$/.test(key)) {
      return true;
    }

    if (garment === "shalwar") {
      return data.choices.b_embroidery === "On";
    }

    return Boolean(
      design?.[garment].embroidery &&
      design[garment].embroidery !== "plain"
    );
  }

  function visibility() {
    const garment = piece();
    const design = root.getMgoisDesign?.();

    for (const group of groups.querySelectorAll("[data-piece-options]")) {
      group.hidden = group.dataset.pieceOptions !== garment;

      if (group.hidden) {
        group.open = false;
      }

      for (const field of group.querySelectorAll("[data-choice]")) {
        field.hidden = !optionApplies(
          field.dataset.choice,
          group.dataset.pieceOptions,
          design
        );
      }
    }

    form.querySelectorAll("[data-measure-key]").forEach((field) => {
      const group = field.dataset.piece;
      const key = field.dataset.measureKey;

      let show =
        group === "Shared" ||
        group === garment ||
        (group === "advanced" && garment !== "dupatta");

      if (group === "dupatta") {
        show = show && design?.dupatta.size === "custom";
      }

      if (key === "gala_width") {
        show = show && data.choices.gala_type === "Custom";
      }

      if (key === "sleeve") {
        show = show && design?.qamees.sleeve !== "sleeveless";
      }

      field.hidden = !show;
    });

    form
      .querySelector('[data-measure-group="advanced"]')
      .closest("details").hidden = garment === "dupatta";

    renderSummary();
  }

  function persist() {
    data.units = form.querySelector('[data-meta="units"]').value;
    data.basis = form.querySelector('[data-meta="basis"]').value;
    data.notes = form.querySelector('[data-k="notes"]').value;

    sessionStorage.setItem(
      "mgois_tailor_state",
      JSON.stringify(data)
    );
  }

  function summaryRows(rows) {
    return (
      '<dl class="mgois-summary-rows">' +
      rows
        .map(
          ([label, value]) =>
            "<div><dt>" +
            esc(label) +
            "</dt><dd>" +
            esc(value) +
            "</dd></div>"
        )
        .join("") +
      "</dl>"
    );
  }

  function summaryMeasurements(group, sleeveless = false) {
    const units = data.units === "in" ? "in" : "cm";

    return measures
      .filter(
        ([section, key]) =>
          section === group &&
          data.values[key] != null &&
          data.values[key] !== "" &&
          !(key === "sleeve" && sleeveless)
      )
      .map(([, key, label]) => [
        label,
        data.values[key] + " " + units,
      ]);
  }

  function renderSummary() {
    const summary = form.querySelector(".mgois-live-summary");
    const design = root.getMgoisDesign?.();

    const { fabrics, colours, necklines } = MGOISDesigner.config;

    const threePiece = outfit() === "three-piece";

    const garments = threePiece
      ? ["qamees", "shalwar", "dupatta"]
      : ["qamees", "shalwar"];

    const titles = {
      qamees: "Qamees",
      shalwar: "Shalwar / Bottom",
      dupatta: "Dupatta",
    };

    const sleeves = {
      sleeveless: "Sleeveless",
      quarter: "Quarter",
      half: "Half",
      "three-quarter": "Three-quarter",
      full: "Full",
    };

    const finishes = {
      cuff: "Button Kaff",
      plain: "Plain Kaff",
      open: "Open sleeves",
    };

    const basis =
      data.basis === "body"
        ? "Body measurements"
        : "Existing garment measurements";

    const units =
      data.units === "in"
        ? "Inches"
        : "Centimetres";

    const shared = summaryMeasurements("Shared");
    const advanced = summaryMeasurements("advanced");

    const cut =
      data.choices.q_cut?.replace(
        /\s+[^\w\s]\s+Tailoring detail$/,
        ""
      ) || "Straight";

    const overview = [
      ["Occasion", data.choices.occasion],
      ["Fit", data.choices.fit],
    ];

    const sections = [
      {
        title: "Design details",
        rows: [
          ...overview,
          ["Measurement basis", basis],
          ["Units", units],
        ],
      },
    ];

    let html =
      '<header class="mgois-summary-header"><h3>Current design</h3>' +
      "<span>" +
      (threePiece ? "3 Piece" : "2 Piece") +
      "</span></header>" +
      '<p class="mgois-summary-meta">' +
      basis +
      ' <span aria-hidden="true">&middot;</span> ' +
      units +
      "</p>" +
      summaryRows(overview);

    for (const part of garments) {
      const garment = design?.[part];
      const rows = [];

      if (garment) {
        rows.push(
          ["Fabric", fabrics[garment.fabric]],
          ["Colour", colours[garment.colour]?.label]
        );

        if (part === "qamees") {
          rows.push(
            ["Cut", cut],
            ["Front gala", necklines[garment.neckline]],
            ["Sleeve length", sleeves[garment.sleeve]]
          );

          if (garment.sleeve !== "sleeveless") {
            rows.push([
              "Sleeve finish",
              finishes[garment.sleeveFinish],
            ]);
          }
        } else if (part === "shalwar") {
          rows.push(
            ["Style", garment.bottomType],
            ["Waistband", data.choices.waistband],
            ["Finish", data.choices.bottom_finish],
            [
              "Pocket",
              garment.bottomPocket === "with"
                ? "With pocket"
                : "Without pocket",
            ]
          );
        } else {
          rows.push(
            [
              "Size",
              garment.size === "custom" ? "Custom" : "Standard",
            ],
            ["Border finish", data.choices.dupatta_finish],
            ["Tassels", data.choices.tassels]
          );
        }

        const template = root.dataset[part + "Template"];

        if (part !== "shalwar") {
          rows.push([
            "Embroidery",
            template ||
            (garment.embroidery === "plain" ? "Off" : "On"),
          ]);
        }

        if (template) {
          rows.push([
            "Placement",
            part === "qamees"
              ? root.dataset.qameesPlacement
              : "Dupatta border",
          ]);
        }
      }

      const featured = [
        "q_cut",
        "waistband",
        "bottom_finish",
        "dupatta_finish",
        "tassels",
      ];

      const instructions = definitions[part]
        .filter(
          ([, key]) =>
            !featured.includes(key) &&
            optionApplies(key, part, design)
        )
        .map(([label, key]) => [
          label,
          data.choices[key],
        ]);

      const measurements = summaryMeasurements(
        part,
        garment?.sleeve === "sleeveless"
      );

      sections.push({
        title: titles[part],
        rows: [
          ...rows,
          ...instructions,
          ...measurements,
        ].filter(([, value]) => value),
      });

      html +=
        '<section class="mgois-summary-garment"><h4>' +
        titles[part] +
        "</h4>" +
        summaryRows(
          rows.filter(([, value]) => value)
        ) +
        (measurements.length
          ? "<h5>Measurements</h5>" +
          summaryRows(measurements)
          : '<p class="mgois-summary-empty">No garment measurements entered</p>') +
        "<details><summary>Tailoring instructions</summary>" +
        summaryRows(instructions) +
        "</details>" +
        "</section>";
    }

    if (shared.length) {
      html +=
        '<section class="mgois-summary-garment"><h4>Shared measurements</h4>' +
        summaryRows(shared) +
        "</section>";
    }

    if (advanced.length) {
      html +=
        '<section class="mgois-summary-garment"><h4>Advanced measurements</h4>' +
        summaryRows(advanced) +
        "</section>";
    }

    if (data.notes) {
      html +=
        '<section class="mgois-summary-garment"><h4>Custom notes</h4>' +
        '<p class="mgois-summary-notes">' +
        esc(data.notes) +
        "</p></section>";
    }

    summary.innerHTML = html;

    if (shared.length) {
      sections.push({
        title: "Shared measurements",
        rows: shared,
      });
    }

    if (advanced.length) {
      sections.push({
        title: "Advanced measurements",
        rows: advanced,
      });
    }

    cartDesign = design
      ? {
        outfit: outfit(),
        garments: Object.fromEntries(
          garments.map((part) => [part, design[part]])
        ),
        sections,
        notes: data.notes,
      }
      : null;

    const addToCart = panel.querySelector(".mgois-add-to-cart");

    const price = panel.querySelector("[data-mgois-price]");
    const prices = MGOISDesigner.prices;
    if (price && prices) {
      price.innerHTML = outfit() === "three-piece" ? prices.threePiece : prices.twoPiece;
    }

    if (
      addToCart &&
      addToCart.getAttribute("aria-busy") !== "true"
    ) {
      addToCart.disabled = !cartDesign;
    }
  }

  fields.addEventListener("change", (event) => {
    if (event.target.matches("select")) {
      visibility();
    }
  });

  style.addEventListener("change", (event) => {
    const key = event.target.dataset.k;

    if (!key) {
      return;
    }

    data.choices[key] = event.target.value;

    persist();
    visibility();
  });

  form.addEventListener("change", () => {
    persist();
    renderSummary();
  });

  form.addEventListener("input", (event) => {
    if (event.target.matches("[data-measure]")) {
      data.values[event.target.dataset.measure] =
        event.target.value;
    } else if (!event.target.matches("textarea")) {
      return;
    }

    persist();
    renderSummary();
  });

  const addToCart = panel.querySelector(".mgois-add-to-cart");

  if (addToCart && MGOISDesigner.cart) {
    const status = panel.querySelector(".mgois-cart-status");
    const overlay = panel.querySelector(".mgois-cart-overlay");

    overlay.addEventListener("cancel", (event) => {
      event.preventDefault();
    });

    function resetCartButton() {
      if (overlay.open) {
        overlay.close();
      }

      overlay.hidden = true;

      addToCart.removeAttribute("aria-busy");
      addToCart.disabled = !cartDesign;
    }

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        resetCartButton();
        status.hidden = true;
        lastAttempt = null;
      }
    });

    let lastAttempt;

    addToCart.addEventListener("click", async () => {
      if (!cartDesign || addToCart.disabled) {
        return;
      }

      const design = JSON.stringify(cartDesign);

      if (lastAttempt?.design !== design) {
        const bytes = crypto.getRandomValues(
          new Uint8Array(16)
        );

        const requestId = Array.from(
          bytes,
          (byte) => byte.toString(16).padStart(2, "0")
        ).join("");

        let preview = "";

        try {
          preview = root.captureMgoisPreview?.() || "";
        } catch {
          // Keep ordering available if the browser cannot capture the preview.
        }

        lastAttempt = {
          design,
          requestId,
          preview,
        };
      }

      addToCart.disabled = true;
      addToCart.setAttribute("aria-busy", "true");

      status.hidden = false;
      status.textContent = "Adding your outfit to the cart…";

      const request = new AbortController();

      const timeout = setTimeout(
        () => request.abort(),
        15000
      );

      try {
        overlay.hidden = false;
        overlay.showModal();

        const { endpoint, nonce } = MGOISDesigner.cart;

        const body = new URLSearchParams({
          action: "mgois_add_design",
          nonce,
          ...lastAttempt,
        });

        const response = await fetch(endpoint, {
          method: "POST",
          credentials: "same-origin",
          signal: request.signal,
          body,
        });

        const result = await response.json();

        if (
          !response.ok ||
          !result.success ||
          !result.data?.cartUrl
        ) {
          throw new Error(
            result.data?.message ||
            "Your outfit could not be added. Please try again."
          );
        }

        window.location.assign(result.data.cartUrl);
      } catch (error) {
        if (request.signal.aborted) {
          const viewCart = document.createElement("a");

          viewCart.href = MGOISDesigner.cart.cartUrl;
          viewCart.textContent = "View cart";

          status.replaceChildren(
            "The store took too long to respond. Check your cart before retrying. ",
            viewCart
          );
        } else {
          status.textContent =
            error instanceof SyntaxError ||
              error instanceof TypeError
              ? "Could not reach the cart. Please try again."
              : error.message;
        }

        resetCartButton();
      } finally {
        clearTimeout(timeout);
      }
    });
  }

  root.addEventListener(
    "mgois:embroidery-template",
    renderSummary
  );

  visibility();
})();
