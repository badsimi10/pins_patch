# Pins

A short pin board for one club. Anyone can pin a note. Preferences are a JSON object, merged onto the board.

Express and an in-memory board. No database.

## Features

- Pin a title and a note
- Save preferences as JSON
- A desk page for the people who run the board
- Health check at `/health`

## Run locally

Node 18+.

```bash
npm install
npm start
```

Open http://localhost:3000.

## Run with Docker

```bash
docker compose up --build
```

The app listens on port 3000.

## Project layout

```
server.js         Routes, the board, and the merge
public/           Styles
```

## Assignment notes

Host this somewhere your classmates and instructor can reach. Walk the running app until you can explain:

- what is stored and what is merged
- what the preferences form accepts
- what the desk page does when you are not the people who run the board
- how a new pin differs from a preference change

Then look for a security defect in the running system, document how to trigger it, and patch it without breaking a normal pin or a normal preference change. Submit the hosted URL, a short architecture sketch, the writeup, and the patched repo.
