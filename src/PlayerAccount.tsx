import {useEffect, useRef, useState} from 'react'
import type {FormEvent} from 'react'
import './player-account.css'

type Player = {name:string}
type Mode = 'login' | 'register'

async function playerApi(path:string, body?:object):Promise<{player:Player | null}> {
  const response = await fetch('/api/live/player/'+path,body ? {method:'POST',
    headers:{'content-type':'application/json'}, body:JSON.stringify(body)} : {})
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) throw Error(data?.error || '账号服务暂时不可用，请稍后再试。')
  return data
}

export default function PlayerAccount() {
  const dialog = useRef<HTMLDialogElement>(null)
  const [player, setPlayer] = useState<Player|null>(null)
  const [mode, setMode] = useState<Mode>('login')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let active = true
    if (typeof window.fetch === 'function') {
      void playerApi('me').then(data => { if (active) setPlayer(data.player) }).catch(() => {})
    }
    return () => { active = false }
  },[])

  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formElement = event.currentTarget
    const form = new FormData(formElement)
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
      setPlayer(data.player)
      formElement.reset()
      dialog.current?.close()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '提交失败，请重试。')
    } finally {
      setPending(false)
    }
  }

  async function signOut() {
    setPending(true)
    setMessage('')
    try {
      await playerApi('logout',{})
      setPlayer(null)
      dialog.current?.close()
    } catch (error) {
      setMessage(error instanceof Error ? error.message : '退出失败，请重试。')
    } finally {
      setPending(false)
    }
  }

  return <>
    <button type="button" className="player-account-trigger" aria-haspopup="dialog" onClick={() => {
      setMode('login')
      setMessage('')
      dialog.current?.showModal()
    }}>{player ? player.name + ' · 我的账号' : '玩家登录 / 注册'}</button>
    <dialog ref={dialog} className="player-account-dialog" aria-labelledby="account-title">
      <header><h2 id="account-title">{player ? '我的账号' : mode === 'login' ? '玩家登录' : '注册玩家账号'}</h2>
        <button type="button" aria-label="关闭" onClick={() => dialog.current?.close()}>✕</button>
      </header>
      {player ? <div className="player-account-form">
        <p>已登录为 <strong>{player.name}</strong></p>
        <button type="button" disabled={pending} className="account-primary" onClick={signOut}>退出玩家账号</button>
      </div> : <form className="player-account-form" onSubmit={submit}>
        <label>用户名<input name="username" required minLength={2} maxLength={24} autoComplete="username" autoCapitalize="none"/></label>
        <label>密码<input key={mode} name="password" type="password" required minLength={8} maxLength={72} autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/></label>
        {mode === 'register' && <>
          <label>确认密码<input name="confirm" type="password" autoComplete="new-password" required minLength={8} maxLength={72}/></label>
          <p>用户名可用 2–24 个汉字、字母、数字、下划线或短横线。密码至少 8 个字符。</p>
        </>}
        <p>登录后，管理员可通过你的用户名找到对局。</p>
        <button type="submit" className="account-primary" disabled={pending}>{pending ? '处理中…' : mode === 'login' ? '登录' : '注册并登录'}</button>
        <button type="button" className="account-alternate" disabled={pending} onClick={() => {
          setMode(mode === 'login' ? 'register' : 'login')
          setMessage('')
        }}>{mode === 'login' ? '没有账号？注册一个' : '已有账号？返回登录'}</button>
      </form>}
      {message && <p className="account-error" role="alert">{message}</p>}
    </dialog>
  </>
}

