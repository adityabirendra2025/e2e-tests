import { config } from './config';

interface ServiceCheck {
  name: string;
  healthUrl: string;
}

const services: ServiceCheck[] = [
  { name: 'master-data-service', healthUrl: `${config.masterDataUrl}/api/tenants` },
  { name: 'student-service', healthUrl: `${config.studentServiceUrl}/api/tenants` },
  { name: 'admission-service', healthUrl: `${config.admissionServiceUrl}/api/tenants` },
];

async function checkReachable(name: string, url: string): Promise<void> {
  try {
    await fetch(url, { signal: AbortSignal.timeout(5000) });
    // Any HTTP response at all (even a 4xx) proves something is listening on this URL —
    // that's all this check needs to answer. Endpoint-shape problems surface later, clearly,
    // from the actual test that hits them.
  } catch (err) {
    throw new Error(
      `${name} is not reachable at ${url}. Is it running? (${err instanceof Error ? err.message : String(err)})`,
    );
  }
}

async function provisionTenant(name: string, baseUrl: string): Promise<void> {
  const res = await fetch(`${baseUrl}/api/tenants/${config.tenantId}`, { method: 'POST' });
  // 201 = freshly provisioned. 409 = TenantAlreadyExistsException — already set up by a prior
  // run, which is exactly what idempotent provisioning should do here. Anything else is real.
  if (res.status !== 201 && res.status !== 409) {
    const body = await res.text().catch(() => '');
    throw new Error(`Failed to provision '${config.tenantId}' tenant on ${name} (${baseUrl}): HTTP ${res.status} ${body}`);
  }
}

export default async function globalSetup() {
  // Fail fast with a message naming exactly what's down, rather than 30 confusing
  // per-test timeouts — this is the single most common reason a run fails.
  await Promise.all(services.map((s) => checkReachable(s.name, s.healthUrl)));

  try {
    await checkReachable('the admin app under test', config.baseUrl);
  } catch (err) {
    throw new Error(
      `${err instanceof Error ? err.message : String(err)}\n\nDid you start the dedicated e2etest admin instance? ` +
        `See README.md "Prerequisites" — it must run on a different port from your normal dev server ` +
        `(default expected: ${config.baseUrl}).`,
    );
  }

  await Promise.all([
    provisionTenant('master-data-service', config.masterDataUrl),
    provisionTenant('student-service', config.studentServiceUrl),
    provisionTenant('admission-service', config.admissionServiceUrl),
  ]);

  console.log(`[global-setup] Tenant '${config.tenantId}' ready on all 3 backend services.`);
}
