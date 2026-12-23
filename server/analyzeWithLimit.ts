// 分析也要限時：抓取的 8 秒時限管不到解析，故意做壞的 HTML 可以讓解析跑十幾秒，或因為巢狀太深而爆掉。
// 分析是同步的，setTimeout 沒有機會中斷它，所以用 vm 的 timeout。
// vm 在這裡只負責計時，不是用來隔離不可信的程式碼（被檢查網站的 JavaScript 本來就不會執行）。
import vm from 'node:vm'
import { analyze } from '../shared/analyze'
import type { AnalyzeInput, Report } from '../shared/types'
import { CheckError } from './ssrf'

export const ANALYZE_LIMIT_MS = 3000

function isTooComplex(err: unknown) {
  const timedOut = (err as NodeJS.ErrnoException | null)?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT'
  const tooDeep = err instanceof RangeError && /call stack/i.test(err.message)
  return timedOut || tooDeep
}

export function analyzeWithLimit(input: AnalyzeInput, limitMs = ANALYZE_LIMIT_MS): Report {
  try {
    return vm.runInNewContext('run()', { run: () => analyze(input) }, { timeout: limitMs })
  } catch (err) {
    if (isTooComplex(err)) throw new CheckError('TOO_COMPLEX', '這個網頁的內容太複雜，沒辦法分析')
    throw err
  }
}
