/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: 'var(--bg-primary, #080B14)',
          secondary: 'var(--bg-secondary, #0D1220)',
        },
        glass: {
          surface: 'var(--glass-surface, rgba(255,255,255,0.045))',
          border: 'var(--glass-border, rgba(255,255,255,0.09))',
          hover: 'rgba(255,255,255,0.08)',
        },
        accent: {
          primary: 'var(--accent-primary, #6366F1)',
          secondary: '#38BDF8',
          purple: '#A78BFA',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: {
        card: 'var(--card-radius, 16px)',
      },
    },
  },
  plugins: [],
};
