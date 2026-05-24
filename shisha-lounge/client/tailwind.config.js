/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans:  ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Cormorant Garamond"', 'ui-serif', 'Georgia', 'serif'],
      },
      colors: {
        // Warm lounge palette — deep teal + amber accent.
        brand: {
          50:  '#f1f7f7',
          100: '#dceaea',
          200: '#bcd4d4',
          300: '#8db4b4',
          400: '#598c8c',
          500: '#3a6e6e',
          600: '#2c5757',
          700: '#264848',
          800: '#1f3a3a',
          900: '#162727',
        },
        amber: {
          500: '#d99a4a',
          600: '#bf7f33',
        },
      },
    },
  },
  plugins: [],
};
