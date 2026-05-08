const COLS = 10;
const ROWS = 20;
const BLOCK_SIZE = 30;

const SHAPES = {
  I: [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  O: [
    [1, 1],
    [1, 1]
  ],
  T: [
    [0, 1, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  S: [
    [0, 1, 1],
    [1, 1, 0],
    [0, 0, 0]
  ],
  Z: [
    [1, 1, 0],
    [0, 1, 1],
    [0, 0, 0]
  ],
  J: [
    [1, 0, 0],
    [1, 1, 1],
    [0, 0, 0]
  ],
  L: [
    [0, 0, 1],
    [1, 1, 1],
    [0, 0, 0]
  ]
};

const COLORS = {
  I: "#22d3ee",
  O: "#facc15",
  T: "#a855f7",
  S: "#4ade80",
  Z: "#f43f5e",
  J: "#3b82f6",
  L: "#fb923c"
};

const SCORE_TABLE = {
  1: 100,
  2: 300,
  3: 500,
  4: 800
};

const boardCanvas = document.getElementById("board");
const boardCtx = boardCanvas.getContext("2d");
const nextCanvas = document.getElementById("next");
const nextCtx = nextCanvas.getContext("2d");

const scoreEl = document.getElementById("score");
const levelEl = document.getElementById("level");
const linesEl = document.getElementById("lines");
const overlayEl = document.getElementById("overlay");

const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const restartBtn = document.getElementById("restartBtn");

let board = createBoard();
let currentPiece = null;
let nextPiece = null;
let score = 0;
let level = 1;
let lines = 0;
let isRunning = false;
let isPaused = false;
let isGameOver = false;

let dropCounter = 0;
let lastTime = 0;
let animationFrameId = null;

function createBoard() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function randomType() {
  const types = Object.keys(SHAPES);
  return types[Math.floor(Math.random() * types.length)];
}

function makePiece(type = randomType()) {
  const matrix = SHAPES[type].map((row) => row.slice());
  return {
    type,
    matrix,
    color: COLORS[type],
    x: Math.floor((COLS - matrix[0].length) / 2),
    y: 0
  };
}

function rotateMatrix(matrix) {
  const size = matrix.length;
  const rotated = Array.from({ length: size }, () => Array(size).fill(0));
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      rotated[x][size - 1 - y] = matrix[y][x];
    }
  }
  return rotated;
}

function collides(piece, xOffset = 0, yOffset = 0, matrix = piece.matrix) {
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (!matrix[y][x]) {
        continue;
      }
      const newX = piece.x + x + xOffset;
      const newY = piece.y + y + yOffset;
      if (newX < 0 || newX >= COLS || newY >= ROWS) {
        return true;
      }
      if (newY >= 0 && board[newY][newX]) {
        return true;
      }
    }
  }
  return false;
}

function mergePiece(piece) {
  for (let y = 0; y < piece.matrix.length; y += 1) {
    for (let x = 0; x < piece.matrix[y].length; x += 1) {
      if (!piece.matrix[y][x]) {
        continue;
      }
      const boardX = piece.x + x;
      const boardY = piece.y + y;
      if (boardY >= 0) {
        board[boardY][boardX] = piece.color;
      }
    }
  }
}

function clearLines() {
  let cleared = 0;
  for (let y = ROWS - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => cell !== null)) {
      board.splice(y, 1);
      board.unshift(Array(COLS).fill(null));
      cleared += 1;
      y += 1;
    }
  }
  if (!cleared) {
    return;
  }
  lines += cleared;
  score += (SCORE_TABLE[cleared] || 0) * level;
  level = Math.floor(lines / 10) + 1;
  updateStats();
}

function dropIntervalMs() {
  const base = 1000;
  const speedUp = (level - 1) * 80;
  return Math.max(100, base - speedUp);
}

function spawnPiece() {
  currentPiece = nextPiece || makePiece();
  nextPiece = makePiece();
  currentPiece.x = Math.floor((COLS - currentPiece.matrix[0].length) / 2);
  currentPiece.y = 0;
  drawNextPiece();
  if (collides(currentPiece)) {
    gameOver();
  }
}

function movePiece(dx) {
  if (!currentPiece || isPaused || isGameOver) {
    return;
  }
  if (!collides(currentPiece, dx, 0)) {
    currentPiece.x += dx;
  }
}

function rotatePiece() {
  if (!currentPiece || isPaused || isGameOver) {
    return;
  }
  const rotated = rotateMatrix(currentPiece.matrix);
  if (!collides(currentPiece, 0, 0, rotated)) {
    currentPiece.matrix = rotated;
    return;
  }
  if (!collides(currentPiece, -1, 0, rotated)) {
    currentPiece.x -= 1;
    currentPiece.matrix = rotated;
    return;
  }
  if (!collides(currentPiece, 1, 0, rotated)) {
    currentPiece.x += 1;
    currentPiece.matrix = rotated;
  }
}

function softDrop() {
  if (!currentPiece || isPaused || isGameOver) {
    return;
  }
  if (!collides(currentPiece, 0, 1)) {
    currentPiece.y += 1;
    score += 1;
    updateStats();
    return;
  }
  lockPiece();
}

function hardDrop() {
  if (!currentPiece || isPaused || isGameOver) {
    return;
  }
  let droppedRows = 0;
  while (!collides(currentPiece, 0, 1)) {
    currentPiece.y += 1;
    droppedRows += 1;
  }
  score += droppedRows * 2;
  updateStats();
  lockPiece();
}

function lockPiece() {
  mergePiece(currentPiece);
  clearLines();
  spawnPiece();
  dropCounter = 0;
}

function drawCell(ctx, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.fillRect(x * size, y * size, size, size);
  ctx.strokeStyle = "rgba(15, 23, 42, 0.85)";
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x * size, y * size, size, size);
}

function drawBoard() {
  boardCtx.clearRect(0, 0, boardCanvas.width, boardCanvas.height);
  boardCtx.fillStyle = "#020617";
  boardCtx.fillRect(0, 0, boardCanvas.width, boardCanvas.height);

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const cellColor = board[y][x];
      if (cellColor) {
        drawCell(boardCtx, x, y, cellColor, BLOCK_SIZE);
      }
    }
  }

  if (!currentPiece) {
    return;
  }
  for (let y = 0; y < currentPiece.matrix.length; y += 1) {
    for (let x = 0; x < currentPiece.matrix[y].length; x += 1) {
      if (!currentPiece.matrix[y][x]) {
        continue;
      }
      const drawX = currentPiece.x + x;
      const drawY = currentPiece.y + y;
      if (drawY >= 0) {
        drawCell(boardCtx, drawX, drawY, currentPiece.color, BLOCK_SIZE);
      }
    }
  }
}

function drawNextPiece() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  nextCtx.fillStyle = "#020617";
  nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  if (!nextPiece) {
    return;
  }

  const previewSize = 24;
  const matrix = nextPiece.matrix;
  const width = matrix[0].length * previewSize;
  const height = matrix.length * previewSize;
  const offsetX = Math.floor((nextCanvas.width - width) / 2 / previewSize);
  const offsetY = Math.floor((nextCanvas.height - height) / 2 / previewSize);

  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (matrix[y][x]) {
        drawCell(nextCtx, offsetX + x, offsetY + y, nextPiece.color, previewSize);
      }
    }
  }
}

function updateStats() {
  scoreEl.textContent = String(score);
  levelEl.textContent = String(level);
  linesEl.textContent = String(lines);
}

function setOverlay(text = "", visible = false) {
  overlayEl.textContent = text;
  overlayEl.classList.toggle("hidden", !visible);
}

function gameOver() {
  isGameOver = true;
  isRunning = false;
  isPaused = false;
  pauseBtn.disabled = true;
  restartBtn.disabled = false;
  setOverlay("Game Over\nPress Restart", true);
}

function pauseGame() {
  if (!isRunning || isGameOver) {
    return;
  }
  isPaused = true;
  setOverlay("Paused", true);
  pauseBtn.textContent = "Resume";
}

function resumeGame() {
  if (!isRunning || isGameOver) {
    return;
  }
  isPaused = false;
  setOverlay("", false);
  pauseBtn.textContent = "Pause";
  lastTime = performance.now();
}

function togglePause() {
  if (isPaused) {
    resumeGame();
  } else {
    pauseGame();
  }
}

function resetGameState() {
  board = createBoard();
  currentPiece = null;
  nextPiece = makePiece();
  score = 0;
  level = 1;
  lines = 0;
  isGameOver = false;
  isPaused = false;
  dropCounter = 0;
  updateStats();
  drawNextPiece();
}

function startGame() {
  resetGameState();
  isRunning = true;
  startBtn.disabled = true;
  pauseBtn.disabled = false;
  restartBtn.disabled = false;
  pauseBtn.textContent = "Pause";
  setOverlay("", false);
  spawnPiece();
  lastTime = performance.now();

  if (!animationFrameId) {
    animationFrameId = requestAnimationFrame(updateLoop);
  }
}

function restartGame() {
  startGame();
}

function updateLoop(timestamp) {
  animationFrameId = requestAnimationFrame(updateLoop);
  if (!isRunning || isPaused || isGameOver) {
    drawBoard();
    return;
  }

  const delta = timestamp - lastTime;
  lastTime = timestamp;
  dropCounter += delta;

  if (dropCounter >= dropIntervalMs()) {
    dropCounter = 0;
    if (!collides(currentPiece, 0, 1)) {
      currentPiece.y += 1;
    } else {
      lockPiece();
    }
  }

  drawBoard();
}

function handleKeydown(event) {
  if (!isRunning || isGameOver) {
    return;
  }
  switch (event.code) {
    case "ArrowLeft":
      event.preventDefault();
      movePiece(-1);
      break;
    case "ArrowRight":
      event.preventDefault();
      movePiece(1);
      break;
    case "ArrowDown":
      event.preventDefault();
      softDrop();
      break;
    case "ArrowUp":
    case "KeyX":
      event.preventDefault();
      rotatePiece();
      break;
    case "Space":
      event.preventDefault();
      hardDrop();
      break;
    case "KeyP":
      event.preventDefault();
      togglePause();
      break;
    default:
      break;
  }
}

startBtn.addEventListener("click", startGame);
pauseBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", restartGame);
window.addEventListener("keydown", handleKeydown);
window.addEventListener("blur", () => {
  if (isRunning && !isPaused && !isGameOver) {
    pauseGame();
  }
});

drawBoard();
drawNextPiece();
updateStats();
