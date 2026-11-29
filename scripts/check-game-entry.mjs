import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { build } = createRequire(require.resolve('vite'))('esbuild')
import { JSDOM } from 'jsdom'
import assert from 'node:assert/strict'
const compiled=await build({stdin:{contents:`import React from 'react'; import {createRoot} from 'react-dom/client'; import Game from './src/BusyGame'; createRoot(document.getElementById('root')).render(<Game/>);`,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,format:'iife',loader:{'.css':'empty'},jsx:'automatic'})
const wait = () => new Promise(resolve => setTimeout(resolve, 20))
for (const [mode, multiplier] of [1, 1.5, 2].entries()) {
  const dom = new JSDOM('<div id="root"></div>', {url:'http://localhost/', runScripts:'dangerously', pretendToBeVisual:true})
  try {
    const {window} = dom
    const intervals = new Map()
    let sequence = 0
    window.setInterval = (run, delay) => {
      intervals.set(++sequence, {run, delay})
      return sequence
    }
    window.clearInterval = id => intervals.delete(id)
    window.eval(compiled.outputFiles[0].text)
    await wait()
    const find = selector => window.document.querySelector(selector)
    const click = async selector => { find(selector).click(); await wait() }
    const key = async code => {
      window.dispatchEvent(new window.KeyboardEvent('keydown', {code, bubbles:true}))
      await wait()
    }
    const score = () => Number(find('.score strong').textContent)
    const tour = async () => {
      const timer = [...intervals.values()].find(interval => interval.delay === 100)
      const before = find('.violations').querySelectorAll('.active').length
      for (let i=0; i<400; i++) {
        timer.run()
        await wait()
        if (find('.toast') && /违规警告|满意地离开|瞒天过海/.test(find('.toast').textContent)) {
          return find('.violations').querySelectorAll('.active').length - before
        }
      }
      throw Error('Inspection did not finish')
    }
    await click('.option-' + mode)
    await click('.start-shift')
    assert.equal(Boolean(find('.need-meter.hunger')), mode !== 0)
    assert.equal(Boolean(find('.need-meter.thirst')), mode === 2)
    const advance = async ticks => {
      const timer = [...intervals.values()].find(interval => interval.delay === 100)
      for (let i = 0; i < ticks; i++) timer.run()
      await wait()
    }
    const trust = () => Number(find('#boss-trust').getAttribute('value'))
    assert.equal(trust(),100)
    await advance(10)
    const afterSecond = 100 - [0.5, 1, 5][mode]
    assert.equal(trust(), afterSecond)
    assert.equal(score(), 1)
    await key('Space')
    assert.ok(find('.spreadsheet'))
    await key('KeyT')
    assert.equal(trust(), Math.min(100, afterSecond + 0.1))
    await key('Enter')
    assert.equal(trust(), Math.min(100, afterSecond + 0.6))
    await click('.cola')
    assert.equal(score(), 1.05)
    await click('.coffee')
    assert.equal(score(), 1.10)
    await key('Digit2')
    assert.ok(find('.equipped'))
    await click('.tea')
    assert.equal(score(), 1.20)
    await key('Digit1')
    assert.equal(find('.cola').disabled, mode !== 2)
    assert.equal(find('.phone').disabled, mode !== 2)
    if (mode !== 2) await key('Digit1')
    for (const [id, base] of Object.entries({cola:0.05,coffee:0.05,noodles:5,spicy:5,chips:5,fish:10,tea:0.05})) {
      const prev = score()
      await click('.' + id)
      assert.equal(score(), Number((prev + base * (base === 0.05 ? 1 : multiplier) * 2).toFixed(2)))
      if (id !== 'fish') {
        const button = find('.' + id)
        assert.equal(button.disabled, false)
        const afterSnack = score()
        button.dispatchEvent(new window.MouseEvent('pointerdown', {button:0, bubbles:true}))
        await new Promise(resolve => setTimeout(resolve, 550))
        button.dispatchEvent(new window.MouseEvent('pointerup', {bubbles:true}))
        button.dispatchEvent(new window.MouseEvent('click', {detail:1, bubbles:true}))
        await wait()
        assert.equal(score(), afterSnack)
      }
      assert.ok(find('.' + id).disabled)
      if (id === 'cola') assert.equal(find('.coffee').disabled,false)
    }
    assert.equal(await tour(), 1, 'Phone left visible, even with glasses')
    await click('.phone')
    while (find('.toast')) {
      const timer = [...intervals.values()].find(interval => interval.delay === 100)
      timer.run()
      await wait()
    }
    assert.equal(await tour(), mode === 2 ? 1 : 0, 'The second patrol uses the same minimum with different decay rates')
    if (mode !== 2) {
      // Work screen, glasses equipped, all prohibited items stored.
      // Approach the shared threshold before an inspection and advance one game tick at a time.
      const timer = [...intervals.values()].find(interval => interval.delay === 100)
      while (trust() > 51) {
        const hunger = find('.need-meter.hunger')
        const mealsLeft = hunger ? Number(hunger.getAttribute('aria-valuenow')) : 10
        if (mealsLeft <= 2) {
          // Refill hunger so the inspection can reach the trust threshold.
          if (!find('.drawer.closed')) await key('Digit1')
          await key('Digit1')
          for (let bite = mealsLeft; bite < 10; bite++) await click('.noodles')
          await key('Digit1')
        }
        await advance(10)
      }
      for (let i=0; i<400 && find('.violations').querySelectorAll('.active').length<2; i++) {
        timer.run()
        await wait()
      }
      assert.ok(trust() > 0 && trust() < 50)
      assert.equal(find('.violations').querySelectorAll('.active').length,2)
      assert.match(find('.toast').textContent,/信任度低于 50%.*违规/)
      const penalized = score()
      await advance(24)
      assert.equal(score(),penalized,'No success bonus for a failed inspection')
      assert.equal(find('.violations').querySelectorAll('.active').length,2)
    }
    await key('Escape')
    assert.ok(find('.game-overlay'))
  } finally {
    dom.window.close()
  }
}
console.log('PASS: all three modes, drawer shortcut, separate item rewards, glasses and inspection')