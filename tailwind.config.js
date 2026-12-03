/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Noto Sans KR"', 'sans-serif'],
        kr: ['"Noto Sans KR"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
