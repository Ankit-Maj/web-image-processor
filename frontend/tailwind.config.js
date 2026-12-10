/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        canvas: '#111315',
        panel: '#191C1F',
        elevated: '#202428',
        border: '#2B3036',
        accent: {
          DEFAULT: '#C5F467',
          foreground: '#111315',
        },
        warn: '#E8934A',
        text: {
          primary: '#F0F2F5',
          secondary: '#8F96A0',
          muted: '#5D646E',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};
