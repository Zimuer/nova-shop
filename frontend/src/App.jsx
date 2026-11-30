import { useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Layout from './components/Layout.jsx'
import Home from './pages/Home.jsx'
import Offers from './pages/Offers.jsx'
import OfferDetail from './pages/OfferDetail.jsx'
import Checkout from './pages/Checkout.jsx'
import Order from './pages/Order.jsx'
import Help from './pages/Help.jsx'
import HelpDetail from './pages/HelpDetail.jsx'
import Login from './pages/Login.jsx'
import Account from './pages/Account.jsx'
import Tutorials from './pages/Tutorials.jsx'
import TutorialDetail from './pages/TutorialDetail.jsx'
import Query from './pages/Query.jsx'
import Announcements from './pages/Announcements.jsx'
import ForgotPassword from './pages/ForgotPassword.jsx'
import ResetPassword from './pages/ResetPassword.jsx'
import TwoFactor from './pages/TwoFactor.jsx'
import Tickets from './pages/Tickets.jsx'

function ScrollToTop() {
  const { pathname, hash } = useLocation()
  useEffect(() => {
    if (hash) {
      document.querySelector(hash)?.scrollIntoView({ behavior: 'smooth' })
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])
  return null
}

export default function App() {
  return (
    <Layout>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/offers" element={<Offers />} />
        <Route path="/offers/:slug" element={<OfferDetail />} />
        <Route path="/check" element={<Checkout />} />
        <Route path="/orders/:no" element={<Order />} />
        <Route path="/help" element={<Help />} />
        <Route path="/help/:slug" element={<HelpDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/account" element={<Account />} />
        <Route path="/tutorials" element={<Tutorials />} />
        <Route path="/tutorials/:slug" element={<TutorialDetail />} />
        <Route path="/query" element={<Query />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/tools/2fa" element={<TwoFactor />} />
        <Route path="/tickets" element={<Tickets />} />
        <Route path="*" element={
          <div className="container section">
            <div className="empty-state"><div className="big">◇</div><h2 style={{ marginBottom: 10 }}>页面不存在</h2><p>你访问的路径没有对应页面。</p><a href="/" className="btn btn-primary btn-sm mt-16">返回首页</a></div>
          </div>
        } />
      </Routes>
    </Layout>
  )
}
