const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

let scriptPromise = null;

function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = CHECKOUT_SRC;
      script.onload = resolve;
      script.onerror = () => {
        scriptPromise = null;
        script.remove();
        reject(new Error('Could not load Razorpay. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Opens the Razorpay modal. Resolves with the fields to verify on success, or null if
 * the user closes it. A failed attempt calls onFailed; the modal stays open for a retry.
 */
export async function openRazorpayCheckout({ order, description, prefill, onFailed }) {
  await loadCheckoutScript();

  return new Promise((resolve) => {
    const checkout = new window.Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: 'Freelance Marketplace',
      description,
      prefill,
      theme: { color: '#059669' },
      handler: resolve,
      modal: { ondismiss: () => resolve(null) },
    });
    checkout.on('payment.failed', (res) => {
      onFailed?.(res?.error?.description || 'Payment failed. Please try again.');
    });
    checkout.open();
  });
}
