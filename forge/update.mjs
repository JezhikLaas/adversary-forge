/** `npm run update [version]`: verify and build against the newest (or given) system version, then lock it. */
import { Pipeline } from "./pipeline.mjs";
import { SystemSource } from "./system-source.mjs";

try {
  const version = process.argv[2] ?? await SystemSource.latestVersion();
  await Pipeline.build(version);
  await Pipeline.lock(version);
  console.log(`Locked to ${version}. Copy the module to Foundry again and re-import dist/all.json.`);
} catch (error) {
  console.error(error.message);
  console.error("\nNothing was changed. Give this output to Claude to adapt the forge.");
  process.exitCode = 1;
}
