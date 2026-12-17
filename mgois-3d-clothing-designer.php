<?php
/**
 * Plugin Name: MGOIS 3D Clothing Designer
 * Description: Standalone Three.js clothing preview with a shortcode-driven designer page.
 * Version: 1.0.33
 * Author: MGOIS
 */

defined('ABSPATH') || exit;

define('MGOIS_CD_VERSION', '1.0.33');
define('MGOIS_CD_DIR', plugin_dir_path(__FILE__));
define('MGOIS_CD_URL', plugin_dir_url(__FILE__));

require_once MGOIS_CD_DIR . 'includes/admin.php';
require_once MGOIS_CD_DIR . 'includes/cart.php';

function mgois_cd_config() {
    $base = array(
        'outfits' => array(
            'two-piece' => '2 Piece',
            'three-piece' => '3 Piece',
        ),
        'pieces' => array(
            'qamees' => 'Qamees',
            'shalwar' => 'Shalwar / Bottom',
            'dupatta' => 'Dupatta',
        ),
        'fabrics' => array(
            'lawn' => 'Lawn',
            'cotton' => 'Cotton',
            'net' => 'Net',
        ),
        'colours' => array(
            'ivory' => array('label' => 'Ivory', 'hex' => '#efe7dc'),
            'rose' => array('label' => 'Rose', 'hex' => '#bc7184'),
            'emerald' => array('label' => 'Emerald', 'hex' => '#2f695c'),
            'midnight' => array('label' => 'Midnight', 'hex' => '#293447'),
        ),
        'necklines' => array(
            'round' => 'Round / Gol',
            'v' => 'V neckline',
            'patti' => 'Button Patti',
            'open-patti' => 'Open Patti',
            'square' => 'Square gala',
            'sweetheart' => 'Sweetheart gala',
        ),
        'sleeves' => array(
            'quarter' => 'Quarter sleeves',
            'half' => 'Half sleeves',
            'three-quarter' => 'Three-quarter sleeves',
            'full' => 'Full sleeves',
        ),
        'embroidery' => array(
            'plain' => 'Plain',
            'neckline' => 'Neckline Embroidery',
            'border' => 'Border Embroidery',
        ),
    );
    $settings = mgois_cd_get_settings();
    foreach (array('fabrics','colours') as $group) {
        if (!empty($settings[$group]) && is_array($settings[$group])) {
            $base[$group] = array();
            foreach ($settings[$group] as $id => $item) {
                if (empty($item['enabled'])) continue;
                $base[$group][$id] = $group === 'colours'
                    ? array('label' => $item['label'], 'hex' => $item['hex'])
                    : $item['label'];
            }
        }
    }
    return $base;
}

function mgois_cd_model_urls() {
    $models = array();

    foreach (array('round', 'v') as $neckline) {
        foreach (array('quarter', 'half', 'three-quarter', 'full') as $sleeve) {
            $key = $neckline . '-' . $sleeve;
            $path = 'assets/models/outfit-' . $key . '.glb';

            if (!is_file(MGOIS_CD_DIR . $path)) {
                continue;
            }

            $hash = hash_file('sha256', MGOIS_CD_DIR . $path);
            $revision = $hash ? substr($hash, 0, 12) : MGOIS_CD_VERSION;

            $models[$key] = add_query_arg(
                'ver',
                $revision,
                MGOIS_CD_URL . $path
            );
        }
    }

    return $models;
}

function mgois_cd_bottom_urls() {
    $files = array(
        'Patiala' => 'bottom-patiala.glb',
        'Straight pajama' => 'bottom-straight-pajama.glb',
        'Churidar' => 'bottom-churidar.glb',
        'Straight trouser' => 'bottom-straight-trouser.glb',
        'Wide-leg trouser' => 'bottom-wide-leg-trouser.glb',
    );

    $urls = array();

    foreach ($files as $label => $file) {
        $path = 'assets/models/bottoms/' . $file;

        if (!is_file(MGOIS_CD_DIR . $path)) {
            continue;
        }
        $hash = hash_file('sha256', MGOIS_CD_DIR . $path);
        $urls[$label] = add_query_arg(
            'ver',
            $hash ? substr($hash, 0, 12) : MGOIS_CD_VERSION,
            MGOIS_CD_URL . $path
        );
    }

    return $urls;
}

function mgois_cd_shortcode() {
    $settings = mgois_cd_get_settings();
    if (empty($settings['enabled']) && !current_user_can('manage_options')) {
        return '<p class="mgois-designer-disabled">The design studio is currently unavailable.</p>';
    }
    $can_order = class_exists('WC_AJAX') && function_exists('wc_price');
    $loader = 'assets/img/martoo_new_loader.gif';

    wp_enqueue_style(
        'mgois-cd',
        MGOIS_CD_URL . 'assets/css/designer.css',
        array('dashicons'),
        MGOIS_CD_VERSION
    );

    wp_enqueue_script(
        'mgois-three-bundle',
        MGOIS_CD_URL . 'assets/js/mgois-three-bundle.js',
        array(),
        '0.170.0',
        true
    );

    wp_enqueue_script(
        'mgois-cd',
        MGOIS_CD_URL . 'assets/js/designer-final.js',
        array('mgois-three-bundle'),
        MGOIS_CD_VERSION,
        true
    );

    wp_enqueue_script(
        'mgois-tailor-details',
        MGOIS_CD_URL . 'assets/js/tailor-details.js',
        array('mgois-cd'),
        MGOIS_CD_VERSION,
        true
    );

    wp_enqueue_script(
        'mgois-unit-conversion',
        MGOIS_CD_URL . 'assets/js/unit-conversion.js',
        array('mgois-tailor-details'),
        MGOIS_CD_VERSION,
        true
    );

    wp_localize_script('mgois-cd', 'MGOISDesigner', array(
        'url' => MGOIS_CD_URL,
        'config' => mgois_cd_config(),
        'models' => mgois_cd_model_urls(),
        'bottoms' => mgois_cd_bottom_urls(),
        'version' => MGOIS_CD_VERSION,
        'defaults' => array('outfit' => $settings['default_outfit'] ?? 'two-piece', 'piece' => $settings['default_piece'] ?? 'qamees', 'fabric' => $settings['default_fabric'] ?? 'lawn', 'colour' => $settings['default_colour'] ?? 'ivory'),
        'prices' => $can_order ? array(
            'twoPiece' => wc_price(mgois_cd_outfit_price('two-piece')),
            'threePiece' => wc_price(mgois_cd_outfit_price('three-piece')),
        ) : null,
        'textures' => MGOIS_CD_URL . 'assets/textures/',
        'cart' => $can_order ? array(
            'endpoint' => admin_url('admin-ajax.php', 'relative'),
            'cartUrl' => wc_get_cart_url(),
            'nonce' => wp_create_nonce('mgois_cd_add_design'),
        ) : null,
    ));

    ob_start();
    ?>

    <section class="mgois-designer" aria-label="MGOIS 3D Clothing Designer">
        <header class="mgois-studio-bar">
            <h1>MGOIS Design Studio</h1>
        </header>

        <aside class="mgois-garment-panel" aria-label="Garment options">
            <div class="mgois-tools" role="group" aria-label="Garment option tabs">
                <button type="button" data-tool="outfit" aria-pressed="true">
                    <span aria-hidden="true" class="dashicons dashicons-products"></span>Outfit
                </button>

                <button type="button" data-tool="fabric" aria-pressed="false">
                    <span aria-hidden="true" class="dashicons dashicons-grid-view"></span>Fabric
                </button>

                <button type="button" data-tool="style" aria-pressed="false">
                    <span aria-hidden="true" class="dashicons dashicons-admin-customizer"></span>Style
                </button>

                <button type="button" data-tool="templates" aria-pressed="false">
                    <span aria-hidden="true" class="dashicons dashicons-images-alt2"></span>Templates
                </button>
            </div>

            <div class="mgois-tool-content">
                <h2 class="mgois-tool-title">Outfit</h2>
                <div class="mgois-fields"></div>

                <fieldset class="mgois-colours" hidden>
                    <legend>Colours</legend>
                    <p class="mgois-colour-piece"></p>
                    <div class="mgois-swatches" role="group" aria-label="Garment colour"></div>
                </fieldset>

                <div class="mgois-style-details" hidden></div>
                <div class="mgois-templates" hidden></div>
            </div>
        </aside>

        <div class="mgois-stage-wrap" role="region" aria-label="3D preview">
            <div class="mgois-controls" role="group" aria-label="Preview controls">
                <button type="button" data-view="zoomOut" aria-label="Zoom out">&minus;</button>
                <button type="button" data-view="zoomIn" aria-label="Zoom in">+</button>
                <button type="button" data-view="front">Front</button>
                <button type="button" data-view="back">Back</button>
                <button type="button" data-view="side">Side</button>
                <button type="button" data-view="reset">Reset View</button>
            </div>

            <div class="mgois-stage" tabindex="0" aria-label="Interactive garment preview"></div>
            <div class="mgois-status" role="status">Loading 3D preview&hellip;</div>
        </div>

        <aside class="mgois-panel" aria-label="Measurements, custom notes and current design">
            <?php if ($can_order) : ?>
                <div class="mgois-checkout">
                    <div class="mgois-checkout-price">
                        <span>Outfit price</span>
                        <strong data-mgois-price><?php echo wp_kses_post(wc_price(mgois_cd_outfit_price($settings['default_outfit'] ?? 'two-piece'))); ?></strong>
                    </div>

                    <button type="button" class="mgois-summary-button mgois-add-to-cart" disabled>
                        <span class="mgois-cart-button-label">Add to cart</span>

                        <span class="mgois-cart-loader" aria-hidden="true">
                            <?php if (is_file(get_theme_file_path($loader))) : ?>
                                <img src="<?php echo esc_url(get_theme_file_uri($loader)); ?>" alt="" width="26" height="26">
                            <?php endif; ?>
                        </span>
                    </button>

                    <p class="mgois-cart-status" role="status" hidden></p>

                    <dialog class="mgois-cart-overlay" aria-labelledby="mgois-cart-overlay-title" hidden>
                        <div class="mgois-cart-overlay-content" role="status">
                            <span class="mgois-cart-overlay-icon" aria-hidden="true">
                                <?php if (is_file(get_theme_file_path($loader))) : ?>
                                    <img src="<?php echo esc_url(get_theme_file_uri($loader)); ?>" alt="" width="42" height="42">
                                <?php endif; ?>
                            </span>

                            <span id="mgois-cart-overlay-title">Adding your outfit to the cart&hellip;</span>
                        </div>
                    </dialog>
                </div>
            <?php endif; ?>
        </aside>
    </section>

    <?php

    return ob_get_clean();
}

add_shortcode('mgois_customize_design', 'mgois_cd_shortcode');

function mgois_cd_page_layout() {
    if (is_page('customize-design')) {
        add_filter('hello_elementor_page_title', '__return_false');
    }
}

add_action('wp', 'mgois_cd_page_layout');

function mgois_cd_module_tag($tag, $handle, $src) {
    return $handle === 'mgois-three-bundle'
        ? '<script src="' . esc_url($src) . '"></script>'
        : $tag;
}

add_filter('script_loader_tag', 'mgois_cd_module_tag', 10, 3);

function mgois_cd_activate() {
    if (false === get_option('mgois_cd_settings', false)) update_option('mgois_cd_settings', mgois_cd_default_settings());
    $page = get_page_by_path('customize-design');

    if (!$page) {
        wp_insert_post(array(
            'post_title' => 'Customize Design',
            'post_name' => 'customize-design',
            'post_status' => 'publish',
            'post_type' => 'page',
            'post_content' => '[mgois_customize_design]',
        ));
    }
}

register_activation_hook(__FILE__, 'mgois_cd_activate');
