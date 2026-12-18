const { Client } = require('pg')
const { loadConfig } = require('../config/config.js')
const { createPgSsl } = require('../lib/pgSsl.js')

async function main() {
  const config = loadConfig()
  const client = new Client({
    connectionString: config.databaseUrl,
    ssl: createPgSsl(config),
  })
  await client.connect()
  try {
    const tables = await client.query(`
      select table_name from information_schema.tables
      where table_schema = 'public'
        and table_name in ('bugs','bug_notes','activity_log','schema_migrations')
      order by table_name
    `)
    console.log('tables:', tables.rows.map((r) => r.table_name).join(', '))

    const policies = await client.query(`
      select tablename, policyname from pg_policies
      where schemaname = 'public' and tablename in ('bugs','bug_notes','activity_log')
      order by tablename, policyname
    `)
    console.log('policies:', policies.rows.map((r) => `${r.tablename}.${r.policyname}`).join(', '))

    const migrations = await client.query('select name from public.schema_migrations order by name')
    console.log('migrations:', migrations.rows.map((r) => r.name).join(', '))
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
