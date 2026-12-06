// shots.js — the screenshot scenes behind ?shot=start|play|end.
// Each one plays the real rules forward from a fresh game for a fixed
// script of brews, so the frame is what a short game really looks like
// and the same seed always gives the same frame.
import { brewWord, newGame, startRound } from './engine.js';

/** Brews the pilot types in the play scene: a chain of real words. */
const PLAY_BREWS = ['LIST', 'TILE', 'ISLE', 'STEIN', 'NET'];
/** Brews for the end scene: enough to fill the round, then time runs out. */
const END_BREWS = ['LIST', 'TILE', 'ISLE', 'STEIN', 'NET', 'SENT', 'LINE', 'SILT'];

/**
 * Stage the named scene (start, play or end; any other name is start) on a
 * fresh game and return the screen to show and the game to draw.
 */
export function stageShot(name, seed = 1) {
  const game = newGame(seed);
  if (name !== 'play' && name !== 'end') {
    return { screen: 'title', game };
  }
  startRound(game);
  game.status = 'playing';
  const brews = name === 'end' ? END_BREWS : PLAY_BREWS;
  for (const word of brews) brewWord(game, word);
  if (name === 'end') {
    game.timeLeft = 0;
    game.roundsPlayed.push({
      round: game.round,
      rack: game.rack,
      score: game.roundScore,
      words: game.roundWords.slice(),
      how: 'time',
    });
    game.status = 'roundEnd';
    return { screen: 'roundEnd', game, summary: game.roundsPlayed[0] };
  }
  game.timeLeft = 47;
  return { screen: 'play', game };
}
