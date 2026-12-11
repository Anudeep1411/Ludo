const path = require('node:path');
const http = require('node:http');
const express = require('express');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });
const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.get('/healthz', (_req, res) => res.status(200).send('ok'));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const TRACK = [
  [6,13],[6,12],[6,11],[6,10],[6,9],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8],[0,7],[0,6],
  [1,6],[2,6],[3,6],[4,6],[5,6],[6,5],[6,4],[6,3],[6,2],[6,1],[6,0],[7,0],[8,0],
  [8,1],[8,2],[8,3],[8,4],[8,5],[9,6],[10,6],[11,6],[12,6],[13,6],[14,6],[14,7],[14,8],
  [13,8],[12,8],[11,8],[10,8],[9,8],[8,9],[8,10],[8,11],[8,12],[8,13],[8,14],[7,14],[6,14]
];
const COLORS = [
  { id: 'red', label: 'Red', start: 0, lane: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]] },
  { id: 'green', label: 'Green', start: 13, lane: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]] },
  { id: 'yellow', label: 'Yellow', start: 26, lane: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]] },
  { id: 'blue', label: 'Blue', start: 39, lane: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]] }
];
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);
const CHALLENGES = [
  'Tell a short joke.',
  'Talk like a robot for five seconds.',
  'Name a movie you love and cheer for it.',
  'Make an animal sound and let everyone guess.',
  'Hum a song you like for five seconds.',
  'Commentate the next turn like a sports announcer.',
  'Give the next winner a funny compliment.',
  'Try saying a tongue twister.',
  'Describe your favourite food for ten seconds.',
  'Strike a superhero pose.',
  'Dance for five seconds while clapping.',
  'Try saying your name backwards.',
  'Ask everyone a quick riddle.',
  'Share one good thing that happened today.',
  'Clap three times before your next roll.',
  'Make a funny pose for the group.',
  'Act out a famous movie moment.',
  'Give a ten-second news report about this Ludo game.'
];

const rooms = new Map();
const randomTask = () => CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)];
const cleanName = (name) => String(name || '').trim().replace(/[<>]/g, '').slice(0, 18);
const cleanKey = (key) => String(key || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
const cleanCode = (code) => String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
const publicRoom = (room, key) => ({
  code: room.code,
  hostKey: room.hostKey,
  youKey: key,
  players: room.players.map(({ key: playerKey, ...player }) => ({ ...player, key: playerKey, isHost: playerKey === room.hostKey })),
  game: room.game
});
const sendRoom = (room) => io.to(room.code).emit('room:update', publicRoom(room, null));

function newCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do { code = Array.from({ length: 5 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join(''); }
  while (rooms.has(code));
  return code;
}

function playerIndex(room, key) { return room.players.findIndex((player) => player.key === key); }
function currentPlayer(room) { return room.players.find((player) => player.key === room.game.currentKey); }
function trackAt(player, progress) { return (COLORS.find((color) => color.id === player.color).start + progress) % TRACK.length; }
function canMove(player, token, dice) {
  if (token === -1) return dice === 6;
  return token + dice <= 57;
}
function rotateTurn(room) {
  const count = room.players.length;
  if (!count) return;
  let idx = Math.max(0, playerIndex(room, room.game.currentKey));
  for (let step = 1; step <= count; step += 1) {
    const candidate = room.players[(idx + step) % count];
    if (candidate.connected) { room.game.currentKey = candidate.key; break; }
  }
  room.game.diceValue = null;
  room.game.legalTokens = [];
  room.game.lastRoll = null;
}

function addTask(player, text, reason) {
  const task = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, text, reason, done: false };
  player.tasks.push(task);
  return task;
}

function resetGame(room) {
  const active = room.players.filter((player) => player.connected);
  if (active.length < 2) return false;
  room.players = room.players.filter((player) => player.connected);
  room.players.forEach((player, index) => {
    player.color = COLORS[index].id;
    player.tokens = [-1, -1, -1, -1];
    player.tasks = [];
  });
  room.game = {
    status: 'playing', currentKey: room.players[0].key, diceValue: null,
    legalTokens: [], lastRoll: null, winnerKey: null, turnNumber: 1, lastEvent: null, eventId: 0
  };
  return true;
}

function connectPlayer(socket, room, name, key) {
  const existing = playerIndex(room, key);
  if (existing >= 0) {
    room.players[existing].name = name || room.players[existing].name;
    room.players[existing].connected = true;
  } else {
    if (room.players.length >= 4) return { error: 'This room already has four players.' };
    if (room.game.status !== 'waiting') return { error: 'This game has already started.' };
    const color = COLORS[room.players.length];
    room.players.push({ key, name, color: color.id, connected: true, tokens: [-1,-1,-1,-1], tasks: [] });
  }
  socket.join(room.code);
  socket.data.roomCode = room.code;
  socket.data.playerKey = key;
  socket.emit('room:state', publicRoom(room, key));
  sendRoom(room);
  return { ok: true };
}

io.on('connection', (socket) => {
  socket.emit('server:ready');

  socket.on('room:create', ({ name, key } = {}) => {
    name = cleanName(name); key = cleanKey(key);
    if (!name || key.length < 8) return socket.emit('app:error', 'Enter your name to continue.');
    const code = newCode();
    const room = { code, hostKey: key, players: [], game: { status: 'waiting', currentKey: null, diceValue: null, legalTokens: [], lastRoll: null, winnerKey: null, turnNumber: 0, lastEvent: null, eventId: 0 } };
    rooms.set(code, room);
    connectPlayer(socket, room, name, key);
  });

  socket.on('room:join', ({ code, name, key } = {}) => {
    name = cleanName(name); key = cleanKey(key); code = cleanCode(code);
    if (!name || key.length < 8) return socket.emit('app:error', 'Enter your name to continue.');
    const room = rooms.get(code);
    if (!room) return socket.emit('app:error', 'Room not found. Check the code and try again.');
    const result = connectPlayer(socket, room, name, key);
    if (result.error) socket.emit('app:error', result.error);
  });

  socket.on('game:start', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.hostKey !== socket.data.playerKey) return socket.emit('app:error', 'Only the room host can start the game.');
    if (!resetGame(room)) return socket.emit('app:error', 'At least two players must be online to play.');
    sendRoom(room);
  });

  socket.on('game:roll', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.game.status !== 'playing') return;
    const game = room.game;
    if (game.currentKey !== socket.data.playerKey || game.diceValue !== null) return;
    const player = currentPlayer(room);
    if (!player || !player.connected) return;
    const dice = Math.floor(Math.random() * 6) + 1;
    const legalTokens = player.tokens.map((token, index) => canMove(player, token, dice) ? index : -1).filter((index) => index >= 0);
    game.diceValue = dice;
    game.legalTokens = legalTokens;
    game.lastRoll = { key: player.key, name: player.name, value: dice };
    if (!legalTokens.length) {
      game.lastEvent = { type: 'blocked', text: `${player.name} rolled a ${dice}, but has no move.`, id: ++game.eventId };
      sendRoom(room);
      setTimeout(() => {
        if (rooms.get(room.code) !== room || room.game.diceValue !== dice || room.game.currentKey !== player.key) return;
        if (dice !== 6) rotateTurn(room);
        else { room.game.diceValue = null; room.game.legalTokens = []; room.game.lastRoll = null; }
        sendRoom(room);
      }, 1300);
      return;
    }
    sendRoom(room);
  });

  socket.on('game:move', ({ tokenIndex } = {}) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || room.game.status !== 'playing') return;
    const game = room.game;
    if (game.currentKey !== socket.data.playerKey || !Number.isInteger(tokenIndex) || !game.legalTokens.includes(tokenIndex)) return;
    const player = currentPlayer(room);
    const oldProgress = player.tokens[tokenIndex];
    const progress = oldProgress === -1 ? 0 : oldProgress + game.diceValue;
    player.tokens[tokenIndex] = progress;
    let captured = null;
    if (progress >= 0 && progress <= 51) {
      const trackIndex = trackAt(player, progress);
      if (!SAFE.has(trackIndex)) {
        for (const opponent of room.players) {
          if (opponent.key === player.key) continue;
          for (let i = 0; i < opponent.tokens.length; i += 1) {
            const otherProgress = opponent.tokens[i];
            if (otherProgress >= 0 && otherProgress <= 51 && trackAt(opponent, otherProgress) === trackIndex) {
              opponent.tokens[i] = -1;
              const task = addTask(opponent, randomTask(), 'Token captured');
              captured = { playerName: opponent.name, task, tokenIndex: i };
            }
          }
        }
      }
    }
    const finished = player.tokens.filter((token) => token === 57).length;
    if (finished === 4) {
      game.status = 'finished';
      game.winnerKey = player.key;
      game.currentKey = player.key;
      game.diceValue = null;
      game.legalTokens = [];
      game.lastRoll = null;
      const loserTasks = [];
      for (const other of room.players) {
        if (other.key !== player.key) loserTasks.push({ name: other.name, task: addTask(other, randomTask(), 'Game ended') });
      }
      game.lastEvent = { type: 'winner', playerName: player.name, loserTasks, id: ++game.eventId };
      sendRoom(room);
      return;
    }
    if (captured) game.lastEvent = { type: 'capture', actorName: player.name, targetName: captured.playerName, task: captured.task, id: ++game.eventId };
    else game.lastEvent = { type: 'move', actorName: player.name, tokenIndex: tokenIndex + 1, id: ++game.eventId };
    const rolledSix = game.diceValue === 6;
    game.diceValue = null;
    game.legalTokens = [];
    game.lastRoll = null;
    if (rolledSix || captured) {
      game.currentKey = player.key;
      game.turnNumber += 1;
    } else {
      rotateTurn(room);
      game.turnNumber += 1;
    }
    sendRoom(room);
  });

  socket.on('task:done', ({ taskId } = {}) => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    const player = room.players.find((entry) => entry.key === socket.data.playerKey);
    const task = player?.tasks.find((entry) => entry.id === taskId);
    if (!task) return;
    task.done = true;
    sendRoom(room);
  });

  socket.on('room:leave', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return socket.emit('room:left');
    const player = room.players.find((entry) => entry.key === socket.data.playerKey);
    if (player) player.connected = false;
    if (room.game.status === 'playing' && room.game.currentKey === socket.data.playerKey) rotateTurn(room);
    if (player?.key === room.hostKey) {
      const nextHost = room.players.find((entry) => entry.connected);
      if (nextHost) room.hostKey = nextHost.key;
    }
    socket.leave(room.code);
    socket.data.roomCode = null;
    socket.data.playerKey = null;
    socket.emit('room:left');
    sendRoom(room);
  });

  socket.on('disconnect', () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room) return;
    const player = room.players.find((entry) => entry.key === socket.data.playerKey);
    if (player) player.connected = false;
    if (room.game.status === 'playing' && room.game.currentKey === socket.data.playerKey) {
      rotateTurn(room);
      room.game.lastEvent = { type: 'disconnect', text: `${player?.name || 'A player'} disconnected. The turn moved on.`, id: ++room.game.eventId };
    }
    if (player?.key === room.hostKey) {
      const nextHost = room.players.find((entry) => entry.connected);
      if (nextHost) room.hostKey = nextHost.key;
    }
    sendRoom(room);
  });
});

server.listen(PORT, () => console.log(`Ludo Snehithulu listening on ${PORT}`));
