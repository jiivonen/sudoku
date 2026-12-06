"use strict";

// A board is a 9×9 array of arrays. Cells hold 0–9.
// Zero means empty. These checks ignore the cell being tested
// so replacing a number does not count as a repeat of itself.

function checkRow(board, row, col, number) {
  if (number === 0) return true;
  for (let c = 0; c < 9; c++) {
    if (c === col) continue;
    if (board[row][c] === number) return false;
  }
  return true;
}

function checkColumn(board, row, col, number) {
  if (number === 0) return true;
  for (let r = 0; r < 9; r++) {
    if (r === row) continue;
    if (board[r][col] === number) return false;
  }
  return true;
}

function checkSquare(board, row, col, number) {
  if (number === 0) return true;
  const squareRow = Math.floor(row / 3) * 3;
  const squareCol = Math.floor(col / 3) * 3;
  for (let r = squareRow; r < squareRow + 3; r++) {
    for (let c = squareCol; c < squareCol + 3; c++) {
      if (r === row && c === col) continue;
      if (board[r][c] === number) return false;
    }
  }
  return true;
}

function checkNumber(board, row, col, number) {
  return (
    checkRow(board, row, col, number) &&
    checkColumn(board, row, col, number) &&
    checkSquare(board, row, col, number)
  );
}
