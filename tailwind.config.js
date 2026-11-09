/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // SeekhSetu Premium Design Tokens
        primary: {
          DEFAULT: '#FF4D24',
          hover: '#E53E17',
          active: '#CC320E',
          dark: '#B22807',
          50: '#FFF5F1',
          100: '#FFE8E0',
          200: '#FED2C4',
          500: '#FF4D24',
          600: '#E53E17',
        },
        navy: {
          DEFAULT: '#101B4B',
          deep: '#0D153B',
          light: '#1A2A6C',
          subtle: '#24378A',
        },
        softBlue: {
          DEFAULT: '#EAF2FF',
          hover: '#DBE9FE',
          active: '#BFDBFE',
        },
        pageBg: '#F5F8FC',
        cardBg: '#FFFFFF',
        textPrimary: '#172033',
        textSecondary: '#64748B',
        borderSubtle: '#E5EBF3',
        successGreen: '#10B981',
        purpleAccent: '#8B5CF6',

        flame: {
          DEFAULT: '#FF4D24',
          tint: '#FFF1ED',
          hover: '#E53E17',
          active: '#CC320E',
          warm: '#FF6E4A',
        },
        secondary: {
          DEFAULT: '#FFF1ED',
          tint: '#FFF5F1',
        },
        blue1: {
          DEFAULT: '#2563EB',
          hover: '#1D4ED8',
          subtle: '#EAF2FF',
        },
        ink: {
          DEFAULT: '#172033',
          muted: '#64748B',
          subtle: '#94A3B8',
        },
        cream: {
          DEFAULT: '#F5F8FC',
          pure: '#FFFFFF',
          subtle: '#EAF2FF',
        },
        studley: {
          bg: 'var(--bg-primary)',
          card: 'var(--bg-card)',
          surface: 'var(--bg-surface)',
          elevated: 'var(--bg-elevated)',
          border: 'var(--border-subtle)',
          text: 'var(--text-primary)',
          muted: 'var(--text-secondary)',
          navy: 'var(--studley-navy)',
          flame: 'var(--studley-flame)',
        },

        // Dynamic theme tokens powered by CSS variables
        aurora: {
          bg: {
            primary: 'var(--bg-primary)',       // Dynamic canvas (#F5F8FC in light)
            secondary: 'var(--bg-secondary)',   // Dynamic secondary card (#FFFFFF)
            elevated: 'var(--bg-elevated)',     // Dynamic elevated surface (#FFFFFF)
            card: 'var(--bg-card)',             // Dynamic card (#FFFFFF)
            surface: 'var(--bg-surface)',       // Dynamic interactive surface (#EAF2FF)
          },
          text: {
            primary: 'var(--text-primary)',     // Dynamic primary heading/body text (#172033)
            secondary: 'var(--text-secondary)', // Dynamic secondary subtitle text (#64748B)
            muted: 'var(--text-muted)',
          },
          border: 'var(--border-subtle)',
          borderStrong: 'var(--border-strong)',
          borderHover: '#FF4D24',
          indigo: {
            DEFAULT: '#FF4D24',       // Primary Orange
            hover: '#E53E17',
            muted: 'rgba(255, 77, 36, 0.12)',
            glow: 'rgba(255, 77, 36, 0.35)',
          },
          violet: {
            DEFAULT: '#8B5CF6',       // Purple Accent
            muted: 'rgba(139, 92, 246, 0.15)',
          },
          cyan: {
            DEFAULT: '#2563EB',       // Blue Accent
            muted: 'rgba(37, 99, 235, 0.12)',
          },
          success: {
            DEFAULT: '#10B981',       // Success Green
            muted: 'rgba(16, 185, 129, 0.15)',
          },
          warning: {
            DEFAULT: '#F59E0B',
            muted: 'rgba(245, 158, 11, 0.15)',
          },
        }
      },
      fontFamily: {
        display: ['Manrope', 'Poppins', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        sans: ['Inter', 'Manrope', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'Fira Code', 'monospace'],
      },
      boxShadow: {
        'studley-btn': '0 2px 8px -1px rgba(255, 77, 36, 0.35), 0 1px 3px rgba(0, 0, 0, 0.08)',
        'studley-btn-dark': '0 2px 8px -1px rgba(255, 77, 36, 0.4)',
        'studley-card': 'var(--card-shadow)',
        'aurora-glow': '0 0 24px -2px rgba(255, 77, 36, 0.25)',
        'aurora-cyan': '0 0 24px -2px rgba(37, 99, 235, 0.25)',
        'aurora-card': 'var(--card-shadow)',
        'aurora-elevated': '0 12px 32px -4px rgba(16, 27, 75, 0.06), 0 0 0 1px var(--border-subtle)',
      },
      animation: {
        'pulse-subtle': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'border-flow': 'border-flow 4s linear infinite',
      },
      keyframes: {
        'border-flow': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        }
      }
    },
  },
  plugins: [],
}
