// Test set-up. Points the Neon driver at an in-process Postgres (PGlite) and stubs
// Next's "server-only" marker, so the storage layer runs with no network and no Next runtime.
import { registerHooks } from "node:module";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const here = import.meta.dirname;
const replacements = {
  "@neondatabase/serverless": pathToFileURL(join(here, "fake-neon.cjs")).href,
  "server-only": pathToFileURL(join(here, "empty.cjs")).href,
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (replacements[specifier]) return { url: replacements[specifier], shortCircuit: true, format: "commonjs" };
    return nextResolve(specifier, context);
  },
});

process.env.DATABASE_URL = "postgres://in-process";
process.env.ADMIN_SECRET = "test-secret-not-for-production";
process.env.GOOGLE_CLIENT_ID = "test-client";
process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
process.env.WHOOP_CLIENT_ID = "test-whoop-client";
process.env.WHOOP_CLIENT_SECRET = "test-whoop-secret";
