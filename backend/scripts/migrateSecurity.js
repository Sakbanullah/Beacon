const fs = require('node:fs')
const path = require('node:path')
const { Client } = require('pg')
const { createPgSsl } = require('../lib/pgSsl.js')

const ROOT = path.resolve(__dirname, '..')
const files = fs.readdirSync(path.join(ROOT, 'migrations'))
  .filter((name) => name.endsWith('.up.sql'))
  .sort()
const applied = new Set()
const connectionString = process.env.SUPABASE_DB_URL

if (!connectionString) throw new Error('SUPABASE_DB_URL is required to run migrations')

async function main() {
  const client = new Client({ connectionString, ssl: createPgSsl() })
  await client.connect()
  try {
    await client.query(`create table if not exists public.schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )`)
    const done = await client.query('select name from public.schema_migrations')
    for (const row of done.rows) applied.add(row.name)
    for (const file of files) {
      if (applied.has(file)) continue
      const sql = fs.readFileSync(path.join(ROOT, 'migrations', file), 'utf8')
      await client.query('begin')
      try {
        await client.query(sql)
        await client.query('insert into public.schema_migrations(name) values ($1)', [file])
        await client.query('commit')
        console.log(`applied ${file}`)
      } catch (error) {
        await client.query('rollback')
        throw new Error(`${file}: ${error.message}`)
      }
    }
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
