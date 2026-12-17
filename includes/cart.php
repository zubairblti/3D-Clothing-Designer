<?php

defined('ABSPATH') || exit;
define('MGOIS_CD_OUTFIT_PRICE', 5000);
function mgois_cd_price() {
    $settings = function_exists('mgois_cd_get_settings') ? mgois_cd_get_settings() : array();
    return isset($settings['prices']['base']) ? max(0, (float) $settings['prices']['base']) : MGOIS_CD_OUTFIT_PRICE;
}
function mgois_cd_design_price($design) {
    $settings = mgois_cd_get_settings(); $prices = $settings['prices'] ?? array();
    $price = (float) ($prices[$design['outfit'] === 'three-piece' ? 'three_piece' : 'two_piece'] ?? ($prices['base'] ?? 5000));
    if (!empty($prices['adjustments_enabled'])) {
        foreach (array('qamees','shalwar','dupatta') as $piece) if (isset($design['garments'][$piece])) $price += (float) ($prices[$piece] ?? 0);
    }
    return max(0, $price);
}

function mgois_cd_outfit_price($outfit) {
    $pieces = array('qamees', 'shalwar');

    if ($outfit === 'three-piece') {
        $pieces[] = 'dupatta';
    }

    return mgois_cd_design_price(array(
        'outfit' => $outfit,
        'garments' => array_fill_keys($pieces, array()),
    ));
}

function mgois_cd_cart_product() {
    $product_id = (int) get_option('mgois_cd_cart_product_id');
    $product = $product_id ? wc_get_product($product_id) : false;

    if ($product && $product->is_type('simple') && $product->get_status() === 'publish') {
        return $product->get_id();
    }

    if (!add_option('mgois_cd_creating_cart_product', 1, '', false)) {
        return 0;
    }

    try {
        $product = wc_get_product((int) get_option('mgois_cd_cart_product_id'));

        if ($product && $product->is_type('simple') && $product->get_status() === 'publish') {
            return $product->get_id();
        }

        $product = new WC_Product_Simple();
        $product->set_name('MGOIS Custom Outfit');
        $product->set_status('publish');
        $product->set_catalog_visibility('hidden');
        $product->set_regular_price((string) mgois_cd_price());
        $product->set_price((string) mgois_cd_price());
        $product->set_virtual(false);

        $product_id = $product->save();

        if ($product_id) {
            update_option('mgois_cd_cart_product_id', $product_id, false);
        }

        return $product_id;
    } finally {
        delete_option('mgois_cd_creating_cart_product');
    }
}

function mgois_cd_clean_design($payload) {
    if (
        !is_array($payload) ||
        !in_array($payload['outfit'] ?? null, array('two-piece', 'three-piece'), true) ||
        !is_array($payload['garments'] ?? null) ||
        !is_array($payload['sections'] ?? null)
    ) {
        return false;
    }

    $design = array(
        'version' => 1,
        'outfit' => $payload['outfit'],
        'garments' => array(),
        'sections' => array(),
    );

    $pieces = array('qamees', 'shalwar');

    if ($design['outfit'] === 'three-piece') {
        $pieces[] = 'dupatta';
    }

    $config = mgois_cd_config();

    $detail_keys = array(
        'neckline',
        'sleeve',
        'sleeveFinish',
        'sleeveColour',
        'sleeveColourMode',
        'embroidery',
        'embroideryTemplate',
        'bottomType',
        'bottomPocket',
        'size',
    );

    foreach ($pieces as $piece) {
        $garment = $payload['garments'][$piece] ?? null;

        if (
            !is_array($garment) ||
            !is_string($garment['fabric'] ?? null) ||
            !is_string($garment['colour'] ?? null) ||
            !isset(
                $config['fabrics'][$garment['fabric']],
                $config['colours'][$garment['colour']]
            )
        ) {
            return false;
        }

        $clean = array(
            'fabric' => $garment['fabric'],
            'colour' => $garment['colour'],
        );

        foreach ($detail_keys as $key) {
            $value = $garment[$key] ?? null;

            if (is_string($value) || is_int($value)) {
                $clean[$key] = is_int($value)
                    ? $value
                    : substr(sanitize_text_field($value), 0, 100);
            }
        }

        if ($piece === 'qamees' && is_array($garment['placements'] ?? null)) {
            foreach (array('gala', 'daman', 'sleeves') as $placement) {
                $clean['placements'][$placement] = ($garment['placements'][$placement] ?? false) === true;
            }
        }

        $design['garments'][$piece] = $clean;
    }

    $section_titles = array_merge(
        array('Design details', 'Shared measurements', 'Advanced measurements'),
        array_values(array_intersect_key($config['pieces'], array_flip($pieces)))
    );

    $saved_sections = array();

    foreach (array_slice($payload['sections'], 0, 8) as $section) {
        if (
            !is_array($section) ||
            !is_string($section['title'] ?? null) ||
            !is_array($section['rows'] ?? null)
        ) {
            return false;
        }

        $title = $section['title'];

        if (!in_array($title, $section_titles, true) || isset($saved_sections[$title])) {
            return false;
        }

        $saved_sections[$title] = true;
        $rows = array();

        foreach (array_slice($section['rows'], 0, 60) as $row) {
            if (
                !is_array($row) ||
                !is_string($row[0] ?? null) ||
                !is_string($row[1] ?? null)
            ) {
                return false;
            }

            $label = sanitize_text_field($row[0]);
            $value = sanitize_text_field($row[1]);

            if ($label !== '' && $value !== '') {
                $rows[] = array($label, $value);
            }
        }

        if ($rows) {
            $design['sections'][] = array(
                'title' => $title,
                'rows' => $rows,
            );
        }
    }

    $design['notes'] = is_string($payload['notes'] ?? null)
        ? sanitize_textarea_field($payload['notes'])
        : '';

    return $design['sections'] ? $design : false;
}

function mgois_cd_store_preview($preview) {
    $prefix = 'data:image/jpeg;base64,';

    if (strlen($preview) > 600000 || strpos($preview, $prefix) !== 0) {
        return false;
    }

    $image = base64_decode(substr($preview, strlen($prefix)), true);
    $size = $image ? @getimagesizefromstring($image) : false;

    if (
        !$size ||
        $size[2] !== IMAGETYPE_JPEG ||
        !in_array(
            array($size[0], $size[1]),
            array(array(256, 320), array(1024, 1280)),
            true
        )
    ) {
        return false;
    }

    if (function_exists('imagecreatefromstring') && function_exists('imagejpeg')) {
        $decoded = @imagecreatefromstring($image);

        if (!$decoded) {
            return false;
        }

        ob_start();
        $saved = imagejpeg($decoded, null, 93);
        $image = ob_get_clean();

        if (!$saved || !$image) {
            return false;
        }
    }

    $filename = 'mgois-preview-' . hash('sha256', $image) . '.jpg';
    $directory = wp_upload_dir();

    if (!$directory['error'] && is_file(trailingslashit($directory['path']) . $filename)) {
        return trailingslashit($directory['url']) . $filename;
    }

    $upload = wp_upload_bits($filename, null, $image);

    return empty($upload['error']) ? $upload['url'] : false;
}

function mgois_cd_add_design_to_cart() {
    if (!function_exists('wc_load_cart')) {
        wp_send_json_error(array('message' => 'The shop cart is unavailable.'), 503);
    }

    if (!check_ajax_referer('mgois_cd_add_design', 'nonce', false)) {
        wp_send_json_error(array('message' => 'Refresh the design page and try again.'), 403);
    }

    $raw = isset($_POST['design']) && is_string($_POST['design'])
        ? wp_unslash($_POST['design'])
        : '';

    $design = strlen($raw) <= 24000
        ? mgois_cd_clean_design(json_decode($raw, true, 12))
        : false;

    $request_id = isset($_POST['requestId']) && is_string($_POST['requestId'])
        ? wp_unslash($_POST['requestId'])
        : '';

    if (!$design || !preg_match('/\A[0-9a-f]{32}\z/', $request_id)) {
        wp_send_json_error(array('message' => 'The design could not be read. Check your design and try again.'), 400);
    }

    wc_load_cart();

    foreach (WC()->cart->get_cart() as $item) {
        if (($item['mgois_request_id'] ?? '') === $request_id) {
            wp_send_json_success(array('cartUrl' => wc_get_cart_url()));
        }
    }

    try {
        $product_id = mgois_cd_cart_product();

        $cart_data = array(
            'mgois_design' => $design,
            'mgois_request_id' => $request_id,
            'mgois_price' => mgois_cd_design_price($design),
        );

        $preview = isset($_POST['preview']) && is_string($_POST['preview'])
            ? wp_unslash($_POST['preview'])
            : '';

        if ($product_id && $preview !== '') {
            $preview_url = mgois_cd_store_preview($preview);

            if (!$preview_url) {
                wp_send_json_error(array('message' => 'The design preview could not be saved. Please try again.'), 422);
            }

            $cart_data['mgois_preview'] = $preview_url;
        }

        if (!$product_id || !WC()->cart->add_to_cart($product_id, 1, 0, array(), $cart_data)) {
            wp_send_json_error(array('message' => 'Your outfit could not be added. Please try again.'), 409);
        }
    } catch (Exception $exception) {
        wp_send_json_error(array('message' => 'Your outfit could not be added. Please try again.'), 500);
    }

    wp_send_json_success(array('cartUrl' => wc_get_cart_url()));
}

add_action('wp_ajax_mgois_add_design', 'mgois_cd_add_design_to_cart');
add_action('wp_ajax_nopriv_mgois_add_design', 'mgois_cd_add_design_to_cart');

function mgois_cd_validate_custom_product($data, $product_id) {
    if (
        (int) $product_id === (int) get_option('mgois_cd_cart_product_id') &&
        empty($data['mgois_design'])
    ) {
        throw new Exception('Add a custom outfit from the MGOIS Design Studio.');
    }

    return $data;
}

add_filter('woocommerce_add_cart_item_data', 'mgois_cd_validate_custom_product', 10, 2);

function mgois_cd_set_cart_price($cart) {
    foreach ($cart->get_cart() as $item) {
        if (!empty($item['mgois_design']) && is_array($item['mgois_design'])) {
            $price = mgois_cd_clean_design($item['mgois_design']);

            if ($price) {
                $item['data']->set_price(mgois_cd_design_price($price));
            }
        }
    }
}

add_action('woocommerce_before_calculate_totals', 'mgois_cd_set_cart_price');

function mgois_cd_enqueue_cart_presentation() {
    if (
        !function_exists('is_checkout') ||
        (!is_cart() && !is_checkout()) ||
        is_order_received_page() ||
        !WC()->cart
    ) {
        return;
    }

    wp_enqueue_style(
        'mgois-cart-presentation',
        MGOIS_CD_URL . 'assets/css/cart.css',
        array(),
        MGOIS_CD_VERSION
    );

    foreach (WC()->cart->get_cart() as $item) {
        if (!empty($item['mgois_design'])) {
            if (is_checkout()) {
                wp_enqueue_script(
                    'mgois-checkout-review',
                    MGOIS_CD_URL . 'assets/js/checkout-review.js',
                    array('wc-checkout'),
                    MGOIS_CD_VERSION,
                    true
                );
            }

            return;
        }
    }
}

add_action('wp_enqueue_scripts', 'mgois_cd_enqueue_cart_presentation', 30);

function mgois_cd_design_item_details($design) {
    $details = array(
        'Outfit' => $design['outfit'] === 'three-piece' ? '3 Piece' : '2 Piece',
    );

    foreach ($design['sections'] as $section) {
        $details[$section['title']] = implode(' | ', array_map(function ($row) {
            return $row[0] . ': ' . $row[1];
        }, $section['rows']));
    }

    if ($design['notes'] !== '') {
        $details['Custom notes'] = $design['notes'];
    }

    return $details;
}

function mgois_cd_cart_item_details($details, $item) {
    if (!empty($item['mgois_design']) && !mgois_cd_is_classic_checkout_review()) {
        $fields = mgois_cd_is_mini_cart()
            ? array(
                'Outfit' => $item['mgois_design']['outfit'] === 'three-piece' ? '3 Piece' : '2 Piece',
            )
            : mgois_cd_design_item_details($item['mgois_design']);

        foreach ($fields as $label => $value) {
            $details[] = array(
                'key' => $label,
                'value' => $value,
                'display' => esc_html($value),
            );
        }
    }

    return $details;
}

add_filter('woocommerce_get_item_data', 'mgois_cd_cart_item_details', 10, 2);

function mgois_cd_is_mini_cart() {
    return did_action('woocommerce_before_mini_cart_contents') > did_action('woocommerce_mini_cart_contents');
}

function mgois_cd_preview_image($url) {
    return '<img class="mgois-order-preview" src="' . esc_url($url) .
        '" alt="Custom outfit preview" width="72" height="90" loading="lazy" decoding="async" style="object-fit:contain;border-radius:5px;vertical-align:middle">';
}

function mgois_cd_cart_preview($thumbnail, $item) {
    return empty($item['mgois_preview'])
        ? $thumbnail
        : mgois_cd_preview_image($item['mgois_preview']);
}

add_filter('woocommerce_cart_item_thumbnail', 'mgois_cd_cart_preview', 10, 2);

function mgois_cd_is_classic_checkout_review() {
    return did_action('woocommerce_review_order_before_cart_contents')
        > did_action('woocommerce_review_order_after_cart_contents');
}

function mgois_cd_checkout_preview($name, $item) {
    if (!mgois_cd_is_classic_checkout_review()) {
        return $name;
    }

    if (empty($item['mgois_design'])) {
        $image = $item['data']->get_image(
            'woocommerce_thumbnail',
            array('class' => 'mgois-order-preview')
        );

        return '<div class="mgois-checkout-design mgois-checkout-product"><div class="mgois-checkout-design-header">'
            . $image . '<div><strong class="mgois-checkout-design-title">' . wp_kses_post($name) . '</strong>'
            . '<p class="mgois-checkout-design-meta">Qty ' . (int) $item['quantity'] . '</p></div></div></div>';
    }

    $design = $item['mgois_design'];
    $outfit = $design['outfit'] === 'three-piece' ? '3 Piece' : '2 Piece';
    $image = empty($item['mgois_preview'])
        ? ''
        : mgois_cd_preview_image($item['mgois_preview']);

    $options = mgois_cd_config();
    $pieces = array();

    foreach ($design['garments'] as $piece => $garment) {
        $colour = $options['colours'][$garment['colour']]['label'] ?? '';

        if (isset($options['pieces'][$piece])) {
            $pieces[] = '<li><span>' . esc_html($options['pieces'][$piece]) . '</span><span>' . esc_html($colour) . '</span></li>';
        }
    }

    $html = '<div class="mgois-checkout-design"><div class="mgois-checkout-design-header">'
        . $image . '<div><strong class="mgois-checkout-design-title">' . wp_kses_post($name) . '</strong>'
        . '<p class="mgois-checkout-design-meta">' . esc_html($outfit) . ' &middot; Qty ' . (int) $item['quantity'] . '</p>'
        . '<ul class="mgois-checkout-design-pieces">' . implode('', $pieces) . '</ul></div></div>';

    $html .= '<details class="mgois-checkout-design-details"><summary>View design details</summary>';

    foreach ($design['sections'] as $section) {
        $html .= '<h4>' . esc_html($section['title']) . '</h4><dl>';

        foreach ($section['rows'] as $row) {
            $html .= '<dt>' . esc_html($row[0]) . '</dt><dd>' . esc_html($row[1]) . '</dd>';
        }

        $html .= '</dl>';
    }

    if (!empty($design['notes'])) {
        $html .= '<h4>Custom notes</h4><p class="mgois-checkout-design-notes">' . esc_html($design['notes']) . '</p>';
    }

    return $html . '</details></div>';
}

add_filter('woocommerce_cart_item_name', 'mgois_cd_checkout_preview', 10, 2);

function mgois_cd_checkout_quantity($quantity, $item) {
    return mgois_cd_is_classic_checkout_review() ? '' : $quantity;
}

add_filter('woocommerce_checkout_cart_item_quantity', 'mgois_cd_checkout_quantity', 10, 2);

function mgois_cd_cart_item_class($classes, $item) {
    return empty($item['mgois_design'])
        ? $classes
        : $classes . ' mgois-designed-item';
}

add_filter('woocommerce_cart_item_class', 'mgois_cd_cart_item_class', 10, 2);

function mgois_cd_store_api_preview($images, $item) {
    if (empty($item['mgois_preview'])) {
        return $images;
    }

    return array(
        (object) array(
            'id' => 0,
            'src' => $item['mgois_preview'],
            'thumbnail' => $item['mgois_preview'],
            'srcset' => '',
            'sizes' => '',
            'name' => 'Custom outfit preview',
            'alt' => 'Custom outfit preview',
        ),
    );
}

add_filter('woocommerce_store_api_cart_item_images', 'mgois_cd_store_api_preview', 10, 2);

function mgois_cd_add_order_design($item, $cart_key, $values) {
    if (empty($values['mgois_design'])) {
        return;
    }

    $design = $values['mgois_design'];

    foreach (mgois_cd_design_item_details($design) as $label => $value) {
        $item->add_meta_data($label, $value);
    }

    $item->add_meta_data('_mgois_design', wp_json_encode($design), true);

    if (!empty($values['mgois_preview'])) {
        $item->add_meta_data('_mgois_preview', $values['mgois_preview'], true);
    }
}

add_action('woocommerce_checkout_create_order_line_item', 'mgois_cd_add_order_design', 10, 3);

function mgois_cd_hide_internal_order_item_meta($keys) {
    return array_merge($keys, array('_mgois_design', '_mgois_preview'));
}

add_filter('woocommerce_hidden_order_itemmeta', 'mgois_cd_hide_internal_order_item_meta');

function mgois_cd_preview_token($item_id) {
    return hash_hmac('sha256', 'mgois-order-preview:' . $item_id, wp_salt('auth'));
}

function mgois_cd_order_preview_page() {
    if (!isset($_GET['mgois_order_preview'])) {
        return;
    }

    $item_id = is_string($_GET['mgois_order_preview'])
        ? absint($_GET['mgois_order_preview'])
        : 0;

    $token = isset($_GET['preview_key']) && is_string($_GET['preview_key'])
        ? wp_unslash($_GET['preview_key'])
        : '';

    $item = $item_id && hash_equals(mgois_cd_preview_token($item_id), $token) && class_exists('WC_Order_Factory')
        ? WC_Order_Factory::get_order_item($item_id)
        : false;

    if (!$item || !is_a($item, 'WC_Order_Item_Product')) {
        $item = false;
    }

    $url = $item ? $item->get_meta('_mgois_preview', true) : '';

    if (!$url) {
        wp_die('This outfit preview is unavailable.', 'Preview unavailable', array('response' => 404));
    }

    $saved_design = json_decode($item->get_meta('_mgois_design', true) ?: 'null', true);
    $saved_design = mgois_cd_clean_design($saved_design);

    $preview_config = $saved_design ? array(
        'url' => MGOIS_CD_URL,
        'version' => MGOIS_CD_VERSION,
        'config' => mgois_cd_config(),
        'models' => mgois_cd_model_urls(),
        'bottoms' => mgois_cd_bottom_urls(),
        'savedPreview' => array(
            'outfit' => $saved_design['outfit'],
            'garments' => $saved_design['garments'],
        ),
    ) : null;

    nocache_headers();
    header('Content-Type: text/html; charset=UTF-8');
    header('X-Robots-Tag: noindex, nofollow');
    ?>

    <!doctype html>
    <html lang="en">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>MGOIS Outfit Preview</title>

    <style>
        body {
            margin: 0;
            background: #252027;
            color: #fff;
            font: 15px system-ui, sans-serif;
        }

        main {
            box-sizing: border-box;
            min-height: 100dvh;
            display: grid;
            place-items: center;
            padding: 56px 16px 16px;
        }

        .outfit-preview {
            display: block;
            width: min(100%, calc((100dvh - 72px) * .8));
            border-radius: 10px;
        }

        button {
            position: fixed;
            inset: 12px 12px auto auto;
            padding: 9px 14px;
            border: 0;
            border-radius: 6px;
            cursor: pointer;
        }

        .preview-status {
            position: fixed;
            top: 12px;
            left: 14px;
            margin: 0;
            color: #e3dce4;
        }

        .preview-renderer {
            position: fixed;
            left: -100px;
            top: 0;
            width: 1px;
            height: 1px;
            overflow: hidden;
        }

        .preview-renderer .mgois-stage {
            width: 1px;
            height: 1px;
        }
    </style>

    <main>
        <img class="outfit-preview" src="<?php echo esc_url($url); ?>" alt="Saved custom outfit preview">
        <p class="preview-status" role="status" hidden></p>
        <button type="button" hidden>Full screen</button>
    </main>

    <?php if ($preview_config) : ?>
        <div class="mgois-designer preview-renderer" aria-hidden="true">
            <div class="mgois-stage"></div>
            <div class="mgois-status"></div>
        </div>
    <?php endif; ?>

    <script>
        const button = document.querySelector('button');

        if (document.fullscreenEnabled) {
            button.hidden = false;

            button.addEventListener('click', async () => {
                try {
                    if (document.fullscreenElement) {
                        await document.exitFullscreen();
                    } else {
                        await document.documentElement.requestFullscreen();
                    }
                } catch {
                    button.title = 'Full screen is unavailable in this browser.';
                }
            });

            document.addEventListener('fullscreenchange', () => {
                button.textContent = document.fullscreenElement ? 'Exit full screen' : 'Full screen';
            });
        }

        <?php if ($preview_config) : ?>
            const image = document.querySelector('.outfit-preview');
            const status = document.querySelector('.preview-status');
            const root = document.querySelector('.preview-renderer');

            function loadScript(url) {
                return new Promise((resolve, reject) => {
                    const script = document.createElement('script');
                    script.src = url;
                    script.onload = resolve;
                    script.onerror = reject;
                    document.head.append(script);
                });
            }

            async function upgradePreview() {
                if (image.naturalWidth >= 1024) {
                    return;
                }

                status.hidden = false;
                status.textContent = 'Rendering HD preview…';

                window.MGOISDesigner = <?php echo wp_json_encode($preview_config, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT); ?>;

                const base = MGOISDesigner.url + 'assets/js/';
                const revision = '?ver=' + encodeURIComponent(MGOISDesigner.version);

                try {
                    await loadScript(base + 'mgois-three-bundle.js' + revision);
                    await loadScript(base + 'designer-final.js' + revision);

                    for (let attempt = 0; attempt < 70; attempt++) {
                        const preview = root.captureMgoisPreview?.();

                        if (preview) {
                            image.src = preview;
                            return;
                        }

                        await new Promise(resolve => setTimeout(resolve, 200));
                    }
                } catch {
                    // Keep the original order image when WebGL or a model is unavailable.
                } finally {
                    status.hidden = true;
                }
            }

            if (image.complete) {
                upgradePreview();
            } else {
                image.addEventListener('load', upgradePreview, { once: true });
                image.addEventListener('error', upgradePreview, { once: true });
            }
        <?php endif; ?>
    </script>

    </html>

    <?php
    exit;
}

add_action('template_redirect', 'mgois_cd_order_preview_page', 0);

function mgois_cd_show_order_preview($item_id, $item, $order = null, $plain_text = false) {
    $url = $item->get_meta('_mgois_preview', true);

    if ($url && !$plain_text) {
        $viewer = add_query_arg(
            array(
                'mgois_order_preview' => (int) $item_id,
                'preview_key' => mgois_cd_preview_token((int) $item_id),
            ),
            home_url('/')
        );

        printf(
            '<a href="%s" target="_blank" rel="noopener noreferrer" aria-label="View product preview in a new tab" style="display:inline-flex;align-items:center;gap:10px;margin-left:8px">%s <span>View product preview &#8599;</span></a>',
            esc_url($viewer),
            wp_kses_post(mgois_cd_preview_image($url))
        );
    }
}

add_action('woocommerce_before_order_itemmeta', 'mgois_cd_show_order_preview', 10, 2);
add_action('woocommerce_order_item_meta_start', 'mgois_cd_show_order_preview', 10, 4);
