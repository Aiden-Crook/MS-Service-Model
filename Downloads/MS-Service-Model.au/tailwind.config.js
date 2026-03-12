/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        blitzy: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          700: '#334155',
          800: '#1e293b',
          900: '#0f172a',
          accent: '#db2777', // Brand Pink
          navy: '#1e293b',   // Corporate Navy
        }
      },
      fontFamily: {
        sans: ['Geist', 'Inter', 'sans-serif'],
      },
      backgroundImage: {
        'enterprise-gradient': 'linear-gradient(135deg, #1e3a8a 0%, #db2777 100%)',
      },
      boxShadow: {
        'corporate': '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
        'corporate-hover': '0 10px 15px -3px rgba(0, 0, 0, 0.08), 0 4px 6px -2px rgba(0, 0, 0, 0.04)',
      }
    },
  },
  plugins: [],
}
