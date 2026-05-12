const crypto = require('crypto')
const fs = require('fs')
const path = require('path')
const express = require('express')
const cookieParser = require('cookie-parser')

const app = express()
const port = Number(process.env.BUSINESS_PORT || 3002)
const storePath = path.join(__dirname, 'data', 'business-store.json')
const authEntryUrl = process.env.AUTH_ENTRY_URL || ''
const authTokenUrl = process.env.AUTH_TOKEN_URL || ''
const callbackUrl = process.env.BUSINESS_CALLBACK_URL || ''
const sessionMaxAge = 24 * 60 * 60 * 1000
const guestMaxAge = 90 * 24 * 60 * 60 * 1000
const statusMaxAge = 5 * 60 * 1000
const statusCookieName = 'biz_auth_status'
const guestCookieName = 'guest_session'
const allowedPageOrigins = (process.env.BUSINESS_ALLOWED_PAGE_ORIGINS || 'http://localhost,http://localhost:80,http://localhost:3000')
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
  const store = JSON.parse(fs.readFileSync(storePath, 'utf8'))

  store.users ||= {}
  store.sessions ||= {}
  store.statuses ||= {}
  store.products ||= defaultProducts()
  store.categories ||= defaultCategories()
  store.orders ||= {}

  return store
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

function defaultProducts() {
  return {
    vpn_month: {
      id: 'vpn_month',
      name: '月付高级套餐',
      category: 'VPN 套餐',
      price: 29,
      unit: '月',
      description: '300 GB 流量，最多 5 台设备。',
      stock: 999,
      status: '上架',
      badge: '热销',
      created_at: now(),
      updated_at: now()
    },
    vpn_quarter: {
      id: 'vpn_quarter',
      name: '季付高级套餐',
      category: 'VPN 套餐',
      price: 79,
      unit: '季',
      description: '900 GB 流量，最多 5 台设备。',
      stock: 999,
      status: '上架',
      badge: '推荐',
      created_at: now(),
      updated_at: now()
    },
    traffic_100: {
      id: 'traffic_100',
      name: '100 GB 流量包',
      category: '流量包',
      price: 12,
      unit: '次',
      description: '立即叠加到当前账号，有效期随套餐。',
      stock: 500,
      status: '上架',
      badge: '',
      created_at: now(),
      updated_at: now()
    },
    device_2: {
      id: 'device_2',
      name: '增加 2 台设备',
      category: '设备扩展',
      price: 10,
      unit: '月',
      description: '将设备上限从 5 台扩展到 7 台。',
      stock: 200,
      status: '下架',
      badge: '',
      created_at: now(),
      updated_at: now()
    }
  }
}

function defaultCategories() {
  return ['VPN Plan', 'Traffic Pack', 'Device Add-on']
}

function pruneExpired(store) {
  const time = now()

  for (const [sessionId, session] of Object.entries(store.sessions)) {
    if (session.expires_at <= time) {
      delete store.sessions[sessionId]
    }
  }

  for (const [status, record] of Object.entries(store.statuses)) {
    if (record.expires_at <= time || record.used) {
      delete store.statuses[status]
    }
  }
}

function requestHost(req) {
  return req.hostname
}

function authEntry(req) {
  return authEntryUrl || `http://${requestHost(req)}:3001/auth-api/entry`
}

function authToken(req) {
  return authTokenUrl || `http://${requestHost(req)}:3001/auth-api/token`
}

function callback(req) {
  return callbackUrl || `http://${requestHost(req)}:3002/biz-api/callback`
}

function createStatus(store, returnUrl, redirectUri) {
  const status = randomId('status')
  store.statuses[status] = {
    status,
    return_url: returnUrl,
    redirect_uri: redirectUri,
    used: false,
    created_at: now(),
    expires_at: now() + statusMaxAge
  }
  return status
}

function createSession(store, username) {
  const sessionId = randomId('biz')
  store.sessions[sessionId] = {
    session_id: sessionId,
    username,
    created_at: now(),
    expires_at: now() + sessionMaxAge
  }
  store.users[username] = {
    username
  }
  return sessionId
}

function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: sessionMaxAge
  }
}

function guestCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: guestMaxAge
  }
}

function statusCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: statusMaxAge
  }
}

function validStatusRecord(store, status, redirectUri) {
  const record = store.statuses[status]

  if (!record) {
    return null
  }

  if (record.used || record.expires_at <= now() || record.redirect_uri !== redirectUri) {
    return null
  }

  return record
}

function currentBusinessSession(store, req) {
  const sessionId = req.cookies.biz_session
  if (!sessionId) {
    return null
  }

  const session = store.sessions[sessionId]
  if (!session || session.expires_at <= now()) {
    return null
  }

  return session
}

function currentOrderOwner(store, req, res) {
  const session = currentBusinessSession(store, req)

  if (session?.username) {
    return session.username
  }

  let guestId = req.cookies[guestCookieName]

  if (!guestId || !/^guest_[a-f0-9]{48}$/.test(guestId)) {
    guestId = randomId('guest')
    res.cookie(guestCookieName, guestId, guestCookieOptions())
  }

  store.users[guestId] ||= {
    username: guestId,
    guest: true,
    created_at: now()
  }

  return `guest:${guestId}`
}

function productList(store) {
  return Object.values(store.products)
    .map(ensureProductDelivery)
    .sort((left, right) => String(left.created_at).localeCompare(String(right.created_at)))
}

function categoryList(store) {
  const categories = new Set(store.categories || [])

  for (const product of Object.values(store.products)) {
    if (product.category) {
      categories.add(product.category)
    }
  }

  return Array.from(categories).sort((left, right) => String(left).localeCompare(String(right)))
}

function normalizeDeliveryType(value) {
  return value === 'card' ? 'card' : 'content'
}

function parseCardKeys(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean)
  }

  return String(value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean)
}

function ensureProductDelivery(product) {
  product.delivery_type = normalizeDeliveryType(product.delivery_type)
  product.delivery_content = String(product.delivery_content || '')
  product.card_keys = parseCardKeys(product.card_keys)
  return product
}

function deliverOrder(store, order) {
  const product = store.products[order.product_id]

  if (!product) {
    order.delivery_status = 'failed'
    order.delivery_error = 'product not found'
    return order
  }

  ensureProductDelivery(product)

  if (product.delivery_type === 'card') {
    const cardKey = product.card_keys.shift()

    if (!cardKey) {
      order.delivery_status = 'failed'
      order.delivery_error = 'card key stock is empty'
      return order
    }

    order.delivery_type = 'card'
    order.delivery_content = cardKey
  } else {
    order.delivery_type = 'content'
    order.delivery_content = product.delivery_content
  }

  order.delivery_status = 'delivered'
  order.delivery_error = ''
  order.delivered_at = now()
  product.updated_at = now()
  return order
}

function orderList(store) {
  return Object.values(store.orders)
    .sort((left, right) => Number(right.created_at || 0) - Number(left.created_at || 0))
}

function toPositiveInteger(value, fallback = 1) {
  const number = Number(value)
  if (!Number.isInteger(number) || number <= 0) {
    return fallback
  }

  return number
}

function assertProductInput(body, partial = false) {
  const errors = []
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const category = typeof body.category === 'string' ? body.category.trim() : ''
  const price = Number(body.price)
  const stock = Number(body.stock)

  if (!partial || name) {
    if (!name) {
      errors.push('商品名称不能为空')
    }
  }

  if (!partial || category) {
    if (!category) {
      errors.push('商品分类不能为空')
    }
  }

  if (!partial || body.price !== undefined) {
    if (!Number.isFinite(price) || price < 0) {
      errors.push('商品价格必须大于等于 0')
    }
  }

  if (!partial || body.stock !== undefined) {
    if (!Number.isInteger(stock) || stock < 0) {
      errors.push('商品库存必须是大于等于 0 的整数')
    }
  }

  return errors
}

function isProductOnline(product) {
  return normalizeProductStatus(product.status) === 'online'
}

function normalizeProductStatus(status) {
  if (status === 'online' || status === '上架') {
    return 'online'
  }

  return 'offline'
}

app.post('/biz-api/session', (req, res) => {
  const store = readStore()
  pruneExpired(store)
  const sessionId = req.cookies.biz_session
  const session = sessionId ? store.sessions[sessionId] : null
  writeStore(store)

  res.json({
    authenticated: Boolean(session),
    username: session?.username || null
  })
})

app.post('/mall-api/categories', (req, res) => {
  const store = readStore()
  const categories = categoryList(store)
  store.categories = categories
  writeStore(store)

  res.json({ categories })
})

app.post('/mall-api/categories/create', (req, res) => {
  const name = String(req.body.name || '').trim()

  if (!name) {
    res.status(400).json({ error: 'category name is required' })
    return
  }

  const store = readStore()
  const categories = categoryList(store)

  if (!categories.includes(name)) {
    categories.push(name)
  }

  store.categories = categories.sort((left, right) => String(left).localeCompare(String(right)))
  writeStore(store)

  res.json({ categories: store.categories })
})

app.post('/mall-api/categories/delete', (req, res) => {
  const name = String(req.body.name || '').trim()

  if (!name) {
    res.status(400).json({ error: 'category name is required' })
    return
  }

  const store = readStore()
  const inUse = productList(store).some((product) => product.category === name)

  if (inUse) {
    writeStore(store)
    res.status(400).json({ error: 'category is used by products' })
    return
  }

  store.categories = categoryList(store).filter((category) => category !== name)
  writeStore(store)

  res.json({ categories: store.categories })
})

app.post('/mall-api/products', (req, res) => {
  const category = String(req.body.category || 'all')
  const includeOffline = Boolean(req.body.include_offline)
  const store = readStore()
  const products = productList(store)
    .filter((product) => includeOffline || isProductOnline(product))
    .filter((product) => category === 'all' || category === '全部' || product.category === category)
  writeStore(store)

  res.json({ products })
})

app.post('/mall-api/products/create', (req, res) => {
  const errors = assertProductInput(req.body)

  if (errors.length) {
    res.status(400).json({ error: errors[0] })
    return
  }

  const store = readStore()
  const id = String(req.body.id || randomId('product')).trim()

  if (store.products[id]) {
    writeStore(store)
    res.status(409).json({ error: '商品已存在' })
    return
  }

  const time = now()
  const product = {
    id,
    name: String(req.body.name).trim(),
    category: String(req.body.category).trim(),
    price: Number(req.body.price),
    unit: String(req.body.unit || '件').trim(),
    description: String(req.body.description || '').trim(),
    stock: Number(req.body.stock),
    status: normalizeProductStatus(String(req.body.status || 'online')),
    badge: String(req.body.badge || '').trim(),
    delivery_type: normalizeDeliveryType(String(req.body.delivery_type || 'content')),
    delivery_content: String(req.body.delivery_content || '').trim(),
    card_keys: parseCardKeys(req.body.card_keys),
    created_at: time,
    updated_at: time
  }

  store.products[id] = product
  store.categories = categoryList(store)
  writeStore(store)

  res.json({ product })
})

app.post('/mall-api/products/update', (req, res) => {
  const id = String(req.body.id || '').trim()

  if (!id) {
    res.status(400).json({ error: '商品 id 不能为空' })
    return
  }

  const errors = assertProductInput(req.body, true)

  if (errors.length) {
    res.status(400).json({ error: errors[0] })
    return
  }

  const store = readStore()
  const product = store.products[id]

  if (!product) {
    writeStore(store)
    res.status(404).json({ error: '商品不存在' })
    return
  }

  const patch = {}
  const writableFields = ['name', 'category', 'unit', 'description', 'status', 'badge', 'delivery_content']

  for (const field of writableFields) {
    if (req.body[field] !== undefined) {
      patch[field] = String(req.body[field]).trim()
    }
  }

  if (req.body.status !== undefined) {
    patch.status = normalizeProductStatus(String(req.body.status))
  }

  if (req.body.delivery_type !== undefined) {
    patch.delivery_type = normalizeDeliveryType(String(req.body.delivery_type))
  }

  if (req.body.card_keys !== undefined) {
    patch.card_keys = parseCardKeys(req.body.card_keys)
  }

  if (req.body.price !== undefined) {
    patch.price = Number(req.body.price)
  }

  if (req.body.stock !== undefined) {
    patch.stock = Number(req.body.stock)
  }

  Object.assign(product, patch, {
    updated_at: now()
  })
  store.categories = categoryList(store)
  writeStore(store)

  res.json({ product })
})

app.post('/mall-api/products/delete', (req, res) => {
  const ids = Array.isArray(req.body.ids)
    ? req.body.ids.map((id) => String(id).trim()).filter(Boolean)
    : [String(req.body.id || '').trim()].filter(Boolean)

  if (!ids.length) {
    res.status(400).json({ error: 'product ids are required' })
    return
  }

  const store = readStore()
  const deleted = []

  for (const id of ids) {
    if (store.products[id]) {
      delete store.products[id]
      deleted.push(id)
    }
  }

  writeStore(store)

  res.json({ deleted })
})

app.post('/mall-api/products/offline', (req, res) => {
  const ids = Array.isArray(req.body.ids)
    ? req.body.ids.map((id) => String(id).trim()).filter(Boolean)
    : [String(req.body.id || '').trim()].filter(Boolean)

  if (!ids.length) {
    res.status(400).json({ error: 'product ids are required' })
    return
  }

  const store = readStore()
  const updated = []

  for (const id of ids) {
    const product = store.products[id]
    if (product) {
      product.status = 'offline'
      product.updated_at = now()
      updated.push(id)
    }
  }

  writeStore(store)

  res.json({ updated })
})

app.post('/mall-api/orders', (req, res) => {
  const status = String(req.body.status || '全部')
  const store = readStore()
  const orders = orderList(store)
    .filter((order) => status === '全部' || order.status === status)
  writeStore(store)

  res.json({ orders })
})

app.post('/mall-api/orders/create', (req, res) => {
  const productId = String(req.body.product_id || '').trim()
  const quantity = toPositiveInteger(req.body.quantity)
  const store = readStore()
  const owner = currentOrderOwner(store, req, res)
  const product = store.products[productId]

  if (!product) {
    writeStore(store)
    res.status(404).json({ error: '商品不存在' })
    return
  }

  if (!isProductOnline(product)) {
    writeStore(store)
    res.status(400).json({ error: '商品未上架' })
    return
  }

  if (product.stock < quantity) {
    writeStore(store)
    res.status(400).json({ error: '库存不足' })
    return
  }

  const time = now()
  const orderId = randomId('ord')
  const order = {
    id: orderId,
    user: owner,
    product_id: product.id,
    product: product.name,
    quantity,
    amount: product.price * quantity,
    status: 'pending',
    created_at: time,
    updated_at: time,
    paid_at: null,
    delivery_type: null,
    delivery_status: 'pending',
    delivery_content: '',
    delivery_error: '',
    delivered_at: null
  }

  product.stock -= quantity
  product.updated_at = time
  store.orders[orderId] = order
  writeStore(store)

  res.json({ order })
})

app.post('/mall-api/orders/update-status', (req, res) => {
  const id = String(req.body.id || '').trim()
  const status = String(req.body.status || '').trim()
  const allowedStatuses = ['待支付', '已支付', '已取消', '已过期']

  if (!id || !allowedStatuses.includes(status)) {
    res.status(400).json({ error: '订单 id 或状态不合法' })
    return
  }

  const store = readStore()
  const order = store.orders[id]

  if (!order) {
    writeStore(store)
    res.status(404).json({ error: '订单不存在' })
    return
  }

  order.status = status
  order.updated_at = now()

  if (status === '已支付') {
    order.paid_at = now()
  }

  writeStore(store)

  res.json({ order })
})

app.post('/mall-api/orders/user', (req, res) => {
  const store = readStore()
  const username = currentOrderOwner(store, req, res)

  if (!username) {
    writeStore(store)
    res.json({ orders: [] })
    return
  }

  const orders = orderList(store).filter((order) => order.user === username)
  writeStore(store)

  res.json({ orders })
})

app.post('/mall-api/orders/confirm', (req, res) => {
  const id = String(req.body.id || '').trim()

  if (!id) {
    res.status(400).json({ error: 'order id is required' })
    return
  }

  const store = readStore()
  const order = store.orders[id]

  if (!order) {
    writeStore(store)
    res.status(404).json({ error: 'order not found' })
    return
  }

  const time = now()
  order.status = 'paid'
  order.updated_at = time
  order.paid_at ||= time
  deliverOrder(store, order)
  writeStore(store)

  res.json({ order })
})

app.post('/biz-api/start-auth', (req, res) => {
  const returnUrl = String(req.body.return_url || 'http://localhost/shop/')
  const redirectUri = callback(req)
  const store = readStore()
  pruneExpired(store)
  const status = createStatus(store, returnUrl, redirectUri)
  writeStore(store)
  res.cookie(statusCookieName, status, statusCookieOptions())

  res.json({
    action: authEntry(req),
    fields: {
      redirect_uri: redirectUri,
      status
    }
  })
})

app.post('/biz-api/status/verify', (req, res) => {
  const status = String(req.body.status || '')
  const redirectUri = String(req.body.redirect_uri || '')
  const store = readStore()
  pruneExpired(store)
  const record = validStatusRecord(store, status, redirectUri)
  writeStore(store)

  res.json({
    ok: Boolean(record)
  })
})

app.post('/biz-api/callback', async (req, res) => {
  const code = String(req.body.code || '')
  const status = String(req.body.status || '')
  const cookieStatus = req.cookies[statusCookieName]
  const store = readStore()
  pruneExpired(store)
  const statusRecord = validStatusRecord(store, status, callback(req))

  if (!status || !cookieStatus || cookieStatus !== status) {
    writeStore(store)
    res.clearCookie(statusCookieName, { path: '/' })
    res.status(400).send('status does not match browser session')
    return
  }

  if (!statusRecord) {
    writeStore(store)
    res.clearCookie(statusCookieName, { path: '/' })
    res.status(400).send('status is invalid')
    return
  }

  statusRecord.used = true

  try {
    const tokenResponse = await fetch(authToken(req), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        code,
        redirect_uri: statusRecord.redirect_uri
      })
    })

    if (!tokenResponse.ok) {
      writeStore(store)
      res.clearCookie(statusCookieName, { path: '/' })
      res.status(400).send('code validation failed')
      return
    }

    const tokenData = await tokenResponse.json()
    const sessionId = createSession(store, tokenData.username)
    const returnUrl = statusRecord.return_url
    delete store.statuses[status]
    writeStore(store)
    res.cookie('biz_session', sessionId, sessionCookieOptions())
    res.clearCookie(statusCookieName, { path: '/' })
    res.redirect(303, returnUrl)
  } catch {
    writeStore(store)
    res.clearCookie(statusCookieName, { path: '/' })
    res.status(500).send('auth service unavailable')
  }
})

app.listen(port, () => {
  console.log(`Business server listening on http://localhost:${port}`)
})

