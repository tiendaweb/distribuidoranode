import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        nav: {
          bg: '#1a2332',
          text: '#a0aec0',
          active: '#3b82f6',
          hover: '#2d3748',
        },
      },
    },
  },
  plugins: [],
};

export default config;
