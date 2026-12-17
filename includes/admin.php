<?php

defined('ABSPATH') || exit;

function mgois_cd_default_settings(){
    return array(
        'enabled' => 1,
        'outfits' => array(
            'two-piece'   => '2 Piece',
            'three-piece' => '3 Piece',
        ),
        'pieces' => array(
            'qamees'  => 'Qamees',
            'shalwar' => 'Shalwar / Bottom',
            'dupatta' => 'Dupatta',
        ),
        'default_outfit' => 'two-piece',
        'default_piece'  => 'qamees',
        'default_fabric' => 'lawn',
        'default_colour' => 'ivory',
        'prices' => array(
            'base'              => 5000,
            'two_piece'         => 5000,
            'three_piece'       => 5000,
            'qamees'            => 0,
            'shalwar'           => 0,
            'dupatta'           => 0,
            'adjustments_enabled' => 0,
        ),
        'fabrics' => array(
            'lawn' => array(
                'label'       => 'Lawn',
                'enabled'     => 1,
                'description' => '',
                'sort_order'  => 10,
            ),
            'cotton' => array(
                'label'       => 'Cotton',
                'enabled'     => 1,
                'description' => '',
                'sort_order'  => 20,
            ),
            'net' => array(
                'label'       => 'Net',
                'enabled'     => 1,
                'description' => '',
                'sort_order'  => 30,
            ),
        ),
        'colours' => array(
            'ivory' => array(
                'label'      => 'Ivory',
                'hex'        => '#efe7dc',
                'enabled'    => 1,
                'sort_order' => 10,
            ),
            'rose' => array(
                'label'      => 'Rose',
                'hex'        => '#bc7184',
                'enabled'    => 1,
                'sort_order' => 20,
            ),
            'emerald' => array(
                'label'      => 'Emerald',
                'hex'        => '#2f695c',
                'enabled'    => 1,
                'sort_order' => 30,
            ),
            'midnight' => array(
                'label'      => 'Midnight',
                'hex'        => '#293447',
                'enabled'    => 1,
                'sort_order' => 40,
            ),
        ),
        'visibility' => array(
            'outfit'       => 1,
            'fabric'       => 1,
            'style'        => 1,
            'templates'    => 1,
            'measurements' => 1,
            'notes'        => 1,
        ),
        'measurement_unit' => 'in',
        'measurement_fields' => array(
            'bust',
            'waist',
            'hips',
            'height',
            'shoulder',
            'qamees_length',
            'gala_depth',
            'back_gala_depth',
            'sleeve_length',
            'ghera',
            'border_width',
        ),
        'notes_label' => 'Special instructions',
    );
}

function mgois_cd_sort_catalog($items) {
    uasort($items, function ($a, $b) {
        return ((int) ($a['sort_order'] ?? 0))
            <=> ((int) ($b['sort_order'] ?? 0));
    });
    return $items;
}

function mgois_cd_get_settings() {
    $saved = get_option('mgois_cd_settings', array());
    $settings = wp_parse_args(
        is_array($saved) ? $saved : array(),
        mgois_cd_default_settings()
    );

    foreach (array('fabrics', 'colours') as $group) {
        $settings[$group] = mgois_cd_sort_catalog(
            is_array($settings[$group]) ? $settings[$group] : array()
        );
    }

    $defaults = mgois_cd_default_settings();

    if (!isset($defaults['outfits'][$settings['default_outfit']])) {
        $settings['default_outfit'] = 'two-piece';
    }

    if (!isset($defaults['pieces'][$settings['default_piece']])) {
        $settings['default_piece'] = 'qamees';
    }

    foreach (array('fabrics', 'colours') as $group) {
        $key = $group === 'fabrics' ? 'default_fabric' : 'default_colour';
        $fallback = $group === 'fabrics' ? 'lawn' : 'ivory';

        if ( !isset($settings[$group][$settings[$key]]) || empty($settings[$group][$settings[$key]]['enabled'])) {
            $settings[$key] = key(
                array_filter($settings[$group], function ($item) {
                    return !empty($item['enabled']);
                })
            ) ?: $fallback;
        }
    }

    return $settings;
}

function mgois_cd_admin_register() {
    register_setting(
        'mgois_cd_settings_group',
        'mgois_cd_settings',
        array(
            'sanitize_callback' => 'mgois_cd_sanitize_settings',
        )
    );
}

add_action('admin_init', 'mgois_cd_admin_register');

function mgois_cd_sanitize_settings($input) {
    $input = is_array($input) ? $input : array();
    $defaults = mgois_cd_default_settings();
    $saved = get_option('mgois_cd_settings', array());
    $out = wp_parse_args( is_array($saved) ? $saved : array(), $defaults );
    $out['enabled'] = array_key_exists('enabled', $input) && empty($input['enabled'])
        ? 0
        : (
            !array_key_exists('enabled', $input) && isset($out['enabled'])
                ? (int) $out['enabled']
                : 1
        );

    foreach (
        array(
            'default_outfit',
            'default_piece',
            'default_fabric',
            'default_colour',
            'measurement_unit',
            'notes_label',
        ) as $key
    ) {
        if (isset($input[$key])) {
            $out[$key] = sanitize_text_field(
                wp_unslash($input[$key])
            );
        }
    }

    foreach ($defaults['prices'] as $key => $value) {
        $out['prices'][$key] = $key === 'adjustments_enabled'
            ? (empty($input['prices'][$key]) ? 0 : 1) : ( isset($input['prices'][$key]) ? max(0, (float) $input['prices'][$key]) : $value );
    }

    foreach (array('fabrics', 'colours') as $group) {
        if (!empty($input[$group]) && is_array($input[$group])) {
            $out[$group] = array();

            foreach ($input[$group] as $id => $row) {
                if (!is_array($row) || !($id = sanitize_key($id))) {
                    continue;
                }

                $item = array(
                    'label'      => sanitize_text_field($row['label'] ?? $id),
                    'enabled'    => empty($row['enabled']) ? 0 : 1,
                    'sort_order' => max(0, (int) ($row['sort_order'] ?? 0)),
                );

                if ($group === 'fabrics') {
                    $item['description'] = sanitize_textarea_field(
                        $row['description'] ?? ''
                    );
                } else {
                    $item['hex'] = sanitize_hex_color(
                        $row['hex'] ?? '#ffffff'
                    ) ?: '#ffffff';
                }

                $out[$group][$id] = $item;
            }
        }
    }

    if (!empty($input['measurement_fields'])) {
        $fields = is_array($input['measurement_fields']) ? $input['measurement_fields'] : preg_split('/\r?\n/', (string) $input['measurement_fields']);
        $out['measurement_fields'] = array_values(
            array_filter(
                array_map('sanitize_key', $fields)
            )
        );
    }

    $out['default_outfit'] = isset( $defaults['outfits'][$out['default_outfit']] )
        ? $out['default_outfit']
        : $defaults['default_outfit'];

    $out['default_piece'] = isset( $defaults['pieces'][$out['default_piece']] )
        ? $out['default_piece']
        : $defaults['default_piece'];

    $out['fabrics'] = mgois_cd_sort_catalog($out['fabrics']);
    $out['colours'] = mgois_cd_sort_catalog($out['colours']);

    return $out;
}

function mgois_cd_admin_menu() {
    add_menu_page(
        'MGOIS 3D Designer',
        'MGOIS 3D Designer',
        'manage_options',
        'mgois-cd-settings',
        'mgois_cd_settings_page',
        'dashicons-art',
        58
    );
}

add_action('admin_menu', 'mgois_cd_admin_menu');

function mgois_cd_admin_assets($hook) {
    if ($hook === 'toplevel_page_mgois-cd-settings') {
        wp_enqueue_style(
            'mgois-cd-admin',
            MGOIS_CD_URL . 'assets/css/admin.css',
            array(),
            MGOIS_CD_VERSION
        );
    }
}

add_action('admin_enqueue_scripts', 'mgois_cd_admin_assets');

function mgois_cd_catalog_action($settings) {
    if (empty($_POST['mgois_cd_catalog_action'])) {
        return $settings;
    }

    if (!current_user_can('manage_options')) {
        wp_die('You are not allowed to manage this catalog.');
    }

    check_admin_referer( 'mgois_cd_catalog', 'mgois_cd_catalog_nonce' );

    $group = sanitize_key($_POST['catalog_group'] ?? '');
    $action = sanitize_key($_POST['mgois_cd_catalog_action']);
    $id = sanitize_key($_POST['catalog_id'] ?? '');

    if (!in_array($group, array('fabrics', 'colours'), true)) {
        return $settings;
    }

    if ($action === 'delete') {
        unset($settings[$group][$id]);
    }

    if (in_array($action, array('add', 'save'), true)) {
        $new_id = sanitize_key($_POST['item_id'] ?? $id);
        $label = sanitize_text_field( wp_unslash($_POST['item_label'] ?? '') );

        if (
            !$new_id ||
            !$label ||
            ($action === 'add' && isset($settings[$group][$new_id]))
        ) {
            return $settings;
        }

        $item = array(
            'label'      => $label,
            'enabled'    => empty($_POST['item_enabled']) ? 0 : 1,
            'sort_order' => max(0, (int) ($_POST['item_sort'] ?? 0)),
        );

        if ($group === 'fabrics') {
            $item['description'] = sanitize_textarea_field(
                wp_unslash($_POST['item_description'] ?? '')
            );
        } else {
            $item['hex'] = sanitize_hex_color(
                $_POST['item_hex'] ?? '#ffffff'
            ) ?: '#ffffff';
        }

        if ($action === 'save' && $id !== $new_id) {
            unset($settings[$group][$id]);
        }

        $settings[$group][$new_id] = $item;
    }

    update_option( 'mgois_cd_settings', mgois_cd_sanitize_settings($settings) );

    add_settings_error(
        'mgois_cd_settings',
        'catalog_updated',
        'Catalog updated.',
        'updated'
    );

    return mgois_cd_get_settings();
}

function mgois_cd_settings_page() {
    if (!current_user_can('manage_options')) {
        return;
    }

    $settings = mgois_cd_catalog_action(
        mgois_cd_get_settings()
    );

    $tab = sanitize_key($_GET['tab'] ?? 'dashboard');
    $tabs = array(
        'dashboard'   => array('Overview', 'dashicons-chart-area'),
        'general'     => array('General', 'dashicons-admin-generic'),
        'pricing'     => array('Pricing', 'dashicons-money-alt'),
        'catalog'     => array('Fabrics & Colours', 'dashicons-art'),
        'styles'      => array('Garments & Styles', 'dashicons-admin-customizer'),
        'embroidery'  => array('Embroidery', 'dashicons-images-alt2'),
        'measurements'=> array('Measurements', 'dashicons-editor-expand'),
        'tailoring'   => array('Tailoring', 'dashicons-admin-users'),
        'advanced'    => array('Advanced', 'dashicons-admin-tools'),
    );

    $active_fabrics = count(
        array_filter($settings['fabrics'], function ($item) {
            return !empty($item['enabled']);
        })
    );

    $active_colours = count(
        array_filter($settings['colours'], function ($item) {
            return !empty($item['enabled']);
        })
    );

    $currency = function_exists('get_woocommerce_currency_symbol') ? get_woocommerce_currency_symbol() : '';
    settings_errors('mgois_cd_settings');
    ?>

    <div class="mgois-admin">
        <header class="mgois-admin-header">
            <div>
                <span class="mgois-admin-kicker">MGOIS / DESIGN SYSTEM</span>
                <h1>3D Clothing Designer</h1>
                <p>Manage the customer design studio from one place.</p>
            </div>

            <a
                class="mgois-admin-preview"
                href="<?php echo esc_url(home_url('/customize-design/')); ?>"
                target="_blank"
                rel="noopener"
            >
                Open designer ↗
            </a>
        </header>
        <div class="mgois-admin-layout">
            <nav class="mgois-admin-nav" aria-label="Designer settings">
                <?php foreach ($tabs as $key => $data) : ?>
                    <a
                        class="<?php echo $tab === $key ? 'is-active' : ''; ?>"
                        href="<?php
                            echo esc_url(
                                add_query_arg(
                                    array(
                                        'page' => 'mgois-cd-settings',
                                        'tab'  => $key,
                                    ),
                                    admin_url('admin.php')
                                )
                            );
                        ?>"
                    >
                        <span class="dashicons <?php echo esc_attr($data[1]); ?>" aria-hidden="true" ></span>
                        <?php echo esc_html($data[0]); ?>
                    </a>
                <?php endforeach; ?>
            </nav>

            <main class="mgois-admin-main">
                <?php if ($tab === 'dashboard') : ?>
                    <div class="mgois-section-heading">
                        <span class="mgois-admin-kicker">OVERVIEW</span>
                        <h2>Studio at a glance</h2>
                        <p>A live view of the options currently available to customers.</p>
                    </div>
                    <div class="mgois-stat-grid">
                        <div class="mgois-stat">
                            <span>Active fabrics</span>
                            <strong><?php echo esc_html($active_fabrics); ?></strong>
                            <small>
                                of <?php echo esc_html(count($settings['fabrics'])); ?> configured
                            </small>
                        </div>
                        <div class="mgois-stat">
                            <span>Available colours</span>
                            <strong><?php echo esc_html($active_colours); ?></strong>
                            <small>
                                of <?php echo esc_html(count($settings['colours'])); ?> configured
                            </small>
                        </div>
                        <div class="mgois-stat">
                            <span>Base outfit price</span>
                            <strong>
                                <?php echo esc_html($currency); ?>
                                <?php echo esc_html(number_format_i18n((float) $settings['prices']['base'], 2)); ?>
                            </strong>
                            <small>WooCommerce currency</small>
                        </div>
                        <div class="mgois-stat">
                            <span>Designer status</span>
                            <strong>
                                <?php echo !empty($settings['enabled']) ? 'Live' : 'Paused'; ?>
                            </strong>
                            <small>
                                <?php echo !empty($settings['enabled'])
                                    ? 'Visible to customers'
                                    : 'Hidden from customers'; ?>
                            </small>
                        </div>
                    </div>
                    <div class="mgois-card mgois-quick-links">
                        <h3>Quick management</h3>
                        <div>
                            <?php
                            foreach (
                                array(
                                    'pricing' => 'Review pricing',
                                    'catalog' => 'Manage fabrics & colours',
                                    'general' => 'Configure studio defaults',
                                ) as $key => $label
                            ) :
                            ?>
                                <a href="<?php
                                    echo esc_url(
                                        add_query_arg(
                                            array(
                                                'page' => 'mgois-cd-settings',
                                                'tab'  => $key,
                                            ),
                                            admin_url('admin.php')
                                        )
                                    );
                                ?>">
                                    <?php echo esc_html($label); ?>
                                    <span>→</span>
                                </a>
                            <?php endforeach; ?>
                        </div>
                    </div>
                <?php elseif ($tab === 'pricing') : ?>
                    <div class="mgois-section-heading">
                        <span class="mgois-admin-kicker">COMMERCE</span>
                        <h2>Pricing</h2>
                        <p>Set the prices used by the server-side cart calculation.</p>
                    </div>
                    <form class="mgois-card mgois-form-card" method="post" action="options.php" >
                        <?php settings_fields('mgois_cd_settings_group'); ?>
                        <div class="mgois-price-grid">
                            <?php foreach ($settings['prices'] as $key => $value) : ?>
                                <?php if ($key === 'adjustments_enabled') continue; ?>
                                <label>
                                    <span>
                                        <?php echo esc_html(ucwords(str_replace('_', ' ', $key))); ?>
                                    </span>
                                    <div class="mgois-input-prefix">
                                        <b><?php echo esc_html($currency); ?></b>
                                        <input
                                            type="number"
                                            min="0"
                                            step="0.01"
                                            name="mgois_cd_settings[prices][<?php echo esc_attr($key); ?>]"
                                            value="<?php echo esc_attr($value); ?>"
                                        >
                                    </div>
                                </label>
                            <?php endforeach; ?>
                        </div>
                        <label class="mgois-switch">
                            <input
                                type="checkbox"
                                name="mgois_cd_settings[prices][adjustments_enabled]"
                                value="1"
                                <?php checked($settings['prices']['adjustments_enabled'], 1); ?>
                            >
                            <span></span>
                            <b>Enable individual garment adjustments</b>
                            <small>
                                Add Qamees, Shalwar and Dupatta adjustments to the selected outfit price.
                            </small>
                        </label>
                        <?php submit_button('Save pricing', 'primary', 'submit', false); ?>
                    </form>
                <?php elseif ($tab === 'catalog') : ?>
                    <div class="mgois-section-heading">
                        <span class="mgois-admin-kicker">CATALOG</span>
                        <h2>Fabrics & colours</h2>
                        <p>These active options are loaded directly into the customer-facing designer.</p>
                    </div>
                    <?php
                    mgois_cd_catalog_table( 'fabrics', 'Fabrics', $settings['fabrics'] );
                    mgois_cd_catalog_table( 'colours', 'Colours', $settings['colours'] );
                    ?>
                <?php elseif ($tab === 'general') : ?>
                    <div class="mgois-section-heading">
                        <span class="mgois-admin-kicker">SETUP</span>
                        <h2>General</h2>
                        <p>Control availability and the first selections customers see.</p>
                    </div>
                    <form
                        class="mgois-card mgois-form-card"
                        method="post"
                        action="options.php"
                    >
                        <?php settings_fields('mgois_cd_settings_group'); ?>
                        <?php
                        mgois_cd_checkbox( 'enabled', 'Enable design studio', $settings['enabled'] );
                        $cfg = mgois_cd_config();
                        mgois_cd_select( 'default_outfit', 'Default outfit', $settings['default_outfit'], $cfg['outfits'] );
                        mgois_cd_select( 'default_piece', 'Default garment', $settings['default_piece'], $cfg['pieces'] );
                        mgois_cd_select( 'default_fabric', 'Default fabric', $settings['default_fabric'],
                            array_combine( array_keys($settings['fabrics']), wp_list_pluck($settings['fabrics'], 'label') )
                        );
                        mgois_cd_select( 'default_colour', 'Default colour', $settings['default_colour'],
                            array_combine( array_keys($settings['colours']), wp_list_pluck($settings['colours'], 'label') )
                        );
                        submit_button( 'Save general settings', 'primary', 'submit', false );
                        ?>
                    </form>
                <?php else : ?>
                    <div class="mgois-section-heading">
                        <span class="mgois-admin-kicker">PHASE 1 SCOPE</span>
                        <h2>
                            <?php echo esc_html($tabs[$tab][0] ?? 'Settings'); ?>
                        </h2>
                        <p>
                            This section remains unchanged until its renderer-backed configuration phase is implemented.
                        </p>
                    </div>
                    <div class="mgois-card mgois-notice-card">
                        <span
                            class="dashicons dashicons-lock"
                            aria-hidden="true"
                        ></span>
                        <div>
                            <h3>Protected for compatibility</h3>
                            <p>
                                Existing renderer behavior is still powered by the current implementation.
                                No unsupported controls are exposed in Phase 1.
                            </p>
                        </div>
                    </div>
                <?php endif; ?>
            </main>
       </div>
    </div>
    <?php
}

function mgois_cd_catalog_table($group, $title, $items) {
    $nonce = wp_nonce_field( 'mgois_cd_catalog', 'mgois_cd_catalog_nonce', true, false );
    echo '<section class="mgois-card mgois-catalog-card">';
    echo '<div class="mgois-card-heading">';
    echo '<h3>' . esc_html($title) . '</h3>';
    echo '<p>Use unique IDs and sort numbers to control frontend order.</p>';
    echo '</div>';
    echo '<form method="post" action="options.php">';
    echo '<div class="mgois-catalog-list">';
    echo settings_fields('mgois_cd_settings_group', false) . $nonce;
    echo '<input type="hidden" name="catalog_id" value="">';
    foreach ($items as $id => $item) {
        echo '<div class="mgois-catalog-row">';
        echo '<input type="hidden" name="catalog_group" value="' . esc_attr($group) . '">';
        echo '<input
            class="mgois-id-input"
            name="mgois_cd_settings[' . esc_attr($group) . '][' . esc_attr($id) . '][id]"
            value="' . esc_attr($id) . '"
            aria-label="ID"
            readonly
        >';
        echo '<input
            name="mgois_cd_settings[' . esc_attr($group) . '][' . esc_attr($id) . '][label]"
            value="' . esc_attr($item['label']) . '"
            aria-label="Name"
            required
        >';
        if ($group === 'fabrics') {
            echo '<input
                name="mgois_cd_settings[' . esc_attr($group) . '][' . esc_attr($id) . '][description]"
                value="' . esc_attr($item['description'] ?? '') . '"
                placeholder="Description"
                aria-label="Description"
            >';
        } else {
            echo '<label class="mgois-colour-input">';
            echo '<input
                type="color"
                name="mgois_cd_settings[' . esc_attr($group) . '][' . esc_attr($id) . '][hex]"
                value="' . esc_attr($item['hex']) . '"
                aria-label="HEX colour"
            >';
            echo '<span style="background:' . esc_attr($item['hex']) . '"></span>';
            echo '</label>';
        }
        echo '<input
            type="number"
            min="0"
            name="mgois_cd_settings[' . esc_attr($group) . '][' . esc_attr($id) . '][sort_order]"
            value="' . esc_attr($item['sort_order'] ?? 0) . '"
            aria-label="Sort order"
        >';
        echo '<label class="mgois-inline-check">';
        echo '<input
            type="checkbox"
            name="mgois_cd_settings[' . esc_attr($group) . '][' . esc_attr($id) . '][enabled]"
            value="1"
            ' . checked(!empty($item['enabled']), true, false) . '
        > Active';
        echo '</label>';
        echo '<button
            class="button-link-delete"
            type="submit"
            formmethod="post"
            formaction="' . esc_url(admin_url('admin.php?page=mgois-cd-settings&tab=catalog')) . '"
            name="mgois_cd_catalog_action"
            value="delete"
            data-catalog-id="' . esc_attr($id) . '"
            onclick="this.form.catalog_id.value=this.dataset.catalogId;return confirm(\'Delete this catalog item?\');"
        >Delete</button>';
        echo '</div>';
    }
    echo '</div>';
    echo '<p class="mgois-catalog-actions">';
    echo '<button class="button button-primary" type="submit">';
    echo 'Save ' . esc_html(strtolower($title));
    echo '</button>';
    echo '</p>';
    echo '</form>';
    echo '<details class="mgois-add-details">';
    echo '<summary>＋ Add ' . esc_html(rtrim($title, 's')) . '</summary>';
    echo '<form method="post" class="mgois-catalog-row mgois-add-row">';
    echo $nonce;
    echo '<input type="hidden" name="mgois_cd_catalog_action" value="add">';
    echo '<input type="hidden" name="catalog_group" value="' . esc_attr($group) . '">';
    echo '<input name="item_id" placeholder="Unique ID" required>';
    echo '<input name="item_label" placeholder="Name" required>';
    if ($group === 'fabrics') {
        echo '<input name="item_description" placeholder="Description">';
    } else {
        echo '<label class="mgois-colour-input">';
        echo '<input
            type="color"
            name="item_hex"
            value="#A10010"
            aria-label="HEX colour"
        >';
        echo '<span style="background:#A10010"></span>';
        echo '</label>';
    }
    echo '<input
        type="number"
        min="0"
        name="item_sort"
        value="100"
        aria-label="Sort order"
    >';
    echo '<label class="mgois-inline-check">';
    echo '<input type="checkbox" name="item_enabled" value="1" checked> Active';
    echo '</label>';
    echo '<button class="button button-primary" type="submit">Add item</button>';
    echo '</form>';
    echo '</details>';
    echo '</section>';
}

function mgois_cd_field_name($name) {
    return 'mgois_cd_settings[' . str_replace('[', '][', $name) . ']';
}

function mgois_cd_checkbox($name, $label, $value) {
    echo '<label class="mgois-switch">';
    echo '<input
        type="checkbox"
        name="' . esc_attr(mgois_cd_field_name($name)) . '"
        value="1"
        ' . checked($value, 1, false) . '
    >';
    echo '<span></span>';
    echo '<b>' . esc_html($label) . '</b>';
    echo '</label>';
}

function mgois_cd_select($name, $label, $value, $options) {
    echo '<label class="mgois-select-field">';
    echo '<span>' . esc_html($label) . '</span>';
    echo '<select name="' . esc_attr(mgois_cd_field_name($name)) . '">';
    foreach ($options as $key => $option) {
        $option = is_array($option) ? ($option['label'] ?? $key) : $option;
        echo '<option
            value="' . esc_attr($key) . '"
            ' . selected($value, $key, false) . '
        >' . esc_html($option) . '</option>';
    }
    echo '</select>';
    echo '</label>';
}