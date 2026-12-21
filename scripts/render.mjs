import { readFile } from 'node:fs/promises'

// Keep the HTML and the captured prices together, even during an environment change.
export async function render(data) {
  const [html, styles, behavior] = await Promise.all(
    ['index.html', 'style.css', 'app.js'].map(file => readFile(new URL('../site/' + file, import.meta.url), 'utf8'))
  )
  return html
    .replace('/* styles */', () => styles)
    .replace('/* behavior */', () => behavior)
    .replace('<!-- snapshot -->', () => JSON.stringify(data).replaceAll('<', '\\u003c'))
}
