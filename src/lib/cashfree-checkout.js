const SDK_SRC = 'https://sdk.cashfree.com/js/v3/cashfree.js';

let scriptPromise = null;

function loadSdk() {
  if (window.Cashfree) return Promise.resolve();
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SDK_SRC;
      script.onload = resolve;
      script.onerror = () => {
        scriptPromise = null;
        script.remove();
        reject(new Error('Could not load Cashfree. Check your connection and try again.'));
      };
      document.body.appendChild(script);
    });
  }
  return scriptPromise;
}

/**
 * Opens Cashfree checkout in a popup for an order created on the server.
 * Resolves true when the client finished a payment attempt (the server then checks
 * the order status), or false if they closed the popup. Rejects on a checkout error.
 */
export async function openCashfreeCheckout({ order }) {
  await loadSdk();
  const cashfree = window.Cashfree({ mode: order.mode === 'production' ? 'production' : 'sandbox' });
  const result = await cashfree.checkout({
    paymentSessionId: order.payment_session_id,
    redirectTarget: '_modal',
  });
  if (result?.error) {
    // Closing the popup is reported as an error too; treat it as a cancel.
    const message = String(result.error.message || '');
    if (/closed|cancel/i.test(message)) return false;
    throw new Error(message || 'Payment failed. Please try again.');
  }
  return Boolean(result?.paymentDetails || result?.redirect !== undefined);
}
