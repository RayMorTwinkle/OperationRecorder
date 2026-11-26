// Run with Node 22+, Puppeteer Core and a freshly built unpacked MV3 extension.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const { default: puppeteer } = await import(process.env.PUPPETEER_MODULE || 'puppeteer-core')
const build = resolve(process.argv[2] || 'build')
const manifestText = await readFile(join(build, 'manifest.json'), 'utf8')
const manifest = JSON.parse(manifestText)
const profile = await mkdtemp(join(tmpdir(), 'operation-mv3-'))
const report = {
  runnerSha256: createHash('sha256')
    .update(await readFile(new URL(import.meta.url)))
    .digest('hex'),
  manifestVersion: manifest.manifest_version,
  manifestSha256: createHash('sha256').update(manifestText).digest('hex'),
  steps: [],
}
const server = createServer((_request, response) => {
  response.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  response.end(`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>回放测试</title>
    <button data-testid="save">保存</button><output></output>
    <script>
      const target = document.querySelector('button')
      const visit = Number(sessionStorage.visit || 0) + 1
      sessionStorage.visit = visit
      target.id = 'render-' + visit
      target.onclick = () => {
        const count = Number(sessionStorage.clicks || 0) + 1
        sessionStorage.clicks = count
        document.querySelector('output').textContent = String(count)
      }
    </script></html>`)
})
let browser
try {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}/`
  browser = await puppeteer.launch({
    executablePath: process.env.BROWSER,
    userDataDir: profile,
    pipe: true,
    headless: true,
    enableExtensions: [build],
    args: [
      '--no-first-run',
      '--disable-background-networking',
      '--no-proxy-server',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    ],
  })
  report.browser = await browser.version()
  const worker = await browser.waitForTarget(
    (target) =>
      target.type() === 'service_worker' && target.url().startsWith('chrome-extension://'),
    { timeout: 12000 },
  )
  const popup = await browser.newPage()
  await popup.goto(new URL('/' + manifest.action.default_popup, worker.url()).href)
  const fixture = await browser.newPage()
  await fixture.goto(url)
  await fixture.bringToFront()
  const buttonByText = async (text) => {
    const clicked = await popup.evaluate((label) => {
      const button = Array.from(document.querySelectorAll('button')).find(
        (el) => el.textContent.trim() === label,
      )
      button?.click()
      return Boolean(button)
    }, text)
    assert.ok(clicked, '弹窗未找到按钮 ' + text)
  }
  // Driving the mounted popup's buttons through DOM keeps the synthetic tab active.
  await popup.waitForFunction(
    async (fixtureUrl) => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      if (tab?.url !== fixtureUrl) return false
      try {
        return (await chrome.tabs.sendMessage(tab.id, { type: '测试' }))?.success === true
      } catch {
        return false
      }
    },
    { polling: 100, timeout: 8000 },
    url,
  )
  await buttonByText('录制')
  await popup.waitForFunction(
    () =>
      Array.from(document.querySelectorAll('button')).some(
        (el) => el.textContent.trim() === '停止',
      ),
    { polling: 100 },
  )
  await fixture.click('button[data-testid="save"]')
  assert.equal(await fixture.$eval('output', (el) => el.textContent), '1')
  await buttonByText('停止')
  await popup.waitForFunction(() => document.body.textContent.includes('录制完成，已创建脚本'), {
    polling: 100,
  })
  const actions = await popup.evaluate(async () => {
    const { scripts } = await chrome.storage.local.get('scripts')
    const saved = Object.values(scripts)[0].actions
    return {
      isArray: Array.isArray(saved),
      keys: Object.keys(saved),
      items: Object.values(saved).map((action) => ({
        type: action.type,
        selector: action.params?.selector,
      })),
    }
  })
  report.steps.push({ recorded: actions })

  await popup.evaluate(() => {
    const title = document.querySelector('.truncate')
    const play = title.parentElement.nextElementSibling.querySelector('button')
    play.click()
  })
  await popup.waitForFunction(
    () => {
      const body = document.body.textContent
      return (
        body.includes('脚本执行成功') ||
        body.includes('脚本执行失败') ||
        body.includes('执行脚本失败')
      )
    },
    { polling: 100, timeout: 42000 },
  )
  const success = await popup.evaluate(() => document.body.textContent.includes('脚本执行成功'))
  const state = await fixture.evaluate(() => ({
    clicked: document.querySelector('output').textContent,
    afterNavigation: Number(sessionStorage.visit) > 1,
  }))
  report.steps.push({ popupReportedSuccess: success, ...state })
  assert.ok(
    success && state.afterNavigation && state.clicked === '2',
    '回放未完成或未命中重建后的控件',
  )
  assert.ok(actions.isArray, '新录制的动作未按数组保存')
  assert.deepEqual(
    actions.items.map((action) => action.type),
    ['navigate', 'click'],
  )
  report.pass = true
} catch (error) {
  report.pass = false
  report.error = error.message
  process.exitCode = 1
} finally {
  if (browser) await browser.close()
  await new Promise((resolve) => server.close(resolve))
  await rm(profile, { recursive: true, force: true })
  console.log(JSON.stringify(report, null, 2))
}
