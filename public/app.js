const app = document.getElementById('app');
const socket = io();
const TRACK = [
  [6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6],
  [1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],
  [8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],
  [13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14]
];
const COLORS = [
  { id:'red', name:'Red', start:0, lane:[[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]], yard:[[11,2],[11,4],[13,2],[13,4]] },
  { id:'green', name:'Green', start:13, lane:[[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]], yard:[[1,2],[1,4],[3,2],[3,4]] },
  { id:'yellow', name:'Yellow', start:26, lane:[[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]], yard:[[1,10],[1,12],[3,10],[3,12]] },
  { id:'blue', name:'Blue', start:39, lane:[[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]], yard:[[11,10],[11,12],[13,10],[13,12]] }
];
const SAFE = new Set([0,8,13,21,26,34,39,47]);
const DICE = ['','⚀','⚁','⚂','⚃','⚄','⚅'];
const colorFor = (id) => COLORS.find((color) => color.id === id) || COLORS[0];
const keyStorage = 'ludo-social-player-key';
let myKey = localStorage.getItem(keyStorage);
if (!myKey) {
  myKey = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  localStorage.setItem(keyStorage, myKey);
}
const queryCode = new URLSearchParams(location.search).get('room') || '';
const savedCode = localStorage.getItem('ludo-social-room-code') || queryCode;
let appState = {
  connected: false,
  room: null,
  name: localStorage.getItem('ludo-social-name') || '',
  joinCode: savedCode.toUpperCase().slice(0, 5),
  toastTimer: null,
  dismissedEvent: null,
  autoJoinAttempted: false
};

socket.on('connect', () => {
  appState.connected = true;
  render();
  if (!appState.autoJoinAttempted && savedCode && appState.name) {
    appState.autoJoinAttempted = true;
    socket.emit('room:join', { code:savedCode, name:appState.name, key:myKey });
  }
});
socket.on('disconnect', () => { appState.connected = false; render(); });
socket.on('room:state', (room) => {
  appState.room = room;
  myKey = room.youKey || myKey;
  localStorage.setItem(keyStorage, myKey);
  localStorage.setItem('ludo-social-room-code', room.code);
  render();
});
socket.on('room:update', (room) => {
  if (!appState.room || room.code !== appState.room.code) return;
  appState.room = { ...room, youKey:myKey };
  render();
});
socket.on('room:left', () => {
  appState.room = null;
  appState.dismissedEvent = null;
  localStorage.removeItem('ludo-social-room-code');
  history.replaceState({}, '', location.pathname);
  render();
});
socket.on('app:error', (message) => {
  if (message.startsWith('Room not found')) {
    localStorage.removeItem('ludo-social-room-code');
    appState.autoJoinAttempted = true;
  }
  showToast(message);
});

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
}
function showToast(message) {
  const root = document.getElementById('toast-root');
  root.innerHTML = `<div class="toast">${esc(message)}</div>`;
  clearTimeout(appState.toastTimer);
  appState.toastTimer = setTimeout(() => { root.innerHTML = ''; }, 3000);
}
function member(key) { return appState.room?.players.find((player) => player.key === key); }
function me() { return member(myKey); }
function initials(name) { return String(name || '?').trim().slice(0,1).toUpperCase(); }
function saveName(value) { appState.name = value; localStorage.setItem('ludo-social-name', value); }
function ensureName() {
  const field = document.getElementById('name');
  const value = field?.value.trim() || '';
  if (!value) { field?.focus(); showToast('Please enter your name first.'); return null; }
  saveName(value);
  return value;
}
function brand() {
  return `<a class="brand" href="/" aria-label="Ludo Social home"><span class="brand-mark"><i></i><i></i><i></i><i></i></span><span>Ludo Social</span></a>`;
}
function connectionPill() {
  return `<div class="online-pill"><i class="online-dot" style="${appState.connected ? '' : 'background:#f17983;box-shadow:0 0 12px #f17983'}"></i>${appState.connected ? 'ONLINE' : 'RECONNECTING'}</div>`;
}
function topbar() {
  return `<header class="topbar">${brand()}${connectionPill()}</header>`;
}

function renderHome() {
  return `<div class="app-shell">
    ${topbar()}
    <main>
      <section class="hero">
        <div class="hero-copy">
          <span class="eyebrow"><span>✦</span> YOUR FRIEND GROUP, IN ONE ROOM</span>
          <h1>Same crew.<br><span>New rivalries.</span></h1>
          <p>Play Ludo live with your friends, wherever they are. Roll the dice, cut a token and give someone a playful challenge.</p>
        </div>
        <div class="hero-art" aria-hidden="true"><div class="art-glow"></div><div class="mini-board"><div class="m-red"><i class="mini-piece"></i></div><div class="m-green"><i class="mini-piece"></i></div><div class="m-green"><i class="mini-piece"></i></div><div class="m-blue"><i class="mini-piece"></i></div><div class="m-center"></div><div class="m-yellow"><i class="mini-piece"></i></div><div class="m-blue"><i class="mini-piece"></i></div><div class="m-red"><i class="mini-piece"></i></div><div class="m-yellow"><i class="mini-piece"></i></div></div><div class="floating-die">⚄</div></div>
      </section>
      <section class="home-lower">
        <article class="panel">
          <div class="panel-heading"><span class="panel-icon">＋</span><h2>Start a new room</h2></div>
          <p class="subcopy">Create a private room and invite up to three friends.</p>
          <label class="field-label" for="name">Your name</label>
          <input id="name" class="input" maxlength="18" placeholder="e.g. Alex" value="${esc(appState.name)}" autocomplete="nickname">
          <button id="create-room" class="button button-primary wide" ${appState.connected ? '' : 'disabled'}>Create room <span aria-hidden="true">↗</span></button>
        </article>
        <article class="panel">
          <div class="panel-heading"><span class="panel-icon">⌂</span><h2>Join your friends</h2></div>
          <p class="subcopy">Got a room code? Enter it to jump straight into the lobby.</p>
          <label class="field-label" for="join-code">Your name</label>
          <input id="join-name" class="input" maxlength="18" placeholder="e.g. Alex" value="${esc(appState.name)}" autocomplete="nickname">
          <label class="field-label" for="join-code">Room code</label>
          <div class="join-row"><input id="join-code" class="input" maxlength="5" placeholder="ABCDE" value="${esc(appState.joinCode)}" autocomplete="off" inputmode="text"><button id="join-room" class="button button-secondary" ${appState.connected ? '' : 'disabled'}>Join room</button></div>
        </article>
      </section>
      <p class="footnote">Free to play · Best with 2–4 friends · Made for phones and laptops</p>
    </main>
  </div>`;
}

function playerRow(player) {
  const color = colorFor(player.color);
  return `<div class="player-row ${player.connected ? '' : 'offline'}"><div class="avatar" style="--player-color:var(--${color.id})">${esc(initials(player.name))}</div><div class="player-meta"><strong>${esc(player.name)}</strong><small>${color.name} · ${player.connected ? 'Connected' : 'Offline'}</small></div>${player.isHost ? '<span class="player-badge">HOST</span>' : ''}</div>`;
}
function renderLobby() {
  const room = appState.room;
  const isHost = room.hostKey === myKey;
  const waiting = Math.max(0, 4 - room.players.length);
  const inviteUrl = `${location.origin}${location.pathname}?room=${room.code}`;
  return `<div class="app-shell">
    ${topbar()}
    <main class="room-layout">
      <section class="panel">
        <span class="eyebrow">PRIVATE ROOM</span>
        <h2 style="margin-top:10px;font-size:27px">Your crew is almost here.</h2>
        <p class="subcopy" style="margin-top:8px">Share the code or invite link. The game starts when at least two players are connected.</p>
        <div class="room-code-row"><div><small>ROOM CODE</small><strong class="room-code">${esc(room.code)}</strong></div><button id="copy-code" class="button button-secondary button-small">Copy code</button></div>
        <div class="room-actions" style="margin-top:-10px"><button id="copy-link" class="ghost-button">Copy invite link</button><small>Friends can open the link on their phone and join with this code.</small></div>
        <div class="players-head"><h3>Players</h3><span>${room.players.filter((p) => p.connected).length}/4 connected</span></div>
        <div class="player-list">${room.players.map(playerRow).join('')}</div>
        ${waiting ? `<div class="seat-list">${Array.from({length:waiting}, () => '<div class="seat">Waiting for a friend</div>').join('')}</div>` : ''}
        <div class="room-actions">${isHost ? `<button id="start-game" class="button button-primary" ${room.players.filter((p) => p.connected).length < 2 ? 'disabled' : ''}>Start game <span aria-hidden="true">↗</span></button><small>${room.players.filter((p) => p.connected).length < 2 ? 'Waiting for at least one more player.' : 'Everyone in? Let the rivalry begin.'}</small>` : '<small>The host will start the game when everyone is ready.</small>'}</div>
        <button id="leave-room" class="ghost-button" style="margin-top:17px">Leave room</button>
      </section>
      <aside class="panel">
        <div class="panel-heading"><span class="panel-icon">✦</span><h2>Quick rules</h2></div>
        <p class="subcopy">A little Ludo, a little friendly chaos.</p>
        <div class="rules-list">
          <div class="rule"><span class="rule-number">1</span><span>Roll a <strong>6</strong> to bring a token onto the board.</span></div>
          <div class="rule"><span class="rule-number">2</span><span>Move your tokens around the track and into your home lane. Finish all four to win.</span></div>
          <div class="rule"><span class="rule-number">3</span><span>Capture a friend's token and they get a playful challenge.</span></div>
          <div class="rule"><span class="rule-number">4</span><span>At the end, every player who didn't win gets one more challenge.</span></div>
        </div>
      </aside>
    </main>
  </div>`;
}

function cellKey(row, col) { return `${row},${col}`; }
function buildBoard(game) {
  const trackMap = new Map(TRACK.map((point, index) => [cellKey(...point), index]));
  const laneMap = new Map();
  for (const color of COLORS) color.lane.forEach((point, index) => laneMap.set(cellKey(...point), { color:color.id, index }));
  const yardMap = new Map();
  for (const color of COLORS) color.yard.forEach((point, index) => yardMap.set(cellKey(...point), { color:color.id, index }));
  const pieceMap = new Map();
  for (const player of appState.room.players) {
    const color = colorFor(player.color);
    player.tokens.forEach((progress, tokenIndex) => {
      let point = null;
      if (progress === -1) point = color.yard[tokenIndex];
      else if (progress <= 51) point = TRACK[(color.start + progress) % TRACK.length];
      else point = color.lane[Math.min(progress - 52, 5)];
      const key = cellKey(...point);
      const list = pieceMap.get(key) || [];
      list.push({ player, tokenIndex });
      pieceMap.set(key, list);
    });
  }

  const cells = [];
  for (let row = 0; row < 15; row += 1) {
    for (let col = 0; col < 15; col += 1) {
      const key = cellKey(row,col);
      const trackIndex = trackMap.get(key);
      const lane = laneMap.get(key);
      const yard = yardMap.get(key);
      let className = 'board-cell';
      if (row >= 9 && col <= 5) className += ' home-red';
      else if (row <= 5 && col <= 5) className += ' home-green';
      else if (row <= 5 && col >= 9) className += ' home-yellow';
      else if (row >= 9 && col >= 9) className += ' home-blue';
      if (trackIndex !== undefined) {
        className += ' track';
        if (SAFE.has(trackIndex)) className += ' safe';
        const startColor = COLORS.find((color) => color.start === trackIndex);
        if (startColor) className += ` start-${startColor.id}`;
      }
      if (lane) className += ` path-${lane.color}`;
      if (row === 7 && col === 7) className += ' center-cell';
      let extra = '';
      if (yard) extra += '<span class="yard-slot"></span>';
      const pieces = pieceMap.get(key) || [];
      if (pieces.length) {
        extra += `<span class="piece-stack">${pieces.map(({player,tokenIndex}) => {
          const selectable = player.key === myKey && game.currentKey === myKey && game.legalTokens.includes(tokenIndex);
          const title = `${player.name}'s token ${tokenIndex + 1}${selectable ? ' — choose to move' : ''}`;
          return `<button class="piece ${esc(player.color)} ${selectable ? 'movable' : ''}" type="button" title="${esc(title)}" aria-label="${esc(title)}" data-move="${selectable ? tokenIndex : ''}" ${selectable ? '' : 'disabled'}></button>`;
        }).join('')}</span>`;
      }
      cells.push(`<div class="${className}" data-cell="${key}">${extra}</div>`);
    }
  }
  return cells.join('');
}

function taskCard(task) {
  return `<div class="task-card"><p>${esc(task.text)}<small>${esc(task.reason)}</small></p><button class="done-button" data-task="${esc(task.id)}" ${task.done ? 'disabled' : ''}>${task.done ? 'Done ✓' : 'Done'}</button></div>`;
}
function renderEvent(game) {
  const event = game.lastEvent;
  if (!event) return `<section class="panel event-panel"><div class="event-title">✦ GAME ACTIVITY</div><div class="event-text">Roll a six to bring a token out, then race to the finish.</div></section>`;
  const capture = event.type === 'capture';
  let text = event.text || '';
  if (event.type === 'capture') text = `${event.actorName} captured ${event.targetName}'s token.`;
  if (event.type === 'move') text = `${event.actorName} moved token ${event.tokenIndex}.`;
  if (event.type === 'winner') text = `${event.playerName} finished all four tokens and won the game!`;
  const task = capture ? `<div class="event-task"><strong>${esc(event.targetName)}'s challenge:</strong> ${esc(event.task.text)}</div>` : '';
  return `<section class="panel event-panel ${capture ? 'capture' : ''}"><div class="event-title">${capture ? '✦ TOKEN CAPTURED' : event.type === 'winner' ? '🏆 GAME OVER' : '✦ GAME ACTIVITY'}</div><div class="event-text">${esc(text)}</div>${task}</section>`;
}
function renderGame() {
  const room = appState.room;
  const game = room.game;
  const self = me();
  const current = member(game.currentKey);
  const isMyTurn = game.status === 'playing' && game.currentKey === myKey;
  const tasks = self?.tasks || [];
  const finishedCount = self?.tokens.filter((token) => token === 57).length || 0;
  const winner = member(game.winnerKey);
  const canRoll = isMyTurn && game.diceValue === null;
  const inviteUrl = `${location.origin}${location.pathname}?room=${room.code}`;
  return `<div class="app-shell">
    ${topbar()}
    <main>
      <header class="game-top">
        <div class="game-title"><div class="brand-mark"><i></i><i></i><i></i><i></i></div><div><h1>${game.status === 'finished' ? 'Game over' : 'Ludo time'}</h1><p>Room ${esc(room.code)} · ${room.players.length} players</p></div></div>
        <div class="game-controls"><button id="copy-code" class="ghost-button">Room code</button><button id="copy-link" class="ghost-button">Invite friends</button><button id="leave-room" class="ghost-button">Leave</button></div>
      </header>
      <section class="turn-strip">
        <div class="turn-who"><span class="turn-dot" style="--player-color:var(--${current ? esc(current.color) : 'lime'})"></span><div><strong>${game.status === 'finished' ? `${esc(winner?.name || 'A player')} won!` : `${esc(current?.name || 'Waiting')}’s turn`}</strong><small>${game.status === 'finished' ? `You finished ${finishedCount} of your tokens.` : isMyTurn ? (game.diceValue === null ? 'Roll the dice to play your turn.' : 'Choose one of the glowing tokens.') : 'Waiting for their move…'}</small></div></div>
        <div class="turn-right">${game.status === 'finished' ? 'Start a rematch from the host device.' : game.diceValue ? `${esc(game.lastRoll?.name || '')} rolled ${game.diceValue}` : '🎲 Online with your friends'}</div>
      </section>
      <section class="game-layout">
        <div class="board-wrap"><div class="ludo-board" aria-label="Ludo board">${buildBoard(game)}</div></div>
        <aside class="game-sidebar">
          <section class="panel dice-panel"><div><h2>${game.status === 'finished' ? 'One more round?' : isMyTurn ? 'Your move' : `${esc(current?.name || 'Player')} is up`}</h2><p>${game.status === 'finished' ? 'Ready to run it back?' : game.diceValue ? 'Choose a glowing token on the board.' : isMyTurn ? 'Tap roll to see what you get.' : 'Their turn will update here live.'}</p></div><div class="dice-face">${game.diceValue ? DICE[game.diceValue] : '⚄'}</div>
            ${game.status === 'finished' ? (room.hostKey === myKey ? '<button id="start-game" class="button button-primary roll-button">Play again</button>' : '<button class="button button-primary roll-button" disabled>Waiting for host</button>') : `<button id="roll-dice" class="button ${canRoll ? 'button-primary' : 'button-secondary'} roll-button" ${canRoll ? '' : 'disabled'}>${game.diceValue ? 'Choose a token' : isMyTurn ? 'Roll dice' : 'Waiting for turn'}</button>`}
          </section>
          <section class="panel score-panel"><div class="side-heading"><h2>Players</h2><span>${room.players.length} in room</span></div><div class="score-list">${room.players.map((player) => `<div class="score-item ${player.key === game.currentKey && game.status === 'playing' ? 'active' : ''}" style="--player-color:var(--${esc(player.color)})"><i class="score-piece"></i><span class="score-name">${esc(player.name)}${player.key === myKey ? ' (you)' : ''}</span><span class="score-count">${player.tokens.filter((token) => token === 57).length}/4 home</span></div>`).join('')}</div></section>
          <section class="panel tasks-panel"><div class="side-heading"><h2>Your challenges</h2><span>${tasks.length} total</span></div><div class="task-list">${tasks.length ? tasks.slice().reverse().map(taskCard).join('') : '<div class="empty-state">No challenges yet. Capture a token or finish the game to get one.</div>'}</div></section>
          ${renderEvent(game)}
        </aside>
      </section>
      <p class="footer-note">Safe, silly challenges only. Have fun and be kind.</p>
    </main>
  </div>${eventModal(game)}`;
}

function eventModal(game) {
  const event = game.lastEvent;
  if (!event || event.id === appState.dismissedEvent || !['capture','winner'].includes(event.type)) return '';
  const capture = event.type === 'capture';
  return `<div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="event-modal-title"><button class="modal-dismiss" aria-label="Dismiss challenge"></button><div class="modal-card"><div class="modal-icon">${capture ? '✦' : '🏆'}</div><h2 id="event-modal-title">${capture ? 'Token captured!' : `${esc(event.playerName)} wins!`}</h2><p>${capture ? `${esc(event.targetName)} got caught out. Add a little fun to the game with this challenge:` : 'The rest of the crew gets one final challenge each.'}</p>${capture ? `<div class="modal-task"><strong>${esc(event.targetName)}:</strong><br>${esc(event.task.text)}</div>` : `<div class="modal-task">${event.loserTasks.map((item) => `<strong>${esc(item.name)}:</strong> ${esc(item.task.text)}`).join('<br><br>')}</div>`}<button id="dismiss-event" class="button button-primary">Let’s play</button></div></div>`;
}

function copyText(text, success) {
  const fallback = () => {
    const input = document.createElement('textarea');
    input.value = text; input.style.position = 'fixed'; input.style.opacity = '0';
    document.body.appendChild(input); input.select(); document.execCommand('copy'); input.remove();
    showToast(success);
  };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => showToast(success)).catch(fallback);
  else fallback();
}
function setNameInput(id) {
  const input = document.getElementById(id);
  if (input) input.addEventListener('input', () => saveName(input.value));
}
function attachHomeEvents() {
  setNameInput('name');
  setNameInput('join-name');
  const joinCode = document.getElementById('join-code');
  joinCode?.addEventListener('input', () => { appState.joinCode = joinCode.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5); joinCode.value = appState.joinCode; });
  document.getElementById('create-room')?.addEventListener('click', () => {
    const name = ensureName();
    if (name) socket.emit('room:create', { name, key:myKey });
  });
  document.getElementById('join-room')?.addEventListener('click', () => {
    const name = ensureName();
    const code = document.getElementById('join-code')?.value.trim().toUpperCase();
    if (!name) return;
    if (!code || code.length !== 5) { showToast('Enter the 5-character room code.'); document.getElementById('join-code')?.focus(); return; }
    appState.joinCode = code;
    socket.emit('room:join', { name, code, key:myKey });
  });
  document.getElementById('join-code')?.addEventListener('keydown', (event) => { if (event.key === 'Enter') document.getElementById('join-room')?.click(); });
}
function attachRoomEvents() {
  document.getElementById('copy-code')?.addEventListener('click', () => copyText(appState.room.code, 'Room code copied.'));
  document.getElementById('copy-link')?.addEventListener('click', () => copyText(`${location.origin}${location.pathname}?room=${appState.room.code}`, 'Invite link copied.'));
  document.getElementById('start-game')?.addEventListener('click', () => socket.emit('game:start'));
  document.getElementById('leave-room')?.addEventListener('click', () => socket.emit('room:leave'));
  document.querySelectorAll('[data-move]').forEach((button) => button.addEventListener('click', () => {
    const tokenIndex = Number(button.dataset.move);
    if (Number.isInteger(tokenIndex)) socket.emit('game:move', { tokenIndex });
  }));
  document.getElementById('roll-dice')?.addEventListener('click', () => socket.emit('game:roll'));
  document.querySelectorAll('[data-task]').forEach((button) => button.addEventListener('click', () => socket.emit('task:done', { taskId:button.dataset.task })));
  document.getElementById('dismiss-event')?.addEventListener('click', dismissEvent);
  document.querySelector('.modal-dismiss')?.addEventListener('click', dismissEvent);
}
function dismissEvent() {
  appState.dismissedEvent = appState.room?.game.lastEvent?.id ?? null;
  render();
}
function render() {
  if (!appState.room) {
    app.innerHTML = renderHome();
    attachHomeEvents();
    return;
  }
  if (appState.room.game.status === 'waiting') {
    app.innerHTML = renderLobby();
    attachRoomEvents();
    return;
  }
  app.innerHTML = renderGame();
  attachRoomEvents();
}

render();
