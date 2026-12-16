import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { Counter } from '../src/models/Counter.js';
import { Incident } from '../src/models/Incident.js';
import { Service } from '../src/models/Service.js';

describe('OpsPulse REST API integration tests', () => {
  let app;

  before(async () => {
    process.env.NODE_ENV = 'test';
    await connectDatabase({ useInMemoryDb: true });
    app = createApp({ enableLogging: false });
  });

  beforeEach(async () => {
    await Promise.all([Incident.deleteMany({}), Service.deleteMany({}), Counter.deleteMany({})]);
  });

  after(async () => {
    await disconnectDatabase();
  });

  it('reports healthy API and connected MongoDB via /api/health', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.status, 'ok');
    assert.equal(res.body.data.database.state, 'connected');
  });

  it('returns 404 for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-endpoint');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
  });

  it('validates service creation and rejects duplicate service names', async () => {
    const invalidRes = await request(app).post('/api/services').send({
      name: 'a',
      ownerTeam: '',
      repoUrl: 'not-a-url',
    });
    assert.equal(invalidRes.status, 400);
    assert.equal(invalidRes.body.success, false);
    assert.ok(Array.isArray(invalidRes.body.error.details));

    const payload = {
      name: 'payments-api',
      ownerTeam: 'Checkout',
      tier: 'tier-1',
      environment: 'production',
      healthStatus: 'healthy',
      runbookSteps: [
        {
          title: 'Check payment gateway webhook status',
          command: 'curl -I https://status.example.com',
          expectedOutcome: 'HTTP 200',
        },
      ],
    };

    const createdRes = await request(app).post('/api/services').send(payload);
    assert.equal(createdRes.status, 201);
    assert.equal(createdRes.body.data.name, 'payments-api');
    assert.equal(createdRes.body.data.runbookSteps.length, 1);

    const duplicateRes = await request(app).post('/api/services').send(payload);
    assert.equal(duplicateRes.status, 409);
    assert.equal(duplicateRes.body.success, false);
  });

  it('runs the full incident lifecycle, checklist, timeline, stats, and referential delete guard', async () => {
    const svcRes = await request(app)
      .post('/api/services')
      .send({
        name: 'k8s-ingress',
        ownerTeam: 'Platform',
        tier: 'tier-1',
        runbookSteps: [
          {
            title: 'Inspect ingress controller logs',
            command: 'kubectl logs -n ingress deploy/nginx',
            expectedOutcome: 'Identify upstream timeout target',
          },
        ],
      });
    assert.equal(svcRes.status, 201);
    const serviceId = svcRes.body.data._id;

    // Invalid service reference checks
    const badIdRes = await request(app).post('/api/incidents').send({
      title: 'Broken ID incident',
      description: 'Testing malformed ObjectId validation.',
      serviceId: 'not-an-object-id',
      severity: 'SEV2',
    });
    assert.equal(badIdRes.status, 400);

    const missingSvcRes = await request(app).post('/api/incidents').send({
      title: 'Missing service incident',
      description: 'Testing valid ObjectId that does not exist.',
      serviceId: '65f1a2b3c4d5e6f7a8b9c0d1',
      severity: 'SEV2',
    });
    assert.equal(missingSvcRes.status, 404);

    // Create incident
    const incRes = await request(app).post('/api/incidents').send({
      title: '504 Gateway Timeout spikes on /api/v1/orders',
      description: 'Synthetic monitors report 12% 504 timeouts across eu-central-1.',
      serviceId,
      severity: 'SEV1',
      assignee: 'Tharun Reddy',
      reportedBy: 'Prometheus',
    });
    assert.equal(incRes.status, 201);
    const incident = incRes.body.data;
    assert.equal(incident.incidentKey, 'INC-1001');
    assert.equal(incident.runbookChecklist.length, 1);
    assert.equal(incident.runbookChecklist[0].completed, false);
    assert.equal(incident.timeline.length, 1);

    // Service cannot be deleted while linked incident exists
    const blockedDeleteRes = await request(app).delete(`/api/services/${serviceId}`);
    assert.equal(blockedDeleteRes.status, 409);

    // Toggle runbook checklist step
    const stepId = incident.runbookChecklist[0]._id;
    const stepRes = await request(app)
      .patch(`/api/incidents/${incident._id}/checklist/${stepId}`)
      .send({ completed: true, actor: 'Tharun Reddy' });
    assert.equal(stepRes.status, 200);
    assert.equal(stepRes.body.data.runbookChecklist[0].completed, true);
    assert.equal(stepRes.body.data.timeline.length, 2);

    // Add timeline note
    const noteRes = await request(app)
      .post(`/api/incidents/${incident._id}/timeline`)
      .send({ author: 'Tharun Reddy', message: 'Scaled ingress pods from 3 to 6.' });
    assert.equal(noteRes.status, 201);
    assert.equal(noteRes.body.data.timeline.length, 3);

    // Filter incidents
    const filterRes = await request(app).get('/api/incidents?severity=SEV1&search=INC-1001');
    assert.equal(filterRes.status, 200);
    assert.equal(filterRes.body.data.items.length, 1);

    // Resolve incident
    const resolveRes = await request(app)
      .patch(`/api/incidents/${incident._id}`)
      .send({
        status: 'resolved',
        rootCause: 'Ingress worker count exhausted under burst traffic.',
        actor: 'Tharun Reddy',
      });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.status, 'resolved');
    assert.ok(resolveRes.body.data.resolvedAt);
    assert.equal(resolveRes.body.data.timeline.length, 4);

    // Check stats aggregation
    const statsRes = await request(app).get('/api/incidents/stats');
    assert.equal(statsRes.status, 200);
    assert.equal(statsRes.body.data.totalIncidents, 1);
    assert.equal(statsRes.body.data.resolvedCount, 1);
    assert.equal(statsRes.body.data.activeIncidents, 0);

    // Delete incident, then delete service
    const delIncRes = await request(app).delete(`/api/incidents/${incident._id}`);
    assert.equal(delIncRes.status, 200);

    const delSvcRes = await request(app).delete(`/api/services/${serviceId}`);
    assert.equal(delSvcRes.status, 200);
  });
});
