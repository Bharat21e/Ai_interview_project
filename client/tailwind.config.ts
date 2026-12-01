import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0f1b2d',
        brand: { 50: '#e8f6f7', 100: '#c9ebee', 500: '#0e7c86', 600: '#0b6770', 700: '#094f56' },
        sun: { 100: '#fdf0d5', 500: '#e9a23b' },
      },
      fontFamily: {
        sans: ['ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
export default config;
