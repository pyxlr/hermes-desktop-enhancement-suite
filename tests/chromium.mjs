import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'

export async function chromium() {
  const executable = [process.env.CHROME_BIN, '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && existsSync(p))
  assert.ok(executable, 'Chrome is required for browser behavior tests')
  const child = spawn(executable, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--remote-debugging-pipe'], { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] })
  let serial = 0, buffer = ''
  const pending = new Map()
  const listeners = new Set()
  const fail = error => {
    for (const entry of pending.values()) { clearTimeout(entry.timer); entry.reject(error) }
    pending.clear()
    for (const listener of [...listeners]) listener(null, error)
  }
  child.on('error', fail)
  child.on('exit', () => fail(new Error('Chrome exited')))
  child.stdio[4].on('data', chunk => {
    buffer += chunk.toString()
    let end
    while ((end = buffer.indexOf('\0')) >= 0) {
      const message = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1)
      for (const listener of [...listeners]) listener(message)
      const entry = pending.get(message.id)
      if (!entry) continue
      clearTimeout(entry.timer); pending.delete(message.id)
      message.error ? entry.reject(new Error(JSON.stringify(message.error))) : entry.resolve(message.result)
    }
  })
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    const id = ++serial
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)) }, 15000)
    pending.set(id, { resolve, reject, timer })
    child.stdio[3].write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0')
  })
  try {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const call = (method, params) => send(method, params, sessionId)
    const evaluate = async expression => {
      const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      assert.equal(result.exceptionDetails, undefined, JSON.stringify(result.exceptionDetails))
      return result.result.value
    }
    await call('Page.enable')
    await call('Page.setLifecycleEventsEnabled', { enabled: true })
    const changeDocument = async (method, params) => {
      const { frameTree: { frame } } = await call('Page.getFrameTree')
      // A command response does not mean the old execution context has been replaced.
      let listener, timer
      const loaded = new Promise((resolve, reject) => {
        listener = (message, error) => {
          if (error) return reject(error)
          const event = message.params
          if (message.sessionId === sessionId && message.method === 'Page.lifecycleEvent'
              && event.name === 'load' && event.frameId === frame.id && event.loaderId !== frame.loaderId) resolve()
        }
        listeners.add(listener)
        timer = setTimeout(() => reject(new Error(`CDP navigation timeout: ${method}`)), 15000)
      })
      try {
        await Promise.all([loaded, call(method, params).then(result => {
          if (result.errorText) throw new Error(result.errorText)
        })])
      } finally {
        clearTimeout(timer)
        listeners.delete(listener)
      }
    }
    return { call, evaluate, navigate: url => changeDocument('Page.navigate', { url }),
      reload: () => changeDocument('Page.reload'),
      close: () => { fail(new Error('Browser test ended')); child.kill('SIGKILL') } }
  } catch (error) { fail(error); child.kill('SIGKILL'); throw error }
}