import {useEffect, useRef} from 'react'
import type {PointerEvent} from 'react'

type Snapshot = {
  mode:number; time:number; elapsed:number; score:number; trust:number; caught:number
  phase:number; side:number; hunger:number; thirst:number; stored:string[]
  work:boolean; glasses:boolean; paused:boolean; ended:boolean
}
type Marker = {x:number; y:number; id:number}
type Action = {id:number; at:number; label:string}
type Round = {
  id:string; seq:number; eventId:number; marker:Marker | null; events:Action[]
}

export default function useLiveRound(started:boolean, snapshot:Snapshot, onSessionExpired?:()=>void) {
  const round = useRef<Round>()
  const current = useRef(snapshot)
  current.current = snapshot

  function send(finished = false) {
    const session = round.current
    if (!session) return
    const state = {...current.current, pointer:session.marker, ended:finished || current.current.ended}
    const payload = JSON.stringify({id:session.id,seq:++session.seq,state,events:session.events})
    void window.fetch('/api/live/update',{method:'POST',headers:{'content-type':'application/json'},
      body:payload,keepalive:finished || state.ended
    }).then(response => {
      if (response.status === 401 && round.current === session) onSessionExpired?.()
    }).catch(() => {})
  }

  useEffect(() => {
    if (!started || typeof window.fetch !== 'function' || typeof window.crypto.randomUUID !== 'function') return
    round.current = {id:window.crypto.randomUUID(),seq:0,eventId:1,marker:null,events:[{id:1,at:0,label:'打卡开工'}]}
    send()
    const timer = window.setInterval(() => {
      if (!current.current.ended) send()
    },2000)
    const leave = (event:PageTransitionEvent) => { if (!event.persisted) send(true) }
    window.addEventListener('pagehide',leave)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pagehide',leave)
      round.current = undefined
    }
  },[started])

  useEffect(() => {
    if (!started || !snapshot.ended || !round.current) return
    record('对局结束')
    send(true)
  },[started,snapshot.ended])

  function record(label:string) {
    const session = round.current
    if (!session) return
    session.events = [...session.events.slice(-39),{id:++session.eventId,at:current.current.elapsed,label}]
  }

  function markPointer(event:PointerEvent<HTMLDivElement>) {
    const session = round.current
    if (!session || event.button !== 0 || current.current.ended) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    const percentage = (n:number) => Math.round(Math.max(0,Math.min(1,n))*100)
    session.marker = {x:percentage((event.clientX-rect.left)/rect.width),
      y:percentage((event.clientY-rect.top)/rect.height),id:(session.marker?.id ?? 0)+1}
  }

  return {record,markPointer}
}

