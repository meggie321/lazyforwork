const api = '/api/live/'
const sessionCookie = '__Host-lazy-spectator'
const lifetime = 8 * 60 * 60
const retention = 60 * 60 * 1000
const encoder = new TextEncoder()
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/
const gameItems = ['noodles','spicy','chips','phone','fish','glasses','tea','cola','coffee']
const encoderHex = bytes => Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2,'0')).join('')
const json = (payload, status = 200, headers = {}) => Response.json(payload, {status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff',...headers}})

function equal(a,b) {
  if (typeof a !== 'string' || a.length !== b.length) return false
  let different = 0
  for (let i=0;i<a.length;i++) different |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return different === 0
}

async function sign(value, secret) {
  const key = await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  return encoderHex(await crypto.subtle.sign('HMAC',key,encoder.encode(value)))
}

async function adminSignedIn(request, env) {
  const cookie = request.headers.get('cookie')?.split(/;\s*/).find(part=>part.startsWith(sessionCookie+'='))?.slice(sessionCookie.length+1)
  const match = cookie?.match(/^(\d{10})\.([a-f0-9]{64})$/)
  if (!match || Number(match[1]) <= Date.now()/1000) return false
  return equal(match[2],await sign(match[1],env.SPECTATOR_KEY))
}

async function readBody(request) {
  if (!request.headers.get('content-type')?.startsWith('application/json') || !request.body) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let size = 0, text = ''
  for (;;) {
    const {done,value} = await reader.read()
    if (done) break
    size += value.length
    if (size > 12000) {
      await reader.cancel()
      return null
    }
    text += decoder.decode(value,{stream:true})
  }
  try { return JSON.parse(text + decoder.decode()) } catch { return null }
}

const integer = (n,min,max) => Number.isInteger(n) && n>=min && n<=max
function readSnapshot(body) {
  if (!body || !uuid.test(body.id) || !integer(body.seq,1,1000000)) return null
  const s = body.state
  if (!s || !integer(s.mode,0,2) || !integer(s.time,0,300) || !integer(s.caught,0,3) || !integer(s.phase,0,4)
      || !integer(s.hunger,0,10) || !integer(s.thirst,0,10) || !Number.isFinite(s.score) || s.score<0 || s.score>1000000000
      || !Number.isFinite(s.trust) || s.trust<0 || s.trust>100 || !integer(s.side,0,1)
      || !Number.isFinite(s.elapsed) || s.elapsed<0 || s.elapsed>300
      || !Array.isArray(s.stored) || s.stored.length>9 || !s.stored.every(item=>gameItems.includes(item))
      || !Array.isArray(body.events) || body.events.length>40) return null
  const events = []
  for (const e of body.events) {
    if (!e || !integer(e.id,1,1000000) || typeof e.label!=='string' || e.label.length>48
        || !Number.isFinite(e.at) || e.at<0 || e.at>300) return null
    events.push({id:e.id,label:e.label,at:e.at})
  }
  let pointer = null
  if (s.pointer && integer(s.pointer.x,0,100) && integer(s.pointer.y,0,100) && integer(s.pointer.id,1,1000000)) {
    pointer = {x:s.pointer.x,y:s.pointer.y,id:s.pointer.id}
  }
  return {
    id:body.id,seq:body.seq,events,
    state:{mode:s.mode,time:s.time,elapsed:s.elapsed,score:s.score,trust:s.trust,caught:s.caught,phase:s.phase,
      side:s.side,hunger:s.hunger,thirst:s.thirst,stored:s.stored,work:s.work===true,glasses:s.glasses===true,
      paused:s.paused===true,ended:s.ended===true,pointer}
  }
}

async function routes(request, env, context) {
  const url = new URL(request.url)
  if (!url.pathname.startsWith(api)) return env.ASSETS.fetch(request)
  if (!env.LIVE_DB || !env.SPECTATOR_KEY || !env.SPECTATOR_PASSWORD) return json({error:'实时观战服务尚未配置'},503)
  const path = url.pathname.slice(api.length)
  if (request.method === 'POST' && request.headers.get('origin') !== url.origin) return json({error:'请求来源无效'},403)
  if (path === 'session' && request.method === 'POST') {
    const body = await readBody(request)
    if (!equal(body?.password,env.SPECTATOR_PASSWORD)) return json({error:'管理员访问码不正确'},401)
    const expires = String(Math.floor(Date.now()/1000)+lifetime)
    const value = expires+'.'+await sign(expires,env.SPECTATOR_KEY)
    return json({ok:true},200,{'set-cookie':sessionCookie+'='+value+'; Path=/; Max-Age='+lifetime+'; Secure; HttpOnly; SameSite=Strict'})
  }
  if (path === 'signout' && request.method === 'POST') {
    return json({ok:true},200,{'set-cookie':sessionCookie+'=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Strict'})
  }
  if (path === 'update' && request.method === 'POST') {
    const entry = readSnapshot(await readBody(request))
    if (!entry) return json({error:'无效对局状态'},400)
    const now = Date.now()
    await env.LIVE_DB.prepare(
      'INSERT INTO games (id,seq,mode,updated,ended,snapshot,events) VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET seq=excluded.seq,updated=excluded.updated,ended=excluded.ended,snapshot=excluded.snapshot,events=excluded.events WHERE excluded.seq>games.seq AND games.ended=0'
    ).bind(entry.id,entry.seq,entry.state.mode,now,+entry.state.ended,JSON.stringify(entry.state),JSON.stringify(entry.events)).run()
    if (Math.random()<.02) context.waitUntil(env.LIVE_DB.prepare('DELETE FROM games WHERE updated<?').bind(now-retention).run())
    return new Response(null,{status:204})
  }
  if (request.method !== 'GET') return json({error:'未找到'},404)
  if (!await adminSignedIn(request,env)) return json({error:'请先登录管理员面板'},401)
  const now = Date.now()
  if (path === 'games') {
    const {results}=await env.LIVE_DB.prepare('SELECT id,mode,updated,ended,snapshot FROM games WHERE updated>? ORDER BY updated DESC LIMIT 150').bind(now-retention).all()
    return json(results.map(({id,mode,updated,ended,snapshot}) => {
      const {score,time,paused} = JSON.parse(snapshot)
      return {id,mode,updated,ended,score,time,paused,online:!ended&&now-updated<12000}
    }))
  }
  if (path.startsWith('games/')) {
    const id=path.slice(6)
    if (!uuid.test(id)) return json({error:'对局不存在'},404)
    const row=await env.LIVE_DB.prepare('SELECT updated,ended,snapshot,events FROM games WHERE id=? AND updated>?').bind(id,now-retention).first()
    if (!row) return json({error:'对局已过期'},404)
    return json({state:JSON.parse(row.snapshot),events:JSON.parse(row.events),updated:row.updated,online:!row.ended&&now-row.updated<12000})
  }
  return json({error:'未找到'},404)
}

export default {
  async fetch(request,env,context) {
    try { return await routes(request,env,context) }
    catch { return json({error:'观战服务暂时不可用'},503) }
  }
}

