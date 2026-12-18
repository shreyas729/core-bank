import { Routes, Route } from 'react-router-dom'
import Login from './pages/Login.jsx'
import Register from './pages/Register.jsx'
import Accounts from './pages/Accounts.jsx'
import ProtectedRoute from './ProtectedRoute.jsx'
import History from './pages/History.jsx'
import Cards from './pages/Cards.jsx'
import Layout from './Layout.jsx'
function App() {
  return (
    <Routes>
      <Route
        element={
        <ProtectedRoute>
          <Layout />
        </ProtectedRoute>
      }
    >
      <Route path="/" element={<Accounts />} />
      <Route path="/accounts/:id/history" element={<History />} />
      <Route path="/accounts/:id/cards" element={<Cards />} />
    </Route>

  <Route path="/login" element={<Login />} />
  <Route path="/register" element={<Register />} />
</Routes>

 
  )
}

export default App