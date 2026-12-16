import { Activity, AlertTriangle, Clock, ServerCrash } from 'lucide-react';

export function KpiBar({ stats }) {
  const activeIncidents = stats?.activeIncidents ?? 0;
  const criticalActive = stats?.criticalActive ?? 0;
  const impactedServices = stats?.impactedServices ?? 0;
  const totalServices = stats?.totalServices ?? 0;
  const mttr = stats?.avgResolutionMinutes ?? 0;
  const resolvedCount = stats?.resolvedCount ?? 0;

  return (
    <section className="kpi-grid" aria-label="Operational metrics">
      <article className="kpi-card">
        <div className="kpi-label">
          <span>Active Incidents</span>
          <Activity size={16} color="#38bdf8" />
        </div>
        <div className="kpi-value">{activeIncidents}</div>
        <div className="kpi-foot">{resolvedCount} resolved total</div>
      </article>

      <article className="kpi-card">
        <div className="kpi-label">
          <span>Critical (SEV1 / SEV2)</span>
          <AlertTriangle size={16} color="#f43f5e" />
        </div>
        <div className="kpi-value" style={{ color: criticalActive > 0 ? '#fda4af' : 'inherit' }}>
          {criticalActive}
        </div>
        <div className="kpi-foot">
          SEV1: {stats?.activeBySeverity?.SEV1 ?? 0} · SEV2: {stats?.activeBySeverity?.SEV2 ?? 0}
        </div>
      </article>

      <article className="kpi-card">
        <div className="kpi-label">
          <span>Impacted Services</span>
          <ServerCrash size={16} color="#f59e0b" />
        </div>
        <div className="kpi-value">{impactedServices}</div>
        <div className="kpi-foot">Out of {totalServices} registered services</div>
      </article>

      <article className="kpi-card">
        <div className="kpi-label">
          <span>Mean Time to Resolve</span>
          <Clock size={16} color="#10b981" />
        </div>
        <div className="kpi-value">{mttr > 0 ? `${mttr}m` : '—'}</div>
        <div className="kpi-foot">Average across resolved incidents</div>
      </article>
    </section>
  );
}
