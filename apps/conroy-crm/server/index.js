// Boot (PHASE-1-BRIEF.md §3): configuration, database role and key checks, the migrations check, then HTTP, the
// live-events listener (LISTEN crm_events → Server-Sent Events) and the job scheduler. Refuses to start on any
// problem, before listening.
//   node server/index.js         (npm start runs it under Node's permission model)
import { loadConfig, ConfigError } from './config.js';
import { createLogger } from './log.js';
import { createPools } from './db/pool.js';
import { createAssert } from './db/assert.js';
import { createTx } from './db/tx.js';
import { runBootChecks, BootError } from './db/checks.js';
import { createKeyring } from './crypto/keyring.js';
import { createRateLimiter } from './http/ratelimit.js';
import { createApp } from './http/server.js';
import { ROUTES } from './http/routes.js';
import { HANDLERS } from './http/handlers.js';
import { loadStatic } from './http/static.js';
import { systemClock } from './ports/clock.js';
import { ids as systemIds } from './ports/ids.js';
import { createMailAdapter } from './ports/mailer/index.js';
import { createStore } from './ports/store/index.js';
import { createAnchorStore } from './ports/anchors/index.js';
import { createBreachCheck } from './ports/breach/index.js';
import { createLockout } from './auth/lockout.js';
import { createScheduler } from './jobs/scheduler.js';
import { platformLog } from './audit/platform.js';
import { createMailSender } from './jobs/mail-sender.js';
import { createAnchorsJob } from './jobs/anchors.js';
import { createCleanupJob } from './jobs/cleanup.js';
import { createListener } from './events/listen.js';
import { createEventHub } from './events/sse.js';

// env: the environment (process.env when run directly; tests pass their own). overrides: fakes and test hooks
// ({ clock, ids, logger, mailer, store, anchors, breach, handlers, routes, events: { recheckMs, heartbeatMs },
// scheduler: { retryLeadMs, noLeaderAlertMs } }).
// routes and handlers replace the route table and handlers (tests only: for example a test-only download route).
// listen: false builds everything without a port.
// jobs: false builds the jobs without starting the timed runs (kicks, such as the mail sender after a request, still
// work); the default starts them.
export async function boot({ env = process.env, overrides = {}, deleteSecrets = env === process.env, host = '127.0.0.1', listen = true, jobs: startJobs = true } = {}) {
  const config = loadConfig(env, { deleteSecrets });
  const logger = overrides.logger || createLogger({ level: config.logLevel });
  const clock = overrides.clock || systemClock;
  const ids = overrides.ids || systemIds;
  const secrets = config.secrets;
  const pools = createPools({ databaseUrl: secrets.databaseUrl, jobsDatabaseUrl: secrets.jobsDatabaseUrl }, overrides.poolSizes);
  // Signed statements always use the real time: the database checks them against its own clock.
  const assertion = createAssert(secrets.assertKey, systemClock);
  try {
    await runBootChecks({ pools, assertion });
  } catch (e) {
    await pools.end();
    throw e;
  }
  const tx = createTx({ pools, assertion });
  const limiter = createRateLimiter({ pool: pools.web, hmacKey: secrets.hmacKey, clock });
  const keyring = createKeyring({ keys: secrets.dataKeys, currentId: secrets.dataKeyId });
  const staticFiles = loadStatic();
  const deps = {
    config, logger, clock, ids, pools, tx, limiter, keyring, assertion, staticFiles,
    mailer: createMailAdapter(config, overrides),
    store: createStore(config, overrides),
    anchors: createAnchorStore(config, overrides),
    breach: createBreachCheck(config, overrides),
    lockout: createLockout({ pool: pools.web, hmacKey: secrets.hmacKey, clock, limiter }),
  };
  // Jobs (ARCHITECTURE.md §6): the mail sender every 30 s (and at once when a request queued an email), the anchors
  // every minute, the clean-up every hour.
  deps.jobs = createScheduler({
    pools, logger,
    // Another login holding the leader lock (finding T5): a platform-log line next to the error line.
    onNoLeader: (detail) => platformLog(pools.jobs, secrets.hmacKey, 'jobs.no_leader', { detail }),
    ...(overrides.scheduler || {}),
    jobs: [
      { ...createMailSender({ tx, pools, keyring: deps.keyring, mailer: deps.mailer, store: deps.store, config, logger }), everyMs: 30_000, firstMs: 2_000 },
      { ...createAnchorsJob({ pools, anchors: deps.anchors, clock, logger, config }), everyMs: 60_000, firstMs: 10_000 },
      { ...createCleanupJob({ tx, pools, store: deps.store, logger }), everyMs: 3_600_000, firstMs: 300_000 },
    ].map((j) => ({ name: j.name, everyMs: j.everyMs, firstMs: j.firstMs, run: j.run })),
  });
  // Live changes (step 6): one LISTEN connection per process feeds every open page's stream of its own business.
  deps.events = createEventHub({ tx, logger, ...(overrides.events || {}) });
  const listener = createListener({ pools, logger, onEvent: deps.events.deliver, onReconnect: deps.events.resync });
  const app = createApp({
    config, tx, limiter, logger, ids, staticFiles, routes: overrides.routes || ROUTES, handlers: overrides.handlers || HANDLERS, deps,
  });
  let server = null;
  if (listen) server = await app.listen(config.port, host);
  if (listen) await Promise.race([listener.start(), new Promise((r) => setTimeout(r, 5000).unref())]);
  if (startJobs) deps.jobs.start();
  const address = server?.address();
  const url = address ? `http://${host === '127.0.0.1' ? 'localhost' : host}:${address.port}` : null;
  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    await deps.jobs.stop();
    deps.events.closeAll();
    await listener.stop();
    if (server) {
      server.closeIdleConnections?.();
      await new Promise((resolve) => { server.close(() => resolve()); server.closeAllConnections?.(); });
    }
    await pools.end();
  }
  logger.info('started', { port: address?.port, build: staticFiles.build });
  return { config, app, server, url, deps, close };
}

const isMain = process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href;
if (isMain) {
  const logger = createLogger({ level: process.env.LOG_LEVEL || 'info' });
  boot({ host: process.env.HOST || '0.0.0.0' }).then(({ close }) => {
    const stop = () => { close().then(() => process.exit(0), () => process.exit(1)); };
    process.on('SIGTERM', stop);
    process.on('SIGINT', stop);
  }, (e) => {
    if (e instanceof ConfigError) logger.error('refusing to start: configuration', { problems: e.problems });
    else if (e instanceof BootError) logger.error('refusing to start', { reason: e.message });
    else logger.error('refusing to start', { error: e.message });
    process.exit(1);
  });
}
