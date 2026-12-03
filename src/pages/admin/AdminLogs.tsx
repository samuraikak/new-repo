import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  banAdminUser,
  dateTime,
  fetchAdminLogs,
  fetchAdminNotifications,
  fetchAdminUsers,
  freezeAdminUser,
  resetAdminUserPin,
  unfreezeAdminUser,
  type AdminActionResult,
  type AdminUser,
  type AuditLogItem,
} from '../../lib/admin'
import { t } from '../../lib/i18n'
import { markNotificationRead, type NotificationItem } from '../../lib/notifications'

type SafetyAction = 'freeze' | 'unfreeze' | 'ban' | 'reset-pin'

interface ActionDraft {
  user: AdminUser
  kind: 'freeze' | 'ban'
  reason: string
}

export default function AdminLogs() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([])
  const [logs, setLogs] = useState<AuditLogItem[]>([])
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notificationQuery, setNotificationQuery] = useState('')
  const [notificationsUnreadOnly, setNotificationsUnreadOnly] = useState(false)
  const [logQuery, setLogQuery] = useState('')
  const [logAction, setLogAction] = useState('all')
  const [userQuery, setUserQuery] = useState('')
  const [userSearch, setUserSearch] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)
  const [actionDraft, setActionDraft] = useState<ActionDraft | null>(null)

  const load = useCallback(async () => {
    try {
      const [notes, audit, members] = await Promise.all([
        fetchAdminNotifications(),
        fetchAdminLogs(),
        fetchAdminUsers(userSearch),
      ])
      setNotifications(notes)
      setLogs(audit)
      setUsers(members)
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load admin data.')
    } finally {
      setLoading(false)
    }
  }, [userSearch])

  useEffect(() => {
    queueMicrotask(() => void load())
  }, [load])

  async function runAction(user: AdminUser, kind: SafetyAction, reason?: string) {
    setLoading(true)
    setBusyId(user.id)
    try {
      let result: AdminActionResult
      if (kind === 'freeze') result = await freezeAdminUser(user.id, reason)
      else if (kind === 'unfreeze') result = await unfreezeAdminUser(user.id)
      else if (kind === 'ban') result = await banAdminUser(user.id, reason)
      else result = await resetAdminUserPin(user.id)
      setNotice(result.message ?? `${user.email} updated.`)
      setError(null)
      setActionDraft(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setBusyId(null)
    }
  }

  async function markRead(id: number) {
    if (!(await markNotificationRead(id))) {
      setError('Could not mark the notification as read.')
      return
    }
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)))
  }

  function submitAction(e: FormEvent) {
    e.preventDefault()
    if (!actionDraft) return
    void runAction(actionDraft.user, actionDraft.kind, actionDraft.reason)
  }

  const noteQuery = notificationQuery.trim().toLowerCase()
  const visibleNotifications = notifications.filter((n) => {
    const matches = !noteQuery || `${n.type} ${n.title} ${n.message}`.toLowerCase().includes(noteQuery)
    return matches && (!notificationsUnreadOnly || !n.is_read)
  })
  const logActions = Array.from(new Set(logs.map((l) => l.action))).sort()
  const logText = logQuery.trim().toLowerCase()
  const visibleLogs = logs.filter((l) => {
    const matches = !logText || `${l.action} ${l.detail} ${l.actor_email ?? ''} ${l.target_email ?? ''}`.toLowerCase().includes(logText)
    return matches && (logAction === 'all' || l.action === logAction)
  })

  return (
    <section className="page section">
      <div className="container">
        <div className="txn__header">
          <div>
            <h1 className="display page__title">{t('admin.logs')}</h1>
            <p className="section-sub">{t('admin.logs.sub')}</p>
          </div>
          <form
            className="admin-search"
            onSubmit={(e) => {
              e.preventDefault()
              setLoading(true)
              setUserSearch(userQuery.trim())
            }}
          >
            <input
              type="search"
              placeholder={t('admin.logs.searchUsers')}
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              aria-label={t('admin.logs.searchUsers')}
            />
            <button type="submit" className="btn btn--green">
              {t('admin.logs.confirm')}
            </button>
          </form>
        </div>

        {loading && <p className="section-sub">{t('admin.loading')}</p>}
        {notice && <p className="subscribe__status" role="status">{notice}</p>}
        {error && <p className="subscribe__status is-error" role="alert">{error}</p>}

        <div className="admin-logs__section">
          <div className="admin-logs__section-head">
            <h2 className="display">{t('admin.logs.notifications')}</h2>
            <div className="admin-logs__filters">
              <input
                type="search"
                placeholder={t('admin.logs.searchNotifications')}
                value={notificationQuery}
                onChange={(e) => setNotificationQuery(e.target.value)}
                aria-label={t('admin.logs.searchNotifications')}
              />
              <select
                className="admin-select"
                value={notificationsUnreadOnly ? 'unread' : 'all'}
                onChange={(e) => setNotificationsUnreadOnly(e.target.value === 'unread')}
                aria-label={t('admin.logs.unreadOnly')}
              >
                <option value="all">{t('notifications.all')}</option>
                <option value="unread">{t('admin.logs.unreadOnly')}</option>
              </select>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--logs">
              <thead>
                <tr>
                  <th>{t('notifications.title')}</th>
                  <th>Type</th>
                  <th>{t('admin.logs.audit')}</th>
                  <th>Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visibleNotifications.map((n) => (
                  <tr key={n.id} className={n.is_read ? '' : 'admin-row--held'}>
                    <td>
                      <strong>{n.title}</strong>
                      <span className="admin-table__sub admin-logs__message">{n.message}</span>
                    </td>
                    <td><span className="admin-table__flag">{n.type}</span></td>
                    <td>
                      <span className={`txn__status ${n.is_read ? 'txn__status--completed' : 'txn__status--pending'}`}>
                        {n.is_read ? t('notifications.markRead') : t('notifications.unread')}
                      </span>
                    </td>
                    <td>{dateTime(n.created_at)}</td>
                    <td>
                      {!n.is_read && (
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => void markRead(n.id)}
                        >
                          {t('notifications.markRead')}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleNotifications.length === 0 && <p className="section-sub">{t('admin.logs.empty')}</p>}
          </div>
        </div>

        <div className="admin-logs__section">
          <div className="admin-logs__section-head">
            <h2 className="display">{t('admin.logs.audit')}</h2>
            <div className="admin-logs__filters">
              <input
                type="search"
                placeholder={t('admin.logs.searchLogs')}
                value={logQuery}
                onChange={(e) => setLogQuery(e.target.value)}
                aria-label={t('admin.logs.searchLogs')}
              />
              <select
                className="admin-select"
                value={logAction}
                onChange={(e) => setLogAction(e.target.value)}
                aria-label={t('admin.logs.allActions')}
              >
                <option value="all">{t('admin.logs.allActions')}</option>
                {logActions.map((name) => (
                  <option key={name} value={name}>{name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--logs">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Actor</th>
                  <th>Target</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((l) => (
                  <tr key={l.id}>
                    <td>{dateTime(l.created_at)}</td>
                    <td><span className="admin-table__flag">{l.action}</span></td>
                    <td>{l.actor_email ?? '—'}</td>
                    <td>{l.target_email ?? '—'}</td>
                    <td className="admin-logs__message">{l.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {visibleLogs.length === 0 && <p className="section-sub">{t('admin.logs.empty')}</p>}
          </div>
        </div>

        <div className="admin-logs__section">
          <div className="admin-logs__section-head">
            <h2 className="display">{t('admin.logs.users')}</h2>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table admin-table--members">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.is_frozen ? 'admin-row--held' : ''}>
                    <td>
                      <strong>{u.full_name || u.email.split('@')[0]}</strong>
                      <span className="admin-table__sub">{u.email}</span>
                    </td>
                    <td>
                      <span className={`txn__status ${u.is_frozen ? 'txn__status--failed' : 'txn__status--completed'}`}>
                        {u.is_frozen ? t('admin.logs.frozen') : t('admin.logs.active')}
                      </span>
                      {u.frozen_reason && <span className="admin-table__sub admin-logs__message">{u.frozen_reason}</span>}
                    </td>
                    <td>
                      <div className="admin-actions">
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled={Boolean(u.is_frozen) || busyId === u.id}
                          onClick={() => setActionDraft({ user: u, kind: 'freeze', reason: '' })}
                        >
                          {t('admin.logs.freeze')}
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled={!u.is_frozen || busyId === u.id}
                          onClick={() => void runAction(u, 'unfreeze')}
                        >
                          {t('admin.logs.unfreeze')}
                        </button>
                        <button
                          type="button"
                          className="btn btn--red btn--sm"
                          disabled={busyId === u.id}
                          onClick={() => setActionDraft({ user: u, kind: 'ban', reason: '' })}
                        >
                          {t('admin.logs.ban')}
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          disabled={busyId === u.id}
                          onClick={() => void runAction(u, 'reset-pin')}
                        >
                          {t('admin.logs.resetPin')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && <p className="section-sub">{t('admin.logs.empty')}</p>}
          </div>
        </div>
      </div>

      {actionDraft && (
        <div className="admin-modal" role="dialog" aria-modal="true" aria-label={t('admin.logs.reason')}>
          <div className="admin-modal__dialog">
            <div className="admin-modal__head">
              <h2 className="display">
                {actionDraft.kind === 'freeze' ? t('admin.logs.freeze') : t('admin.logs.ban')} — {actionDraft.user.email}
              </h2>
              <button
                type="button"
                className="admin-modal__close"
                aria-label={t('admin.logs.cancel')}
                onClick={() => setActionDraft(null)}
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <form className="admin-modal__form" onSubmit={submitAction}>
              <label>
                {t('admin.logs.reason')}
                <textarea
                  rows={3}
                  placeholder={t('admin.logs.reasonPlaceholder')}
                  value={actionDraft.reason}
                  onChange={(e) => setActionDraft({ ...actionDraft, reason: e.target.value })}
                />
              </label>
              <div className="admin-modal__actions">
                <button type="button" className="btn btn--ghost" onClick={() => setActionDraft(null)}>
                  {t('admin.logs.cancel')}
                </button>
                <button
                  type="submit"
                  className={actionDraft.kind === 'ban' ? 'btn btn--red' : 'btn btn--green'}
                  disabled={busyId === actionDraft.user.id}
                >
                  {busyId === actionDraft.user.id ? t('admin.logs.acting') : t('admin.logs.confirm')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  )
}
