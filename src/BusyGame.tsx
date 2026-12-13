import { useEffect, useRef, useState } from 'react'
import { Archive, Droplet, Glasses, Volume2, VolumeX, Flame, Zap, Code2, Mail, Pause, RotateCcw, Play, Coffee, ShieldAlert, Keyboard, Sparkles } from 'lucide-react'
import RulesPaper from './RulesPaper'
import type { ReactNode } from 'react'
import SnackButton from './SnackButton'
import useLiveRound from './useLiveRound'
import './busy.css'
const arcadePointsPerSecond = 1
const sipPoints = 0.05
const tickMs = 100
const shiftSeconds = 300
const clipPaths = { woodfish: '/audio/woodfish.wav', heartbeat: '/audio/boss-heartbeat.wav' } as const
type ClipName = keyof typeof clipPaths
const fullNeed = 10
const thirstTick = 5_000 / tickMs
const hungerTick = 10_000 / tickMs

function NeedMeter({ type, value }: { type: 'thirst' | 'hunger'; value: number }) {
  const label = type === 'thirst' ? '口渴值' : '饥饿值'
  return <div className={`need-meter ${type}`} role="meter" aria-label={label}
    aria-valuemin={0} aria-valuemax={fullNeed} aria-valuenow={value}>
    <span>{label}</span>
    <div className="need-icons" aria-hidden="true">
      {Array.from({length: fullNeed}, (_, i) =>
        type === 'thirst'
          ? <Droplet key={i} size={17} className={i < value ? 'filled' : ''}/>
          : <img key={i} className={i < value ? 'filled' : ''} src="/sprites/hunger-drumstick.png" width={17} height={17} alt=""/>
      )}
    </div>
  </div>
}
const formatScore = (score: number) => Number(score.toFixed(2)).toString()
const deskItems = [
  {id:'noodles', name:'热气牛肉面', points:5, violation:true},
  {id:'spicy', name:'红油辣条', points:5, violation:true},
  {id:'chips', name:'脆脆薯片', points:5, violation:true},
  {id:'phone', name:'摸鱼手机', points:8, violation:true},
  {id:'fish', name:'敲击木鱼', points:10, violation:false},
  {id:'glasses', name:'大眼墨镜', points:0, violation:false},
  {id:'tea', name:'波霸奶茶', points:sipPoints, violation:true},
  {id:'cola', name:'冰镇可乐', points:sipPoints, violation:true},
  {id:'coffee', name:'提神咖啡', points:sipPoints, violation:true},
] as const
type DeskItem = (typeof deskItems)[number]
type ItemId = DeskItem['id']
type State={time:number;elapsedTicks:number;thirst:number;hunger:number;score:number;caught:number;work:boolean;stored:ItemId[];glasses:boolean;phase:number;next:number;side:number;toast:string;toastTime:number;wins:number;failed:boolean;ended:boolean;trust:number;usedGlasses:boolean;clutch:boolean}
const initial=():State=>({time:shiftSeconds,elapsedTicks:0,thirst:fullNeed,hunger:fullNeed,score:0,caught:0,work:false,stored:[],glasses:false,phase:0,next:7,side:0,toast:'',toastTime:0,wins:0,failed:false,ended:false,trust:100,usedGlasses:false,clutch:false})
function adjustTrust(value: number, change: number) {
  return Math.max(0, Math.min(100, Math.round((value + change) * 100) / 100))
}
const inspectionMinimum = 50
function tooLow(value: number) {
  return value < inspectionMinimum
}
function inspectionProblem(state: State) {
  const exposed = deskItems.some(item => item.violation && !state.stored.includes(item.id))
  if (tooLow(state.trust)) return `信任度低于 ${inspectionMinimum}%`
  if (exposed) return '桌面还有零食、饮料或手机'
  if (!state.work && !state.glasses) return '屏幕还在摸鱼'
  return ''

}
const modes=[{name:'轻松实习',multiplier:1,pace:1.35,decay:0.5,hunger:false,thirst:false,description:'巡查间隔长，无需管理饥饿和口渴。',note:'推荐新手体验',icon:Coffee},{name:'常态打工',multiplier:1.5,pace:1,decay:1,hunger:true,thirst:false,description:'标准巡查频率，只需留意饥饿值。',note:'经典挑战标准',icon:Flame},{name:'魔鬼周五',multiplier:2,pace:.65,decay:1,hunger:true,thirst:true,description:'巡查最快，同时留意饥饿和口渴。',note:'极限手速挑战',icon:ShieldAlert}]
const rows=['企业云服务基础设施迭代','自动化客户运营与转化链路','数据合规与安全漏洞阻断系统','跨部门协作效率提升攻坚工程','AI 工程化产研效能平台研发','海外本地化支付与清算接入','核心用户增长与体验优化']
export default function BusyGame({accountControl,onSessionExpired}: {accountControl?:ReactNode;onSessionExpired?:()=>void}){
 const [started,setStarted]=useState(false),[mode,setMode]=useState(1);const config=modes[mode];
 const [g,setG]=useState(initial),[mute,setMute]=useState(false),[paused,setPaused]=useState(false),[scale,setScale]=useState(1);const host=useRef<HTMLDivElement>(null),audio=useRef<AudioContext|null>(null),audioFlags=useRef({mute:false,started:false,paused:false,danger:false,phase:0,progress:0,side:0});
 const buffers = useRef<Partial<Record<ClipName, Promise<AudioBuffer>>>>({})
 const stopWoodfish = useRef<() => void>(() => {})
 const live = useLiveRound(started, {
   mode,time:Math.ceil(g.time),elapsed:shiftSeconds-g.time,score:Number(g.score.toFixed(2)),
   trust:g.trust,caught:g.caught,phase:g.phase,side:g.side,hunger:g.hunger,thirst:g.thirst,
   stored:g.stored,work:g.work,glasses:g.glasses,paused,ended:g.ended,
 },onSessionExpired)
 const togglePause = () => {
   if (g.ended) return
   live.record(paused ? '继续游戏' : '暂停游戏')
   setPaused(p => !p)
 }
 const [qte,setQte]=useState<{text:string;remaining:number}|null>(null),[qteWait,setQteWait]=useState(24),[qteWins,setQteWins]=useState(0),[actionFx,setActionFx]=useState('');

 useEffect(()=>{const resize=()=>{if(host.current)setScale(host.current.clientWidth/1426)};resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize)},[])
 const beep=(frequency:number,duration=.15,volume=.04)=>{if(audioFlags.current.mute)return;try{const a=audio.current||(audio.current=new AudioContext());void a.resume();const osc=a.createOscillator(),gain=a.createGain();osc.connect(gain);gain.connect(a.destination);osc.frequency.value=frequency;gain.gain.setValueAtTime(volume,a.currentTime);gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+duration);osc.start();osc.stop(a.currentTime+duration)}catch{}}
 const loadClip = (name: ClipName, context: AudioContext) => {
   return buffers.current[name] ??= fetch(clipPaths[name])
     .then(response => {
       if (!response.ok) throw Error('Could not load sound')
       return response.arrayBuffer()
     })
     .then(bytes => context.decodeAudioData(bytes))
     .catch(error => {
       delete buffers.current[name]
       throw error
     })
 }

 const playClip = (name: ClipName) => {
   const context = audio.current
   let cancelled = false
   let source: AudioBufferSourceNode | undefined
   if (context && !audioFlags.current.mute) {
     void loadClip(name, context).then(buffer => {
       if (cancelled || audioFlags.current.mute) return
       source = context.createBufferSource()
       source.buffer = buffer
       source.connect(context.destination)
       source.onended = () => {
         source?.disconnect()
         source = undefined
       }
       source.start()
     }).catch(() => {})
   }
   return () => { cancelled = true; source?.stop() }
 }

 const manualOnly = mode === 2
 const allStored = g.stored.length === deskItems.length
 const drawerAvailable = !manualOnly || g.stored.length > 0
 const drawerLabel = manualOnly ? '摆回已收物品' : allStored ? '摆回桌面' : '一键收进抽屉'
 const useItem = (item: DeskItem, consume: boolean) => {
   if (!started || paused || g.ended) return
   const drink = item.id === 'cola' || item.id === 'coffee' || item.id === 'tea'
   const verb = item.id === 'fish' ? '敲木鱼' : item.id === 'glasses' ? '戴上大眼墨镜' : consume ? (drink ? '喝 '+item.name : '吃 '+item.name) : '收起 '+item.name
   live.record(verb)
   if (item.id === 'fish') {
     stopWoodfish.current()
     stopWoodfish.current = playClip('woodfish')
   } else {
     beep(500)
   }
   setG(state => {
     if (state.ended || state.stored.includes(item.id)) return state
     const base = item.points * (drink ? 1 : config.multiplier)
     const points = base * (state.glasses ? 2 : 1)
     const equip = item.id === 'glasses'
     return {
       ...state, stored:consume ? state.stored : [...state.stored, item.id], score:state.score + points,
       thirst:config.thirst && consume && drink ? Math.min(fullNeed, state.thirst + 1) : state.thirst,
       hunger:config.hunger && consume && !drink ? Math.min(fullNeed, state.hunger + 1) : state.hunger,
       glasses:equip || state.glasses, usedGlasses:equip || state.usedGlasses,
       toast:equip ? '已戴上大眼墨镜' : `${consume ? (drink ? '喝了一口' : '吃了一口') : '已收起'}${item.name}（+${formatScore(points)}分）`, toastTime:1.2,
     }
   })
 }
 const action = (type:'work'|'drawer'|'glasses') => {
   if (!started || g.ended || paused) return
   if (type === 'drawer' && !drawerAvailable) return
   const label = type === 'drawer' ? drawerLabel : type === 'work'
     ? (g.work ? '切到摸鱼屏幕' : '切到工作屏幕')
     : (g.glasses ? '摘下大眼墨镜' : '戴上大眼墨镜')
   live.record(label)
   beep(type === 'work' ? 460 : 700)
   setG(state => {
     if (type === 'drawer') {
       if (manualOnly || state.stored.length === deskItems.length) return {...state, stored:[]}
       return {...state, stored:deskItems.map(item => item.id)}
     }
     if (type === 'glasses') return {...state, glasses:!state.glasses, usedGlasses:true}
     return {...state, work:!state.work}
   })
 }
 const workAction=(kind:'typing'|'enter')=>{if(!started||paused||g.ended||!g.work)return;live.record(kind==='typing'?'假装打字':'假装敲回车');beep(kind==='typing'?560:760);setG(s=>({...s,trust:adjustTrust(s.trust,kind==='typing'?0.1:0.5),toast:kind==='typing'?'假装打字 · 信任度 +0.1':'敲下回车 · 信任度 +0.5',toastTime:1.5}));setActionFx(kind);window.setTimeout(()=>setActionFx(''),420)}
 const answerQte=(success:boolean)=>{if(!qte)return;live.record(success?'回应同事':'跳过同事请求');setQte(null);if(success){beep(820);setQteWins(v=>v+1);setG(s=>({...s,score:s.score+25*config.multiplier*(s.glasses?2:1),toast:'反应及时！同事满意地走开了（+分）',toastTime:1.5}))}else setG(s=>({...s,toast:'跳过了同事的请求。',toastTime:1.5}))}
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(!started)return;if(['Space','Tab','Digit1','Digit2','Escape','KeyT','Enter'].includes(e.code)){e.preventDefault();if(e.repeat)return;if(e.code==='Escape')togglePause();else if(e.code==='KeyT')workAction('typing');else if(e.code==='Enter')workAction('enter');else action(e.code==='Digit1'?'drawer':e.code==='Digit2'?'glasses':'work')}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[g.ended,paused,mute,started,g.work,g.glasses,drawerLabel,drawerAvailable])
 useEffect(() => {
   if (!started || paused || g.ended) return
   const id = window.setInterval(() => setG(s => {
     if (s.ended) return s
     const elapsedTicks = s.elapsedTicks + 1
     const n = {...s, elapsedTicks,
       thirst:s.thirst - Number(config.thirst && elapsedTicks % thirstTick === 0),
       hunger:s.hunger - Number(config.hunger && elapsedTicks % hungerTick === 0),
       trust:adjustTrust(s.trust,-config.decay*tickMs/1000),
       time:Math.max(0,(shiftSeconds * 1000 - elapsedTicks * tickMs) / 1000), next:s.next-.1, toastTime:Math.max(0,s.toastTime-.1),
       score:s.score + (s.work ? 0 : arcadePointsPerSecond*tickMs/1000*(s.glasses?2:1)),
     }
     if (n.thirst === 0 || n.hunger === 0) return {...n, ended:true}
     const level = Math.floor((shiftSeconds-s.time)/60)
     const arriving = s.phase === 2 && n.next <= 0
     if ((arriving || s.phase === 3) && !s.failed) {
       const reason = inspectionProblem(n)
       if (reason) {
         n.failed = true
         n.caught++
         n.score = Math.max(0,n.score-100)
         n.toast = reason + '，违规警告 +1（-100分）'
         n.toastTime = 3
       }
     }
     if (n.next <= 0) {
       switch (s.phase) {
         case 0:
           n.phase=1; n.next=1.8*config.pace; n.side=Math.random()>.5?1:0; n.failed=false
           break
         case 1:
           n.phase=2; n.next=Math.max(1.4,3-level*.3)*config.pace
           break
         case 2:
           n.phase=3; n.next=1.8+level*.2
           break
         case 3: {
           n.phase=4; n.next=2.5
           if (!n.failed) {
             const bonus=80*config.multiplier*(s.glasses?2:1)
             n.score+=bonus; n.wins++; n.clutch ||= s.time<=3
             n.toast=(s.glasses?'大眼伪装墨镜骗过老板！完美瞒天过海':'伪装成功！老板满意地离开了') + '（+' + bonus + '分）'
             n.toastTime=3
           }
           break
         }
         default:
           n.phase=0; n.next=(5+Math.random()*6-level*.5)*config.pace
       }
     }
     n.ended = n.time<=0 || n.caught>=3
     return n
   }),tickMs)
   return () => window.clearInterval(id)
 },[paused,g.ended,started,config])
 useEffect(()=>{if(!started||paused||g.ended)return;const id=window.setInterval(()=>{if(qte){if(qte.remaining<=.1){setQte(null);setG(s=>({...s,toast:'错过了同事的请求。',toastTime:1.5}))}else setQte(e=>e?{...e,remaining:e.remaining-.1}:null)}else if(g.phase===0&&qteWait<=.1){setQte({text:Math.random()>.5?'同事借笔：递出记号笔，别让老板发现你在摸鱼！':'茶水间八卦：点头回应，顺便留意老板动向！',remaining:5});setQteWait(30+Math.random()*20);beep(640)}else setQteWait(v=>Math.max(0,v-.1))},100);return()=>clearInterval(id)},[started,paused,g.ended,g.phase,qte,qteWait])
 useEffect(()=>{let nextStep=0,foot=0;const id=window.setInterval(()=>{const f=audioFlags.current;if(!f.started||f.paused||f.mute||!f.danger){nextStep=0;return}const now=Date.now(),near=f.phase>=3?1:Math.max(0,f.progress);const stepGap=f.phase===1?900:Math.max(280,720-near*420);if(now>=nextStep){beep(foot++%2?112:88,.08,.014+near*.018);nextStep=now+stepGap}},80);return()=>window.clearInterval(id)},[])
 const showApproachWarning = started && !paused && !g.ended && g.phase === 2
 useEffect(() => {
   if (started && !mute && audio.current) {
     const context = audio.current
     for (const name of ['woodfish', 'heartbeat'] as const) void loadClip(name, context).catch(() => {})
   }
 }, [started, mute])
 useEffect(() => {
   if (showApproachWarning && !mute) return playClip('heartbeat')
 }, [showApproachWarning, mute])
 useEffect(() => {
   if (paused || mute || g.ended) stopWoodfish.current()
   return () => stopWoodfish.current()
 }, [paused, mute, g.ended])

 const danger=g.phase>0&&g.phase<4;const bossProgress=g.phase===2?1-g.next/(Math.max(1.4,3-Math.floor((shiftSeconds-g.time)/60)*.3)*config.pace):g.phase===3?1:g.phase===4?Math.max(0,g.next/2.5):0;audioFlags.current={mute,started,paused,danger,phase:g.phase,progress:bossProgress,side:g.side}
 return <main className="replica-page"><div className="replica-wrap" ref={host} style={{height:1080*scale}}><div className="replica" onPointerDownCapture={live.markPointer} style={{transform:`scale(${scale})`}}>
 <header className="hud"><div className="mode"><i/>{config.name} <b>×{config.multiplier}</b></div><div className="countdown">下班倒计时 <strong>{Math.floor(g.time/60).toString().padStart(2,'0')}:{Math.floor(g.time%60).toString().padStart(2,'0')}</strong></div><div className="violations">违规警告：{[1,2,3].map(i=><span key={i} className={g.caught>=i?'active':''}>{i}</span>)}</div><div className={`trust-meter ${tooLow(g.trust) ? 'low' : ''}`}>
   <label htmlFor="boss-trust">老板信任度 <strong>{g.trust}%</strong></label>
   <meter id="boss-trust" min={0} max={100} value={g.trust}/>
   <small>巡查需 ≥ {inspectionMinimum}%</small>
 </div><div className="score"><Flame size={25}/><span>摸鱼积分</span><strong>{formatScore(g.score)}</strong></div><button className="sound" onClick={()=>{
   if (mute) {
     try {
       audio.current ??= new AudioContext()
       void audio.current.resume().catch(() => {})
     } catch {}
   }
   live.record(mute ? '开启音效' : '静音')
   setMute(!mute)
 }} aria-label="切换声音">{mute?<VolumeX/>:<Volume2/>}</button></header>
 <section className="hall"><div className="hall-art"/>
 {config.hunger && <div className="needs-panel">
   {config.thirst && <NeedMeter type="thirst" value={g.thirst}/>}
   <NeedMeter type="hunger" value={g.hunger}/>
 </div>}{g.phase>=2&&<div className={`walking-boss ${g.side?'from-right':''}`} style={{left:g.side?1220-bossProgress*360:-160+bossProgress*510}}><img className="boss-sprite" src="/sprites/boss-clean.png" alt=""/></div>}{showApproachWarning&&<div className="warning-pill">ϟ 【心跳加速 · 脚步逼近中】切到工作屏，收好零食、饮料和手机！</div>}{qte&&!paused&&!g.ended&&<div className="qte-card"><strong>突发事件 · {qte.remaining.toFixed(1)}s</strong><span>{qte.text}</span><div><button onClick={()=>answerQte(true)}>立刻回应　+分</button><button onClick={()=>answerQte(false)}>忙着工作　跳过</button></div></div>}{g.toastTime>0&&<div className={`toast ${g.toast.includes('违规警告')?'bad':''}`}>{g.toast}</div>}<div className="hall-shade"/>
 {showApproachWarning && <div className={`edge-alarm ${g.side ? 'right' : ''}`} aria-hidden="true">
   <span className="alert-icon">❗</span>
 </div>}
 </section>
 <section className="desktop"><div className="monitor"><div className="monitor-title"><div className="window-dots"><i/><i/><i/></div><b>【办公自动化终端】</b><span>{g.work?'Q4财报核心指标分析及预算分解表.xlsx':'快乐摸鱼 · 下班前的最后一局'}</span><Code2 size={21}/><Mail size={20}/></div>{g.work?<div className="spreadsheet"><div className="excel-title">Excel - 2026年Q4战略经营目标与损益平衡核算.xlsx <span>已保存</span></div><div className="formula">[公式] =SUM(C2:C18)*1.15　[数据透视表] 已刷新</div><table><thead><tr><th>#</th><th>业务项目指标</th><th>目标预算(万)</th><th>完成进度</th><th>评级</th></tr></thead><tbody>{rows.map((row,i)=><tr key={row}><td>{i+1}</td><td>{row}</td><td>{['1,280.00','840.50','420.00','310.00','2,150.00','695.00','980.00'][i]}</td><td>{[86,72,95,68,82,78,90][i]}%</td><td>{i%2?'执行中':'优秀'}</td></tr>)}</tbody></table><div className="sheet-tabs">Sheet1: 经营大盘 | Sheet2: 预算明细 | Sheet3: 成本穿透 <span>计算模式：自动</span></div></div>:<div className="slacking-screen"><div className="arcade-top">OFFICE ARCADE <span>摸鱼进行中 · 每秒 +{arcadePointsPerSecond*(g.glasses?2:1)} 分</span></div><div className="pixel-sun"/><div className="pixel-cloud">☁</div><div className="arcade-title">再 玩 一 局<span>工作什么的，等会再说。</span></div><div className="pixel-ground"/><div className="pixel-player">♟</div><div className="arcade-score">HIGH SCORE　{formatScore(g.score).padStart(6,'0')}</div></div>}<div className="terminal-status"><span>⊞ START</span><b>▪ {g.work?'正在全神贯注工作中':'正在快乐摸鱼中'}</b>{g.work&&<div className={`work-actions ${actionFx}`}><button onClick={()=>workAction('typing')}>⌨ 打字 [T] +0.1</button><button onClick={()=>workAction('enter')}>↵ 回车 [Enter] +0.5</button></div>}<time>17:{Math.floor(60-g.time/5).toString().padStart(2,'0')}</time></div></div>
 <div className="snack-tray">
   {deskItems.map(item => {
     const stored = g.stored.includes(item.id)
     const style = item.id === 'cola' || item.id === 'coffee' ? 'prop' : 'snack'
     const edible = ['noodles','spicy','chips','tea','cola','coffee'].includes(item.id)
     const label = edible ? item.name + '（短按吃喝，长按收起）' : item.id === 'glasses' ? '戴上大眼墨镜' : '收起' + item.name
     const Button = edible ? SnackButton : 'button'
     const holdProps = edible ? {onStore: () => {
       live.record('长按收起 ' + item.name)
       setG(state => state.ended || state.stored.includes(item.id) ? state : {
         ...state, stored:[...state.stored, item.id], toast:'已收起' + item.name, toastTime:1.2,
       })
     }} : {}
     return <Button {...holdProps} key={item.id} className={`${style} ${item.id} ${stored ? 'item-stored' : ''}`}
       onClick={() => useItem(item, edible)} disabled={!started || paused || g.ended || stored}
       aria-label={label} title={label}><img draggable={false} src={`/sprites/${item.id}.png`} alt=""/><span>{item.name}</span></Button>
   })}
 </div>
 <button className={`drawer ${allStored ? 'closed' : ''}`} disabled={!drawerAvailable} onClick={()=>action('drawer')} aria-label={drawerLabel}>
   抽屉 {g.stored.length}/{deskItems.length}
 </button></section>
 <footer className="control-bar"><button disabled={!drawerAvailable} onClick={()=>action('drawer')}><Archive size={24}/>{drawerLabel} [1]</button><button onClick={()=>action('glasses')} className={g.glasses?'equipped':''}><Glasses size={24}/>{g.glasses?'摘下大眼墨镜':'戴大眼墨镜'} [2]</button><div className="player-state"><span>第一人称工位状态</span><b className={g.work?'':'slacking'}>▪ {g.glasses?'大眼墨镜 · 所有得分 ×2':g.work?'正在全神贯注伪装工作':'正在偷偷享受摸鱼时光'}</b></div><button className="switch-screen" onClick={()=>action('work')}><Zap size={35} fill="#ffcc29" color="#090909"/>{g.work?'切回摸鱼模式':'紧急切换工作'}（Space）</button><button className="pause-mini" onClick={togglePause} aria-label="暂停">{paused?<Play size={15}/>:<Pause size={15}/>}</button></footer>
 {(paused||g.ended)&&<div className="game-overlay"><div><span>假 装 很 忙</span><h1>{g.ended?(g.thirst===0?'口渴值耗尽 · 游戏失败':g.hunger===0?'饥饿值耗尽 · 游戏失败':g.caught>=3?'摸鱼被抓，今日露馅！':g.score>=500?'准时下班 · 摸鱼大师':'终于下班了！'):'茶歇时间'}</h1><p>{g.ended?`摸鱼积分 ${formatScore(g.score)}　成功伪装 ${g.wins} 次　违规 ${g.caught} 次`:'游戏已暂停，按 Esc 继续'}</p>{g.ended&&<div className="achievement-list">{g.wins>=3&&<b>🏆 影帝打工人</b>}{g.clutch&&<b>⏱ 极限压哨</b>}{g.usedGlasses&&<b>🕶️ 伪装大师</b>}{qteWins>=3&&<b>🤝 社交达人</b>}{g.caught===0&&<b>✨ 零违规</b>}</div>}<button onClick={()=>{if(g.ended){setG(initial());setStarted(false);setQte(null);setQteWins(0);setQteWait(24)}setPaused(false)}}>{g.ended?<RotateCcw size={19}/>:<Play size={19}/>} {g.ended?'重新上班':'继续游戏'}</button></div></div>}
 {!started&&<div className="entry-screen"><section className="entry-panel" aria-label="游戏难度选择"><RulesPaper/>{accountControl}<div className="entry-tag"><Sparkles size={21}/>第一人称工位视角 · 心跳反应模拟</div><h1>假装很忙</h1><p className="entry-subtitle">PRETEND TO BE BUSY · 抽屉物理收纳 &amp; 动态心跳脚步声</p><div className="difficulty-heading"><strong><Zap size={21}/>【请选择巡查难度模式】</strong><span>不同模式对应专属积分结算倍率</span></div><div className="difficulty-options">{modes.map((item,i)=>{const Icon=item.icon;return <button key={item.name} className={`difficulty-option option-${i} ${mode===i?'selected':''}`} onClick={()=>setMode(i)} aria-pressed={mode===i}><div><strong><Icon size={21}/>{item.name}</strong><span>{item.multiplier.toFixed(1)}x倍率</span></div><p>{item.description}</p><small>• {item.note}</small></button>})}</div><div className="entry-shortcuts"><div><Keyboard size={23}/>【第一人称工位快捷键】</div><p>• 一键切屏（工作 ⇋ 摸鱼）：<b>空格键 Space</b> • 短按吃喝，长按收起　<b>1</b> {manualOnly?'摆回桌面':'全收 / 摆回'} • 大眼伪装墨镜：<b>数字键 2</b></p></div><button className="start-shift" onClick={()=>{beep(600);setG({...initial(),next:7*config.pace});setPaused(false);setStarted(true)}}><Play size={25} fill="currentColor"/>以「{config.name}」模式打卡开工</button><p className="spectator-notice">开工后，本站管理员可观战本局，并看到你在游戏内的点击和操作。</p></section></div>}
 </div></div>{started&&<p className="outside-hint">SPACE 切屏　·　{manualOnly?'短按吃喝 · 长按收起 · 1 摆回桌面':'短按吃喝 · 长按收起 · 1 全收 / 摆回'}　·　2 大眼伪装　·　ESC 暂停　｜　坚持到下班，别被老板发现。</p>}</main>
}
