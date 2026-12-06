// engine.test.js — behaviour tests for the engine's public seam.
// Run: node --test engine.test.js  (from this directory)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  brewProblem, brewWord, finishRound, finalTally, newGame,
  nextRound, racksForGame, restart, startRound, tick, volatileLetters,
} from './engine.js';
import { brewableWords, fitsRack } from './words.js';
import { LENGTH_POINTS, ROUNDS, ROUND_SECONDS } from './config.js';

test('every rack brews at least 20 words and has a six-letter word', () => {
  for (const rack of racksForGame(1)) {
    const words = brewableWords(rack);
    assert.ok(words.length >= 20, `${rack} brews only ${words.length}`);
    assert.ok(words.some((w) => w.length === 6), `${rack} has no six-letter word`);
  }
});

test('a valid brew scores by length and lands in the round list', () => {
  const game = newGame(1); // rack LISTEN
  game.status = 'playing';
  const result = brewWord(game, 'list');
  assert.equal(result.ok, true);
  // LIST may touch a golden letter, which doubles it; the base is 40.
  assert.equal(result.points, LENGTH_POINTS[4] * (result.volatile ? 2 : 1));
  assert.equal(game.score, result.points);
  assert.equal(game.roundWords.length, 1);
});

test('words are refused with a plain reason: too short, not in rack, not a word, repeat', () => {
  const game = newGame(1);
  game.status = 'playing';
  assert.match(brewProblem(game, 'at'), /too short/);
  assert.match(brewProblem(game, 'zebra'), /not in the cauldron/);
  assert.match(brewProblem(game, 'nist'), /not in the wordbook/);
  brewWord(game, 'list');
  assert.match(brewProblem(game, 'list'), /already brewed/);
  assert.equal(brewWord(game, 'zebra').ok, false);
});

test('a chain grows the multiplier when a word starts with the last letter', () => {
  const game = newGame(1);
  game.status = 'playing';
  brewWord(game, 'list'); // ends T
  const second = brewWord(game, 'tile'); // starts T
  assert.equal(second.chain, 2);
  assert.equal(second.points, LENGTH_POINTS[4] * 2 * (second.volatile ? 2 : 1));
  const third = brewWord(game, 'else'); // not in rack: breaks the chain
  assert.equal(third.ok, false);
  assert.equal(game.chain, 0);
});

test('a golden letter doubles the brew', () => {
  const game = newGame(1);
  game.status = 'playing';
  const golden = game.volatile[0];
  const word = brewableWords(game.rack).find((w) => w.includes(golden) && w.length === 3);
  assert.ok(word, `no 3-letter word uses golden ${golden}`);
  const result = brewWord(game, word);
  assert.equal(result.volatile, true);
  assert.equal(result.points, LENGTH_POINTS[3] * 2);
});

test('brewing all six letters pays the Philosopher bonus and ends the round', () => {
  const game = newGame(1);
  game.status = 'playing';
  const result = brewWord(game, 'silent');
  assert.equal(result.ok, true);
  assert.equal(result.wholeRack, true);
  assert.ok(result.points >= LENGTH_POINTS[6] + 150);
  assert.equal(game.status, 'roundEnd');
  assert.equal(game.roundsPlayed.length, 1);
  assert.equal(game.roundsPlayed[0].how, 'philosophers-word');
});

test('the clock ends a round at zero and the game ends after three rounds', () => {
  const game = newGame(1);
  game.status = 'playing';
  assert.equal(tick(game, ROUND_SECONDS - 1), false);
  assert.equal(tick(game, 1), true);
  assert.equal(game.status, 'roundEnd');
  nextRound(game);
  assert.equal(game.status, 'playing');
  assert.equal(game.round, 2);
  tick(game, ROUND_SECONDS);
  nextRound(game);
  tick(game, ROUND_SECONDS);
  assert.equal(game.status, 'over');
  assert.equal(game.roundsPlayed.length, ROUNDS);
});

test('volatile letters are two different letters from the rack', () => {
  for (const rack of racksForGame(1)) {
    const letters = volatileLetters(rack, 7);
    assert.equal(letters.length, 2);
    assert.notEqual(letters[0], letters[1]);
    assert.ok(letters.every((l) => rack.includes(l)));
  }
});

test('fitsRack counts letters: ELSE cannot come from LISTEN', () => {
  assert.equal(fitsRack('LISTEN', 'ELSE'), false); // two E's, rack has one
  assert.equal(fitsRack('LISTEN', 'SILENT'), true);
});

test('restart deals a fresh game and the tally adds up', () => {
  const game = newGame(1);
  game.status = 'playing';
  brewWord(game, 'list');
  brewWord(game, 'tile');
  restart(game, 5);
  assert.equal(game.score, 0);
  assert.equal(game.round, 1);
  assert.equal(game.status, 'title');
  const tally = finalTally(game);
  assert.equal(tally.words, 0);
  assert.equal(tally.accuracy, 100);
});

test('the final tally reports score, best word, chain and accuracy', () => {
  const game = newGame(1);
  game.status = 'playing';
  brewWord(game, 'list');
  brewWord(game, 'tile');
  brewWord(game, 'zebra'); // rejected
  const tally = finalTally(game);
  assert.equal(tally.words, 2);
  assert.equal(tally.bestWord.word, 'TILE');
  assert.equal(tally.bestChain, 2);
  assert.equal(tally.accuracy, 67); // 2 of 3 tries
});
