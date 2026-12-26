import test from 'node:test';
import assert from 'node:assert/strict';
import { checkWinner, checkDraw, getBestMove } from '../client/src/utils/gameLogic.js';
import { outcome, boardFrom } from '../server/round.mjs';

test('rows, columns, diagonals and draws', () => {
  for(const line of ['012','345','678','036','147','258','048','246']) {
    const b = Array(9).fill(null);
    for (const c of line) b[c]='X';
    assert.equal(checkWinner(b).winner,'X');
    assert.equal(checkWinner(b).line.join(''),line);
  }
  assert.equal(outcome('013425768'),'D');
  assert.equal(outcome('03142'),'X');
  assert.equal(outcome('031465'),'O');
  assert.equal(checkDraw(boardFrom('12345670')),false);
});

test('easy mode only picks empty cells', () => {
  assert.equal(getBestMove(boardFrom('01342576'),'easy'),8);
});

test('hard AI cannot lose for any legal human line and restores the board', () => {
  let games=0;
  function play(b, isX) {
    const winner = checkWinner(b)?.winner;
    if(winner || checkDraw(b)) {
      assert.notEqual(winner, 'X');
      games++;
      return;
    }
    const before = [...b];
    const moves = isX ? b.map((_,i)=>i).filter(i=>!b[i]) : [getBestMove(b,'hard')];
    assert.deepEqual(b, before);
    for(const m of moves) {
      assert.equal(b[m],null);
      const next=[...b];
      next[m]=isX?'X':'O';
      play(next,!isX);
    }
  }
  play(Array(9).fill(null),true);
  assert.ok(games > 500);
});
