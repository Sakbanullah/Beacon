/**
 * Run SQL migrations against Supabase PostgreSQL using a direct connection.
 *
 * Requires SUPABASE_DB_URL in root .env. Use Supabase → Project Settings →
 * Database → Connection string (URI) with the service-role/postgres password.
 * For pooled transaction connections, port 6543 is supported.
 *
 * Usage:
 *   npm run migrate          # apply all up migrations
 *   npm run migrate:down     # roll back the latest migration
 */
const fs = require('node:fs')
const path = require('node:path')
const { Client } = require('pg')
const { loadConfig } = require('../config/config.js')
const { createPgSsl } = require('../lib/pgSsl.js')

const config = loadConfig()

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations')
const direction = process.argv[2] ?? 'up'

async function main() {
  const connectionString = config.databaseUrl
  if (!connectionString) {
    throw new Error('Missing SUPABASE_DB_URL in root .env')
  }

  const client = new Client({ connectionString, ssl: createPgSsl(config) })
  await client.connect()

  try {
    await client.query(`
      create table if not exists public.schema_migrations (
        name text primary key,
        applied_at timestamptz not null default now()
      )
    `)

    const files = fs.readdirSync(MIGRATIONS_DIR)
      .filter((name) => name.endsWith(`.${direction}.sql`))
      .sort()

    if (direction === 'up') {
      const applied = new Set((await client.query('select name from public.schema_migrations')).rows.map((r) => r.name))
      let count = 0
      for (const file of files) {
        if (applied.has(file)) continue
        const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8')
        await client.query('begin')
        try {
          await client.query(sql)
          await client.query('insert into public.schema_migrations(name) values ($1)', [file])
          await client.query('commit')
          console.log(`applied  ${file}`)
          count++
        } catch (error) {
          await client.query('rollback')
          throw new Error(`${file}: ${error.message}`)
        }
      }
      console.log(count ? `migrated ${count} file(s)` : 'nothing to migrate')
    } else {
      const filesUp = files.map((name) => name.replace(/\.down\.sql$/, '.up.sql'))
      const last = (await client.query(
        `select name from public.schema_migrations where name = any($1::text[]) order by name desc limit 1`,
        [filesUp],
      )).rows[0]
      if (!last) {
        console.log('nothing to roll back')
        return
      }
      const downFile = last.name.replace(/\.up\.sql$/, '.down.sql')
      const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, downFile), 'utf8')
      await client.query('begin')
      try {
        await client.query(sql)
        await client.query('delete from public.schema_migrations where name = $1', [last.name])
        await client.query('commit')
        console.log(`rolled back ${last.name}`)
      } catch (error) {
        await client.query('rollback')
        throw new Error(`${downFile}: ${error.message}`)
      }
    }
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(`migration failed: ${error.message}`)
  process.exitCode = 1
})
