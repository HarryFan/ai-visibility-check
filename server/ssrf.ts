// SSRF 防護：只准連到公開網路上的 http/https 網站。
// 1. 網址層：協定、帳密、port、localhost 類主機名、IP 字面值
// 2. 連線層：DNS 解析後的每個 IP 都要是公開 IP（在真正連線那一刻檢查，避免 DNS rebinding）
import dns from 'node:dns'
import net from 'node:net'

export class CheckError extends Error {
  constructor(
    public code:
      | 'INVALID_URL'
      | 'BLOCKED_HOST'
      | 'TIMEOUT'
      | 'UNREACHABLE'
      | 'TOO_MANY_REDIRECTS'
      | 'NOT_HTML'
      | 'TOO_COMPLEX'
      | 'HTTP_ERROR',
    message: string,
  ) {
    super(message)
  }
}

const blockList = new net.BlockList()
// IPv4 私有、保留、迴路、鏈路本地（含雲端 metadata 169.254.169.254）、多播
for (const [addr, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  blockList.addSubnet(addr, prefix, 'ipv4')
}
// IPv6 反過來用白名單：只有 2000::/3 是公開位址，其他（::1、::127.0.0.1、fc00::、fe80::、fec0::…）一律不准
const ipv6Global = new net.BlockList()
ipv6Global.addSubnet('2000::', 3, 'ipv6')
// 2000::/3 裡面仍要擋的：特殊用途（含 Teredo）、文件範例、6to4（裡面可以包任意 IPv4）
for (const [addr, prefix] of [
  ['2001::', 23],
  ['2001:db8::', 32],
  ['2002::', 16],
  ['3fff::', 20],
] as const) {
  blockList.addSubnet(addr, prefix, 'ipv6')
}

/** IPv6 裡藏的 IPv4（::ffff:127.0.0.1、64:ff9b::7f00:1）要拆出來再檢查 */
function embeddedIpv4(ip: string): string | null {
  const lower = ip.toLowerCase()
  const dotted = lower.match(/^(?:::ffff:|64:ff9b::)(\d+\.\d+\.\d+\.\d+)$/)
  if (dotted) return dotted[1]
  const hex = lower.match(/^(?:::ffff:|64:ff9b::)([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (hex) {
    const hi = parseInt(hex[1], 16)
    const lo = parseInt(hex[2], 16)
    return [hi >> 8, hi & 255, lo >> 8, lo & 255].join('.')
  }
  return null
}

export function isPublicIp(ip: string): boolean {
  const family = net.isIP(ip)
  if (family === 4) return !blockList.check(ip, 'ipv4')
  if (family === 6) {
    const v4 = embeddedIpv4(ip)
    if (v4) return isPublicIp(v4)
    return ipv6Global.check(ip, 'ipv6') && !blockList.check(ip, 'ipv6')
  }
  return false
}

const BLOCKED_HOST_SUFFIX = ['.localhost', '.local', '.internal', '.lan', '.home.arpa']

/** 網址層檢查，回傳正規化後的 URL */
export function validateUrl(raw: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new CheckError('INVALID_URL', '網址格式不正確')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new CheckError('INVALID_URL', '只支援 http 或 https 網址')
  }
  if (url.username || url.password) {
    throw new CheckError('INVALID_URL', '網址不能包含帳號密碼')
  }
  if (url.port && url.port !== '80' && url.port !== '443') {
    throw new CheckError('BLOCKED_HOST', '只能檢查一般網站（80／443 port）')
  }
  // URL 會把 http://2130706433、http://0x7f.1 這類寫法正規化成 127.0.0.1，所以這裡拿到的是真正的 IP
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase()
  if (host === 'localhost' || BLOCKED_HOST_SUFFIX.some((s) => host.endsWith(s))) {
    throw new CheckError('BLOCKED_HOST', '不能檢查內部網路的網址')
  }
  if (net.isIP(host)) {
    if (!isPublicIp(host)) throw new CheckError('BLOCKED_HOST', '不能檢查內部網路的網址')
  } else if (!host.includes('.')) {
    throw new CheckError('INVALID_URL', '網址少了網域（例如 .com.tw）')
  }
  return url
}

type LookupCallback = (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void

/** 給 http.request 用的 lookup：解析出來只要有任何一個內網 IP 就拒絕連線 */
export function safeLookup(hostname: string, options: dns.LookupOptions, callback: LookupCallback) {
  dns.lookup(hostname, { all: true, verbatim: true }, (err, addresses) => {
    if (err) return callback(err, '')
    const list = addresses as dns.LookupAddress[]
    if (!list.length || list.some((a) => !isPublicIp(a.address))) {
      const e = new CheckError('BLOCKED_HOST', '這個網域指向內部網路，不能檢查') as unknown as NodeJS.ErrnoException
      return callback(e, '')
    }
    if (options && options.all) return callback(null, list)
    callback(null, list[0].address, list[0].family)
  })
}
