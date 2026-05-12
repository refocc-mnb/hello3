const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const express = require('express')
const cookieParser = require('cookie-parser')

const app = express()
const port = Number(process.env.AUTH_PORT || 3001)
const storePath = path.join(__dirname, 'data', 'auth-store.json')
const authFrontendUrl = process.env.AUTH_FRONTEND_URL || ''
const sidMaxAge = 90 * 24 * 60 * 60 * 1000
const csrfMaxAge = 2 * 60 * 60 * 1000
const codeMaxAge = 5 * 60 * 1000
const csrfCookieName = 'auth_csrf'
const allowedRedirectOrigins = (process.env.AUTH_ALLOWED_REDIRECT_ORIGINS || 'http://localhost:3002')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)
const allowedPageOrigins = (process.env.AUTH_ALLOWED_PAGE_ORIGINS || 'http://localhost,http://localhost:80,http://localhost:3000')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)

function originAllowed(origin, explicitOrigins) {
  if (!origin) {
    return false
  }

  if (explicitOrigins.includes(origin)) {
    return true
  }

  try {
    const url = new URL(origin)
    return url.protocol === 'http:' && (
      url.hostname === 'localhost'
      || url.hostname === '127.0.0.1'
      || url.hostname.startsWith('192.168.')
      || url.hostname.startsWith('10.')
      || /^172\.(1[6-9]|2\d|3[0-1])\./.test(url.hostname)
    )
  } catch {
    return false
  }
}

app.use((req, res, next) => {
  const origin = req.headers.origin

  if (originAllowed(origin, allowedPageOrigins)) {
    res.header('Access-Control-Allow-Origin', origin)
    res.header('Access-Control-Allow-Credentials', 'true')
    res.header('Vary', 'Origin')
  }

  res.header('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token')
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')

  if (req.method === 'OPTIONS') {
    res.sendStatus(204)
    return
  }

  next()
})

app.use(express.urlencoded({ extended: false }))
app.use(express.json())
app.use(cookieParser())

function readStore() {
  return JSON.parse(fs.readFileSync(storePath, 'utf8'))
}

function writeStore(store) {
  fs.writeFileSync(storePath, JSON.stringify(store, null, 2))
}

function now() {
  return Date.now()
}

function randomId(prefix) {
  return `${prefix}_${crypto.randomBytes(24).toString('hex')}`
}

function redirectAllowed(redirectUri) {
  try {
    const url = new URL(redirectUri)
    return originAllowed(url.origin, allowedRedirectOrigins)
  } catch {
    return false
  }
}

function frontendUrl(req) {
  if (authFrontendUrl) {
    return authFrontendUrl
  }

  return `http://${req.hostname}/shop/auth`
}

function statusVerifyUrl(redirectUri) {
  const url = new URL(redirectUri)
  return `${url.origin}/biz-api/status/verify`
}

async function verifyBusinessStatus(status, redirectUri) {
  if (!status || !redirectAllowed(redirectUri)) {
    return false
  }

  try {
    const response = await fetch(statusVerifyUrl(redirectUri), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        status,
        redirect_uri: redirectUri
      })
    })

    if (!response.ok) {
      return false
    }

    const data = await response.json()
    return Boolean(data.ok)
  } catch {
    return false
  }
}

function pruneExpired(store) {
  const time = now()

  for (const [sid, session] of Object.entries(store.sessions)) {
    if (session.expires_at <= time) {
      delete store.sessions[sid]
    }
  }

  for (const [code, record] of Object.entries(store.codes)) {
    if (record.expires_at <= time || record.used) {
      delete store.codes[code]
    }
  }
}

function getSession(store, req) {
  const sid = req.cookies.sid

  if (!sid) {
    return null
  }

  const session = store.sessions[sid]
  if (!session || session.expires_at <= now()) {
    return null
  }

  return session
}

function createSession(store, username) {
  const sid = randomId('sid')
  store.sessions[sid] = {
    sid,
    username,
    created_at: now(),
    expires_at: now() + sidMaxAge
  }
  return sid
}

function createCode(store, username, redirectUri) {
  const code = randomId('code')
  store.codes[code] = {
    code,
    username,
    redirect_uri: redirectUri,
    used: false,
    created_at: now(),
    expires_at: now() + codeMaxAge
  }
  return code
}

function sidCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: sidMaxAge
  }
}

function csrfCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: csrfMaxAge
  }
}

function requireCsrf(req, res, next) {
  const cookieToken = req.cookies[csrfCookieName]
  const headerToken = req.get('X-CSRF-Token')

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    res.status(403).json({ error: 'CSRF token invalid' })
    return
  }

  next()
}

app.post('/auth-api/csrf', (req, res) => {
  const token = randomId('csrf')
  res.cookie(csrfCookieName, token, csrfCookieOptions())
  res.json({ csrf_token: token })
})

app.post('/auth-api/entry', async (req, res) => {
  const redirectUri = String(req.body.redirect_uri || '')
  const status = String(req.body.status || '')

  if (!redirectAllowed(redirectUri) || !status) {
    res.status(400).send('Invalid auth source')
    return
  }

  const statusOk = await verifyBusinessStatus(status, redirectUri)
  if (!statusOk) {
    res.status(400).send('Invalid status')
    return
  }

  const url = new URL(frontendUrl(req))
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('status', status)
  res.redirect(303, url.toString())
})

app.post('/auth-api/session', (req, res) => {
  const store = readStore()
  pruneExpired(store)
  const session = getSession(store, req)
  writeStore(store)

  res.json({
    authenticated: Boolean(session),
    username: session?.username || null
  })
})

app.post('/auth-api/register', requireCsrf, (req, res) => {
  const username = String(req.body.username || '').trim()
  const password = String(req.body.password || '')

  if (!username || !password) {
    res.status(400).json({ error: 'Username and password are required' })
    return
  }

  const store = readStore()
  pruneExpired(store)

  if (store.users[username]) {
    writeStore(store)
    res.status(409).json({ error: 'Username already exists' })
    return
  }

  store.users[username] = {
    username,
    password
  }

  const sid = createSession(store, username)
  writeStore(store)
  res.cookie('sid', sid, sidCookieOptions())
  res.json({ sid, username })
})

app.post('/auth-api/login', requireCsrf, (req, res) => {
  const username = String(req.body.username || '').trim()
  const password = String(req.body.password || '')
  const store = readStore()
  pruneExpired(store)
  const user = store.users[username]

  if (!user || user.password !== password) {
    writeStore(store)
    res.status(401).json({ error: 'Username or password is incorrect' })
    return
  }

  const sid = createSession(store, username)
  writeStore(store)
  res.cookie('sid', sid, sidCookieOptions())
  res.json({ sid, username })
})

app.post('/auth-api/authorize', async (req, res) => {
  const redirectUri = String(req.body.redirect_uri || '')
  const status = String(req.body.status || '')

  if (!redirectAllowed(redirectUri) || !status) {
    res.status(400).json({ error: 'Invalid auth source' })
    return
  }

  const statusOk = await verifyBusinessStatus(status, redirectUri)
  if (!statusOk) {
    res.status(400).json({ error: 'Invalid status' })
    return
  }

  const store = readStore()
  pruneExpired(store)
  const session = getSession(store, req)

  if (!session) {
    writeStore(store)
    res.status(401).json({ error: 'Not logged in' })
    return
  }

  const code = createCode(store, session.username, redirectUri)
  writeStore(store)
  res.json({
    action: redirectUri,
    fields: {
      code,
      status
    }
  })
})

app.post('/auth-api/token', (req, res) => {
  const code = String(req.body.code || '')
  const redirectUri = String(req.body.redirect_uri || '')

  if (!redirectAllowed(redirectUri)) {
    res.status(400).json({ error: 'Invalid redirect_uri' })
    return
  }

  const store = readStore()
  pruneExpired(store)
  const record = store.codes[code]

  if (!record) {
    writeStore(store)
    res.status(400).json({ error: 'Code does not exist' })
    return
  }

  if (record.used) {
    writeStore(store)
    res.status(400).json({ error: 'Code has been used' })
    return
  }

  if (record.expires_at <= now()) {
    writeStore(store)
    res.status(400).json({ error: 'Code has expired' })
    return
  }

  if (record.redirect_uri !== redirectUri) {
    writeStore(store)
    res.status(400).json({ error: 'redirect_uri mismatch' })
    return
  }

  record.used = true
  writeStore(store)
  res.json({
    username: record.username
  })
})

app.post('/auth-api/logout', requireCsrf, (req, res) => {
  const store = readStore()
  const sid = req.cookies.sid

  if (sid) {
    delete store.sessions[sid]
  }

  writeStore(store)
  res.clearCookie('sid', { path: '/' })
  res.clearCookie(csrfCookieName, { path: '/' })
  res.json({ ok: true })
})

app.listen(port, () => {
  console.log(`Auth server listening on http://localhost:${port}`)
})
