import { beforeEach, describe, expect, it, vi } from 'vitest'
import handler from '../netlify/functions/check'
import { runCheck } from '../server/runCheck'
import { safeFetch } from '../server/safeFetch'

vi.mock('../server/safeFetch', () => ({ safeFetch: vi.fn() }))

const NORMAL = '<html lang="zh-TW"><head><title>小島咖啡的手沖咖啡豆</title></head><body><h1>咖啡</h1><h2>豆單</h2></body></html>'

/** 首頁回指定的 HTML，其他檔案都 404 */
const site = (html: string) => async (url: string) => {
  const home = new URL(url).pathname === '/'
  return { status: home ? 200 : 404, finalUrl: url, contentType: 'text/html', body: home ? html : '', truncated: false }
}
const check = (html: string, limitMs?: number) => runCheck('https://a.example/', site(html) as never, limitMs)

let ip = 0
const post = () =>
  handler(
    new Request('http://localhost/api/check', { method: 'POST', body: JSON.stringify({ url: 'https://a.example/' }) }),
    { ip: `8.8.8.${++ip}` } as never,
  )

describe('故意做壞的 HTML', () => {
  beforeEach(() => {
    vi.mocked(safeFetch).mockReset()
  })

  it('巢狀太深：API 回 422 TOO_COMPLEX，不是 500', async () => {
    vi.mocked(safeFetch).mockImplementation(site('<div>'.repeat(20_000) + 'x' + '</div>'.repeat(20_000)) as never)
    const res = await post()
    expect(res.status).toBe(422)
    expect(await res.json()).toEqual({ error: 'TOO_COMPLEX', message: '這個網頁的內容太複雜，沒辦法分析' })
  })

  it.each([
    ['大量沒關閉的標籤', '<div>'.repeat(50_000)],
    ['大量有關閉、沒有巢狀的標籤', '<script></script>'.repeat(80_000)],
  ])('%s：超過時限就中斷', async (_name, html) => {
    const start = Date.now()
    await expect(check(html, 200)).rejects.toMatchObject({ code: 'TOO_COMPLEX' })
    // 不中斷的話要十秒以上
    expect(Date.now() - start).toBeLessThan(2000)
  })

  it('中斷之後，下一次檢查結果不受影響', async () => {
    const before = await check(NORMAL)
    await expect(check('<div>'.repeat(50_000), 200)).rejects.toMatchObject({ code: 'TOO_COMPLEX' })
    expect((await check(NORMAL)).checks).toEqual(before.checks)
  })

  it('接近 1.5 MB 的正常網頁照常檢查', async () => {
    const report = await check(`<html><body>${'<p>手沖咖啡豆，每週現烘。</p>'.repeat(60_000)}</body></html>`)
    expect(report.checks).toHaveLength(11)
  })
})

describe('分析時的其他錯誤', () => {
  it('不是太複雜造成的，仍回 500，不洩漏細節', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    vi.mocked(safeFetch).mockRejectedValue(new RangeError('內部細節'))
    const res = await post()
    expect(res.status).toBe(500)
    expect(JSON.stringify(await res.json())).not.toContain('內部細節')
    log.mockRestore()
  })
})
