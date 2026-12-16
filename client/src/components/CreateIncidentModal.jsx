import { useEffect, useState } from 'react';
import { X } from 'lucide-react';

export function CreateIncidentModal({ isOpen, services, onClose, onSubmit }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [severity, setSeverity] = useState('SEV2');
  const [assignee, setAssignee] = useState('');
  const [reportedBy, setReportedBy] = useState('On-Call Engineer');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen && services.length > 0 && !serviceId) {
      setServiceId(services[0]._id);
    }
  }, [isOpen, services, serviceId]);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (title.trim().length < 4) {
      setError('Incident title must be at least 4 characters.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Description must be at least 10 characters.');
      return;
    }
    if (!serviceId) {
      setError('Please select an affected service (register one first if needed).');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        serviceId,
        severity,
        assignee: assignee.trim() || 'Unassigned',
        reportedBy: reportedBy.trim() || 'On-Call Engineer',
      });
      setTitle('');
      setDescription('');
      setAssignee('');
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to declare incident');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="declare-incident-title">
      <div className="modal-card">
        <div className="modal-head">
          <h2 id="declare-incident-title">Declare New Incident</h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          {error && <div className="banner banner-error" style={{ marginBottom: 0 }}>{error}</div>}

          <label className="field-label">
            Incident Title *
            <input
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Elevated 502 errors on eu-west-1 ingress"
              required
            />
          </label>

          <div className="form-row-2">
            <label className="field-label">
              Affected Service *
              <select
                className="select"
                value={serviceId}
                onChange={(e) => setServiceId(e.target.value)}
                required
              >
                {services.length === 0 ? (
                  <option value="">No services registered</option>
                ) : (
                  services.map((svc) => (
                    <option key={svc._id} value={svc._id}>
                      {svc.name} ({svc.environment})
                    </option>
                  ))
                )}
              </select>
            </label>

            <label className="field-label">
              Severity *
              <select
                className="select"
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
              >
                <option value="SEV1">SEV1 · Critical Outage</option>
                <option value="SEV2">SEV2 · High Impact</option>
                <option value="SEV3">SEV3 · Medium Impact</option>
                <option value="SEV4">SEV4 · Minor / Low</option>
              </select>
            </label>
          </div>

          <div className="form-row-2">
            <label className="field-label">
              Assignee
              <input
                className="input"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="e.g. Tharun Reddy"
              />
            </label>

            <label className="field-label">
              Reported By
              <input
                className="input"
                value={reportedBy}
                onChange={(e) => setReportedBy(e.target.value)}
                placeholder="e.g. Alertmanager"
              />
            </label>
          </div>

          <label className="field-label">
            Impact & Symptoms *
            <textarea
              className="textarea"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe blast radius, error rates, affected regions, and initial signals..."
              required
            />
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting || services.length === 0}
            >
              {submitting ? 'Declaring...' : 'Declare Incident'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
