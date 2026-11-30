import { NavLink, useNavigate } from 'react-router-dom'
import { clearToken } from '../api/client.js'

const NAV = [
  { to: '/', label: '仪表盘', icon: '▦', end: true },
  { to: '/products', label: '商品管理', icon: '◈' },
  { to: '/categories', label: '分类管理', icon: '▤' },
  { to: '/articles', label: '帮助中心', icon: '▤' },
  { to: '/orders', label: '订单管理', icon: '▣' },
  { to: '/users', label: '用户管理', icon: '◉' },
  { to: '/codes', label: '卡密库存', icon: '▧' },
  { to: '/tickets', label: '工单', icon: '✉' },
  { to: '/coupons', label: '优惠券', icon: '✂' },
  { to: '/tutorials', label: '使用教程', icon: '▤' },
  { to: '/announcements', label: '平台公告', icon: '◉' },
]

export default function Layout({ children }) {
  const navigate = useNavigate()
  const logout = () => { clearToken(); navigate('/login') }
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="brand"><span className="brand-mark">N</span><span>Nova 管理后台</span></div>
        <nav>
          {NAV.map(n => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({isActive}) => 'nav-item' + (isActive ? ' active' : '')}>
              <span className="nav-icon">{n.icon}</span>{n.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a href="http://127.0.0.1:5174/" target="_blank" rel="noreferrer">↗ 查看前台</a>
          <button onClick={logout}>退出登录</button>
        </div>
      </aside>
      <main className="admin-main">{children}</main>
    </div>
  )
}
