import { useEffect, useState } from 'react'
import { api } from '../api/client.js'
import { Card, Modal, Field, Pagination, Empty, fmtDate } from '../components/Ui.jsx'

export default function Users() {
  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [keyword, setKeyword] = useState('')
  const [form, setForm] = useState(null)
  const [err, setErr] = useState('')
  const load = () => api.users(page, 10, keyword).then(setData).catch(e => setErr(e.message))
  useEffect(() => { load() }, [page])

  function search(e) { e.preventDefault(); setPage(1); load() }
  async function save() {
    try { await api.saveUser(form); setForm(null); load() } catch (e) { setErr(e.message) }
  }
  async function toggle(id, active) {
    try { await api.toggleUser(id, !active); load() } catch (e) { setErr(e.message) }
  }

  return (
    <div>
      <div className="page-head"><h1>用户管理</h1><button className="btn primary" onClick={() => setForm({ email: '', password: '', display_name: '', role: 'USER', status: 'active' })}>+ 新建用户</button></div>
      {err && <div className="alert error">{err}</div>}
      <Card>
        <form className="toolbar" onSubmit={search}>
          <input placeholder="搜索邮箱 / 昵称" value={keyword} onChange={e => setKeyword(e.target.value)} />
          <button className="btn">搜索</button>
        </form>
        {!data ? <div className="center-loading">加载中…</div> : data.items?.length ? (
          <>
            <table className="table">
              <thead><tr><th>邮箱</th><th>昵称</th><th>角色</th><th>状态</th><th>注册时间</th><th>操作</th></tr></thead>
              <tbody>
                {data.items.map(u => (
                  <tr key={u.id}>
                    <td>{u.email}</td><td>{u.display_name || '—'}</td>
                    <td><span className={`tag ${u.role === 'ADMIN' ? 'purple' : ''}`}>{u.role}</span></td>
                    <td><button className={`tag clickable ${u.status === 'active' ? 'green' : 'gray'}`} onClick={() => toggle(u.id, u.status === 'active')}>{u.status === 'active' ? '正常' : '已禁用'}</button></td>
                    <td className="sub">{fmtDate(u.created_at)}</td>
                    <td className="actions"><button className="link" onClick={() => setForm({ id: u.id, email: u.email, display_name: u.display_name, role: u.role, status: u.status, password: '' })}>编辑</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination page={page} pages={data.pages} onPage={setPage} />
          </>
        ) : <Empty />}
      </Card>
      {form && (
        <Modal title={form.id ? '编辑用户' : '新建用户'} onClose={() => setForm(null)}>
          <Field label="邮箱"><input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} disabled={!!form.id} /></Field>
          <Field label="密码" hint={form.id ? '留空表示不修改密码' : '至少 8 位'}><input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} /></Field>
          <Field label="昵称"><input value={form.display_name || ''} onChange={e => setForm({ ...form, display_name: e.target.value })} /></Field>
          <Field label="角色"><select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}><option>USER</option><option>ADMIN</option></select></Field>
          <Field label="状态"><select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}><option value="active">正常</option><option value="disabled">禁用</option></select></Field>
          <div className="modal-foot">
            <button className="btn" onClick={() => setForm(null)}>取消</button>
            <button className="btn primary" onClick={save} disabled={!form.email}>保存</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
