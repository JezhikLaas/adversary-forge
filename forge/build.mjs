/** `npm run build`: dist/ for the locked system version; tells when a newer one exists. */
import { Pipeline } from "./pipeline.mjs";
import { SystemSource } from "./system-source.mjs";

try {
  const version = await Pipeline.lockedVersion();
  await Pipeline.build(version);
  const latest = await SystemSource.latestVersion().catch(() => null);
  if (latest === null) console.warn("Could not look up the newest system version.");
  else if (latest !== version) console.warn(`\nNewer Daggerheart release: ${latest}. Run "npm run update".`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
