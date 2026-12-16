import { BookOpen, Edit3, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { HEALTH_META } from '../utils/formatters.js';

export function ServicesView({
  services,
  onOpenCreate,
  onEditService,
  onChangeHealth,
  onDeleteService,
}) {
  return (
    <section aria-label="Services and runbooks">
      <div className="toolbar">
        <div>
          <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Cloud Services &amp; Runbooks</h2>
          <p style={{ margin: '2px 0 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            Service templates attach reusable diagnostic runbooks to every newly declared incident.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={onOpenCreate}>
          <Plus size={16} /> Register Service
        </button>
      </div>

      {services.length === 0 ? (
        <div className="panel">
          <div className="empty-state">
            No services registered yet. Add your first service to start tracking incidents.
          </div>
        </div>
      ) : (
        <div className="services-grid">
          {services.map((service) => {
            const health = HEALTH_META[service.healthStatus] || HEALTH_META.healthy;
            return (
              <article key={service._id} className="service-card">
                <div className="service-card-head">
                  <div>
                    <h3 className="service-name">{service.name}</h3>
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      Owner: {service.ownerTeam}
                    </span>
                  </div>
                  <span className={`badge ${health.className}`}>{health.label}</span>
                </div>

                <p className="service-desc">
                  {service.description || 'No service description provided.'}
                </p>

                <div className="service-meta-row">
                  <span className="chip">{service.tier}</span>
                  <span className="chip">{service.environment}</span>
                  <span className="chip">
                    {service.openIncidentCount || 0} active incident(s)
                  </span>
                  <span className="chip">
                    <BookOpen size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    {service.runbookSteps?.length || 0} runbook step(s)
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 'auto', paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                  <select
                    className="select"
                    aria-label={`Health status for ${service.name}`}
                    value={service.healthStatus}
                    onChange={(e) => onChangeHealth(service._id, e.target.value)}
                    style={{ padding: '5px 9px', fontSize: '0.8rem' }}
                  >
                    <option value="healthy">Healthy</option>
                    <option value="degraded">Degraded</option>
                    <option value="outage">Outage</option>
                  </select>

                  <div style={{ display: 'flex', gap: 6 }}>
                    {service.repoUrl && (
                      <a
                        href={service.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-secondary btn-sm"
                        title="Open repository"
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onEditService(service)}
                    >
                      <Edit3 size={14} /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => onDeleteService(service)}
                      title="Delete service"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
