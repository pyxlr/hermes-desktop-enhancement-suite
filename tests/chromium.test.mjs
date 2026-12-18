import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import test from 'node:test'
import { chromium } from './chromium.mjs'

test('Chromium navigation and reload wait for the replacement document to load', async () => {
  let generation = 0
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/html' })
    response.write('<!doctype html><title>Loading</title>')
    const current = ++generation
    setTimeout(() => response.end(`<script>window.generation=${current}</script>`), 100)
  })
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  let browser
  try {
    browser = await chromium()
    const url = `http://127.0.0.1:${server.address().port}/`
    await browser.navigate(url)
    const first = await browser.evaluate('window.generation')
    assert.equal(typeof first, 'number')
    assert.equal(await browser.evaluate('document.readyState'), 'complete')
    await browser.reload()
    assert.ok(await browser.evaluate('window.generation') > first)
    assert.equal(await browser.evaluate('document.readyState'), 'complete')
    await browser.navigate(`${url}next`)
    assert.equal(await browser.evaluate('location.pathname'), '/next')
    assert.equal(await browser.evaluate('document.readyState'), 'complete')
  } finally {
    browser?.close()
    await new Promise(resolve => server.close(resolve))
  }
})
