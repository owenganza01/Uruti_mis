/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Premium Surface Colors
        surface: {
          50: '#F9FAFB',
          100: '#F3F4F6',
          200: '#E5E7EB',
          300: '#D1D5DB',
        },
        // Primary Brand Colors
        primary: {
          DEFAULT: '#1A1A1A',
          soft: '#4B5563',
          light: '#6B7280',
        },
        // Accent Colors
        accent: {
          blue: '#2563EB',
          indigo: '#4F46E5',
          emerald: '#10B981',
          amber: '#F59E0B',
          rose: '#EF4444',
        },
        // Maintained chart colors for compatibility
        neutral: {
          bg: '#F4F6F9',
          card: '#FFFFFF',
          primary: '#2D2D2D',
          secondary: '#6B7280',
          muted: '#9CA3AF',
          border: '#E5E7EB',
        },
        chart: {
          blue: '#3B82F6',
          green: '#10B981',
          orange: '#F59E0B',
          indigo: '#6366F1',
          gray: '#D1D5DB',
        },
        brand: {
          active: '#EFF6FF',
        }
      },
      borderRadius: {
        'xl': '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        'soft': '0 2px 15px -3px rgba(0, 0, 0, 0.07), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
        'dashboard': '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px 0 rgba(0, 0, 0, 0.03)',
        'elevation': '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      spacing: {
        'gutter': '1.25rem',
      }
    },
  },
  plugins: [],
}
