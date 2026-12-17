/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        lojagas: {
          navy: '#1E3264',
          navy2: '#10234B',
          navy3: '#0C1935',
          cyan: '#009DC0',
          cyanDark: '#006C82',
          cyanLight: '#E7F8FB',
          amber: '#F4A713',
          amberDark: '#73500D',
          bg: '#F5F7FB',
          ink: '#19263E',
          muted: '#53647A',
          line: '#DCE5F2',
          success: '#16835D',
          danger: '#C83F49',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 12px 40px rgba(24, 46, 85, 0.06)',
      },
      borderRadius: {
        card: '16px',
      },
    },
  },
  plugins: [],
};
