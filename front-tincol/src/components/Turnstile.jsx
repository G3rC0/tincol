import { useEffect, useRef, useState } from 'react'

let scriptPromise

function cargarTurnstile() {
  if (window.turnstile) {
    return Promise.resolve(window.turnstile)
  }

  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')

      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'

      script.async = true

      script.onload = () => {
        window.turnstile.ready(() => {
          resolve(window.turnstile)
        })
      }

      script.onerror = () => {
        script.remove()
        reject(new Error('No se pudo cargar el CAPTCHA'))
      }

      document.head.appendChild(script)
    }).catch((error) => {
      scriptPromise = undefined
      throw error
    })
  }

  return scriptPromise
}

export default function Turnstile({ onVerify }) {
  const container = useRef(null)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    let active = true
    let widgetId

    const sitekey = import.meta.env.VITE_TURNSTILE_SITE_KEY

    onVerify('')
    setError('')

    if (!sitekey) {
      setError('CAPTCHA no configurado')
      return
    }

    cargarTurnstile()
      .then((turnstile) => {
        if (!active) return

        widgetId = turnstile.render(container.current, {
          sitekey,
          theme: 'auto',
          language: 'es',
          size: 'flexible',

          callback: (token) => {
            if (!active) return
            setError('')
            onVerify(token)
          },

          'expired-callback': () => {
            if (!active) return
            onVerify('')
            setError('CAPTCHA expirado. Intenta nuevamente.')
          },

          'error-callback': () => {
            if (!active) return
            onVerify('')
            setError('No se pudo verificar el CAPTCHA.')
          },
        })
      })
      .catch(() => {
        if (!active) return
        setError('No se pudo cargar el CAPTCHA.')
      })

    return () => {
      active = false

      if (widgetId !== undefined) {
        window.turnstile?.remove(widgetId)
      }
    }
  }, [onVerify, retry])

  return (
    <div style={{ width: '100%', minWidth: 0 }}>
      <div ref={container} />

      {error && (
        <div role="alert" style={{ color: '#dc2626', fontSize: 13 }}>
          <p>{error}</p>
          <button
            type="button"
            className="auth-switch-btn"
            onClick={() => setRetry((n) => n + 1)}
          >
            Reintentar CAPTCHA
          </button>
        </div>
      )}
    </div>
  )
}
