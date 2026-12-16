import { formatRelativeTime, SEVERITY_META, STATUS_META } from '../utils/formatters.js';

export function IncidentList({
  incidents,
  selectedId,
  onSelect,
  pagination,
  onPageChange,
  loading,
}) {
  if (loading && incidents.length === 0) {
    return (
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Incident Queue</h2>
        </div>
        <div className="empty-state">Loading incidents...</div>
      </div>
    );
  }

  return (
    <div className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Incident Queue</h2>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
          {pagination?.total ?? incidents.length} matching
        </span>
      </div>

      {incidents.length === 0 ? (
        <div className="empty-state">
          No incidents match the current filters. Try clearing filters or declare a new incident.
        </div>
      ) : (
        <div className="incident-list">
          {incidents.map((incident) => {
            const sev = SEVERITY_META[incident.severity] || SEVERITY_META.SEV3;
            const status = STATUS_META[incident.status] || STATUS_META.open;
            const completedSteps = (incident.runbookChecklist || []).filter((s) => s.completed).length;
            const totalSteps = (incident.runbookChecklist || []).length;

            return (
              <button
                key={incident._id}
                type="button"
                className={`incident-row ${selectedId === incident._id ? 'selected' : ''}`}
                onClick={() => onSelect(incident._id)}
              >
                <div className="incident-row-top">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="incident-key">{incident.incidentKey}</span>
                    <span className={`badge ${sev.className}`}>{incident.severity}</span>
                    <span className={`badge ${status.className}`}>{status.label}</span>
                  </div>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                    {formatRelativeTime(incident.createdAt)}
                  </span>
                </div>

                <h3 className="incident-title">{incident.title}</h3>

                <div className="incident-meta">
                  <span>Service: {incident.service?.name || 'Unknown'}</span>
                  <span>Assignee: {incident.assignee || 'Unassigned'}</span>
                  {totalSteps > 0 && (
                    <span>
                      Runbook: {completedSteps}/{totalSteps} steps
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {pagination && pagination.totalPages > 1 && (
        <div className="pagination-bar">
          <span>
            Page {pagination.page} of {pagination.totalPages}
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page <= 1}
              onClick={() => onPageChange(pagination.page - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => onPageChange(pagination.page + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
