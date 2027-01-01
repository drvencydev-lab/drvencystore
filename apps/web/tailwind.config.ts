import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          green: '#079501',
          'green-dark': '#057401',
          'green-soft': '#ECFDF0',
          blue: '#0173C0',
          'blue-dark': '#015D9B',
          'blue-soft': '#EFF7FF',
          orange: '#FD7101',
          'orange-dark': '#E06200',
          'orange-soft': '#FFF4EC',
          ink: '#0F172A',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        display: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
};

export default config;
