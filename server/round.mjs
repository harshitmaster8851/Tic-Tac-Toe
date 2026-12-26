import { checkWinner, checkDraw } from '../client/src/utils/gameLogic.js';

export function boardFrom(moves) {
  const cells = Array(9).fill(null);
  for (let i = 0; i < moves.length; i++) cells[Number(moves[i])] = i % 2 ? 'O' : 'X';
  return cells;
}

export function outcome(moves) {
  const board = boardFrom(moves);
  return checkWinner(board)?.winner || (checkDraw(board) ? 'D' : null);
}

export function turn(moves) {
  return moves.length % 2 ? 'O' : 'X';
}
