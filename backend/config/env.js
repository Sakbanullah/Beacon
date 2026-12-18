/**
 * Load the single repository-root .env file into process.env.
 * No secrets are logged and no nested .env files are read.
 */
const fs = require('node:fs')
const path = require('node:path')

const ROOT_ENV = path.resolve(__dirname, '..', '..', '.env')

function loadRootEnv() {
  if (!fs.existsSync(ROOT_ENV)) return {}
  const loaded = {}
  for (const line of fs.readFileSync(ROOT_ENV, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const index = trimmed.indexOf('=')
    if (index === -1) continue
    const key = trimmed.slice(0, index).trim()
    let value = trimmed.slice(index + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (process.env[key] === undefined) process.env[key] = value
    loaded[key] = value
  }
  return loaded
}

module.exports = { loadRootEnv, ROOT_ENV }
