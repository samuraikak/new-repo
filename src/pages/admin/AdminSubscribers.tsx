import { useEffect, useState } from 'react'
import { dateTime, fetchAdminSubscribers, type AdminSubscriber } from '../../lib/admin'

export default function AdminSubscribers() {
  const [subscribers, setSubscribers] = useState<AdminSubscriber[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const data = await fetchAdminSubscribers()
        if (cancelled) return
        setSubscribers(data)
        setError(false)
      } catch {
        if (!cancelled) setError(true)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">Subscribers</h1>
            <p className="section-sub">People who joined the daily email list.</p>
          </div>
        </div>

        {loading && <p className="section-sub">Loading subscribers...</p>}

        {error && (
          <p className="subscribe__status is-error" role="alert">
            Could not load subscribers. Check the API connection.
          </p>
        )}

        {!loading && subscribers.length === 0 && <p className="section-sub">No subscribers yet.</p>}

        {subscribers.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Subscribed</th>
                </tr>
              </thead>
              <tbody>
                {subscribers.map((s) => (
                  <tr key={s.id}>
                    <td>{s.email}</td>
                    <td>{dateTime(s.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}