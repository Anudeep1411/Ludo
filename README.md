# Ludo Social

A mobile-friendly, real-time Ludo room for 2–4 friends, with playful challenges after captures and at the end of a game.

## Run it locally

1. Install Node.js 18 or newer.
2. In this folder, run `npm install`.
3. Run `npm start`.
4. Open `http://localhost:3000`.

To play with friends in other places, deploy this Node app to a public host that supports persistent Node processes and WebSockets. Share the deployed URL; one player creates a room and sends the room code or invite link. Room state currently lives in server memory, so restarting the server clears active rooms.

## Included

- Private five-character room codes and invite links
- Live room membership, dice rolls, turns, token captures, and game results
- 2–4 player Ludo with four tokens per player, safe squares, home lanes, and exact finishing rolls
- A light challenge for a player each time one of their tokens is captured, plus one for every non-winner at game end
- Challenge completion tracking and reconnect support for the same browser
- Responsive layout for phones and larger screens

Challenges are short, optional, and designed to stay friendly.
