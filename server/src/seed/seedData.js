import { fileURLToPath } from 'node:url';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { Counter, getNextSequence } from '../models/Counter.js';
import { Incident } from '../models/Incident.js';
import { Service } from '../models/Service.js';

const SAMPLE_SERVICES = [
  {
    name: 'edge-api-gateway',
    ownerTeam: 'Platform Core',
    tier: 'tier-1',
    environment: 'production',
    healthStatus: 'degraded',
    description: 'Public ingress gateway handling TLS termination, rate limiting, and JWT routing.',
    repoUrl: 'https://github.com/example-org/edge-api-gateway',
    runbookSteps: [
      {
        title: 'Inspect upstream 5xx rate in ingress metrics',
        command: 'kubectl top pods -n ingress && kubectl logs -l app=edge-gateway --tail=100',
        expectedOutcome: 'Confirm whether 502/504 errors originate from gateway or downstream pod',
      },
      {
        title: 'Verify Redis rate-limiter cluster latency',
        command: 'redis-cli -h redis-prod.internal --latency -c 20',
        expectedOutcome: 'Average latency stays below 5ms without connection timeouts',
      },
      {
        title: 'Drain unhealthy availability zone node pool',
        command: 'kubectl drain <node-name> --ignore-daemonsets --delete-emptydir-data',
        expectedOutcome: 'Traffic shifts cleanly to healthy zones within 60 seconds',
      },
    ],
  },
  {
    name: 'billing-ledger-worker',
    ownerTeam: 'Payments & Metering',
    tier: 'tier-1',
    environment: 'production',
    healthStatus: 'healthy',
    description: 'Async queue consumer reconciling cloud usage events and generating invoices.',
    repoUrl: 'https://github.com/example-org/billing-ledger-worker',
    runbookSteps: [
      {
        title: 'Check dead-letter queue depth',
        command: 'aws sqs get-queue-attributes --queue-url $DLQ_URL --attribute-names ApproximateNumberOfMessages',
        expectedOutcome: 'DLQ message count is stable or zero',
      },
      {
        title: 'Verify MongoDB replica set write concern health',
        command: 'mongosh "$MONGODB_URI" --eval "rs.status().ok"',
        expectedOutcome: 'Primary node elected and replica lag < 1s',
      },
    ],
  },
  {
    name: 'ci-runner-orchestrator',
    ownerTeam: 'Developer Experience',
    tier: 'tier-2',
    environment: 'production',
    healthStatus: 'outage',
    description: 'Ephemeral container scheduler provisioning build workers for pull request pipelines.',
    repoUrl: 'https://github.com/example-org/ci-runner-orchestrator',
    runbookSteps: [
      {
        title: 'Check autoscaler group pending capacity',
        command: 'kubectl get hpa -n ci-runners && kubectl describe nodes -l role=ci-worker',
        expectedOutcome: 'Worker nodes transition from Pending to Ready within 2 minutes',
      },
      {
        title: 'Flush stale containerd image cache if disk pressure > 85%',
        command: 'crictl rmi --prune',
        expectedOutcome: 'Node DiskPressure condition clears',
      },
    ],
  },
  {
    name: 'auth-session-service',
    ownerTeam: 'Identity & Security',
    tier: 'tier-1',
    environment: 'staging',
    healthStatus: 'healthy',
    description: 'OIDC token issuer and session revocation service.',
    repoUrl: 'https://github.com/example-org/auth-session-service',
    runbookSteps: [
      {
        title: 'Verify JWKS key rotation endpoint responds 200',
        command: 'curl -fsS https://auth.staging.internal/.well-known/jwks.json',
        expectedOutcome: 'Valid JSON keyset returned with active kid',
      },
    ],
  },
];

export async function seedDatabase({ reset = false } = {}) {
  if (reset) {
    await Promise.all([Incident.deleteMany({}), Service.deleteMany({}), Counter.deleteMany({})]);
  }

  const createdServices = await Service.insertMany(SAMPLE_SERVICES);
  const byName = new Map(createdServices.map((svc) => [svc.name, svc]));

  const gateway = byName.get('edge-api-gateway');
  const ciRunner = byName.get('ci-runner-orchestrator');
  const billing = byName.get('billing-ledger-worker');

  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 60 * 60 * 1000);

  const sampleIncidents = [
    {
      incidentKey: `INC-${await getNextSequence('incident')}`,
      title: 'Elevated 502 Bad Gateway responses on eu-west-1 ingress',
      description:
        'Synthetic probes report 6.4% HTTP 502 errors on /v2/deployments endpoints following the 14:10 UTC config reload.',
      service: gateway._id,
      severity: 'SEV2',
      status: 'investigating',
      assignee: 'Tharun Reddy',
      rootCause: 'Suspected connection pool exhaustion between edge proxy and Redis rate-limiter.',
      runbookChecklist: gateway.runbookSteps.map((step, index) => ({
        title: step.title,
        command: step.command,
        expectedOutcome: step.expectedOutcome,
        completed: index === 0,
        completedAt: index === 0 ? hoursAgo(1) : null,
      })),
      timeline: [
        {
          author: 'Alertmanager',
          message: 'Incident INC-1001 declared (SEV2) for edge-api-gateway.',
          type: 'status_change',
          createdAt: hoursAgo(2),
        },
        {
          author: 'Tharun Reddy',
          message: 'Completed runbook step: "Inspect upstream 5xx rate in ingress metrics".',
          type: 'runbook',
          createdAt: hoursAgo(1),
        },
        {
          author: 'Tharun Reddy',
          message: 'Errors isolated to eu-west-1b pods; checking Redis connection latency next.',
          type: 'note',
          createdAt: hoursAgo(0.5),
        },
      ],
      createdAt: hoursAgo(2),
      updatedAt: hoursAgo(0.5),
    },
    {
      incidentKey: `INC-${await getNextSequence('incident')}`,
      title: 'CI build queue stuck with DiskPressure on ephemeral nodes',
      description:
        'Pull request pipelines are timing out in Pending state because runner nodes report DiskPressure=True.',
      service: ciRunner._id,
      severity: 'SEV1',
      status: 'open',
      assignee: 'Ananya Rao',
      rootCause: '',
      runbookChecklist: ciRunner.runbookSteps.map((step) => ({
        title: step.title,
        command: step.command,
        expectedOutcome: step.expectedOutcome,
        completed: false,
        completedAt: null,
      })),
      timeline: [
        {
          author: 'On-Call Bot',
          message: 'Incident INC-1002 declared (SEV1) for ci-runner-orchestrator.',
          type: 'status_change',
          createdAt: hoursAgo(0.75),
        },
      ],
      createdAt: hoursAgo(0.75),
      updatedAt: hoursAgo(0.75),
    },
    {
      incidentKey: `INC-${await getNextSequence('incident')}`,
      title: 'Delayed invoice webhook dispatch during hourly batch',
      description:
        'Metering worker experienced a 14-minute lag processing usage snapshots at the top of the hour.',
      service: billing._id,
      severity: 'SEV3',
      status: 'resolved',
      assignee: 'Vikram Patel',
      rootCause: 'Missing compound index on usage_events(tenantId, billedAt) caused collection scan.',
      runbookChecklist: billing.runbookSteps.map((step) => ({
        title: step.title,
        command: step.command,
        expectedOutcome: step.expectedOutcome,
        completed: true,
        completedAt: hoursAgo(4),
      })),
      timeline: [
        {
          author: 'Vikram Patel',
          message: 'Incident INC-1003 declared (SEV3) for billing-ledger-worker.',
          type: 'status_change',
          createdAt: hoursAgo(6),
        },
        {
          author: 'Vikram Patel',
          message: 'Status changed from investigating to resolved.',
          type: 'status_change',
          createdAt: hoursAgo(4),
        },
      ],
      createdAt: hoursAgo(6),
      updatedAt: hoursAgo(4),
      resolvedAt: hoursAgo(4),
    },
  ];

  await Incident.insertMany(sampleIncidents);
  return { services: createdServices.length, incidents: sampleIncidents.length };
}

export async function seedIfEmpty() {
  const existing = await Service.countDocuments();
  if (existing === 0) {
    return seedDatabase({ reset: false });
  }
  return { services: 0, incidents: 0 };
}

const isDirectExecution = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectExecution) {
  (async () => {
    try {
      await connectDatabase({ uri: env.mongodbUri, useInMemoryDb: false });
      const result = await seedDatabase({ reset: true });
      console.log(`Seeded ${result.services} services and ${result.incidents} incidents.`);
    } catch (err) {
      console.error('Seed failed:', err.message);
      process.exitCode = 1;
    } finally {
      await disconnectDatabase();
    }
  })();
}
