# MGOIS 3D Clothing Designer

A WordPress plugin for previewing women's Pakistani outfits in 3D. Customize a qamees, shalwar, and dupatta, then review the selected styles and measurements in a live tailor summary.

## Features

- **Outfits:** Switch between 2-piece and 3-piece outfits and customize each available garment individually.
- **Qamees:** Choose Round / Gol, V, Button Patti, Open Patti, Square, or Sweetheart gala. Set sleeve length from sleeveless to full, with Button Kaff, Plain Kaff, or Open sleeves on sleeved styles.
- **Shalwar:** Choose Classic Shalwar, Patiala, Straight Pajama, Churidar, Straight Trouser, or Wide-leg Trouser. The pocket selection is recorded in the tailor summary.
- **Fabric and colours:** Change fabric and colour for the selected garment and see the result in the preview.
- **Embroidery:** Choose from built-in qamees and dupatta templates. Place qamees embroidery on the gala, daman, or sleeves. Dupatta motifs repeat along the border.
- **3D preview:** Rotate and zoom the garment or switch directly to the front, back, or side view.
- **Tailoring details:** Enter body or existing-garment measurements in inches or centimetres, add notes, and review the live summary.

## Requirements

- A running WordPress site.
- A browser with WebGL support for the interactive preview.
- The complete plugin folder, including the bundled JavaScript, GLB models, and textures. The supplied files run without a build step.

## Installation

1. Copy the `mgois-3d-clothing-designer` folder into `wp-content/plugins/`. To install through the WordPress dashboard, ZIP that folder and use **Plugins → Add New Plugin → Upload Plugin**.
2. Activate **MGOIS 3D Clothing Designer** from **Plugins**.
3. Open **Customize Design** from **Pages**. On activation, the plugin creates this page with the `customize-design` slug if a page with that slug does not already exist.
4. To use the studio on an existing or different page, insert this shortcode and publish or update the page.

```text
[mgois_customize_design]
```

## Using the studio

1. Open **Outfit** and select the outfit type and garment piece. Choose **3 Piece** to make Dupatta available.
2. Use **Fabric**, **Style**, and **Select variants** to configure the selected garment.
3. Open **Templates**, turn on embroidery, and choose a design. For qamees, choose the placement in the same tab.
4. Enter measurements and notes in the right panel and check the live tailor summary.

The preview is a visual garment mockup. Pocket choices are tailoring instructions, and some neckline finishes are rendered on the existing garment surface. The plugin keeps tailoring inputs in browser session storage. It has no built-in checkout or server-side design storage.

## Project structure

| Path | Purpose |
| --- | --- |
| `mgois-3d-clothing-designer.php` | Registers the shortcode, loads assets, and creates the default page on activation |
| `assets/css/designer.css` | Responsive studio layout and controls |
| `assets/js/designer-final.js` | Active garment controls, Three.js preview, and embroidery rendering |
| `assets/js/tailor-details.js` | Tailoring options, measurements, notes, and live summary |
| `assets/js/unit-conversion.js` | Measurement unit conversion |
| `assets/models/` and `assets/textures/` | Bundled garment geometry and texture assets |
| `assets/vendor/THREE-LICENSE.txt` | Third-party license notice for Three.js |

## Development checks

```sh
php -l mgois-3d-clothing-designer.php
node --check assets/js/designer-final.js
node --check assets/js/tailor-details.js
node --check assets/js/unit-conversion.js
```

After changing the preview, open the shortcode page in WordPress and check outfit switching, garment styles, embroidery placement, and a narrow viewport.

## Licensing

The bundled Three.js license notice is in [THREE-LICENSE.txt](assets/vendor/THREE-LICENSE.txt). The repository currently has no project-level license covering the plugin code or bundled garment assets.
