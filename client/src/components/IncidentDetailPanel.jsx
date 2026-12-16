import { useEffect, useState } from 'react';
import { BookOpen, Send, Trash2 } from 'lucide-react';
import { formatTimestamp, SEVERITY_META, STATUS_META } from '../utils/formatters.js';

export function IncidentDetailPanel({
  incident,
  onUpdateIncident,
  onAddTimeline,
  onToggleChecklist,
  onDeleteIncident,
}) {
  const [rootCause, setRootCause] = useState('');
  const [assignee, setAssignee] = useState('');
  const [noteMessage, setNoteMessage] = useState('');
  const [noteAuthor, setNoteAuthor] = useState('On-Call Engineer');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (incident) {
      setRootCause(incident.rootCause || '');
      setAssignee(incident.assignee || '');
    }
  }, [incident?._id, incident?.rootCause, incident?.assignee]);

  if (!incident) {
    return (
      <div className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Incident Command</h2>
        </div>
        <div className="empty-state">
          Select an incident from the queue to inspect its runbook checklist, status, and timeline.
        </div>
      </div>
    );
  }

  const sev = SEVERITY_META[incident.severity] || SEVERITY_META.SEV3;
  const status = STATUS_META[incident.status] || STATUS_META.open;

  const handleFieldPatch = async (payload) => {
    setBusy(true);
    try {
      await onUpdateIncident(incident._id, payload);
    } finally {
      setBusy(false);
    }
  };

  const handlePostNote = async (event) => {
    event.preventDefault();
    if (!noteMessage.trim()) return;
    setBusy(true);
    try {
      await onAddTimeline(incident._id, {
        author: noteAuthor.trim() || 'On-Call Engineer',
        message: noteMessage.trim(),
      });
      setNoteMessage('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span className="incident-key">{incident.incidentKey}</span>
          <span className={`badge ${sev.className}`}>{sev.label}</span>
          <span className={`badge ${status.className}`}>{status.label}</span>
        </div>
        <button
          type="button"
          className="btn btn-danger btn-sm"
          disabled={busy}
          onClick={() => onDeleteIncident(incident._id, incident.incidentKey)}
          title="Delete incident"
        >
          <Trash2 size={14} />
          Delete
        </button>
      </div>

      <div className="detail-body">
        <div>
          <h3 style={{ margin: '0 0 6px 0', fontSize: '1.05rem' }}>{incident.title}</h3>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
            {incident.description}
          </p>
          <div className="incident-meta" style={{ marginTop: 10 }}>
            <span>
              Service: <strong>{incident.service?.name || 'Unknown'}</strong> (
              {incident.service?.ownerTeam || '—'})
            </span>
            <span>Opened: {formatTimestamp(incident.createdAt)}</span>
            {incident.resolvedAt && <span>Resolved: {formatTimestamp(incident.resolvedAt)}</span>}
          </div>
        </div>

        <div className="detail-controls-grid">
          <label className="field-label">
            Status
            <select
              className="select"
              value={incident.status}
              disabled={busy}
              onChange={(e) =>
                handleFieldPatch({
                  status: e.target.value,
                  actor: noteAuthor.trim() || 'On-Call Engineer',
                })
              }
            >
              <option value="open">Open</option>
              <option value="investigating">Investigating</option>
              <option value="mitigated">Mitigated</option>
              <option value="resolved">Resolved</option>
            </select>
          </label>

          <label className="field-label">
            Severity
            <select
              className="select"
              value={incident.severity}
              disabled={busy}
              onChange={(e) => handleFieldPatch({ severity: e.target.value })}
            >
              <option value="SEV1">SEV1 · Critical</option>
              <option value="SEV2">SEV2 · High</option>
              <option value="SEV3">SEV3 · Medium</option>
              <option value="SEV4">SEV4 · Low</option>
            </select>
          </label>
        </div>

        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <label className="field-label" style={{ flex: 1 }}>
            Assignee
            <input
              className="input"
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
              placeholder="Engineer name"
            />
          </label>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy || !assignee.trim() || assignee.trim() === incident.assignee}
            onClick={() => handleFieldPatch({ assignee: assignee.trim() })}
          >
            Save Assignee
          </button>
        </div>

        <div>
          <h4 className="detail-section-title">Root Cause & Postmortem Notes</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <textarea
              className="textarea"
              value={rootCause}
              onChange={(e) => setRootCause(e.target.value)}
              placeholder="Summarize root cause, trigger, and preventative action..."
              rows={2}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busy || rootCause === (incident.rootCause || '')}
                onClick={() => handleFieldPatch({ rootCause })}
              >
                Save Root Cause
              </button>
            </div>
          </div>
        </div>

        <div>
          <h4 className="detail-section-title" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <BookOpen size={14} /> Runbook Checklist ({incident.runbookChecklist?.length || 0})
          </h4>
          {!incident.runbookChecklist || incident.runbookChecklist.length === 0 ? (
            <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-muted)' }}>
              No runbook steps attached to this service.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {incident.runbookChecklist.map((step) => (
                <label
                  key={step._id}
                  className={`checklist-item ${step.completed ? 'done' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(step.completed)}
                    disabled={busy}
                    onChange={(e) =>
                      onToggleChecklist(incident._id, step._id, {
                        completed: e.target.checked,
                        actor: noteAuthor.trim() || 'On-Call Engineer',
                      })
                    }
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '0.86rem',
                        fontWeight: 600,
                        textDecoration: step.completed ? 'line-through' : 'none',
                      }}
                    >
                      {step.title}
                    </div>
                    {step.command && <div className="code-snippet">{step.command}</div>}
                    {step.expectedOutcome && (
                      <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: 4 }}>
                        Expected: {step.expectedOutcome}
                      </div>
                    )}
                  </div>
                </label>
              ))}
            </div>
          )}
        </div>

        <div>
          <h4 className="detail-section-title">Activity Timeline</h4>
          <div className="timeline-list">
            {[...(incident.timeline || [])].reverse().map((entry) => (
              <div key={entry._id} className="timeline-item">
                <div className="timeline-head">
                  <strong>{entry.author}</strong>
                  <span>{formatTimestamp(entry.createdAt)}</span>
                </div>
                <p className="timeline-message">{entry.message}</p>
              </div>
            ))}
          </div>

          <form onSubmit={handlePostNote} style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input"
                style={{ width: 150 }}
                value={noteAuthor}
                onChange={(e) => setNoteAuthor(e.target.value)}
                placeholder="Your name"
                aria-label="Timeline author"
              />
              <input
                className="input"
                style={{ flex: 1 }}
                value={noteMessage}
                onChange={(e) => setNoteMessage(e.target.value)}
                placeholder="Post an investigation update..."
                aria-label="Timeline update message"
              />
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={busy || noteMessage.trim().length < 2}
              >
                <Send size={14} />
                Post
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
