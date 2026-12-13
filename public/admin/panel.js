const byId=id=>document.getElementById(id)
const modes=['轻松实习','常态打工','魔鬼周五']
const phases=['安全时间','听到脚步','老板靠近','老板检查','老板离开']
const names={noodles:'热气牛肉面',spicy:'红油辣条',chips:'脆脆薯片',phone:'摸鱼手机',fish:'木鱼',glasses:'大眼墨镜',tea:'波霸奶茶',cola:'冰镇可乐',coffee:'提神咖啡'}
const format=seconds=>Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0')
const keyFor=(id,name)=>name ? name + ' · ' + id.slice(0,6).toUpperCase() : '玩家 ' + id.slice(0,6).toUpperCase()
const update=(id,text)=>{if(byId(id).textContent!==text)byId(id).textContent=text}
let games=[],selected=null,lastPointer=null,timer=null,revision=0,loading=false
async function api(path,body) {
  const response=await fetch('/api/live/'+path,body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  if (response.status===204) return null
  const data=await response.json().catch(()=>({}))
  if (!response.ok) throw Object.assign(new Error(data.error||'无法连接实时观战服务'),{status:response.status})
  return data
}
function logoutScreen(message='') {
  clearInterval(timer);revision++;selected=null;games=[]
  byId('dashboard').hidden=true;byId('signin').hidden=false;byId('logout').hidden=true
  byId('detail').hidden=true
  byId('games').replaceChildren();byId('actions').replaceChildren()
  update('login-status',message)
}
function drawGames() {
  const visible=games.filter(game=>!byId('online-only').checked||game.online)
  const list=byId('games')
  const focused=list.contains(document.activeElement)?document.activeElement.dataset.game:null
  list.replaceChildren()
  for (const game of visible) {
    const li=document.createElement('li'), button=document.createElement('button')
    button.dataset.game=game.id
    button.setAttribute('aria-pressed',String(game.id===selected))
    const text=document.createElement('span'), small=document.createElement('small'), badge=document.createElement('mark')
    text.textContent=keyFor(game.id,game.name)
    small.textContent=modes[game.mode]+' · '+format(game.time)
    badge.textContent=game.online?(game.paused?'暂停':'在线'):(game.ended?'已结束':'离线')
    badge.className=game.online?'online':''
    text.append(small);button.append(text,badge);li.append(button);list.append(li)
    if (focused===game.id) button.focus()
  }
  update('roster-empty',visible.length?'':'暂时没有符合条件的对局。')
}
function drawDetail(id,{name,state:s,events,online,updated}) {
  byId('detail').hidden=false;byId('hint').hidden=true
  update('player',keyFor(id,name)+' · '+modes[s.mode])
  update('connection',(online?(s.paused?'已暂停':'实时'):(s.ended?'已结束':'离线'))+' · '+new Date(updated).toLocaleTimeString('zh-CN'))
  update('clock','下班倒计时 '+format(s.time));update('trust','信任度 '+s.trust+'%');update('points','积分 '+s.score)
  update('phase',s.ended?'对局结束':s.paused?'暂停':phases[s.phase])
  byId('boss').hidden=s.phase<2
  byId('boss').classList.toggle('right',s.side===1)
  byId('alarm').hidden=s.phase!==2||s.ended||s.paused
  byId('alarm').classList.toggle('right',s.side===1)
  byId('monitor').classList.toggle('work',s.work)
  update('screen-title',s.work?'工作画面 · 报表':'摸鱼画面 · 小游戏')
  update('controls',s.glasses?'已戴上大眼墨镜':'大眼墨镜未佩戴')
  const props=byId('props'), visible=Object.keys(names).filter(name=>!s.stored.includes(name))
  if(props.dataset.items!==visible.join(',')) {
    props.dataset.items=visible.join(',')
    props.replaceChildren(...visible.map(name=>{const image=new Image();image.src='/sprites/'+name+'.png';image.alt=names[name];return image}))
  }
  const metrics=['违规 '+s.caught+'/3',s.mode>0?'饥饿 '+s.hunger+'/10':'',s.mode===2?'口渴 '+s.thirst+'/10':''].filter(Boolean)
  byId('metrics').replaceChildren(...metrics.map(text=>{const item=document.createElement('span');item.textContent=text;return item}))
  const pointer=byId('pointer')
  pointer.hidden=!s.pointer
  if(s.pointer){
    pointer.style.left=s.pointer.x+'%';pointer.style.top=s.pointer.y+'%'
    const marker=id+':'+s.pointer.id
    if(lastPointer!==marker){lastPointer=marker;pointer.classList.remove('flash');void pointer.offsetWidth;pointer.classList.add('flash')}
  }
  const rows=events.slice().reverse().map(event=>{
    const li=document.createElement('li'),time=document.createElement('time'),label=document.createElement('span')
    time.textContent=format(event.at);label.textContent=event.label;li.append(time,label);return li
  })
  byId('actions').replaceChildren(...rows)
}
async function poll(){
  if(loading)return
  loading=true
  const generation=revision,id=selected
  try{
    const result=await api('games')
    if(generation!==revision)return
    games=result;drawGames()
    update('status',games.filter(game=>game.online).length+' 局在线 · 大约每 2 秒更新')
    if(id){
      try{const detail=await api('games/'+id);if(generation===revision&&id===selected)drawDetail(id,detail)}
      catch(error){if(error.status===404&&id===selected){byId('detail').hidden=true;byId('hint').hidden=false;update('hint','这局已过期，请选择其他对局。')}else throw error}
    }
    return true
  }catch(error){
    if(generation!==revision)return
    if(error.status===401)logoutScreen()
    else update('status',error.message)
  }finally{loading=false}
}
function openPanel(){
  byId('signin').hidden=true;byId('dashboard').hidden=false;byId('logout').hidden=false
  clearInterval(timer);void poll();timer=setInterval(poll,1800)
}
byId('login').addEventListener('submit',async event=>{
  event.preventDefault()
  const button=event.currentTarget.querySelector('button')
  button.disabled=true
  try{await api('session',{password:byId('password').value.trim()});byId('password').value='';openPanel()}
  catch(error){update('login-status',error.message)}
  finally{button.disabled=false}
})
byId('logout').onclick=async()=>{try{await api('signout',{});logoutScreen()}catch(error){update('status',error.message)}}
byId('online-only').onchange=drawGames
byId('games').onclick=event=>{
  const button=event.target.closest('[data-game]')
  if(!button)return
  selected=button.dataset.game
  byId('detail').hidden=true;byId('hint').hidden=false;update('hint','正在连接 '+keyFor(selected,games.find(game=>game.id===selected)?.name)+'…')
  drawGames();void poll()
}
void api('games').then(openPanel).catch(error=>{if(error.status!==401)update('login-status',error.message)})

