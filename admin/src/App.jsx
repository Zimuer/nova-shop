import { useEffect, useState } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'
import { getToken, clearToken, me } from './api/client.js'
import Login from './pages/Login.jsx'
import Layout from './components/Layout.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Products from './pages/Products.jsx'
import Categories from './pages/Categories.jsx'
import Articles from './pages/Articles.jsx'
import Users from './pages/Users.jsx'
import Orders from './pages/Orders.jsx'
import Codes from './pages/Codes.jsx'
import Tickets from './pages/Tickets.jsx'
import Coupons from './pages/Coupons.jsx'
import Tutorials from './pages/Tutorials.jsx'
import Announcements from './pages/Announcements.jsx'

function Guard({ children }) {
  const [state, setState] = useState('checking')
  useEffect(() => {
    if (!getToken()) { setState('no'); return }
    me().then(() => setState('ok')).catch(() => { clearToken(); setState('no') })
  }, [])
  if (state === 'checking') return <div className="center-loading">验证登录状态…</div>
  if (state === 'no') return <Navigate to="/login" replace />
  return children
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Guard><Layout><Dashboard /></Layout></Guard>} />
      <Route path="/products" element={<Guard><Layout><Products /></Layout></Guard>} />
      <Route path="/categories" element={<Guard><Layout><Categories /></Layout></Guard>} />
      <Route path="/articles" element={<Guard><Layout><Articles /></Layout></Guard>} />
      <Route path="/users" element={<Guard><Layout><Users /></Layout></Guard>} />
      <Route path="/orders" element={<Guard><Layout><Orders /></Layout></Guard>} />
      <Route path="/codes" element={<Guard><Layout><Codes /></Layout></Guard>} />
      <Route path="/tickets" element={<Guard><Layout><Tickets /></Layout></Guard>} />
      <Route path="/coupons" element={<Guard><Layout><Coupons /></Layout></Guard>} />
      <Route path="/tutorials" element={<Guard><Layout><Tutorials /></Layout></Guard>} />
      <Route path="/announcements" element={<Guard><Layout><Announcements /></Layout></Guard>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
