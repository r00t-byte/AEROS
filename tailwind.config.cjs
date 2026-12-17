/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        app: {
          background: '#040812',
          surface: '#0B1324',
          surfaceElevated: '#111C33',
          surfaceHighlight: '#182747',
          border: 'rgba(255, 255, 255, 0.08)',
          borderSubtle: 'rgba(255, 255, 255, 0.04)',
        },
        brand: {
          blue: '#38BDF8', // Vivid Sky Blue
          primary: '#2563EB',
          cyan: '#06B6D4',
          green: '#10B981', // Crisp Emerald
          orange: '#F59E0B', // Amber
          red: '#F43F5E', // Rose/Vivid Red
          purple: '#A855F7',
          indigo: '#6366F1',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px 0 rgba(0, 0, 0, 0.45)',
        'glass-hover': '0 16px 48px 0 rgba(0, 0, 0, 0.6), 0 0 24px 0 rgba(56, 189, 248, 0.12)',
        'neon-blue': '0 0 20px -3px rgba(56, 189, 248, 0.4)',
        'neon-green': '0 0 20px -3px rgba(16, 185, 129, 0.4)',
        'neon-orange': '0 0 20px -3px rgba(245, 158, 11, 0.4)',
        'neon-red': '0 0 20px -3px rgba(244, 63, 94, 0.4)',
      },
      backdropBlur: {
        xs: '3px',
      },
      animation: {
        'pulse-subtle': 'pulse-subtle 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        float: 'float 6s ease-in-out infinite',
        glow: 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        'pulse-subtle': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.65' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        glow: {
          '0%': { filter: 'drop-shadow(0 0 4px rgba(56,189,248,0.2))' },
          '100%': { filter: 'drop-shadow(0 0 14px rgba(56,189,248,0.6))' },
        },
      },
    },
  },
  plugins: [],
};
