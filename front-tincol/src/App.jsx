import CheckoutPage from './pages/CheckoutPage'

/**
 * App.jsx — Tienda Tincol
 *
 * BrowserRouter → AuthProvider → CartProvider → Layout + Rutas
 */

import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, useLocation, } from 'react-router-dom'

import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'

import Navbar from './components/Navbar'
import Footer from './components/Footer'
import ProtectedRoute from './components/ProtectedRoute'
import AdminLoading from './components/AdminLoading'

// Estilos disponibles durante la carga del panel
import './pages/admin/admin.css'

// ── Páginas públicas: carga estática ──

import HomePage from './pages/HomePage'
import CatalogPage from './pages/CatalogPage'
import ProductDetailPage from './pages/ProductDetailPage'
import CartPage from './pages/CartPage'
import AuthPage from './pages/AuthPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import NotFoundPage from './pages/NotFoundPage'

// ── Páginas administrativas: carga diferida ──

const AdminLayout = lazy(
  () => import('./pages/admin/AdminLayout')
)

const AdminPaymentsPage = lazy(() => import('./pages/admin/AdminPaymentsPage'))

const AdminDashboardPage = lazy(
  () => import('./pages/admin/AdminDashboardPage')
)

const AdminProductsPage = lazy(
  () => import('./pages/admin/AdminProductsPage')
)

const AdminProductFormPage = lazy(
  () => import('./pages/admin/AdminProductFormPage')
)

const AdminCategoriesPage = lazy(
  () => import('./pages/admin/AdminCategoriesPage')
)

const AdminOrdersPage = lazy(
  () => import('./pages/admin/AdminOrdersPage')
)

const AdminOrderDetailPage = lazy(
  () => import('./pages/admin/AdminOrderDetailPage')
)

const AdminUsersPage = lazy(
  () => import('./pages/admin/AdminUsersPage')
)

const AdminSettingsPage = lazy(
  () => import('./pages/admin/AdminSettingsPage')
)

const AdminAuditPage = lazy(
  () => import('./pages/admin/AdminAuditPage')
)

const AdminReportsPage = lazy(
  () => import('./pages/admin/AdminReportsPage')
)

/**
 * Muestra el Footer únicamente fuera
 * de las rutas administrativas.
 */
function ConditionalFooter() {
  const { pathname } = useLocation()
  const isAdminRoute =
    pathname === '/admin' ||
    pathname.startsWith('/admin/')
  if (isAdminRoute) {
    return null
  }
  return <Footer />
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Navbar />
          <main>
            <Routes>

              {/* ── Rutas públicas ── */}
              <Route path="/" element={<HomePage />} />
              <Route path="/catalogo" element={<CatalogPage />} />
              <Route path="/producto/:id" element={<ProductDetailPage />} />
              <Route path="/carrito" element={<CartPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/recuperar-password" element={<ForgotPasswordPage />} />
              <Route path="/restablecer-password" element={<ResetPasswordPage key="recovery" />} />
              <Route path="/verificar-email" element={<ResetPasswordPage key="verification" verification />} />

              {/* ── Panel administrativo ── */}
              <Route element={ <ProtectedRoute allow={['admin', 'vendedor']} /> } >
                <Route path="/admin" element={
                    <Suspense fallback={<AdminLoading />}>
                      <AdminLayout />
                    </Suspense>
                  }
                >
                  <Route index element={<AdminDashboardPage />} />
                  
                  {/* Admin y vendedor */}
                  <Route path="pedidos" element={<AdminOrdersPage />} />
                  <Route path="pagos" element={<AdminPaymentsPage />} />
                  <Route path="pedidos/:id" element={<AdminOrderDetailPage />} />

                  {/* Rutas exclusivas del administrador */}
                  <Route element={ <ProtectedRoute allow={['admin']} /> } >
                    <Route
                      path="auditoria"
                      element={<AdminAuditPage />}
                    />
                    <Route path="productos" element={<AdminProductsPage />} />
                    <Route path="productos/nuevo" element={<AdminProductFormPage />}/>
                    <Route path="productos/:id/editar" element={<AdminProductFormPage />}/>
                    <Route path="categorias" element={<AdminCategoriesPage />}/>
                    <Route path="usuarios" element={<AdminUsersPage />} />
                    <Route path="reportes" element={<AdminReportsPage />}/>
                    <Route path="configuracion" element={<AdminSettingsPage />} />
                  </Route>
                </Route>
              </Route>

              {/* ── Página no encontrada ── */}
              <Route path="*" element={<NotFoundPage />}/>
            </Routes>
          </main>
          <ConditionalFooter />
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
