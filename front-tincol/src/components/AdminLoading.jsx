
import { Loader2 } from 'lucide-react'

export default function AdminLoading() {
  return (
    <div
      className="admin-loading"
      role="status"
      aria-live="polite"
    >
      <Loader2
        size={32}
        className="admin-loading-icon"
        aria-hidden="true"
      />

      <p className="admin-loading-title">
        Cargando panel...
      </p>

      <span className="admin-loading-text">
        Preparando la información
      </span>
    </div>
  )
}
