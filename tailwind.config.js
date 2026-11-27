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
      },
    },
  },
  plugins: [],
};
