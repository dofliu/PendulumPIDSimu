import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { createUser, LabError, openLab } from './storage.mjs'

async function readPassword() {
  if (!process.stdin.isTTY)
    throw new LabError(400, '請在互動式終端機執行，或透過 LAB_TEACHER_PASSWORD 提供密碼。')
  const muted = new Writable({
    write(_chunk, _encoding, done) {
      done()
    },
  })
  const prompt = createInterface({ input: process.stdin, output: muted, terminal: true })
  try {
    process.stdout.write('輸入教師密碼（輸入時不顯示） ')
    const password = await prompt.question('')
    process.stdout.write('\n再次輸入密碼 ')
    const confirm = await prompt.question('')
    if (password !== confirm) throw new LabError(400, '兩次密碼不同。')
    return password
  } finally {
    process.stdout.write('\n')
    prompt.close()
  }
}

const [, , username, name] = process.argv
try {
  if (!username || !name) throw new LabError(400, '用法為 node server/teacher.mjs 教師帳號 "姓名"')
  const password = process.env.LAB_TEACHER_PASSWORD || (await readPassword())
  const db = openLab()
  try {
    const user = await createUser(db, username, name, password, 'teacher')
    console.log('已建立教師帳號', user.username)
  } finally {
    db.close()
  }
} catch (error) {
  console.error(error instanceof LabError ? error.message : error)
  process.exitCode = 1
}
