/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  darkMode: 'media',
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        accent: { DEFAULT: '#7C8CFF', soft: '#A5B0FF' },
        positive: '#34D399',
        warning: '#FBBF24',
        danger: '#F87171',
      },
    },
  },
  plugins: [],
};
