import { useEffect, useState } from 'react'
import { BASE_URL, authFetch } from '../utils/api'

export default function ImagenQr({
  url,
  alt = 'Código QR',
  style,
}) {
  const [src, setSrc] = useState(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    let activo = true
    let objetoUrl = null

    const controller = new AbortController()

    setSrc(null)
    setError(false)

    async function cargar() {
      try {
        if (!url || !url.startsWith('/archivos/qr/')) {
          throw new Error('Referencia QR inválida')
        }

        const respuesta = await authFetch(
          `${BASE_URL}${url}`,
          { signal: controller.signal }
        )

        if (!respuesta.ok) {
          throw new Error('Imagen no disponible')
        }

        const imagen = await respuesta.blob()

        if (!imagen.type.startsWith('image/')) {
          throw new Error('Formato de imagen inválido')
        }

        if (!activo) return

        objetoUrl = URL.createObjectURL(imagen)

        setSrc(objetoUrl)
      } catch {
        if (activo) setError(true)
      }
    }

    cargar()

    return () => {
      activo = false
      controller.abort()

      if (objetoUrl) {
        URL.revokeObjectURL(objetoUrl)
      }
    }
  }, [url])

  if (error) {
    return (
      <p style={{ color: '#777', fontSize: 13 }}>
        Imagen QR no disponible
      </p>
    )
  }

  if (!src) {
    return <p>Cargando código QR...</p>
  }

  return (
    <img
      src={src}
      alt={alt}
      style={{
        width: 240,
        maxWidth: '100%',
        height: 'auto',
        maxHeight: 240,
        objectFit: 'contain',
        display: 'block',
        margin: '16px auto',
        ...style,
      }}
    />
  )
}
