#!/usr/bin/env node
/**
 * Install the dependencies the Worker bundle and SPA need, then build the SPA.
 *
 * Wrangler's custom build runs before bundling `backend/worker/entry.mjs`, so a
 * checkout without `npm ci` fails to resolve `pg` and `@supabase/supabase-js`.
 * `allow-scripts` comes from npm config exported by `npx`, which npm rejects for
 * project-scoped installs, so it is removed from the child environment.
 */
import { spawnSync } from 'node:child_process'

const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (/^npm_config_allow[_-]scripts$/i.test(key)) delete env[key]
}

const steps = [
  'npm --prefix backend ci --no-audit --no-fund',
  'npm --prefix frontend ci --no-audit --no-fund',
  'npm --prefix frontend run build',
]

for (const command of steps) {
  const result = spawnSync(command, { stdio: 'inherit', env, shell: true })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
