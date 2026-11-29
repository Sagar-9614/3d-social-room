# 3D Multiplayer Social Room — First Playable Prototype

Live demo (static frontend): https://sagar-9614.github.io/3d-social-room/

Repository: https://github.com/Sagar-9614/3d-social-room

Browser-based 3D social room (Three.js + Colyseus). First milestone: create/join rooms, real-time movement sync, chat, player list, owner kick.

## Tech
- Frontend: HTML/CSS/JS, Three.js (isometric), vanilla JS
- Backend: Node.js + Express + Colyseus (WebSocket)
- Physics: (planned) Rapier — not integrated in this prototype
- Database: (planned) PostgreSQL + Redis — not used in this prototype (in-memory state)

## Setup
```bash
cd socialroom
npm install
cp .env.example .env   # optional
npm start
```
Server starts on http://0.0.0.0:2567 (configurable via PORT).

## Frontend
Served by Express from /public. Open http://localhost:2567 in a browser.

## Test multiplayer (two browsers)
1. Open Browser A: http://localhost:2567
2. Enter name, click "Create Room".
3. Copy the URL (or use the room ID + token shown).
4. Open Browser B (or incognito / second device): paste the invite URL.
5. Enter name, click "Join Room".
6. Move with WASD/Arrows in Browser A; Browser B should see the character move.
7. Use chat input to send messages; they appear in both.

## Controls
- Desktop: WASD / Arrow keys move; mouse wheel zoom; page drag not required.
- Mobile: virtual joystick (bottom-right) appears on touch devices; pinch to zoom.

## Owner controls
The room creator is host (crown). Host sees a "Kick" button next to other players in the player list.

## Max players
10 per room (server-enforced via Colyseus maxClients).

## Serverless mode (GitHub Pages + Firebase)

To run without your own backend on GitHub Pages:

1. Create a Firebase project and enable Anonymous Auth + Realtime Database.
2. Put your config in `public/index.html` (`window.FIREBASE_CONFIG`).
3. Rebuild/copy `public/` to `docs/` and push to GitHub.
4. GitHub Pages will use Firebase for room state sync.

## Not yet implemented
- Rapier physics (movement is kinematic on a plane)
- PostgreSQL / Redis persistence
- LiveKit/WebRTC voice
- Avatar customization & animations
- Room decoration / environments
- Mini-games, social features
- Reconnection recovery beyond Colyseus defaults
- Mobile joystick visual polish

## Project structure
```
server/
  index.js          Express + Colyseus bootstrap, room creation API
  rooms/SocialRoom.js
  state/RoomState.js, PlayerState.js
public/
  index.html, css/style.css
  js/main.js, scene.js, controls.js, net.js
  vendor/three.module.js, colyseus.js, rapier/
docs/DB_SCHEMA.sql
.env.example
package.json
```
