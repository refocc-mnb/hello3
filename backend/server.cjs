const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const express = require('express')
const cookieParser = require('cookie-parser')

const app = express()
const port = Number(process.env.PORT || 3001)
const storePath = path.join(__dirname, 'data', 'store.json')
const sidMaxAge = 90 * 24 * 60 * 60 * 1000
const stateMaxAge = 5 * 60 * 1000
const codeMaxAge = 60 * 1000
const allowedOrigins = (process.env.SSO_ALLOWED_ORIGINS || 'http://localhost,http://localhost:80,http://localhost:3000,http://localhost:3001')
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean)

app.use((req, res, next) => {
  const origin = req.headers.origin

  if (origin && allowedOrigins.includes(origin)) {
    res.header('Access-Control-Allow-Origin', origin)
    res.header('Access-Control-Allow-Credentials', 'true')
    res.header('Vary', 'Origin')
  }

  res.header('Access-Control-Allow-Headers', 'Content-Type')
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

function randomId(prefix) {
  return `${prefix}_${crypto.randomBytes(24).toString('hex')}`
}

function now() {
  return Date.now()
}

function publicOrigin(req) {
  return `${req.protocol}://${req.get('host')}`
}

function authPageUrl(req, redirectUri, state) {
  const url = new URL('/shop/auth', publicOrigin(req))
  url.searchParams.set('redirect_uri', redirectUri)
  url.searchParams.set('state', state)
  return url.toString()
}

function assertAllowedRedirect(redirectUri) {
  try {
    const url = new URL(redirectUri)
    return allowedOrigins.includes(url.origin)
  } catch {
    return false
  }
}

function sidCookieOptions() {
  return {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: sidMaxAge
  }
}

function postFormHtml(action, fields) {
  const inputs = Object.entries(fields)
    .map(([name, value]) => `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}">`)
    .join('\n')

  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <title>认证跳转</title>
</head>
<body>
  <form id="sso-form" method="POST" action="${escapeHtml(action)}">
    ${inputs}
  </form>
  <script>document.getElementById('sso-form').submit()</script>
</body>
</html>`
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function pruneExpired(store) {
  const time = now()

  for (const [state, record] of Object.entries(store.states)) {
    if (record.expires_at <= time || record.used) {
      delete store.states[state]
    }
  }

  for (const [code, record] of Object.entries(store.codes)) {
    if (record.expires_at <= time || record.used) {
      delete store.codes[code]
    }
  }

  for (const [sid, record] of Object.entries(store.sessions)) {
    if (record.expires_at <= time) {
      delete store.sessions[sid]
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

function createState(store, redirectUri) {
  const state = randomId('state')
  store.states[state] = {
    state,
    redirect_uri: redirectUri,
    used: false,
    created_at: now(),
    expires_at: now() + stateMaxAge
  }
  return state
}

function consumeCode(store, code, redirectUri) {
  const record = store.codes[code]

  if (!record || record.used || record.expires_at <= now() || record.redirect_uri !== redirectUri) {
    return null
  }

  record.used = true
  return {
    username: record.username
  }
}

app.post('/sso-api/app/start', (req, res) => {
  const redirectUri = req.body.redirect_uri

  if (!assertAllowedRedirect(redirectUri)) {
    res.status(400).json({ error: '非法 redirect_uri' })
    return
  }

  const store = readStore()
  pruneExpired(store)
  const state = createState(store, redirectUri)
  writeStore(store)

  res.json({
    action: authPageUrl(req, redirectUri, state),
    fields: {}
  })
})

app.post('/sso-api/auth/session', (req, res) => {
  const store = readStore()
  pruneExpired(store)
  const session = getSession(store, req)
  writeStore(store)

  res.json({
    authenticated: Boolean(session),
    username: session?.username || null
  })
})

app.post('/sso-api/auth/register', (req, res) => {
  const username = String(req.body.username || '').trim()
  const password = String(req.body.password || '')

  if (!username || !password) {
    res.status(400).json({ error: '用户名和密码不能为空' })
    return
  }

  const store = readStore()
  pruneExpired(store)

  if (store.users[username]) {
    writeStore(store)
    res.status(409).json({ error: '用户名已存在' })
    return
  }

  store.users[username] = {
    username,
    password
  }

  const sid = createSession(store, username)
  writeStore(store)
  res.cookie('sid', sid, sidCookieOptions())
  res.json({ sid })
})

app.post('/sso-api/auth/login', (req, res) => {
  const username = String(req.body.username || '').trim()
  const password = String(req.body.password || '')
  const store = readStore()
  pruneExpired(store)
  const user = store.users[username]

  if (!user || user.password !== password) {
    writeStore(store)
    res.status(401).json({ error: '用户名或密码错误' })
    return
  }

  const sid = createSession(store, username)
  writeStore(store)
  res.cookie('sid', sid, sidCookieOptions())
  res.json({ sid })
})

app.post('/sso-api/auth/authorize', (req, res) => {
  const { redirect_uri: redirectUri, state } = req.body

  if (!assertAllowedRedirect(redirectUri) || !state) {
    res.status(400).json({ error: '认证参数错误' })
    return
  }

  const store = readStore()
  pruneExpired(store)
  const session = getSession(store, req)
  const stateRecord = store.states[state]

  if (!stateRecord || stateRecord.used || stateRecord.expires_at <= now() || stateRecord.redirect_uri !== redirectUri) {
    writeStore(store)
    res.status(400).json({ error: 'state 校验失败' })
    return
  }

  if (!session) {
    writeStore(store)
    res.json({ authenticated: false })
    return
  }

  stateRecord.used = true
  const code = createCode(store, session.username, redirectUri)
  writeStore(store)

  res.json({
    authenticated: true,
    action: `${publicOrigin(req)}/sso-api/app/callback-form`,
    fields: {
      code,
      state,
      redirect_uri: redirectUri
    }
  })
})

app.post('/sso-api/auth/token', (req, res) => {
  const { code, redirect_uri: redirectUri } = req.body

  if (!assertAllowedRedirect(redirectUri)) {
    res.status(400).json({ error: '非法 redirect_uri' })
    return
  }

  const store = readStore()
  pruneExpired(store)
  const result = consumeCode(store, code, redirectUri)
  writeStore(store)

  if (!result) {
    res.status(400).json({ error: 'code 校验失败' })
    return
  }

  res.json({
    username: result.username
  })
})

app.post('/sso-api/app/callback-form', (req, res) => {
  const { code, state, redirect_uri: redirectUri } = req.body

  if (!assertAllowedRedirect(redirectUri)) {
    res.status(400).send('非法 redirect_uri')
    return
  }

  const store = readStore()
  pruneExpired(store)
  const stateRecord = store.states[state]

  if (!stateRecord || stateRecord.redirect_uri !== redirectUri) {
    writeStore(store)
    res.status(400).send('state 校验失败')
    return
  }

  writeStore(store)
  res.type('html').send(postFormHtml(redirectUri, { code, state }))
})

app.post('/sso-api/logout', (req, res) => {
  const store = readStore()
  const sid = req.cookies.sid

  if (sid) {
    delete store.sessions[sid]
  }

  writeStore(store)
  res.clearCookie('sid', { path: '/' })
  res.json({ ok: true })
})

app.listen(port, () => {
  console.log(`SSO server listening on http://localhost:${port}`)
})
