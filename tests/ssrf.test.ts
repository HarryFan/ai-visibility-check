import { describe, expect, it } from 'vitest'
import { isPublicIp, validateUrl } from '../server/ssrf'
import { safeFetch } from '../server/safeFetch'

describe('SSRF：網址層', () => {
  const blocked = [
    'http://127.0.0.1',
    'http://localhost:3000',
    'http://localhost./', // 結尾多一個點
    'http://169.254.169.254/latest/meta-data/',
    'http://10.0.0.1',
    'http://192.168.1.1',
    'http://172.16.0.5',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://[::127.0.0.1]/',
    'http://[2002:7f00:1::]/',
    'http://2130706433/', // 127.0.0.1 的十進位寫法
    'http://0x7f.1/', // 127.0.0.1 的十六進位寫法
    'http://0.0.0.0/',
    'http://printer.local/',
    'http://example.com:22/',
  ]
  it.each(blocked)('擋下 %s', (url) => {
    expect(() => validateUrl(url)).toThrowError()
  })

  it.each(['file:///etc/passwd', 'ftp://example.com', 'javascript:alert(1)', 'http://user:pw@example.com'])(
    '拒絕非網頁協定或帶帳密：%s',
    (url) => expect(() => validateUrl(url)).toThrowError(),
  )

  it('一般網站可以通過', () => {
    expect(validateUrl('https://www.example.com/').hostname).toBe('www.example.com')
    expect(validateUrl('http://example.com:443/').hostname).toBe('example.com')
  })
})

describe('SSRF：IP 判斷', () => {
  it.each(['127.0.0.1', '10.1.2.3', '100.64.0.1', '169.254.169.254', '::1', 'fe80::1', 'fd00::1', '::ffff:10.0.0.1', '::ffff:7f00:1',
    '::7f00:1', '::a9fe:a9fe', '2002:7f00:1::', '2002:a9fe:a9fe::', '64:ff9b::7f00:1', '64:ff9b:1::7f00:1', 'fec0::1', '2001::1', '0:0:0:0:0:ffff:7f00:1'])(
    '%s 是內網',
    (ip) => expect(isPublicIp(ip)).toBe(false),
  )
  it.each(['8.8.8.8', '1.1.1.1', '2001:4860:4860::8888', '2606:4700:4700::1111', '2001:b000:168::1', '::ffff:8.8.8.8', '64:ff9b::808:808'])('%s 是公開 IP', (ip) => expect(isPublicIp(ip)).toBe(true))
})

describe('SSRF：連線層', () => {
  it('網域解析到 127.0.0.1 會在連線時被擋（防 DNS 指向內網）', async () => {
    // localhost 名稱在網址層就擋了；這裡直接測 safeLookup 對迴路 IP 的處理
    const { safeLookup } = await import('../server/ssrf')
    const err = await new Promise<Error | null>((resolve) =>
      safeLookup('localhost', {}, (e) => resolve(e as Error | null)),
    )
    expect(err?.message).toMatch(/內部網路/)
  })

  it('safeFetch 對內網網址直接拒絕，不會發出請求', async () => {
    await expect(safeFetch('http://169.254.169.254/latest/meta-data/')).rejects.toMatchObject({ code: 'BLOCKED_HOST' })
  })
})
