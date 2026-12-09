import { HttpError, fail, checkOrigin, authenticated, readJSON, challenge, verifyLogin, logout, sessionCookie, verifyAdmin, cleanText, row, rows, run, safeJSON, now, networkLimit } from './security.mjs'
import { config, snapshot, createAsset, updateAsset, createTask, applyToTask, reviewApplication } from './catalog.mjs'
import { upload, downloadFile, deleteDraft, storeEncryptedFile } from './storage.mjs'
import { prepareOperation, broadcastOperation, reconcile } from './operations.mjs'
import { validSolanaAddress } from './chain.mjs'
import { useNetwork } from './network.mjs'
import { startEmailLogin, verifyEmailLogin } from './emailauth.mjs'

export async function handleRequest(request, env, execution = {}) {
  const path = new URL(request.url).pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean)
  try {
    try { useNetwork(env) } catch { fail(503, 'This deployment is not configured for a supported Solana network.') }
    if (!env.DB) fail(503, 'The shared database is not configured.')
    checkOrigin(request)
    let result, cookie
    if (request.method === 'GET' && path[0] === 'health') {
      await row(env.DB, 'SELECT 1 AS ok')
      result = { ok: true, ...config(env) }
    } else if (request.method === 'GET' && path[0] === 'state') {
      result = await snapshot(env, await authenticated(request, env, false))
    } else if (path[0] === 'auth' && request.method === 'POST') {
      if (path[1] === 'challenge') result = await challenge(request, env, await readJSON(request))
      else if (path[1] === 'verify') { const login = await verifyLogin(request, env, await readJSON(request)); result = login.body; cookie = login.cookie }
      else if (path[1] === 'email' && path[2] === 'start') result = await startEmailLogin(request, env, await readJSON(request))
      else if (path[1] === 'email' && path[2] === 'verify') { const login = await verifyEmailLogin(request, env, await readJSON(request)); result = login.body; cookie = login.cookie }
      else if (path[1] === 'logout') { await logout(request, env); result = { signedOut: true }; cookie = sessionCookie(request, '', 0) }
      else fail(404, 'Route not found.')
    } else if (path[0] === 'admin') {
      await verifyAdmin(request, env)
      result = await adminRoute(request, env, path.slice(1))
    } else {
      const user = await authenticated(request, env)
      if (request.method !== 'GET') await networkLimit(request, env, 'write', 500)
      if (path[0] === 'files') {
        if (request.method === 'POST' && !path[1]) result = await upload(request, env, user)
        else if (request.method === 'GET' && path[1]) return secureResponse(await downloadFile(env, user, path[1]))
        else if (request.method === 'DELETE' && path[1]) result = await deleteDraft(env, user, path[1])
        else fail(405, 'Method not allowed.')
      } else if (path[0] === 'assets' && request.method === 'POST' && !path[1]) result = await createAsset(env, user, await readJSON(request))
      else if (path[0] === 'assets' && request.method === 'PATCH' && path[1]) result = await updateAsset(env, user, path[1], await readJSON(request))
      else if (path[0] === 'tasks') {
        if (request.method === 'POST' && !path[1]) result = await createTask(env, user, await readJSON(request))
        else if (request.method === 'POST' && path[1] && path[2] === 'applications') result = await applyToTask(env, user, path[1], await readJSON(request))
        else if (request.method === 'POST' && path[1] && path[2] === 'close-empty') {
          const task = await row(env.DB, 'SELECT * FROM tasks WHERE id=? AND owner=?', path[1], user.address)
          if (!task || task.remaining_units || task.pending_op) fail(409, 'This task still has a budget or pending payment.')
          if (await row(env.DB, "SELECT id FROM applications WHERE task_id=? AND status IN ('Submitted','Changes requested')", task.id)) fail(409, 'Finish pending reviews before closing this task.')
          await run(env.DB, "UPDATE tasks SET status='closed' WHERE id=? AND remaining_units=0 AND pending_op IS NULL", task.id)
          result = { closed: true }
        } else fail(404, 'Task route not found.')
      } else if (path[0] === 'applications' && path[1] && request.method === 'POST') result = await reviewApplication(env, user, path[1], await readJSON(request))
      else if (path[0] === 'operations') {
        if (request.method === 'POST' && !path[1]) {
          const body = await readJSON(request)
          if (body.kind === 'faucet') await networkLimit(request, env, 'faucet', 25, 86400_000)
          result = await prepareOperation(env, user, body.kind, body, request.headers.get('idempotency-key'))
        } else if (request.method === 'POST' && path[1] && path[2] === 'submit') result = await broadcastOperation(env, user, path[1], (await readJSON(request)).wire)
        else if (request.method === 'GET' && path[1]) {
          const op = await row(env.DB, 'SELECT * FROM operations WHERE id=? AND actor=?', path[1], user.address)
          if (!op) fail(404, 'Payment not found.')
          result = await reconcile(env, op)
        } else fail(404, 'Payment route not found.')
      } else if (path[0] === 'notifications' && path[1] === 'read' && request.method === 'POST') {
        const profile = safeJSON(user.profile)
        profile.notificationsReadAt = now()
        await run(env.DB, 'UPDATE users SET profile=? WHERE address=?', JSON.stringify(profile), user.address)
        result = { read: true }
      } else if (path[0] === 'profile' && request.method === 'PATCH') {
        const body = await readJSON(request), profile = safeJSON(user.profile)
        profile.name = cleanText(body.name ?? profile.name, 'Display name', 1, 60)
        profile.organization = cleanText(body.organization ?? profile.organization ?? '', 'Organization', 0, 120)
        profile.bio = cleanText(body.bio ?? profile.bio ?? '', 'Bio', 0, 1000)
        profile.interests = Array.isArray(body.interests) ? body.interests.filter(v => typeof v === 'string').map(v => v.slice(0, 60)).slice(0, 12) : profile.interests || []
        await run(env.DB, 'UPDATE users SET profile=? WHERE address=?', JSON.stringify(profile), user.address)
        result = profile
      } else fail(404, 'API route not found.')
    }
    return secureResponse(new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json; charset=utf-8', ...(cookie ? { 'Set-Cookie': cookie } : {}) } }))
  } catch (error) {
    const status = error instanceof HttpError ? error.status : error.code === 'invalid_amount' ? 400 : 500
    // Never return provider credentials, wallet keys, SQL text or stack traces.
    if (status === 500) console.error('Experloom API error:', error.name, String(error.message).slice(0, 180))
    const message = error instanceof HttpError || error.code === 'invalid_amount' ? error.message : 'The service could not finish this request. Please retry; pending payments can be resumed safely.'
    return secureResponse(new Response(JSON.stringify({ error: message, code: error.code || 'service_error' }), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } }))
  }
}
function secureResponse(response) {
  response.headers.set('Cache-Control', 'no-store')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('X-Frame-Options', 'DENY')
  return response
}
async function adminRoute(request, env, path) {
  if (request.method === 'POST' && path[0] === 'seed-user') {
    const body = await readJSON(request)
    if (!validSolanaAddress(body.address)) fail(400, 'Invalid sample wallet.')
    await run(env.DB, 'INSERT INTO users(address,profile,kind,created_at) VALUES(?,?,?,?) ON CONFLICT(address) DO NOTHING', body.address, JSON.stringify({ name: cleanText(body.name, 'Name', 1, 60), organization: String(body.organization || '').slice(0, 120), bio: 'Fictional sample account for the Solana devnet demonstration.', interests: [] }), 'sample', now())
    return { created: true }
  }
  if (request.method === 'POST' && path[0] === 'seed-file') {
    const address = request.headers.get('x-sample-owner'), user = await row(env.DB, 'SELECT * FROM users WHERE address=? AND kind=?', address || '', 'sample')
    if (!user) fail(404, 'Sample account not found.')
    return upload(request, env, user)
  }
  if (request.method === 'POST' && path[0] === 'seed-asset') {
    const body = await readJSON(request), user = await row(env.DB, 'SELECT * FROM users WHERE address=? AND kind=?', body.owner || '', 'sample')
    if (!user) fail(404, 'Sample account not found.')
    return createAsset(env, user, { ...body.asset, synthetic: true })
  }
  if (request.method === 'POST' && path[0] === 'seed-task') {
    const body = await readJSON(request), user = await row(env.DB, 'SELECT * FROM users WHERE address=? AND kind=?', body.owner || '', 'sample')
    if (!user) fail(404, 'Sample account not found.')
    return createTask(env, user, { ...body.task, synthetic: true })
  }
  fail(404, 'Administrator route not found.')
}
