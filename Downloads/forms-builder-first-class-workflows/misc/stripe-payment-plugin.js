(function() {
    const loadStripe = () => {
      return new Promise((resolve, reject) => {
        if (window.Stripe) return resolve(window.Stripe);
        if (document.querySelector('script[src="https://js.stripe.com/v3/"]')) {
          const interval = setInterval(() => {
              if (window.Stripe) {
                  clearInterval(interval);
                  resolve(window.Stripe);
              }
          }, 100);
          return;
        }
        const script = document.createElement('script');
        script.src = 'https://js.stripe.com/v3/';
        script.onload = () => resolve(window.Stripe);
        script.onerror = reject;
        document.head.appendChild(script);
      });
    };
  
    window.registerPlugin('com.grok.stripe-charge', {
      StripePayment: function(props) {
        const { amount, currency = 'usd', publishableKey, onComplete } = props;
        const [stripe, setStripe] = window.React.useState(null);
        const [elements, setElements] = window.React.useState(null);
        const [error, setError] = window.React.useState(null);
        const [processing, setProcessing] = window.React.useState(false);
        const [cardElement, setCardElement] = window.React.useState(null);
  
        window.React.useEffect(() => {
          loadStripe().then((stripeFn) => {
            const stripeInstance = stripeFn(publishableKey);
            setStripe(stripeInstance);
            const elementsInstance = stripeInstance.elements();
            const card = elementsInstance.create('card');
            setElements(elementsInstance);
            setCardElement(card);
            
            setTimeout(() => {
               const mountNode = document.getElementById('card-element-mount');
               if (mountNode) card.mount('#card-element-mount');
            }, 100);
          });
        }, [publishableKey]);
  
        const handleSubmit = async (e) => {
          e.preventDefault();
          if (!stripe || !elements || !cardElement) return;
  
          setProcessing(true);
          setError(null);
  
          try {
              const result = await stripe.createToken(cardElement);
              
              if (result.error) {
                  setError(result.error.message);
                  setProcessing(false);
              } else {
                  onComplete({
                      success: true,
                      token: result.token.id,
                      amount: amount,
                      currency: currency,
                      message: 'Payment authorized successfully'
                  });
              }
          } catch (err) {
              setError(err.message);
              setProcessing(false);
          }
        };
  
        return window.React.createElement('div', { className: 'p-6 bg-white rounded-lg border shadow-sm max-w-md mx-auto' },
          window.React.createElement('h3', { className: 'text-lg font-semibold mb-4' }, `Pay $${(amount/100).toFixed(2)}`),
          window.React.createElement('div', { 
              id: 'card-element-mount',
              className: 'p-3 border rounded-md mb-4 bg-slate-50'
          }),
          error && window.React.createElement('div', { className: 'text-red-500 text-sm mb-4' }, error),
          window.React.createElement('button', {
              onClick: handleSubmit,
              disabled: !stripe || processing,
              className: `w-full py-2 px-4 rounded-md text-white font-medium transition-colors ${
                  !stripe || processing ? 'bg-slate-400 cursor-not-allowed' : 'bg-blue-600 hover:bg-blue-700'
              }`
          }, processing ? 'Processing...' : 'Pay Now')
        );
      }
    });
  })();
