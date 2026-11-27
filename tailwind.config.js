/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Baloo 2"', 'system-ui', 'sans-serif'],
      },
      colors: {
        felt: '#1a2a52',
        feltdark: '#0d1730',
        gold: '#f2c14e',
        saffron: '#f4b400',
        marigold: '#e6a400',
        teal: '#14b8a6',
        magenta: '#e84393',
        ink: '#f5f1e6',
        muted: '#6b7280',
      },
    },
  },
  plugins: [],
};