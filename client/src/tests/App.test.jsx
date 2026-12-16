import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { api } from '../api/client.js';

vi.mock('../api/client.js', () => ({
  api: {
    getHealth: vi.fn(),
    getStats: vi.fn(),
    listServices: vi.fn(),
    listIncidents: vi.fn(),
    getIncident: vi.fn(),
    createIncident: vi.fn(),
    updateIncident: vi.fn(),
    addTimelineEntry: vi.fn(),
    toggleChecklistItem: vi.fn(),
    deleteIncident: vi.fn(),
    createService: vi.fn(),
    updateService: vi.fn(),
    deleteService: vi.fn(),
  },
}));

const MOCK_SERVICE = {
  _id: 'svc-1',
  name: 'edge-api-gateway',
  ownerTeam: 'Platform Core',
  tier: 'tier-1',
  environment: 'production',
  healthStatus: 'degraded',
  description: 'Edge TLS and routing proxy.',
  openIncidentCount: 1,
  runbookSteps: [{ title: 'Inspect ingress logs', command: 'kubectl logs', expectedOutcome: '200 OK' }],
};

const MOCK_INCIDENT = {
  _id: 'inc-1',
  incidentKey: 'INC-1001',
  title: 'Elevated 502 responses on EU ingress',
  description: 'Synthetic probes report 6% 502 responses after gateway reload.',
  severity: 'SEV2',
  status: 'investigating',
  assignee: 'Tharun Reddy',
  rootCause: '',
  createdAt: new Date().toISOString(),
  service: MOCK_SERVICE,
  runbookChecklist: [
    {
      _id: 'chk-1',
      title: 'Inspect ingress logs',
      command: 'kubectl logs',
      expectedOutcome: '200 OK',
      completed: false,
    },
  ],
  timeline: [
    {
      _id: 'tl-1',
      author: 'Alertmanager',
      message: 'Incident INC-1001 declared (SEV2).',
      createdAt: new Date().toISOString(),
    },
  ],
};

describe('OpsPulse App', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.getHealth.mockResolvedValue({ status: 'ok', database: { state: 'connected' } });
    api.getStats.mockResolvedValue({
      totalIncidents: 1,
      activeIncidents: 1,
      criticalActive: 1,
      resolvedCount: 0,
      avgResolutionMinutes: 0,
      activeBySeverity: { SEV1: 0, SEV2: 1, SEV3: 0, SEV4: 0 },
      totalServices: 1,
      impactedServices: 1,
    });
    api.listServices.mockResolvedValue([MOCK_SERVICE]);
    api.listIncidents.mockResolvedValue({
      items: [MOCK_INCIDENT],
      pagination: { page: 1, limit: 12, total: 1, totalPages: 1 },
    });
    api.getIncident.mockResolvedValue(MOCK_INCIDENT);
  });

  it('renders KPIs, incident queue, and detail panel', async () => {
    render(<App />);

    expect(await screen.findByText('API & MongoDB Online')).toBeInTheDocument();
    expect(await screen.findByText('Inspect ingress logs')).toBeInTheDocument();
    expect(screen.getAllByText('INC-1001')).toHaveLength(2);
    expect(screen.getAllByText('Elevated 502 responses on EU ingress').length).toBeGreaterThanOrEqual(1);
  });

  it('validates and submits a new incident via Declare Incident modal', async () => {
    const user = userEvent.setup();
    api.createIncident.mockResolvedValue({
      ...MOCK_INCIDENT,
      _id: 'inc-2',
      incidentKey: 'INC-1002',
      title: 'Database connection spike',
    });

    render(<App />);
    await screen.findByText('API & MongoDB Online');

    await user.click(screen.getByRole('button', { name: /declare incident/i }));

    const dialog = screen.getByRole('dialog');
    const submitBtn = within(dialog).getByRole('button', { name: 'Declare Incident' });
    const titleInput = within(dialog).getByPlaceholderText(/Elevated 502 errors/i);
    const descInput = within(dialog).getByPlaceholderText(/Describe blast radius/i);

    await user.type(titleInput, 'abc');
    await user.type(descInput, 'Short');
    await user.click(submitBtn);

    expect(within(dialog).getByText(/at least 4 characters/i)).toBeInTheDocument();

    await user.clear(titleInput);
    await user.type(titleInput, 'Database connection spike');
    await user.clear(descInput);
    await user.type(descInput, 'Connection pool hit 100% saturation in eu-west-1.');
    await user.click(submitBtn);

    await waitFor(() => {
      expect(api.createIncident).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Database connection spike',
          serviceId: 'svc-1',
          severity: 'SEV2',
        })
      );
    });
  });

  it('switches to Services & Runbooks view and lists services', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText('API & MongoDB Online');

    await user.click(screen.getByRole('button', { name: /Services & Runbooks/i }));
    expect(await screen.findByText('Cloud Services & Runbooks')).toBeInTheDocument();
    expect(screen.getByText('edge-api-gateway')).toBeInTheDocument();
    expect(screen.getByText('Owner: Platform Core')).toBeInTheDocument();
  });
});
