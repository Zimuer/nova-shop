import { Link, useParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb.jsx'
import { getTutorial } from '../api/client.js'
import { useApi, Loading } from '../utils/useApi.jsx'

export default function TutorialDetail() {
  const { slug } = useParams()
  const { loading, data, error } = useApi(() => getTutorial(slug), [slug])
  const tutorial = data?.tutorial

  if (loading) return <div className="container section"><Loading text="加载教程…" /></div>
  if (error || !tutorial) return (
    <div className="container section">
      <div className="empty-state"><div className="big">◇</div><p>{error?.message || '教程不存在'}</p><Link to="/tutorials" className="btn btn-outline btn-sm">返回教程中心</Link></div>
    </div>
  )

  const steps = tutorial.steps || []

  return (
    <>
      <div className="container page-head">
        <Breadcrumb items={[{ label: '教程中心', to: '/tutorials' }, { label: tutorial.title }]} />
      </div>

      <div className="container section-sm">
        <div className="tutorial-detail-head">
          <div>
            <h1>{tutorial.title}</h1>
            <p>{tutorial.summary}</p>
          </div>
          <Link to="/tutorials" className="btn btn-outline btn-sm">← 全部教程</Link>
        </div>

        <div className="tutorial-steps">
          {steps.map((step, i) => (
            <article className="tutorial-step" key={i}>
              <div className="tutorial-step-head">
                <span className="tutorial-step-num">{i + 1}</span>
                <h2>{step.title}</h2>
              </div>
              <p className="tutorial-step-body">{step.body}</p>
              {step.image_url && (
                <div className="tutorial-step-image">
                  <img src={step.image_url} alt={`第 ${i + 1} 步：${step.title}`} />
                </div>
              )}
            </article>
          ))}
        </div>

        <div className="panel panel-pad mt-16">
          <div className="flex-between">
            <div>
              <strong>按步骤操作遇到了问题？</strong>
              <div className="small muted">可以先看帮助文档，或提交工单联系我们。</div>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link to="/help" className="btn btn-outline btn-sm">帮助中心</Link>
              <Link to="/tickets" className="btn btn-primary btn-sm">提交工单</Link>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
