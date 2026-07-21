(function(window) {
  const FormEmbed = {
    init: function(options) {
      // Try to detect the script source URL to use as default base URL
      let defaultBaseUrl = 'http://localhost:3000';
      try {
        const scripts = document.getElementsByTagName('script');
        const currentScript = scripts[scripts.length - 1];
        if (currentScript && currentScript.src) {
          const url = new URL(currentScript.src);
          defaultBaseUrl = url.origin;
        }
      } catch (e) {
        console.warn('FormEmbed: Could not auto-detect base URL', e);
      }

      const { formId, container, baseUrl = defaultBaseUrl } = options;
      const target = typeof container === 'string' ? document.querySelector(container) : container;
      
      if (!target) {
        console.error('FormEmbed: Container not found');
        return;
      }

      // Create iframe
      const iframe = document.createElement('iframe');
      const src = `${baseUrl}/forms/${formId}?mode=embed`;
      iframe.src = src;
      iframe.style.width = '100%';
      iframe.style.border = 'none';
      iframe.style.overflow = 'hidden';
      iframe.style.minHeight = '300px'; // Initial height
      iframe.scrolling = 'no';
      
      // Set ID for message matching
      iframe.id = `form-embed-${formId}`;

      target.innerHTML = ''; // Clear container
      target.appendChild(iframe);

      // Listen for resize messages
      window.addEventListener('message', function(e) {
        // We can add origin check here if we know the exact domain
        // if (e.origin !== baseUrl) return;

        if (e.data && e.data.type === 'form-resize') {
          // If we have multiple forms, we might want to match IDs, 
          // but usually the iframe source matching is enough context if strictly coupled.
          // However, checking if the source window matches the iframe content window is better.
          
          if (iframe.contentWindow === e.source) {
             iframe.style.height = e.data.height + 'px';
          }
        }
      });
    }
  };

  window.FormEmbed = FormEmbed;
})(window);
