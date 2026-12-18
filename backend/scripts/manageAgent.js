#!/usr/bin/env node
/** Provision or revoke a per-agent reporting credential. Never prints the token hash. */
const { Client } = require('pg')
const { loadConfig } = require('../config/config.js')
const { generateSecret, hashSecret } = require('../lib/tokens.js')
const { createPgSsl } = require('../lib/pgSsl.js')

const config = loadConfig()

function parse(argv) {
  const out = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) continue
    const key = argv[i].slice(2)
    const value = argv[i + 1]
    if (!value || value.startsWith('--')) {
      out[key] = true
      continue
    }
    out[key] = value
    i++
  }
  return out
}

async function main() {
  const args = parse(process.argv.slice(2))
  if (!args.create && !args.revoke) throw new Error('Use --create <name> or --revoke <id>')
  const connectionString = config.databaseUrl
  if (!connectionString) throw new Error('SUPABASE_DB_URL is required')
  const client = new Client({ connectionString, ssl: createPgSsl(config) })
  await client.connect()
  try {
    if (args.create) {
      const token = generateSecret(32)
      const projects = String(args.projects ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean)
      const result = await client.query(
        `insert into public.agent_credentials (name, token_hash, allowed_projects)
         values ($1, $2, $3) returning id, name, allowed_projects, created_at`,
        [args.create, hashSecret(token), projects],
      )
      const row = result.rows[0]
      console.log(JSON.stringify({
        id: row.id,
        name: row.name,
        allowedProjects: row.allowed_projects,
        token,
      }))
    } else {
      const result = await client.query(
        `update public.agent_credentials
            set active = false, revoked_at = now()
          where id = $1 and revoked_at is null returning id`,
        [args.revoke],
      )
      console.log(JSON.stringify({ revoked: result.rowCount === 1 }))
    }
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
