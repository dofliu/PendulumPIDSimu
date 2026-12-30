import { mkdir, writeFile } from 'node:fs/promises'
import { clientHtml } from './client.mjs'
const file = await clientHtml('offline')
await mkdir('offline', { recursive: true })
await writeFile('offline/ControlLab.html', file)
console.log('離線練習版已輸出至 offline/ControlLab.html')
