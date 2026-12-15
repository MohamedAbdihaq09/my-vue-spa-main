// Starter backend (npm run server) og frontend (npm run dev) i samme terminal.
// Brug: npm start   (eller: npm run dev:all)
// Stop begge med Ctrl+C.

import { spawn } from 'node:child_process'

const tasks = [
  { name: 'server', script: 'server', color: '\x1b[35m' }, // lilla
  { name: 'vite  ', script: 'dev', color: '\x1b[36m' }, // cyan
]
const reset = '\x1b[0m'
const children = []
let stopping = false

function stopAll(code = 0) {
  if (stopping) return
  stopping = true
  for (const child of children) {
    if (child.exitCode === null) {
      // På Windows skal hele proces-træet lukkes, ellers bliver Vite/Node hængende.
      if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'])
      else child.kill('SIGTERM')
    }
  }
  setTimeout(() => process.exit(code), 300)
}

for (const task of tasks) {
  const child = spawn('npm', ['run', task.script], { shell: true, env: process.env })
  children.push(child)

  // Sæt et farvet navn foran hver linje, så man kan se, hvad der kommer hvorfra.
  const prefix = `${task.color}[${task.name}]${reset} `
  const pipe = (stream, out) => {
    let buffer = ''
    stream.on('data', (chunk) => {
      buffer += chunk
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop()
      for (const line of lines) out.write(prefix + line + '\n')
    })
    stream.on('end', () => buffer && out.write(prefix + buffer + '\n'))
  }
  pipe(child.stdout, process.stdout)
  pipe(child.stderr, process.stderr)

  // Stopper den ene (fx fordi MySQL ikke svarer), stopper vi også den anden.
  child.on('exit', (code) => {
    if (!stopping) {
      console.log(`${prefix}stoppede (kode ${code ?? 0}) – stopper også den anden.`)
      stopAll(code ?? 0)
    }
  })
}

process.on('SIGINT', () => stopAll(0))
process.on('SIGTERM', () => stopAll(0))
