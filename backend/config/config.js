const path = require('node:path')
const { loadRootEnv } = require('./env.js')
const { normalizeConfig } = require('./buildConfig.js')

const PROJECT_ROOT = path.resolve(__dirname, '..', '..')

function loadConfig() {
  loadRootEnv()
  const config = normalizeConfig(process.env, { projectRoot: PROJECT_ROOT })
  if (!config.databaseUrl) throw new Error('Missing required environment variable: SUPABASE_DB_URL')
  return config
}

module.exports = { loadConfig }
