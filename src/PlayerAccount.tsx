import {useState} from 'react'
import type {FormEvent} from 'react'
import BusyGame from './BusyGame'
import './player-account.css'

type Player = {name:string}
type Mode = 'login' | 'register'

async function playerApi(path:string, body:object):Promise<{player:Player | null}> {
  const response = await fetch('/api/live/player/'+path,{method:'POST',
    headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw Error(data?.error || '账号服务暂时不可用，请稍后再试。')
  return data
}

export default function PlayerAccount() {
  const [player, setPlayer] = useState<Player|null>(null)
  const [mode, setMode] = useState<Mode>('login')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return
    const form = new FormData(event.currentTarget)
    const username = String(form.get('username') || '')
    const password = String(form.get('password') || '')
    if (mode === 'register' && password !== form.get('confirm')) {
      setMessage('两次输入的密码不一致。')
      return
    }
    setPending(true)
    setMessage('')
    try {
      const data = await playerApi(mode,{username,password})
      if (!data.player) throw Error('未能登录，请重试。')
      setPlayer(data.player)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '提交失败，请重试。')
    } finally {
      setPending(false)
    }
  }

  function returnToLogin(notice = '') {
    setPlayer(null)
    setMode('login')
    setMessage(notice)
  }

  async function signOut() {
    setPending(true)
    setMessage('')
    try {
      await playerApi('logout',{})
      returnToLogin()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '退出失败，请重试。')
    } finally {
      setPending(false)
    }
  }

  if (player) {
    return <BusyGame onSessionExpired={() => returnToLogin('登录已失效，请重新登录。')} accountControl={
      <div className="player-account-status">
        <span title={player.name}>{player.name}</span>
        <button type="button" disabled={pending} onClick={() => void signOut()}>退出账号</button>
        {message && <p role="alert">{message}</p>}
      </div>
    }/>
  }

  return <main className="player-signin">
    <section className="player-account-card" aria-labelledby="account-title">
      <header>
        <p className="account-game-name">假装很忙</p>
        <h1 id="account-title">{mode === 'login' ? '登录玩家账号' : '注册玩家账号'}</h1>
        <p>登录后开始游戏。管理员可通过你的用户名找到对局。</p>
      </header>
      <form className="player-account-form" onSubmit={submit}>
        <label>用户名<input name="username" required minLength={2} maxLength={24} autoComplete="username" autoCapitalize="none" autoFocus/></label>
        <label>密码<input key={mode} name="password" type="password" required minLength={8} maxLength={72} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/></label>
        {mode === 'register' && <>
          <label>确认密码<input name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72}/></label>
          <p>用户名可用 2–24 个汉字、字母、数字、下划线或短横线。密码至少 8 个字符。</p>
        </>}
        {message && <p className="account-error" role="alert">{message}</p>}
        <button type="submit" className="account-primary" disabled={pending}>{pending ? '处理中…' : mode === 'login' ? '登录并进入游戏' : '注册并进入游戏'}</button>
        <button type="button" className="account-alternate" disabled={pending} onClick={() => {
          setMode(mode === 'login' ? 'register' : 'login')
          setMessage('')
        }}>{mode === 'login' ? '没有账号？注册一个' : '已有账号？返回登录'}</button>
      </form>
    </section>
  </main>
}

