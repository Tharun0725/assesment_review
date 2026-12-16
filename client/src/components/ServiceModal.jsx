import { useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';

const EMPTY_STEP = () => ({ title: '', command: '', expectedOutcome: '' });

export function ServiceModal({ isOpen, initialService, onClose, onSubmit }) {
  const [name, setName] = useState('');
  const [ownerTeam, setOwnerTeam] = useState('');
  const [tier, setTier] = useState('tier-2');
  const [environment, setEnvironment] = useState('production');
  const [healthStatus, setHealthStatus] = useState('healthy');
  const [description, setDescription] = useState('');
  const [repoUrl, setRepoUrl] = useState('');
  const [runbookSteps, setRunbookSteps] = useState([EMPTY_STEP()]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    if (initialService) {
      setName(initialService.name || '');
      setOwnerTeam(initialService.ownerTeam || '');
      setTier(initialService.tier || 'tier-2');
      setEnvironment(initialService.environment || 'production');
      setHealthStatus(initialService.healthStatus || 'healthy');
      setDescription(initialService.description || '');
      setRepoUrl(initialService.repoUrl || '');
      setRunbookSteps(
        initialService.runbookSteps?.length > 0
          ? initialService.runbookSteps.map((s) => ({
              title: s.title || '',
              command: s.command || '',
              expectedOutcome: s.expectedOutcome || '',
            }))
          : [EMPTY_STEP()]
      );
    } else {
      setName('');
      setOwnerTeam('');
      setTier('tier-2');
      setEnvironment('production');
      setHealthStatus('healthy');
      setDescription('');
      setRepoUrl('');
      setRunbookSteps([EMPTY_STEP()]);
    }
  }, [isOpen, initialService]);

  if (!isOpen) return null;

  const updateStep = (index, field, value) => {
    setRunbookSteps((prev) =>
      prev.map((step, i) => (i === index ? { ...step, [field]: value } : step))
    );
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (name.trim().length < 2) {
      setError('Service name must be at least 2 characters.');
      return;
    }
    if (ownerTeam.trim().length < 2) {
      setError('Owner team must be at least 2 characters.');
      return;
    }

    const cleanedSteps = runbookSteps
      .filter((step) => step.title.trim().length > 0)
      .map((step) => ({
        title: step.title.trim(),
        command: step.command.trim(),
        expectedOutcome: step.expectedOutcome.trim(),
      }));

    setSubmitting(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          ownerTeam: ownerTeam.trim(),
          tier,
          environment,
          healthStatus,
          description: description.trim(),
          repoUrl: repoUrl.trim(),
          runbookSteps: cleanedSteps,
        },
        initialService?._id
      );
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save service');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="service-modal-title">
      <div className="modal-card">
        <div className="modal-head">
          <h2 id="service-modal-title">
            {initialService ? `Edit ${initialService.name}` : 'Register Cloud Service'}
          </h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} aria-label="Close modal">
            <X size={16} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit} noValidate>
          {error && <div className="banner banner-error" style={{ marginBottom: 0 }}>{error}</div>}

          <div className="form-row-2">
            <label className="field-label">
              Service Name *
              <input
                className="input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. edge-api-gateway"
                required
              />
            </label>

            <label className="field-label">
              Owner Team *
              <input
                className="input"
                value={ownerTeam}
                onChange={(e) => setOwnerTeam(e.target.value)}
                placeholder="e.g. Platform Core"
                required
              />
            </label>
          </div>

          <div className="form-row-2">
            <label className="field-label">
              Criticality Tier
              <select className="select" value={tier} onChange={(e) => setTier(e.target.value)}>
                <option value="tier-1">tier-1 (Mission Critical)</option>
                <option value="tier-2">tier-2 (Core)</option>
                <option value="tier-3">tier-3 (Internal / Supporting)</option>
              </select>
            </label>

            <label className="field-label">
              Environment
              <select
                className="select"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              >
                <option value="production">production</option>
                <option value="staging">staging</option>
                <option value="development">development</option>
              </select>
            </label>
          </div>

          <div className="form-row-2">
            <label className="field-label">
              Health Status
              <select
                className="select"
                value={healthStatus}
                onChange={(e) => setHealthStatus(e.target.value)}
              >
                <option value="healthy">Healthy</option>
                <option value="degraded">Degraded</option>
                <option value="outage">Outage</option>
              </select>
            </label>

            <label className="field-label">
              Repository URL
              <input
                className="input"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="https://github.com/org/repo"
              />
            </label>
          </div>

          <label className="field-label">
            Description
            <textarea
              className="textarea"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What does this service do and what depends on it?"
            />
          </label>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>Recovery Runbook Steps</span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setRunbookSteps((prev) => [...prev, EMPTY_STEP()])}
              >
                <Plus size={14} /> Add Step
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {runbookSteps.map((step, index) => (
                <div
                  key={index}
                  style={{
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-sm)',
                    padding: 10,
                    background: 'var(--bg-elevated)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      className="input"
                      style={{ flex: 1 }}
                      value={step.title}
                      onChange={(e) => updateStep(index, 'title', e.target.value)}
                      placeholder={`Step ${index + 1} title (e.g. Inspect ingress pod logs)`}
                    />
                    {runbookSteps.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          setRunbookSteps((prev) => prev.filter((_, i) => i !== index))
                        }
                        aria-label={`Remove step ${index + 1}`}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                  <input
                    className="input"
                    value={step.command}
                    onChange={(e) => updateStep(index, 'command', e.target.value)}
                    placeholder="Diagnostic CLI command (optional)"
                  />
                  <input
                    className="input"
                    value={step.expectedOutcome}
                    onChange={(e) => updateStep(index, 'expectedOutcome', e.target.value)}
                    placeholder="Expected healthy outcome (optional)"
                  />
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Saving...' : initialService ? 'Save Changes' : 'Register Service'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
