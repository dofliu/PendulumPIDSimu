import { build } from 'esbuild'
import { mkdir, copyFile, cp } from 'node:fs/promises'
import { clientHtml } from './client.mjs'

// The classroom Node server and Sites use separate build directories.
const html = await clientHtml('production')
const out = 'site-build'
await mkdir(out + '/dist/server', { recursive: true })
await mkdir(out + '/.openai', { recursive: true })
await copyFile('.openai/hosting.json', out + '/.openai/hosting.json')
await cp('drizzle', out + '/drizzle', { recursive: true })
await build({
  entryPoints: ['hosted/worker.mjs'],
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  outfile: out + '/dist/server/index.js',
  minify: true,
  plugins: [
    {
      name: 'control-lab-client',
      setup(plugin) {
        plugin.onResolve({ filter: /client\.html$/ }, () => ({ path: 'client', namespace: 'site-html' }))
        plugin.onLoad({ filter: /.*/, namespace: 'site-html' }, () => ({ contents: html, loader: 'text' }))
      },
    },
  ],
})
const { default: site } = await import('../site-build/dist/server/index.js')
const check = await site.fetch(new Request('https://localhost/'), {})
if (!check.ok || !(await check.text()).includes('<div id="root"')) throw Error('Site did not build')
