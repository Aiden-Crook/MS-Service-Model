import { StripePayment } from './stripe/StripePayment';

if (typeof window !== 'undefined') {
  const register = (window as any).registerPlugin;
  if (register) {
    register('com.grok.stripe-charge', {
      StripePayment: StripePayment
    });
  } else {
    // If registerPlugin is not yet available, wait for it or just set registry directly
    (window as any).pluginRegistry = (window as any).pluginRegistry || {};
    (window as any).pluginRegistry['com.grok.stripe-charge'] = {
      StripePayment: StripePayment
    };
  }
}
