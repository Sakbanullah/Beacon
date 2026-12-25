#!/usr/bin/env node
/**
 * Install the backend dependencies the Worker bundle resolves at build time.
 *
 * Wrangler's custom build runs before bundling `backend/worker/entry.mjs`, so a
 * checkout without `npm ci` fails to resolve `pg` and `@supabase/supabase-js`.
 * Workers Builds already builds the SPA assets and runs this from `frontend/`,
 * so paths are resolved from the repository root, not the current directory.
 * `allow-scripts` comes from npm config exported by `npx`, which npm rejects for
 * project-scoped installs, so it is removed from the child environment.
 */
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))

const env = { ...process.env }
for (const key of Object.keys(env)) {
  if (/^npm_config_allow[_-]scripts$/i.test(key)) delete env[key]
}

const steps = ['npm --prefix backend ci --no-audit --no-fund']

for (const command of steps) {
  const result = spawnSync(command, { cwd: repoRoot, stdio: 'inherit', env, shell: true })
  if (result.error) throw result.error
  if (result.status !== 0) process.exit(result.status ?? 1)
}
