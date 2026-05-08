# Vanilla Tetris

A simple frontend Tetris game built with plain HTML, CSS, and JavaScript.

## Run

### Option 1: Open directly
Open `index.html` in your browser.

### Option 2: Local static server (recommended)
From this folder:

```bash
python -m http.server 8000
```

Then visit [http://localhost:8000](http://localhost:8000).

## Controls

- Left / Right Arrow: Move piece
- Up Arrow or X: Rotate piece
- Down Arrow: Soft drop
- Space: Hard drop
- P: Pause / Resume

## Features

- 10x20 board
- Random tetromino generation
- Collision, locking, and line clearing
- Score, level, and total lines tracking
- Level-based speed increase
- Next-piece preview
- Start, pause/resume, restart buttons
- Game over detection
- Auto-pause when browser loses focus
