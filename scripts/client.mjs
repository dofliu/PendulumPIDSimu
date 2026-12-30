// Build the complete client as a single HTML document, including fonts and artwork.
import { readFile } from 'node:fs/promises'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

export async function clientHtml(mode) {
  const { output } = await build({
    configFile: false,
    plugins: [react()],
    mode,
    base: './',
    build: {
      assetsInlineLimit: 1024 * 1024,
      cssCodeSplit: false,
      modulePreload: false,
      write: false,
      rollupOptions: { output: { inlineDynamicImports: true } },
    },
  })
  const html = output.find((o) => o.fileName === 'index.html').source
  const css = output.find((o) => o.fileName.endsWith('.css')).source
  const entry = output.find((o) => o.isEntry)
  if (entry.imports.length || entry.dynamicImports.length) throw Error('Offline build must have one entry')
  const icon = 'data:image/svg+xml;base64,' + (await readFile('public/mark.svg')).toString('base64')
  const notices = await readFile('public/THIRD_PARTY_NOTICES.txt', 'utf8')
  const file = html
    .replace(/<link rel="stylesheet"[^>]+>/, () => '<style>' + css + '</style>')
    .replace(
      /<script type="module"[^>]+><\/script>/,
      () => '<script type="module">' + entry.code.replace(/<\/script/gi, '<\\/script') + '</script>',
    )
    .replaceAll('./mark.svg', icon)
    .replace(
      '</body>',
      () => '<script type="text/plain" id="third-party-notices">' + notices + '</script></body>',
    )
  if (!file.includes('<script type="module">') || !file.includes('<style>'))
    throw Error('Offline bundle is incomplete')
  return file
}
