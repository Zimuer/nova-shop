import { Link } from 'react-router-dom'

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <div className="footer-brand"><span className="brand-mark">N</span>Nova 数字商城</div>
            <p className="footer-desc">
              自有软件授权、自制数字内容与人工服务。免登录下单、自动化交付、透明售后规则。
            </p>
          </div>
          <div className="footer-col">
            <h4>购买</h4>
            <Link to="/offers">在售商品</Link>
            <Link to="/check">结账</Link>
            <Link to="/help/how">如何下单</Link>
            <Link to="/help/methods">支付方式</Link>
          </div>
          <div className="footer-col">
            <h4>帮助</h4>
            <Link to="/help/find-order">找回订单</Link>
            <Link to="/help/activation">激活码兑换</Link>
            <Link to="/help/refund">退款规则</Link>
            <Link to="/help">全部文档</Link>
          </div>
          <div className="footer-col">
            <h4>条款</h4>
            <Link to="/help/privacy">隐私政策</Link>
            <Link to="/help/terms">服务条款</Link>
            <Link to="/help/about">关于我们</Link>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026 Nova 数字商城 · 技术演示项目</span>
          <span className="footer-disclaimer">
            本站为技术演示，商品与订单均为模拟数据，不发生真实交易。请在正式运营前完善合规资质与支付授权。
          </span>
        </div>
      </div>
    </footer>
  )
}
