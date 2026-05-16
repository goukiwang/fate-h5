/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        fate: {
          bg: '#0a0a1a',
          'bg-light': '#111128',
          gold: '#d4af37',
          'gold-light': '#e8d48b',
          red: '#c41e3a',
          'red-dark': '#8b1528',
          text: '#e8e0d0',
          'text-dim': '#9a9080',
          card: 'rgba(20, 20, 45, 0.85)',
          border: 'rgba(212, 175, 55, 0.3)',
        },
      },
      fontFamily: {
        serif: ['"Noto Serif SC"', '"Songti SC"', 'serif'],
        sans: ['"Noto Sans SC"', '"PingFang SC"', '-apple-system', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
