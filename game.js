"use strict";

// Play state is a 9×9 array of arrays, values 0–9.
// Zero is empty and shown as a blank square.
// `solution` is the correct grid. `initial` is what the player sees at the start.

const boardEl = document.querySelector("#grid");
const messageEl = document.querySelector("#message");
const metaEl = document.querySelector("#meta");
const padButtons = Array.from(document.querySelectorAll("#pad [data-number]"));

let games = [];
let gameIndex = 0;
let solution = [];
let initial = [];
let board = [];
let given = [];
let hinted = [];
let cells = [];
let selected = null;
let solved = false;
let ready = false;

function cloneGrid(grid) {
  return grid.map((row) => row.slice());
}

function emptyGrid() {
  return Array.from({ length: 9 }, () => Array(9).fill(0));
}

function givensMask(grid) {
  return grid.map((row) => row.map((value) => value !== 0));
}

function falseGrid() {
  return Array.from({ length: 9 }, () => Array(9).fill(false));
}

function isGrid(value) {
  return (
    Array.isArray(value) &&
    value.length === 9 &&
    value.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 9 &&
        row.every((cell) => Number.isInteger(cell))
    )
  );
}

function isValidGame(game) {
  if (!game || !isGrid(game.solution) || !isGrid(game.given)) return false;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const answer = game.solution[row][col];
      const shown = game.given[row][col];
      if (answer < 1 || answer > 9) return false;
      if (shown < 0 || shown > 9) return false;
      if (shown !== 0 && shown !== answer) return false;
      if (shown !== 0 && !checkNumber(game.given, row, col, shown)) return false;
      if (!checkNumber(game.solution, row, col, answer)) return false;
    }
  }
  return true;
}

function sharesHouse(row, col, otherRow, otherCol) {
  if (row === otherRow && col === otherCol) return false;
  if (row === otherRow || col === otherCol) return true;
  return (
    Math.floor(row / 3) === Math.floor(otherRow / 3) &&
    Math.floor(col / 3) === Math.floor(otherCol / 3)
  );
}

function failingHouses(row, col, number) {
  const failed = [];
  if (!checkRow(board, row, col, number)) failed.push("row");
  if (!checkColumn(board, row, col, number)) failed.push("column");
  if (!checkSquare(board, row, col, number)) failed.push("square");
  return failed;
}

function explain(row, col, number) {
  if (number === 0) return "";
  const failed = failingHouses(row, col, number);
  if (failed.length === 0) return "";
  const where =
    failed.length === 1
      ? `this ${failed[0]}`
      : failed.length === 2
        ? `this ${failed[0]} and ${failed[1]}`
        : "this row, column, and square";
  return `${number} is already in ${where}.`;
}

function emptyCount() {
  let count = 0;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] === 0) count++;
    }
  }
  return count;
}

function isSolved() {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const value = board[row][col];
      if (value === 0 || !checkNumber(board, row, col, value)) return false;
    }
  }
  return true;
}

function playerHasConflict() {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const value = board[row][col];
      if (value === 0 || given[row][col] || hinted[row][col]) continue;
      if (!checkNumber(board, row, col, value)) return true;
    }
  }
  return false;
}

function firstEmpty() {
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] === 0) return { row, col };
    }
  }
  return { row: 0, col: 0 };
}

function setMessage(text, tone) {
  messageEl.textContent = text;
  messageEl.className = "message";
  if (tone) messageEl.classList.add(tone);
}

function setControlsEnabled(enabled) {
  for (const id of ["hint", "again", "new-game", "clear"]) {
    document.getElementById(id).disabled = !enabled;
  }
  for (const button of padButtons) button.disabled = !enabled;
}

function difficultyLabel(game) {
  const name = game.difficulty || "game";
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function paintMeta() {
  if (!ready) return;
  const game = games[gameIndex];
  const label = difficultyLabel(game);
  const progress = solved ? "solved" : `${emptyCount()} empty`;
  metaEl.textContent = `${label} · game ${gameIndex + 1} of ${games.length} · ${progress}`;
  document.title = solved ? "Sudoku — solved" : `Sudoku — ${label}`;
}

function cellLabel(row, col) {
  const value = board[row][col];
  const place = `Row ${row + 1}, column ${col + 1}`;
  if (value === 0) return `${place}, empty`;
  if (given[row][col]) return `${place}, given ${value}`;
  if (hinted[row][col]) return `${place}, hint ${value}`;
  if (!checkNumber(board, row, col, value)) {
    return `${place}, entered ${value}, incorrect`;
  }
  return `${place}, entered ${value}`;
}

function paint() {
  const selectedValue = selected ? board[selected.row][selected.col] : 0;
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      const button = cells[row][col];
      const value = board[row][col];
      const isGiven = given[row][col];
      const isHint = hinted[row][col];
      const isSelected = selected && selected.row === row && selected.col === col;
      const incorrect =
        value !== 0 && !isGiven && !isHint && !checkNumber(board, row, col, value);
      const isSame =
        !isSelected &&
        !incorrect &&
        value !== 0 &&
        selectedValue !== 0 &&
        value === selectedValue;
      const isRelated =
        !isSelected &&
        !isSame &&
        !incorrect &&
        !!selected &&
        sharesHouse(selected.row, selected.col, row, col);

      button.textContent = value === 0 ? "" : String(value);
      button.classList.toggle("given", isGiven);
      button.classList.toggle("hint", isHint);
      button.classList.toggle("player", !isGiven && !isHint && value !== 0);
      button.classList.toggle("selected", isSelected);
      button.classList.toggle("related", isRelated);
      button.classList.toggle("same", isSame);
      button.classList.toggle("conflict", incorrect);
      if (incorrect) button.setAttribute("aria-invalid", "true");
      else button.removeAttribute("aria-invalid");
      button.setAttribute("aria-label", cellLabel(row, col));
      button.tabIndex = isSelected ? 0 : -1;
      if (isSelected) button.setAttribute("aria-selected", "true");
      else button.removeAttribute("aria-selected");
    }
  }

  for (const button of padButtons) {
    const number = Number(button.dataset.number);
    button.classList.toggle("active", selectedValue !== 0 && number === selectedValue);
  }

  boardEl.classList.toggle("solved", solved);
  paintMeta();
}

function select(row, col, options) {
  if (!ready) return;
  selected = { row, col };
  paint();
  if (options && options.focus) cells[row][col].focus();
}

function enterNumber(number) {
  if (!ready || !selected) {
    setMessage("Select a square first.");
    return;
  }
  if (!Number.isInteger(number) || number < 0 || number > 9) return;

  const { row, col } = selected;
  if (given[row][col]) {
    setMessage("That square is part of the puzzle.");
    return;
  }
  if (hinted[row][col]) {
    setMessage("That square was revealed by a hint.");
    return;
  }
  if (solved) {
    setMessage("This game is solved. Start again, or start a new game.", "success");
    return;
  }

  board[row][col] = number;
  const problem = explain(row, col, number);
  if (isSolved()) {
    solved = true;
    paint();
    setMessage("Solved.", "success");
    return;
  }
  paint();
  setMessage(problem, problem ? "warning" : "");
}

function revealHint() {
  if (!ready) return;
  if (solved) {
    setMessage("This game is already solved.", "success");
    return;
  }

  const open = [];
  for (let row = 0; row < 9; row++) {
    for (let col = 0; col < 9; col++) {
      if (board[row][col] === 0) open.push({ row, col });
    }
  }
  if (open.length === 0) {
    setMessage("No empty square left to reveal.");
    return;
  }

  const pick = open[Math.floor(Math.random() * open.length)];
  const value = solution[pick.row][pick.col];
  board[pick.row][pick.col] = value;
  hinted[pick.row][pick.col] = true;
  selected = pick;

  let text = `Revealed ${value} in row ${pick.row + 1}, column ${pick.col + 1}.`;
  if (isSolved()) {
    solved = true;
    text += " Solved.";
    paint();
    cells[pick.row][pick.col].focus();
    setMessage(text, "success");
    return;
  }
  if (playerHasConflict()) {
    text += " One of your numbers conflicts with it.";
  }
  paint();
  cells[pick.row][pick.col].focus();
  setMessage(text, playerHasConflict() ? "warning" : "");
}

function startGame(index, announce) {
  const game = games[index];
  gameIndex = index;
  solution = cloneGrid(game.solution);
  initial = cloneGrid(game.given);
  board = cloneGrid(game.given);
  given = givensMask(initial);
  hinted = falseGrid();
  solved = false;
  ready = true;
  selected = firstEmpty();
  setControlsEnabled(true);
  paint();
  cells[selected.row][selected.col].focus();
  if (announce === "again") setMessage("This game is back to the start.");
  else if (announce === "new") setMessage("Here is a new game.");
  else setMessage("");
}

function startNewGame() {
  if (!ready || games.length === 0) return;
  if (games.length === 1) {
    startGame(0, "new");
    return;
  }
  let next = gameIndex;
  while (next === gameIndex) {
    next = Math.floor(Math.random() * games.length);
  }
  startGame(next, "new");
}

function onKeyDown(event) {
  if (!ready || !selected) return;
  if (event.altKey || event.ctrlKey || event.metaKey) return;

  const key = event.key;
  if (key >= "1" && key <= "9") {
    event.preventDefault();
    enterNumber(Number(key));
    return;
  }
  if (key === "Backspace" || key === "Delete" || key === "0") {
    event.preventDefault();
    enterNumber(0);
    return;
  }

  const moves = {
    ArrowUp: [-1, 0],
    ArrowDown: [1, 0],
    ArrowLeft: [0, -1],
    ArrowRight: [0, 1],
  };
  const move = moves[key];
  if (!move) return;
  event.preventDefault();
  const row = Math.min(8, Math.max(0, selected.row + move[0]));
  const col = Math.min(8, Math.max(0, selected.col + move[1]));
  select(row, col, { focus: true });
}

function buildBoard() {
  boardEl.replaceChildren();
  cells = [];
  for (let row = 0; row < 9; row++) {
    const rowCells = [];
    for (let col = 0; col < 9; col++) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "cell";
      button.setAttribute("role", "gridcell");
      button.setAttribute("aria-rowindex", String(row + 1));
      button.setAttribute("aria-colindex", String(col + 1));
      if (col === 2 || col === 5) button.classList.add("box-r");
      if (row === 2 || row === 5) button.classList.add("box-b");
      if (col === 8) button.classList.add("edge-r");
      if (row === 8) button.classList.add("edge-b");
      button.tabIndex = -1;
      button.addEventListener("click", () => select(row, col));
      boardEl.appendChild(button);
      rowCells.push(button);
    }
    cells.push(rowCells);
  }
}

async function loadGames() {
  board = emptyGrid();
  given = falseGrid();
  hinted = falseGrid();
  solution = emptyGrid();
  setControlsEnabled(false);
  setMessage("");
  try {
    const response = await fetch("puzzles.json");
    if (!response.ok) throw new Error("Could not read puzzles.json");
    const data = await response.json();
    games = (data.games || []).filter(isValidGame);
  } catch (error) {
    games = [];
  }

  if (games.length === 0) {
    metaEl.textContent = "Puzzles did not load";
    setMessage(
      "Could not load puzzles.json. Serve this folder with a local web server, then open the page from there.",
      "warning"
    );
    return;
  }

  startGame(0);
}

function init() {
  buildBoard();
  document.getElementById("hint").addEventListener("click", revealHint);
  document.getElementById("again").addEventListener("click", () => {
    if (ready) startGame(gameIndex, "again");
  });
  document.getElementById("new-game").addEventListener("click", startNewGame);
  document.getElementById("clear").addEventListener("click", () => enterNumber(0));
  for (const button of padButtons) {
    button.addEventListener("click", () => {
      enterNumber(Number(button.dataset.number));
    });
  }
  document.addEventListener("keydown", onKeyDown);
  loadGames();
}

init();
