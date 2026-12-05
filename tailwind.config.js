import plugin from 'tailwindcss/plugin';

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sand: {
          50: '#FAF5E9',
          100: '#F3EAD7',
          200: '#E6D8BC',
          400: '#C9B68F',
          600: '#8C7A55',
        },
        cobalt: {
          950: '#071344',
          800: '#12288A',
          600: '#1A3BB8',
          400: '#5A7AE0',
        },
        terracotta: {
          700: '#9C3A22',
          600: '#A8432A',
          500: '#C4553A',
          300: '#E8896C',
        },
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'serif'],
        sans: ['Instrument Sans', 'system-ui', 'sans-serif'],
        mono: ['DM Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        paper: '4px 6px 0px rgba(7, 19, 68, 0.34)',
        'paper-lg': '8px 12px 0px rgba(7, 19, 68, 0.34)',
        'paper-sm': '2px 3px 0px rgba(7, 19, 68, 0.32)',
        'paper-sand': '4px 6px 0px #C9B68F',
        'paper-terracotta': '3px 4px 0px #C4553A',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.22, 1.35, 0.36, 1)',
        snap: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [
    plugin(function ({ addUtilities }) {
      addUtilities({
        '.font-wonky': {
          'font-variation-settings': '"SOFT" 100, "WONK" 1, "opsz" 144',
        },
        '.font-wonky-tight': {
          'font-variation-settings': '"SOFT" 75, "WONK" 1, "opsz" 72',
        },
        '.texture-halftone-sand': {
          'background-image': 'radial-gradient(circle, rgba(201, 182, 143, 0.45) 1.2px, transparent 1.3px)',
          'background-size': '8px 8px',
        },
        '.texture-halftone-cobalt': {
          'background-image': 'radial-gradient(circle, rgba(90, 122, 224, 0.22) 1.1px, transparent 1.2px)',
          'background-size': '8px 8px',
        },
        '.texture-felt': {
          'background-image':
            'repeating-linear-gradient(45deg, rgba(90, 122, 224, 0.08) 0px, rgba(90, 122, 224, 0.08) 1px, transparent 1px, transparent 4px), repeating-linear-gradient(-45deg, rgba(7, 19, 68, 0.18) 0px, rgba(7, 19, 68, 0.18) 1px, transparent 1px, transparent 5px)',
        },
        '.texture-hatch-sand': {
          'background-image':
            'repeating-linear-gradient(-45deg, rgba(201, 182, 143, 0.48) 0px, rgba(201, 182, 143, 0.48) 1.5px, transparent 1.5px, transparent 6px)',
        },
        '.risograph-ghost': {
          'text-shadow': '2px 2px 0px rgba(196, 85, 58, 0.42)',
        },
        '.risograph-ghost-dark': {
          'text-shadow': '2px 2px 0px rgba(232, 137, 108, 0.45)',
        },
        '.paper-crease': {
          'background-image':
            'linear-gradient(to bottom, transparent 49.4%, rgba(7, 19, 68, 0.08) 49.8%, rgba(250, 245, 233, 0.45) 50.2%, transparent 50.8%)',
        },
        '.torn-edge-top': {
          'clip-path':
            'polygon(0% 18px, 3% 6px, 6% 16px, 10% 4px, 14% 15px, 18% 7px, 22% 18px, 26% 5px, 30% 14px, 35% 3px, 39% 16px, 44% 6px, 48% 17px, 53% 4px, 57% 15px, 62% 7px, 66% 18px, 71% 5px, 75% 15px, 80% 4px, 84% 17px, 89% 6px, 93% 16px, 97% 5px, 100% 14px, 100% 100%, 0% 100%)',
        },
      });
    }),
  ],
};
