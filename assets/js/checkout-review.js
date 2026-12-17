(() => {
  const $ = window.jQuery;

  if (!$ || !window.wc_checkout_params) {
    return;
  }

  let reviewFailed = false;
  const form = () => $('form.checkout');

  function showRetry() {
    const checkout = form();
    if (!checkout.length) {
      return;
    }

    reviewFailed = true;
    checkout.find(
      '.woocommerce-checkout-payment, .woocommerce-checkout-review-order-table'
    ).unblock();

    let notice = checkout.find('.mgois-review-retry');
    if (!notice.length) {
      notice = $('<div>', {
        class: 'woocommerce-error mgois-review-retry',
        role: 'alert',
      })
        .append(
          document.createTextNode(
            'The store could not refresh your shipping and order totals. '
          )
        )
        .append(
          $('<button>', {
            type: 'button',
            class: 'button',
            text: 'Retry order update',
          })
        );
      checkout.find('.woocommerce-checkout-review-order-table').before(notice);
    }
    notice.find('button').prop('disabled', false);
  }

  $.ajaxPrefilter(options => {
    const endpoint = new URL(options.url, window.location.href);
    if (
      endpoint.origin !== window.location.origin ||
      endpoint.searchParams.get('wc-ajax') !== 'update_order_review' ||
      !options.wc_form_encoding
    ) {
      return;
    }
    if (!options.timeout) {
      options.timeout = 15000;
    }

    form().find('.mgois-review-retry button').prop('disabled', true);
    const onError = options.error;
    const onSuccess = options.success;
    options.error = function (request, status, error) {
      if (typeof onError === 'function') {
        onError.call(this, request, status, error);
      }
      if (status !== 'abort') {
        showRetry();
      }
    };
    options.success = function (response, status, request) {
      if (typeof onSuccess === 'function') {
        onSuccess.call(this, response, status, request);
      }
      if (
        !response?.reload &&
        !response?.fragments?.['.woocommerce-checkout-review-order-table']
      ) {
        showRetry();
      }
    };
  });

  $(document.body)
    .on('click', '.mgois-review-retry button', () => {
      $(document.body).trigger('update_checkout');
    })
    .on('updated_checkout', (_, response) => {
      if (!response?.fragments?.['.woocommerce-checkout-review-order-table']) {
        return;
      }
      reviewFailed = false;
      form().find('.mgois-review-retry').remove();
    });
  $(() => {
    form().on('checkout_place_order', () => {
      if (reviewFailed) {
        form().find('.mgois-review-retry button').trigger('focus');
        return false;
      }
    });
  });
})();