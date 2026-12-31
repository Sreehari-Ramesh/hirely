import app from "./app";
import { logger } from "./lib/logger";
import { startScheduler } from "./lib/schedule";
import { logLinkedInStartup } from "./lib/linkedinApply";
import { localPreviewEnabled } from "./lib/localPreview";
import { seedEmployers } from "./lib/employers";
import { failStaleRuns } from "./lib/agent";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");
  logLinkedInStartup();
  // Nothing is running in a fresh process, so any "running" row was orphaned by the last shutdown.
  failStaleRuns({ all: true }).catch((err) => logger.warn({ err }, "Could not clear interrupted runs"));
  if (localPreviewEnabled()) {
    // The scheduler normally does this; without it "Run now" would miss newly added employers.
    seedEmployers().catch((err) => logger.warn({ err }, "Could not add employers"));
    logger.info("Local preview is on. Scheduled scans and mailbox jobs stay off; Run now works.");
  } else {
    startScheduler().catch((err) => logger.error({ err }, "Scheduler failed to start"));
  }
});
