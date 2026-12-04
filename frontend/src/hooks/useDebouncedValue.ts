import { useEffect, useState } from 'react'

/** Trì hoãn cập nhật giá trị khi người dùng gõ liên tục (tránh gọi API thừa). */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs)
    return () => window.clearTimeout(timer)
  }, [value, delayMs])

  return debounced
}
