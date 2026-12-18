import { Link, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext.jsx'

export default function Layout() {
  const { logout } = useAuth()

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-xl font-bold text-blue-600">
            Banking App
          </Link>
          <button
            onClick={logout}
            className="rounded bg-gray-800 px-3 py-1 text-sm text-white hover:bg-gray-700"
          >
            Logout
          </button>
        </div>
      </nav>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}