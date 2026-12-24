// 驗證 SSRF 防護真的有接到 safeFetch 上：少了連線時的 IP 檢查，或轉址後沒有重新檢查，這裡就會失敗。
// 不連外網：DNS 用假的，HTTP 請求改送到本機的測試伺服器。
import dns from 'node:dns'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { safeFetch } from '../server/safeFetch'

afterEach(() => {
  vi.restoreAllMocks()
})

describe('連線時的 IP 檢查', () => {
  const resolveTo = (...ips: string[]) =>
    vi.spyOn(dns, 'lookup').mockImplementation(((_host: string, options: dns.LookupOptions, cb: (...args: unknown[]) => void) => {
      const list = ips.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }))
      if (options.all) cb(null, list)
      else cb(null, list[0].address, list[0].family)
    }) as never)

  it.each([
    ['迴路 IP', ['127.0.0.1']],
    ['IPv6 迴路', ['::1']],
    ['公開與內網 IP 混在一起', ['127.0.0.1', '8.8.8.8']],
  ])('外觀正常的網域解析到%s，拒絕連線', async (_name, ips) => {
    const lookup = resolveTo(...ips)
    await expect(safeFetch('http://shop.example/', { timeoutMs: 2000 })).rejects.toMatchObject({ code: 'BLOCKED_HOST' })
    expect(lookup).toHaveBeenCalled()
  })
})

describe('轉址後重新檢查', () => {
  let server: http.Server
  let location: string
  let asked: string[]

  beforeEach(async () => {
    asked = []
    server = http.createServer((req, res) => {
      if (req.url === '/start') return res.writeHead(302, { Location: location }).end()
      if (req.url === '/loop') return res.writeHead(302, { Location: '/loop' }).end()
      res.writeHead(200, { 'Content-Type': 'text/html' }).end('ok')
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const { port } = server.address() as AddressInfo
    const realRequest = http.request
    vi.spyOn(http, 'request').mockImplementation(((url: URL, options: http.RequestOptions, cb: (res: http.IncomingMessage) => void) => {
      asked.push(url.href)
      return realRequest(`http://127.0.0.1:${port}${url.pathname}`, { ...options, lookup: undefined }, cb)
    }) as never)
  })
  afterEach(() => new Promise<void>((resolve) => {
    server.close(() => resolve())
    server.closeAllConnections()
  }))

  it.each([
    ['http://169.254.169.254/latest/meta-data/', 'BLOCKED_HOST'],
    ['http://127.0.0.1/', 'BLOCKED_HOST'],
    ['//localhost/', 'BLOCKED_HOST'],
    ['http://shop.example:22/', 'BLOCKED_HOST'],
    ['file:///etc/passwd', 'INVALID_URL'],
  ])('轉址到 %s：擋下，而且沒有發出第二個請求', async (to, code) => {
    location = to
    await expect(safeFetch('http://shop.example/start')).rejects.toMatchObject({ code })
    expect(asked).toEqual(['http://shop.example/start'])
  })

  it('轉址到一般網址可以繼續', async () => {
    location = '/home'
    expect(await safeFetch('http://shop.example/start')).toMatchObject({ status: 200, finalUrl: 'http://shop.example/home', body: 'ok' })
  })

  it('一直轉址，超過 3 次就停', async () => {
    await expect(safeFetch('http://shop.example/loop')).rejects.toMatchObject({ code: 'TOO_MANY_REDIRECTS' })
    expect(asked).toHaveLength(4)
  })
})
