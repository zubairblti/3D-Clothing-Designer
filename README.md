# MGOIS 3D Clothing Designer

A WordPress plugin for customizing Pakistani women's outfits in an interactive 3D design studio. Customers can configure Qamees, Shalwar, and Dupatta, select fabrics and colours, apply embroidery designs, enter tailoring measurements, and preview their outfit before adding the custom design to the WooCommerce cart.

The plugin includes a WordPress admin dashboard for managing studio settings, pricing, fabrics, colours, and customer-facing availability.

---

## Features

### 1. Outfit Customization

- **Outfit types:** Switch between 2 Piece and 3 Piece outfits.
- **Garments:** Customize Qamees, Shalwar / Bottom, and Dupatta.
- **Dupatta availability:** Dupatta becomes available when the customer selects a 3 Piece outfit.
- **Individual garment configuration:** Configure supported options for each available garment.

### 2. Qamees Customization

- **Neckline styles:** Round / Gol, V, Button Patti, Open Patti, Square, and Sweetheart.
- **Sleeve options:** Select sleeve lengths ranging from sleeveless to full sleeves.
- **Sleeve finishes:** Button Kaff, Plain Kaff, and Open sleeves on supported sleeved styles.
- **Embroidery placement:** Apply supported embroidery designs to the Gala, Daman, or sleeves.

### 3. Shalwar / Bottom Customization

Available bottom styles include:

- Classic Shalwar
- Patiala
- Straight Pajama
- Churidar
- Straight Trouser
- Wide-leg Trouser

Pocket selections are recorded as tailoring instructions in the design summary.

### 4. Fabric and Colour Selection

- Select fabrics for the currently selected garment.
- Choose from available colour swatches.
- Preview fabric and colour changes in the 3D studio.
- Display the configured fabric and colour options according to their availability.
- Load saved fabric and colour settings from the WordPress backend.

### 5. Embroidery System

- Choose from built-in Qamees and Dupatta embroidery templates.
- Enable or disable embroidery.
- Select supported Qamees embroidery placements: Gala, Daman, and sleeves.
- Dupatta embroidery motifs repeat along the border.
- Some neckline embroidery designs follow the neckline shape.

Embroidery rendering depends on the available templates and their supported placement configuration.

### 6. Interactive 3D Preview

- Live 3D garment preview.
- Rotate and zoom the garment.
- Switch between front, back, and side views.
- Reset the camera view.
- Preview supported garment, fabric, colour, and embroidery changes.
- Full-screen preview support.
- Save a design preview image for WooCommerce order records.

The 3D preview is a visual garment mockup. Not every tailoring selection produces a visible 3D change.

### 7. Tailoring Details and Measurements

- Enter body measurements or measurements from an existing garment.
- Switch between inches and centimetres.
- Supported measurement fields include:
  - Bust
  - Waist
  - Hips
  - Height
  - Shoulder
  - Qamees Length
  - Gala Depth
  - Back Gala Depth
  - Sleeve Length
  - Ghera
  - Border Width
- Add special instructions and tailoring notes.
- Review selections in the live tailor summary.

Some options, including pocket selection, fit, occasion, lining, and tassels, are recorded as tailoring instructions rather than visual 3D modifications.

---

## WordPress Admin Dashboard

The plugin provides a separate top-level WordPress admin menu:

**MGOIS 3D Designer**

The dashboard is designed to manage the customer-facing design studio from one place.

### 1. Overview Dashboard

Displays an overview of the current studio configuration:

- Number of active fabrics.
- Total configured fabrics.
- Number of available colours.
- Total configured colours.
- Current base outfit price.
- Designer availability status.
- Quick links to pricing, catalog, and general settings.

### 2. General Settings

Manage the basic design studio configuration:

- Enable or disable the design studio.
- Set the default outfit.
- Set the default garment.
- Set the default fabric.
- Set the default colour.

Default selections are validated against the available configuration.

### 3. Pricing Management

Manage the prices used by the server-side WooCommerce cart calculation.

Available pricing fields:

- Base Price
- 2 Piece Price
- 3 Piece Price
- Qamees Adjustment
- Shalwar Adjustment
- Dupatta Adjustment

Additional functionality:

- Enable or disable individual garment price adjustments.
- Use the configured WooCommerce currency symbol.
- Validate prices as non-negative values.
- Recalculate the design price on the server instead of trusting a client-submitted price.

The final cart price is calculated using the plugin's server-side pricing rules.

### 4. Fabrics Management

Manage available fabrics through the admin catalog.

Supported operations:

- Add new fabrics.
- Edit fabric names.
- Update fabric descriptions.
- Enable or disable fabrics.
- Set display order using sort numbers.
- Delete existing fabrics.
- Save catalog changes.

Each fabric uses a unique ID and a display label.

### 5. Colours Management

Manage the available colour catalog.

Supported operations:

- Add new colours.
- Edit colour names.
- Select HEX colour values using a colour picker.
- Enable or disable colours.
- Set display order.
- Delete colours.
- Save catalog changes.

Active fabric and colour options are loaded into the customer-facing designer through the saved configuration.

### 6. Additional Configuration Sections

The admin navigation also includes dedicated sections for:

- Garments & Styles
- Embroidery
- Measurements
- Tailoring
- Advanced Settings

These sections are reserved for their respective configuration implementations. Existing renderer functionality remains protected where the corresponding backend configuration has not yet been implemented.

---

## WooCommerce Integration

The plugin integrates with WooCommerce to allow customers to purchase customized outfits.

### Cart and Checkout

- Customers can add their configured design to the WooCommerce cart.
- The configured outfit type determines the applicable pricing.
- The server recalculates the design price using validated configuration data.
- Customer-submitted prices are not treated as authoritative.
- Design information is carried with the cart item.

### Order Management

The plugin stores the customized design information with the WooCommerce order.

Order information can include:

- Selected outfit type.
- Selected garments.
- Fabric selections.
- Colour selections.
- Supported style selections.
- Embroidery configuration.
- Tailoring options.
- Measurements and measurement units.
- Special instructions.
- Design preview image.

The saved design information allows the store administrator to review the customer's customization details when processing an order.

### Order Preview

- Generate and save a design preview image.
- Associate the preview with the relevant order information.
- Validate order items when retrieving their design preview.
- Preserve historical order metadata when current configuration settings change.

The preview is intended as a visual reference for production and is not a substitute for the customer's actual tailoring measurements.

---

## Backend Security and Validation

The admin configuration and pricing system includes security and validation measures:

- WordPress capability checks using `manage_options`.
- Nonce verification for catalog actions.
- WordPress settings API integration.
- Sanitization of submitted settings.
- Sanitization of catalog IDs and labels.
- Validation of HEX colour values.
- Validation of non-negative prices.
- Validation of default outfit and garment selections.
- Validation of enabled default fabrics and colours.
- Escaping of admin output.
- Server-side design and pricing validation.

The plugin also maintains compatibility with previously saved configuration data through default settings and configuration normalization.

---

## Requirements

- WordPress installation.
- WooCommerce installed and activated for cart and checkout functionality.
- PHP version compatible with the installed WordPress and WooCommerce versions.
- A browser with WebGL support for the interactive 3D preview.
- Complete plugin directory, including JavaScript files, GLB models, textures, and vendor assets.

The supplied plugin assets run without requiring a separate JavaScript build process.

---

## Installation

1. Copy the `mgois-3d-clothing-designer` folder into:

   `wp-content/plugins/`

2. Alternatively, ZIP the plugin folder and upload it through:

   **WordPress Dashboard → Plugins → Add New Plugin → Upload Plugin**

3. Activate **MGOIS 3D Clothing Designer** from the Plugins page.

4. Ensure WooCommerce is installed and activated if you want to use cart and checkout functionality.

5. Open the **Customize Design** page. On activation, the plugin creates a page with the `customize-design` slug if a page with that slug does not already exist.

6. To use the designer on another page, insert the following shortcode:

   `[mgois_customize_design]`

7. Open **MGOIS 3D Designer** from the WordPress admin sidebar to manage the available backend settings.

---

## Using the Customer Design Studio

1. Open the designer page.
2. Select the outfit type: 2 Piece or 3 Piece.
3. Select the garment you want to customize.
4. Choose the available fabric, colour, and supported style options.
5. Open the embroidery section and configure supported templates and placements.
6. Enter measurements and special tailoring instructions.
7. Review the live tailor summary.
8. Review the 3D preview.
9. Add the customized design to the WooCommerce cart.
10. Complete checkout through WooCommerce.

---

## Project Structure

| Path | Purpose |
| --- | --- |
| `mgois-3d-clothing-designer.php` | Main plugin file, initialization, shortcode registration, asset loading, and default page creation |
| `includes/cart.php` | WooCommerce cart integration, design validation, server-side pricing, order metadata, and preview handling |
| `includes/admin.php` | WordPress admin dashboard, settings registration, catalog management, sanitization, and configuration handling |
| `assets/css/designer.css` | Customer-facing designer layout and responsive styling |
| `assets/css/admin.css` | WordPress admin dashboard styling |
| `assets/js/designer-final.js` | Three.js preview, garment controls, fabric and colour updates, and embroidery rendering |
| `assets/js/tailor-details.js` | Tailoring options, measurements, notes, live summary, and displayed pricing |
| `assets/js/unit-conversion.js` | Inches and centimetres conversion |
| `assets/models/` | Bundled 3D garment models and geometry assets |
| `assets/textures/` | Garment textures and related visual assets |
| `assets/vendor/THREE-LICENSE.txt` | Third-party Three.js license notice |

Additional PHP, JavaScript, CSS, and model files may be present as the project evolves.

---

## Development Checks

Run PHP syntax checks:

```bash
php -l mgois-3d-clothing-designer.php
php -l includes/admin.php
php -l includes/cart.php
```

Run JavaScript syntax checks:

```bash
node --check assets/js/designer-final.js
node --check assets/js/tailor-details.js
node --check assets/js/unit-conversion.js
```

Check the Git changes:

```bash
git status
git diff --check
git diff
```

### Manual Testing

After making changes, verify:

- 2 Piece and 3 Piece outfit switching.
- Garment switching and supported style selections.
- Fabric and colour changes in the 3D preview.
- Embroidery templates and placements.
- Measurement entry and unit conversion.
- Live tailor summary.
- Admin settings save and reload.
- Fabric and colour add, edit, delete, enable/disable, and ordering.
- Frontend synchronization after catalog changes.
- WooCommerce cart pricing.
- Checkout and order creation.
- Order design information and preview retrieval.
- Historical orders after configuration changes.
- Responsive behavior on desktop, tablet, and mobile.
- PHP and JavaScript syntax.

---

## Licensing

The bundled Three.js license notice is available at:

`assets/vendor/THREE-LICENSE.txt`

The repository currently has no project-level license covering the plugin code or bundled garment assets. Third-party assets remain subject to their respective licenses.
