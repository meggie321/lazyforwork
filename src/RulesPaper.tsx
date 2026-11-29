import { useRef } from 'react'
import './rules-paper.css'

export default function RulesPaper() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button type="button" className="paper-ball" aria-haspopup="dialog"
      onClick={() => dialog.current?.showModal()}>
      <img src="/sprites/rules-paper.png" alt="" draggable={false} />
      <span>展开规则纸团</span>
    </button>
    <dialog ref={dialog} className="rules-reader" aria-label="游戏规则说明书">
      <div className="paper-tools">
        <a href="/rules-a4.pdf" download="假装很忙-规则说明书.pdf">下载 A4 版</a>
        <button type="button" autoFocus onClick={() => dialog.current?.close()}>合起纸团 ✕</button>
      </div>
      <iframe src="/rules.html" title="《假装很忙》工位规则说明书"/>
    </dialog>
  </>
}

