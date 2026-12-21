module.exports = {
  darkMode: ['class', ''],
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        dark: {
          bg: '#0a0a0f',
          card: '#1a1a24',
          border: '#2a2a3a',
        },
        accent: {
          blue: '#00d4ff',
          purple: '#bc58ff',
        },
      },
    },
  },
}
