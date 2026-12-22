import { onBeforeUnmount, onMounted, ref } from 'vue'

/** 數字從 0 跑到 target；減少動態時直接顯示結果，列印前一定跑完 */
export function useCountUp(target: number, durationMs = 700) {
  const value = ref(window.matchMedia('(prefers-reduced-motion: reduce)').matches ? target : 0)
  let frame = 0
  const finish = () => {
    cancelAnimationFrame(frame)
    value.value = target
  }
  onMounted(() => {
    window.addEventListener('beforeprint', finish)
    if (value.value === target) return
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(Math.max((now - start) / durationMs, 0), 1)
      value.value = Math.round(target * (1 - (1 - t) ** 3))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  })
  onBeforeUnmount(() => {
    cancelAnimationFrame(frame)
    window.removeEventListener('beforeprint', finish)
  })
  return value
}
