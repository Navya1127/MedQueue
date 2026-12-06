/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: '#2563EB',
        navy: '#102A43',
        accent: '#16A34A',
        soft: '#F5F8FC',
        text: '#172B4D',
        muted: '#64748B',
      },
      boxShadow: {
        soft: '0 18px 45px rgba(16, 42, 67, 0.08)',
      },
      fontFamily: {
        sans: ['Inter', 'Segoe UI', 'sans-serif'],
      },
      backgroundImage: {
        hero: 'radial-gradient(circle at top, rgba(37,99,235,0.12), transparent 45%)',
      },
    },
  },
  plugins: [],
}
