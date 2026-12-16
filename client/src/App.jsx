import { useCallback, useEffect, useState } from 'react';
import { Plus, RefreshCw, Search, Server, ShieldAlert } from 'lucide-react';
import { api } from './api/client.js';
import { CreateIncidentModal } from './components/CreateIncidentModal.jsx';
import { IncidentDetailPanel } from './components/IncidentDetailPanel.jsx';
import { IncidentList } from './components/IncidentList.jsx';
import { KpiBar } from './components/KpiBar.jsx';
import { ServiceModal } from './components/ServiceModal.jsx';
import { ServicesView } from './components/ServicesView.jsx';

export function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [stats, setStats] = useState(null);
  const [services, setServices] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [selectedIncidentId, setSelectedIncidentId] = useState(null);
  const [selectedIncident, setSelectedIncident] = useState(null);

  const [filters, setFilters] = useState({
    status: '',
    severity: '',
    serviceId: '',
    search: '',
    page: 1,
  });

  const [loadingIncidents, setLoadingIncidents] = useState(false);
  const [banner, setBanner] = useState(null);
  const [incidentModalOpen, setIncidentModalOpen] = useState(false);
  const [serviceModalState, setServiceModalState] = useState({ open: false, service: null });

  const showBanner = (type, message) => {
    setBanner({ type, message });
  };

  const loadCoreData = useCallback(async () => {
    try {
      const [healthData, statsData, servicesData] = await Promise.all([
        api.getHealth().catch(() => ({ status: 'degraded', database: { state: 'disconnected' } })),
        api.getStats(),
        api.listServices(),
      ]);
      setHealth(healthData);
      setStats(statsData);
      setServices(servicesData);
    } catch (err) {
      showBanner('error', err.message || 'Failed to load workspace telemetry');
    }
  }, []);

  const loadIncidents = useCallback(async () => {
    setLoadingIncidents(true);
    try {
      const data = await api.listIncidents(filters);
      setIncidents(data.items);
      setPagination(data.pagination);

      setSelectedIncidentId((prev) => {
        if (prev && data.items.some((item) => item._id === prev)) return prev;
        return data.items[0]?._id || null;
      });
    } catch (err) {
      showBanner('error', err.message || 'Failed to load incidents');
    } finally {
      setLoadingIncidents(false);
    }
  }, [filters]);

  useEffect(() => {
    loadCoreData();
  }, [loadCoreData]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    if (!selectedIncidentId) {
      setSelectedIncident(null);
      return;
    }

    let cancelled = false;
    api
      .getIncident(selectedIncidentId)
      .then((data) => {
        if (!cancelled) setSelectedIncident(data);
      })
      .catch(() => {
        if (!cancelled) setSelectedIncident(null);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedIncidentId]);

  const refreshAll = async () => {
    await Promise.all([loadCoreData(), loadIncidents()]);
  };

  const handleCreateIncident = async (payload) => {
    const created = await api.createIncident(payload);
    showBanner('success', `${created.incidentKey} declared and assigned.`);
    setSelectedIncidentId(created._id);
    setSelectedIncident(created);
    await refreshAll();
  };

  const handleUpdateIncident = async (id, payload) => {
    try {
      const updated = await api.updateIncident(id, payload);
      setSelectedIncident(updated);
      await refreshAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const handleAddTimeline = async (id, payload) => {
    try {
      const updated = await api.addTimelineEntry(id, payload);
      setSelectedIncident(updated);
      await loadIncidents();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const handleToggleChecklist = async (incidentId, itemId, payload) => {
    try {
      const updated = await api.toggleChecklistItem(incidentId, itemId, payload);
      setSelectedIncident(updated);
      await loadIncidents();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const handleDeleteIncident = async (id, incidentKey) => {
    try {
      await api.deleteIncident(id);
      showBanner('success', `Deleted incident ${incidentKey}.`);
      setSelectedIncidentId(null);
      setSelectedIncident(null);
      await refreshAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const handleSaveService = async (payload, existingId) => {
    if (existingId) {
      await api.updateService(existingId, payload);
      showBanner('success', `Updated service ${payload.name}.`);
    } else {
      await api.createService(payload);
      showBanner('success', `Registered service ${payload.name}.`);
    }
    await refreshAll();
  };

  const handleChangeServiceHealth = async (id, healthStatus) => {
    try {
      await api.updateService(id, { healthStatus });
      await loadCoreData();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const handleDeleteService = async (service) => {
    try {
      await api.deleteService(service._id);
      showBanner('success', `Removed service ${service.name}.`);
      await refreshAll();
    } catch (err) {
      showBanner('error', err.message);
    }
  };

  const dbConnected = health?.database?.state === 'connected';

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-icon">
              <ShieldAlert size={20} />
            </div>
            <div>
              <h1 className="brand-title">OpsPulse</h1>
              <p className="brand-subtitle">Cloud Incident &amp; Runbook Tracker</p>
            </div>
          </div>

          <nav className="nav-tabs" aria-label="Primary views">
            <button
              type="button"
              className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              <ShieldAlert size={15} /> Incidents
            </button>
            <button
              type="button"
              className={`nav-tab ${activeTab === 'services' ? 'active' : ''}`}
              onClick={() => setActiveTab('services')}
            >
              <Server size={15} /> Services &amp; Runbooks ({services.length})
            </button>
          </nav>

          <div className="topbar-actions">
            <div className={`health-pill ${dbConnected ? 'ok' : 'degraded'}`} title="Backend and MongoDB status">
              <span className="health-dot" />
              <span>{dbConnected ? 'API & MongoDB Online' : 'Connecting...'}</span>
            </div>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={refreshAll}
              title="Refresh data"
              aria-label="Refresh data"
            >
              <RefreshCw size={15} />
            </button>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIncidentModalOpen(true)}
            >
              <Plus size={16} /> Declare Incident
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">
        {banner && (
          <div className={`banner ${banner.type === 'error' ? 'banner-error' : 'banner-success'}`}>
            <span>{banner.message}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setBanner(null)}
            >
              Dismiss
            </button>
          </div>
        )}

        <KpiBar stats={stats} />

        {activeTab === 'dashboard' ? (
          <>
            <div className="toolbar">
              <div className="toolbar-group">
                <div className="input-icon-wrap">
                  <Search size={15} />
                  <input
                    className="input input-with-icon"
                    placeholder="Search key, title, or assignee..."
                    value={filters.search}
                    onChange={(e) =>
                      setFilters((prev) => ({ ...prev, search: e.target.value, page: 1 }))
                    }
                    aria-label="Search incidents"
                  />
                </div>

                <select
                  className="select"
                  value={filters.status}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, status: e.target.value, page: 1 }))
                  }
                  aria-label="Filter by status"
                >
                  <option value="">All Statuses</option>
                  <option value="open">Open</option>
                  <option value="investigating">Investigating</option>
                  <option value="mitigated">Mitigated</option>
                  <option value="resolved">Resolved</option>
                </select>

                <select
                  className="select"
                  value={filters.severity}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, severity: e.target.value, page: 1 }))
                  }
                  aria-label="Filter by severity"
                >
                  <option value="">All Severities</option>
                  <option value="SEV1">SEV1</option>
                  <option value="SEV2">SEV2</option>
                  <option value="SEV3">SEV3</option>
                  <option value="SEV4">SEV4</option>
                </select>

                <select
                  className="select"
                  value={filters.serviceId}
                  onChange={(e) =>
                    setFilters((prev) => ({ ...prev, serviceId: e.target.value, page: 1 }))
                  }
                  aria-label="Filter by service"
                >
                  <option value="">All Services</option>
                  {services.map((svc) => (
                    <option key={svc._id} value={svc._id}>
                      {svc.name}
                    </option>
                  ))}
                </select>
              </div>

              {(filters.status || filters.severity || filters.serviceId || filters.search) && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() =>
                    setFilters({ status: '', severity: '', serviceId: '', search: '', page: 1 })
                  }
                >
                  Clear Filters
                </button>
              )}
            </div>

            <div className="dashboard-split">
              <IncidentList
                incidents={incidents}
                selectedId={selectedIncidentId}
                onSelect={setSelectedIncidentId}
                pagination={pagination}
                loading={loadingIncidents}
                onPageChange={(nextPage) =>
                  setFilters((prev) => ({ ...prev, page: nextPage }))
                }
              />

              <IncidentDetailPanel
                incident={selectedIncident}
                onUpdateIncident={handleUpdateIncident}
                onAddTimeline={handleAddTimeline}
                onToggleChecklist={handleToggleChecklist}
                onDeleteIncident={handleDeleteIncident}
              />
            </div>
          </>
        ) : (
          <ServicesView
            services={services}
            onOpenCreate={() => setServiceModalState({ open: true, service: null })}
            onEditService={(svc) => setServiceModalState({ open: true, service: svc })}
            onChangeHealth={handleChangeServiceHealth}
            onDeleteService={handleDeleteService}
          />
        )}
      </main>

      <CreateIncidentModal
        isOpen={incidentModalOpen}
        services={services}
        onClose={() => setIncidentModalOpen(false)}
        onSubmit={handleCreateIncident}
      />

      <ServiceModal
        isOpen={serviceModalState.open}
        initialService={serviceModalState.service}
        onClose={() => setServiceModalState({ open: false, service: null })}
        onSubmit={handleSaveService}
      />
    </div>
  );
}

export default App;
