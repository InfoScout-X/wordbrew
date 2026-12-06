// engine.js — Wordbrew's rules, kept free of the DOM on purpose.
// A game is a plain object; every move below is a function over that
// object. The page, the screenshot pilot, and the Node tests all drive
// the game through this file and nothing else, so a rule change here
// changes the game everywhere at once.
import { WORDS, RACKS, fitsRack, rackLetters } from './words.js';
import {
  CHAIN_CAP, LENGTH_POINTS, MIN_WORD, RACK_SIZE, ROUND_SECONDS,
  ROUNDS, VOLATILE_MULTIPLIER, WHOLE_RACK_BONUS,
} from './config.js';

// ---------------------------------------------------------------------------
// Deterministic randomness
// ---------------------------------------------------------------------------

/** A small linear congruential generator: one seed, one fixed sequence. */
export function seededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** Fisher-Yates shuffle of a copy, driven by `seededRandom(seed)`. */
export function shuffle(items, seed) {
  const rand = seededRandom(seed);
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    const held = out[i];
    out[i] = out[j];
    out[j] = held;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Racks and golden letters
// ---------------------------------------------------------------------------

/**
 * The racks a game will use, in order. Rounds 1-3 always open with the
 * same three racks (every game starts identically); the remaining racks
 * are shuffled for replays, so a fresh game never repeats the same order.
 */
export function racksForGame(seed) {
  const opening = RACKS.slice(0, ROUNDS);
  const spare = shuffle(RACKS.slice(ROUNDS), seed);
  return [...opening, ...spare];
}

/**
 * The two golden (volatile) letters of a rack: two different letters,
 * picked from the rack by the seed and returned in alphabetical order.
 */
export function volatileLetters(rack, seed) {
  const letters = rackLetters(rack);
  const rand = seededRandom(seed * 7919 + rack.charCodeAt(0));
  const first = Math.floor(rand() * letters.length);
  let second = Math.floor(rand() * letters.length);
  if (second === first) second = (second + 1) % letters.length;
  return [letters[first], letters[second]].sort();
}

// ---------------------------------------------------------------------------
// Starting a game and a round
// ---------------------------------------------------------------------------

/** A brand-new game, racked up for round 1 and waiting on the title screen. */
export function newGame(seed = 1) {
  const game = {
    seed,
    racks: racksForGame(seed),
    round: 1,
    score: 0,
    roundScore: 0,
    status: 'title', // title | playing | roundEnd | over
    wordsBrewed: [], // every accepted brew: { word, points, chain, volatile, wholeRack }
    roundsPlayed: [],
    bestChain: 0,
    bestWord: null,
    accepted: 0,
    rejected: 0,
  };
  startRound(game);
  // startRound puts the game into play; the title screen owns the start.
  game.status = 'title';
  return game;
}

/** Deal `game.round`'s cauldron and reset the clock, chain, and round list. */
export function startRound(game) {
  const rack = game.racks[game.round - 1];
  game.rack = rack;
  game.rackDisplay = shuffle(rackLetters(rack), game.seed * 31 + game.round);
  game.volatile = volatileLetters(rack, game.seed + game.round);
  game.timeLeft = ROUND_SECONDS;
  game.roundScore = 0;
  game.roundWords = [];
  game.used = new Set();
  game.chain = 0;
  game.lastLetter = null;
  game.status = 'playing';
  return game;
}

// ---------------------------------------------------------------------------
// Brewing a word
// ---------------------------------------------------------------------------

/** Strip a raw guess down to the uppercase letters the rules can judge. */
function cleanWord(rawWord) {
  return String(rawWord).toUpperCase().replace(/[^A-Z]/g, '');
}

/** The plain-language reason a word cannot be brewed, or null if it can. */
export function brewProblem(game, rawWord) {
  const word = cleanWord(rawWord);
  if (word.length < MIN_WORD) return `too short — brews need at least ${MIN_WORD} letters`;
  if (word.length > RACK_SIZE) return 'too long — the cauldron holds only six letters';
  if (!fitsRack(game.rack, word)) return 'those letters are not in the cauldron';
  if (!WORDS.has(word)) return 'not in the wordbook — try another word';
  if (game.used.has(word)) return 'already brewed this round';
  return null;
}

/**
 * The chain multiplier after brewing `word`: one higher when the word
 * opens with the last letter of the previous brew, one otherwise, and
 * never above the cap.
 */
function chainAfter(game, word) {
  const continues = game.lastLetter !== null && word[0] === game.lastLetter;
  const next = continues ? game.chain + 1 : 1;
  return Math.min(next, CHAIN_CAP);
}

/**
 * The points for an accepted brew: base points for its length, times the
 * chain, doubled when it touches a golden letter, plus the bonus when it
 * spends the whole rack at once.
 */
function pointsFor(word, chain, volatile, wholeRack) {
  let points = LENGTH_POINTS[word.length] * chain;
  if (volatile) points *= VOLATILE_MULTIPLIER;
  if (wholeRack) points += WHOLE_RACK_BONUS;
  return points;
}

/** File one accepted brew in the round list, the game list, and the totals. */
function recordBrew(game, entry) {
  game.used.add(entry.word);
  game.roundWords.push(entry);
  game.wordsBrewed.push(entry);
  game.roundScore += entry.points;
  game.score += entry.points;
  game.accepted += 1;
  game.lastLetter = entry.word[entry.word.length - 1];
  if (game.chain > game.bestChain) game.bestChain = game.chain;
  if (!game.bestWord || entry.points > game.bestWord.points) game.bestWord = entry;
}

/**
 * Brew a word. A good brew moves the score, the chain, and both brew
 * lists, and a whole-rack brew closes the round in glory. A bad brew
 * breaks the chain and hands back the reason, in plain words.
 */
export function brewWord(game, rawWord) {
  const word = cleanWord(rawWord);
  const problem = brewProblem(game, word);
  if (problem) {
    game.rejected += 1;
    game.chain = 0;
    game.lastLetter = null;
    return { ok: false, word, reason: problem, points: 0 };
  }

  game.chain = chainAfter(game, word);
  const volatile = game.volatile.some((letter) => word.includes(letter));
  const wholeRack = word.length === RACK_SIZE;
  const entry = {
    word,
    points: pointsFor(word, game.chain, volatile, wholeRack),
    chain: game.chain,
    volatile,
    wholeRack,
  };
  recordBrew(game, entry);
  if (wholeRack) {
    game.roundsPlayed.push(finishRound(game, 'philosophers-word'));
  }
  return { ok: true, ...entry };
}

// ---------------------------------------------------------------------------
// The clock, round flow, and the end of the game
// ---------------------------------------------------------------------------

/** Count the clock down by `seconds`; true when the round just ran out. */
export function tick(game, seconds) {
  if (game.status !== 'playing') return false;
  game.timeLeft = Math.max(0, game.timeLeft - seconds);
  if (game.timeLeft <= 0) {
    game.roundsPlayed.push(finishRound(game, 'time'));
    return true;
  }
  return false;
}

/**
 * Close the current round and return its summary. The last round ends
 * the game; any other round deals the next cauldron and waits on the
 * round-end screen.
 */
export function finishRound(game, how) {
  const summary = {
    round: game.round,
    rack: game.rack,
    score: game.roundScore,
    words: game.roundWords.slice(),
    how, // 'time' | 'philosophers-word'
  };
  if (game.round >= ROUNDS) {
    game.status = 'over';
  } else {
    game.round += 1;
    startRound(game);
    game.status = 'roundEnd';
  }
  return summary;
}

/** Step off a round-end screen into the next round. */
export function nextRound(game) {
  if (game.status === 'roundEnd') game.status = 'playing';
  return game;
}

/** Deal a fresh game into the same object (same seed replays, a new one varies). */
export function restart(game, seed = game.seed) {
  const fresh = newGame(seed);
  for (const key of Object.keys(game)) delete game[key];
  Object.assign(game, fresh);
  return game;
}

/** The end-of-game tally for the final screen. */
export function finalTally(game) {
  const tries = game.accepted + game.rejected;
  return {
    score: game.score,
    words: game.wordsBrewed.length,
    bestChain: game.bestChain,
    bestWord: game.bestWord,
    accuracy: tries === 0 ? 100 : Math.round((100 * game.accepted) / tries),
    rounds: game.roundsPlayed,
  };
}
