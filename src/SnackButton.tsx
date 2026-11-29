import { useEffect, useRef } from 'react'
import type { ButtonHTMLAttributes } from 'react'

const holdMs = 500

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { onStore?: () => void }

export default function SnackButton({ onStore, disabled, onClick, ...props }: Props) {
  const timer = useRef<number>()
  const pointer = useRef<number>()
  const skipClick = useRef(false)

  function stopTimer() {
    window.clearTimeout(timer.current)
    pointer.current = undefined
  }

  function cancel() {
    if (pointer.current !== undefined) skipClick.current = true
    stopTimer()
  }

  useEffect(() => {
    if (disabled) cancel()
    window.addEventListener('blur', cancel)
    return () => {
      cancel()
      window.removeEventListener('blur', cancel)
    }
  }, [disabled])

  return <button {...props} disabled={disabled}
    onPointerDown={event => {
      if (!onStore || event.button !== 0 || event.isPrimary === false) return
      stopTimer()
      pointer.current = event.pointerId
      skipClick.current = false
      timer.current = window.setTimeout(() => {
        skipClick.current = true
        onStore()
      }, holdMs)
    }}
    onPointerUp={event => { if (event.pointerId === pointer.current) stopTimer() }}
    onPointerLeave={cancel} onPointerCancel={cancel}
    onContextMenu={event => event.preventDefault()}
    onClick={event => {
      if (!skipClick.current || event.detail === 0) onClick?.(event)
      skipClick.current = false
    }}
  />
}

