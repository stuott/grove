/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/renderer/**/*.{js,jsx,html}'],
  theme: {
    extend: {
      colors: {
        bark:          'var(--bark)',
        moss:          'var(--moss)',
        sage:          'var(--sage)',
        fern:          'var(--fern)',
        mist:          'var(--mist)',
        cream:         'var(--cream)',
        stone:         'var(--stone)',
        amber:         'var(--amber)',
        'warm-white':  'var(--warm-white)',
        chrome:        'var(--chrome)',
      },
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
      },
    }
  },
  plugins: []
}
