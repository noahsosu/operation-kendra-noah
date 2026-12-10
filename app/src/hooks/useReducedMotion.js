import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/**
 * Tracks the user's prefers-reduced-motion setting live, so components can
 * skip or shorten Framer Motion animations instead of just relying on the
 * CSS-only fallback in styles/global.css.
 */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(QUERY).matches : false,
  )

  useEffect(() => {
    const mediaQueryList = window.matchMedia(QUERY)
    const handleChange = (event) => setReduced(event.matches)

    mediaQueryList.addEventListener('change', handleChange)
    return () => mediaQueryList.removeEventListener('change', handleChange)
  }, [])

  return reduced
}
