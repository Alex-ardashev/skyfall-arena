import { spells } from './magic.js'
import { enableAudio, muted, toggleMute } from './fx.js'
import { musicVolume, pauseMusic, setMusicVolume } from './music.js'

const $ = id => document.getElementById(id)
const icon = name => '<svg aria-hidden="true"><use href="#' + name + '"/></svg>'
const actions = [
  ['parry', 'R', 'Reflect'],
  ['dash', 'Shift', 'Dash'],
  ['slash', 'LMB', 'Slash'],
  ['launch', 'E', 'Lunge'],
  ['burst', 'Q', 'Trinity'],
  ['jump', 'Space', 'Jump'],
]
const mapping = {
  KeyR: 'parry',
  KeyK: 'parry',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyJ: 'slash',
  KeyE: 'launch',
  KeyQ: 'burst',
  Space: 'jump',
}
const moveKeys = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
const campaignHelp = '<p>Survive until the timer ends. Then defeat the boss. You start each fight with full health and a full ultimate charge.</p>'
const duelHelp = mage => mage ? '<p>Break the gold guard with spells. Freeze the boss while the guard is down. Jump over shockwaves. Move inside blue rings and outside red rings.</p>' : '<p>Use parries, special attacks and cuts during recovery to break the gold guard. Attack while the guard is down for more damage. Jump over shockwaves or reflect them. You cannot parry Whiteout or Rupture.</p>'
const guide = (mage, duel) => `
  ${duel ? duelHelp(mage) : campaignHelp}
  <dl>
    ${mage ? `
    <dt>Fire Ray</dt><dd>Hold J or the left mouse button to fire while moving. The ray reaches 28 meters. Frozen targets take double damage. A guarded boss resists Fire Ray.</dd>
    <dt>Frost Nova</dt><dd>Press E to freeze nearby enemies for 1.65 seconds and destroy nearby bolts. Guarded bosses only get chilled. Land the first Blizzard pulse within two seconds.</dd>
    <dt>Blizzard</dt><dd>Press R or K. Stand still for 0.8 seconds. Hits interrupt the cast. Hit a target chilled by Frost Nova to unlock Shatter. Press J within 2.5 seconds for five times the normal ray damage.</dd>
    <dt>Tempest</dt><dd>Press Q at full charge to strike all active enemies immediately.</dd>
    <dt>Blink</dt><dd>Press Shift to move up to 7 meters. Hold a direction to aim. Wait 1.8 seconds between uses. The button flashes before a hit.</dd>
    ` : `
    <dt>Slash</dt><dd>Hold J or the left mouse button for three cuts.</dd>
    <dt>Lunge</dt><dd>Press E to move in. Press J to start a combo.</dd>
    <dt>Rising Cut</dt><dd>${duel ? 'Hit the boss after a slam or a guard break. When Lift appears, press E or Space.' : 'After a slash hits, press E or Space to lift the enemy.'}</dd>
    <dt>Skyfall</dt><dd>Hold J in the air. The third hit sends the enemy down.</dd>
    <dt>Meteor</dt><dd>Press E after an air hit. More hits give more damage.</dd>
    <dt>Rush</dt><dd>Press Shift, then J for Rush.</dd>
    <dt>Solar Trinity</dt><dd>Press Q at full charge for eight hits. The last hit also damages nearby enemies. Change attacks to charge faster.</dd>
    <dt>Reflect</dt><dd>Hold R or K for up to 0.8 seconds to return an attack. Press on white for more damage. Press J after a block for Riposte.</dd>
    <dt>Dash</dt><dd>Press Shift with a direction to dodge.</dd>
    `}
    ${duel ? '' : `
    <dt>Brawler</dt><dd>Move out of the red circle.</dd>
    <dt>Mage</dt><dd>Move off the bright blue line. From level 2, avoid lightning strikes.</dd>
    <dt>Brute</dt><dd>From level 3, jump over the shockwave.</dd>`}
    <dt>Move</dt><dd>Use WASD or the arrow keys. Press Space once or twice to jump.</dd>
    <dt>Camera</dt><dd>Drag with the right mouse button. Press F to face the nearest enemy.</dd>
    <dt>Audio</dt><dd>Press N for music or M for all sound.</dd>
  </dl>
  <p>${mage ? 'Jump or blink to cancel Blizzard. After Blink, Fire Ray targets enemy mages first for two seconds.' : duel ? 'Press E to close the gap. Hold J for three cuts.' : 'Try J → E → J → J → J → E near an enemy.'}</p>
  <p>Defeat the boss in all five levels. Choose a talent after each of the first four levels.</p>
  <p class="touch">Use the stick and action buttons. Drag the view to turn.</p>`

export function createUI(game, restart, selectTalent, chooseHero, retryFight) {
  const panel = $('overlay').querySelector('.panel')
  const keys = new Set()
  const held = new Set()
  const sources = new Map()
  const queue = []
  const input = { x: 0, z: 0, queue, held }
  let stickId,
    lookId,
    lastX,
    lastY,
    stickX = 0,
    stickY = 0
  let choices = [],
    returnTo = ''
  const stick = $('stick')
  const level = () => 'Level ' + game.wave + '/' + game.levels
  function clear() {
    keys.clear()
    held.clear()
    sources.clear()
    stickId = lookId = null
    stickX = stickY = 0
    stick.firstChild.style.transform = ''
    queue.length = 0
    input.x = input.z = 0
    input.center = false
  }
  function show(screen, options = []) {
    clear()
    choices = options
    returnTo = screen === 'guide' ? game.screen : ''
    game.screen = screen
    $('overlay').hidden = !screen
    $('hud').inert = !!screen
    if (!screen) {
      panel.replaceChildren()
      return
    }
    if (screen !== 'talents') pauseMusic()
    const p = game.player
    let title,
      subtitle = 'Skyfall Arena',
      body = '',
      buttons = []
    if (screen === 'talents') {
      subtitle = level() + ' complete'
      title = 'Choose a talent for level ' + (game.wave + 1)
      body =
        '<div class="choices">' +
        choices
          .map(
            ([name, desc, symbol], i) =>
              '<button data-id="' +
              i +
              '"><kbd>' +
              (i + 1) +
              '</kbd>' +
              icon(symbol) +
              '<b>' +
              name +
              '</b><span>' +
              desc +
              '</span></button>'
          )
          .join('') +
        '</div>'
    } else if (screen === 'guide') {
      title = 'Controls'
      body = guide(p.mage, game.duel)
      buttons = [['back', returnTo ? 'Back' : 'Close']]
    } else {
      const dead = screen === 'end', won = screen === 'won', finished = dead || won
      subtitle = level() + (game.duel ? '　·　Boss' : '　·　Wave')
      title = won ? 'Campaign complete' : dead ? 'Defeat' : 'Paused'
      body = won ? `<p>${$('name').textContent}　·　${Math.ceil(game.elapsed)} seconds　·　${p.hp} / ${p.max} health</p>`
        : game.duel
        ? `<p>${Math.ceil(game.elapsed)} seconds　·　${game.boss.hp} / ${game.boss.max} boss HP left</p>`
        : dead
        ? `<p>${game.defeated} defeated this wave　·　${game.kills} total</p>`
        : `<p>${game.location}　·　Power ${p.level}　·　${game.kills} defeated</p>`
      body += `
        <p>Best combo　${game.best}${p.mage ? '' : '　·　Parries　' + game.parries}</p>
        ${won ? '' : game.duel ? duelHelp(p.mage) + `<p>${game.stage.tip}</p>` : campaignHelp}`
      const talents = Object.entries(p.talents).map(([name, n]) => name + (n > 1 ? ' ×' + n : ''))
      if (talents.length) body += '<p>' + talents.join('　·　') + '</p>'
      if (!finished)
        body += `<label class="volume">Music
        <input type="range" min="0" max="100" step="5" value="${musicVolume}" aria-label="Music volume">
        <output>${musicVolume}%</output></label>
        <label class="blood"><input type="checkbox" ${game.blood ? 'checked' : ''}> Show blood</label>`
      if (finished) {
        if (dead) buttons.push(['checkpoint', game.duel ? 'Retry boss' : 'Retry wave'])
        else buttons.push(['retry', 'Play again'])
        buttons.push(['restart', 'Choose fighter'])
      } else buttons = [['resume', 'Resume'], ['guide', 'Controls'], ['restart', 'Restart & choose']]
    }
    panel.className = 'panel ' + screen
    panel.innerHTML =
      '<small>✦　' +
      subtitle +
      '　✦</small><h1 id="heading">' +
      title +
      '</h1>' +
      body +
      (buttons.length
        ? '<footer>' +
          buttons
            .map(
              ([id, label], i) => '<button data-id="' + id + '" class="' + (i ? 'alt' : '') + '">' + label + '</button>'
            )
            .join('') +
          '</footer>'
        : '')
    panel.scrollTop = 0
    if (screen !== 'talents') panel.querySelector('button').focus({ preventScroll: true })
  }
  function choose(i) {
    if (!choices[i]) return
    selectTalent(choices[i])
    show('')
  }
  panel.onclick = e => {
    const button = e.target.closest('button')
    if (!button) return
    const id = button.dataset.id
    if (game.screen === 'talents') return choose(Number(id))
    if (id === 'restart') restart()
    if (id === 'checkpoint') retryFight()
    if (id === 'retry') {
      restart()
      chooseHero(game.player.mage)
    }
    show(id === 'guide' ? 'guide' : id === 'back' ? returnTo : '')
  }
  function pause() {
    if (!game.screen) show('pause')
    else if (game.screen === 'pause') show('')
    else if (game.screen === 'guide') show(returnTo)
  }
  $('stop').onclick = pause
  $('help').onclick = () => show('guide')
  let lastVolume = musicVolume
  function volume(value) {
    if (value) lastVolume = value
    setMusicVolume(value)
    $('music').setAttribute('aria-pressed', String(value > 0))
    $('music').title = (value ? 'Mute' : 'Unmute') + ' music (N)'
    const slider = panel.querySelector('input')
    if (slider) {
      slider.value = value
      slider.nextElementSibling.textContent = value + '%'
    }
  }
  panel.oninput = e => {
    if (e.target.type === 'checkbox') game.blood = e.target.checked
    else volume(e.target.valueAsNumber)
  }
  $('music').onclick = () => {
    volume(musicVolume ? 0 : lastVolume)
    $('music').blur()
  }
  function audioButton() {
    toggleMute()
    $('sound').innerHTML = icon(muted ? 'mute' : 'audio')
    $('sound').ariaLabel = muted ? 'Unmute' : 'Mute'
    $('sound').title = $('sound').ariaLabel + ' all audio (M)'
    $('sound').blur()
  }
  $('sound').onclick = audioButton
  function fight() {
    clear()
    $('wave').hidden = game.duel
    $('boss').hidden = !game.duel
    text('phase', level() + (game.duel ? ' · Boss' : ' · Wave'))
    text('encounterTitle', game.duel ? game.stage.name : game.location)
    const bar = $('bar')
    bar.classList.toggle('wave', !game.duel)
    bar.ariaLabel = game.duel ? game.stage.name + ' health' : 'Seconds left'
    bar.ariaValueMax = game.duel ? game.stage.bossHP : game.stage.duration
    $('fighters').hidden = game.active
  }
  function fighter(mage) {
    $('fighters').hidden = true
    $('hud').classList.toggle('mage', mage)
    const name = mage ? 'Lyra' : 'Kaede'
    const portrait = document.querySelector('.portrait img')
    portrait.src = $(mage ? 'lyra' : 'kaede').querySelector('img').src
    portrait.alt = name
    text('name', name)
    text('hint', mage ? 'Freeze with E. Cast Blizzard with R. Shatter with J.' : 'Survive the wave. Then defeat the boss.')
    const labels = { parry: ['blizzard', 'Blizzard'], dash: ['star', 'Blink'], slash: ['fire', 'Fire Ray'], launch: ['frost', 'Frost'], burst: ['storm', 'Tempest'] }
    for (const [id, key, label] of actions) {
      const [symbol, title] = mage && labels[id] || [id, label]
      const button = $(id + 'Button')
      button.querySelector('use').setAttribute('href', '#' + symbol)
      text(button.lastChild, title)
      button.title = title + ' (' + (id === 'slash' ? 'Left mouse button or J' : id === 'parry' ? 'R or K' : key) + ')'
    }
  }
  $('kaede').onclick = () => chooseHero(false)
  $('lyra').onclick = () => chooseHero(true)
  function start() {
    $('fighters').hidden = true
    enableAudio()
    game.active = true
  }
  function press(id, source) {
    if (game.screen) return
    start()
    sources.set(source, id)
    held.add(id)
    // Let defense interrupt a string. Keep rapid taps of different moves in order.
    if (game.player.mage) {
      if (id !== 'slash' && queue[0]?.id === 'slash') queue.shift()
      if (id !== 'dash' && queue.at(-1)?.id === id) return
    } else {
      if (id === 'dash' || id === 'burst' || id === 'parry') queue.length = 0
      if (id === 'launch' && queue.at(-1)?.id === id) return
    }
    const guard = !game.player.mage && (game.player.parry || queue[0]?.id === 'parry')
    if (queue.length < 3) queue.push({ id, wait: guard ? 0.45 : 0.38 })
  }
  function release(id, source) {
    sources.delete(source)
    for (const action of sources.values()) if (action === id) return
    held.delete(id)
  }
  for (const [id, key, label] of actions) {
    const button = document.createElement('button')
    button.id = id + 'Button'
    button.className = 'action'
    button.innerHTML = '<span class="disk">' + icon(id) + '<i></i><kbd>' + key + '</kbd></span><span>' + label + '</span>'
    button.onpointerdown = e => {
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      press(id, e.pointerId)
    }
    button.onlostpointercapture = e => release(id, e.pointerId)
    button.onclick = e => {
      if (e.detail === 0) {
        press(id, 'button')
        release(id, 'button')
      }
    }
    $('actions').append(button)
  }
  function direction() {
    const on = (a, b) => Number(keys.has(a) || keys.has(b))
    input.x = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft') + stickX
    input.z = on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp') + stickY
  }
  window.addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.code
    if (!game.screen && (k === 'Space' || moveKeys.includes(k))) e.preventDefault()
    if (e.repeat) return
    if (k === 'Escape' || k === 'KeyP') return pause()
    if (k === 'KeyM') return audioButton()
    if (k === 'KeyN') return $('music').onclick()
    if (k === 'KeyH' && (!game.screen || game.screen === 'guide')) return game.screen ? pause() : show('guide')
    if (game.screen === 'talents') return choose(Number(e.key) - 1)
    if (game.screen) return
    if (!game.active && (k === 'Digit1' || k === 'Digit2')) return chooseHero(k === 'Digit2')
    if (k === 'KeyF') input.center = true
    if (mapping[k]) press(mapping[k], k)
    if (moveKeys.includes(k)) {
      start()
      keys.add(k)
      direction()
    }
  })
  window.addEventListener('keyup', e => {
    release(mapping[e.code], e.code)
    keys.delete(e.code)
    direction()
  })
  const world = $('world')
  world.oncontextmenu = e => e.preventDefault()
  world.onpointerdown = e => {
    if (game.screen || lookId != null) return
    world.setPointerCapture(e.pointerId)
    lookId = e.pointerId
    lastX = e.clientX
    lastY = e.clientY
    if (e.button === 0 && e.pointerType === 'mouse') press('slash', 'mouse')
  }
  world.onpointermove = e => {
    if (e.pointerId !== lookId) return
    game.turn = null
    game.manual = game.duel ? 0.9 : 4
    if (e.pointerType === 'mouse') {
      if (e.buttons & 1 && !sources.has('mouse')) press('slash', 'mouse')
      if (!(e.buttons & 1)) release('slash', 'mouse')
    }
    game.yaw -= (e.clientX - lastX) * 0.006
    game.pitch = Math.max(-0.1, Math.min(0.62, game.pitch + (e.clientY - lastY) * 0.003))
    lastX = e.clientX
    lastY = e.clientY
  }
  world.onlostpointercapture = e => {
    if (e.pointerId === lookId) {
      lookId = null
      release('slash', 'mouse')
    }
  }
  function moveStick(e) {
    if (e.pointerId !== stickId) return
    const r = stick.getBoundingClientRect()
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2
    const radius = r.width * 0.34
    const len = Math.hypot(dx, dy)
    const strength = Math.min(1, Math.max(0, (len / radius - 0.1) / 0.9))
    stickX = (strength * dx) / (len || 1)
    stickY = (strength * dy) / (len || 1)
    stick.firstChild.style.transform = 'translate(' + stickX * 72 + '%,' + stickY * 72 + '%)'
    direction()
  }
  stick.onpointerdown = e => {
    if (game.screen) return
    start()
    stickId = e.pointerId
    stick.setPointerCapture(stickId)
    moveStick(e)
  }
  stick.onpointermove = moveStick
  stick.onlostpointercapture = () => {
    stickId = null
    stickX = stickY = 0
    stick.firstChild.style.transform = ''
    direction()
  }
  window.addEventListener('blur', () => {
    clear()
    if (game.active && !game.screen) show('pause')
  })

  function text(id, value) {
    const node = typeof id === 'string' ? $(id) : id
    if (node.textContent !== value) node.textContent = value
  }
  function update() {
    const p = game.player
    text('level', 'Power ' + p.level)
    const hp = $('hp')
    if (hp.ariaValueNow !== String(p.hp)) {
      hp.ariaValueMax = p.max
      hp.ariaValueNow = p.hp
      hp.firstElementChild.style.width = (100 * p.hp / p.max) + '%'
      hp.classList.toggle('danger', p.hp <= 300)
      text('hpValue', p.hp + ' / ' + p.max)
    }
    $('xp').style.width = Math.min(1, p.xp / p.need) * 100 + '%'
    const bar = $('bar')
    const won = game.next > 0
    if (game.duel) {
      const m = game.boss, boss = $('boss')
      const health = m.hp / m.max
      bar.style.setProperty('--value', health)
      bar.ariaValueNow = m.hp
      text('bossValue', m.hp + ' / ' + m.max)
      bar.classList.toggle('danger', health < 0.5)
      boss.querySelector('progress').value = m.guard
      text(boss.querySelector('span'), !m.hp ? '' : m.open ? 'Guard broken' : m.wind ? m.label : m.shock ? 'Shockwave' : m.hp < m.max / 2 ? 'Enraged' : '')
    } else {
      const seconds = Math.ceil(game.remaining - 1e-8)
      bar.style.setProperty('--value', game.remaining / game.stage.duration)
      bar.ariaValueNow = seconds
      bar.classList.toggle('danger', seconds <= 5)
      text('timer', won ? 'Won' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'))
      text('count', String(game.defeated))
    }
    $('hurt').style.opacity = p.hurt
    $('combo').hidden = !p.combo
    if (p.combo) {
      text('hits', p.combo + (p.combo === 1 ? ' hit' : ' hits'))
      text('rank', p.rank)
      $('link').hidden = p.linkTime <= 0
      if (p.linkTime > 0) text('link', p.link)
      $('combo').lastElementChild.style.transform = 'scaleX(' + p.chain / 2.7 + ')'
    }
    for (const [id] of actions) $(id + 'Button').classList.toggle('down', held.has(id))
    const channel = $('channel')
    $('hint').hidden = game.active || !$('fighters').hidden
    channel.hidden = !p.casting
    if (!channel.hidden) {
      text(channel.firstChild, 'Blizzard')
      channel.lastChild.style.transform = 'scaleX(' + p.casting.progress + ')'
    }
    text($('slashButton').lastChild, p.mage ? (p.shatter ? 'Shatter' : 'Fire Ray') : p.riposteTime ? 'Riposte' : p.rushTime ? 'Rush' : 'Slash')
    const special = $('launchButton')
    const action = p.mage ? 'Frost' : p.airHits ? 'Meteor' : p.jumps ? 'Plunge' : p.liftTime ? 'Lift' : 'Lunge'
    if (special.lastChild.textContent !== action) {
      text(special.lastChild, action)
      special.title = action + ' (E)'
    }
    special.classList.toggle('ready', !!(p.liftTime || p.airHits))
    const charge = $('burstButton')
    charge.classList.toggle('charging', p.energy < 100)
    const dash = $('dashButton')
    dash.classList.toggle('incoming', p.mage && game.incoming && !p.cooldown)
    $('slashButton').classList.toggle('hunting', p.hunt > 0 || p.shatter > 0)
    const parry = $('parryButton')
    parry.classList.toggle('blocking', p.parry > 0)
    parry.classList.toggle('incoming', !p.mage && game.incoming && !p.parryCooldown)
    parry.classList.toggle('perfect', !p.mage && game.precise && !p.parryCooldown)
    for (const [button, amount, label] of [
      [special, 1 - p.frost / p.frostDelay, p.frost.toFixed(1)],
      [charge, p.energy / 100, Math.floor(p.energy) + '%'],
      p.mage ? [parry, 1 - p.blizzard / spells.blizzard.cooldown, p.blizzard.toFixed(1)]
        : [parry, 1 - p.parryCooldown / p.parryDelay, p.parryCooldown.toFixed(1)],
      [dash, 1 - p.cooldown / p.delay, p.cooldown.toFixed(1)],
    ]) {
      const node = button.querySelector('i')
      const str = amount < 1 ? label : ''
      if (node.textContent !== str) node.textContent = str
      node.style.setProperty('--amount', amount * 100 + '%')
    }
    $('toast').hidden = won || game.messageTime <= 0
    $('victory').hidden = !won || game.messageTime <= 0
    if (game.messageTime > 0) {
      text(won ? 'winTitle' : 'toast', game.message)
      if (won) text('winCount', 'Next boss · ' + game.stage.name)
    }
  }
  return { input, update, show, fighter, fight }
}
