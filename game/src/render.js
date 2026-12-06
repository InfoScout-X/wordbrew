// render.js — draws Wordbrew into the page and nothing else.
// The engine decides what happened; this file only shows it. It never
// reads a rule, never scores a word, never touches the clock: every
// function here takes the engine's state and paints the matching DOM.
import { HOW_TO_PLAY, ROUND_SECONDS, ROUNDS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_OVER = 'over';

// The four screens in the order they appear in the page.
const SCREENS = [SCREEN_TITLE, SCREEN_PLAY, SCREEN_ROUND_END, SCREEN_OVER];

/** Grab every element the game touches, once, and hand the bundle back. */
export function bindElements(document) {
  const byId = (id) => document.getElementById(id);
  return {
    root: byId('game'),
    title: byId('screen-title'),
    play: byId('screen-play'),
    roundEnd: byId('screen-round-end'),
    over: byId('screen-over'),
    howTo: byId('how-to-list'),
    startButton: byId('start-button'),
    roundLabel: byId('round-label'),
    scoreValue: byId('score-value'),
    timeBar: byId('time-bar'),
    timeValue: byId('time-value'),
    chainBadge: byId('chain-badge'),
    rack: byId('rack'),
    wordInput: byId('word-input'),
    brewButton: byId('brew-button'),
    shuffleButton: byId('shuffle-button'),
    clearButton: byId('clear-button'),
    feedback: byId('feedback'),
    foundList: byId('found-list'),
    foundCount: byId('found-count'),
    volatileNote: byId('volatile-note'),
    roundEndTitle: byId('round-end-title'),
    roundEndScore: byId('round-end-score'),
    roundEndWords: byId('round-end-words'),
    nextButton: byId('next-button'),
    finalScore: byId('final-score'),
    finalStats: byId('final-stats'),
    finalWords: byId('final-words'),
    againButton: byId('again-button'),
  };
}

// ---------------------------------------------------------------------------
// Small builders shared by the painters below
// ---------------------------------------------------------------------------

/** A fresh element with text in it and, optionally, a class. */
function textElement(tag, text, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = text;
  return node;
}

/** The one-line tags that describe a brew: points, chain, golden, glory. */
function brewTags(entry) {
  const tags = [`+${entry.points}`];
  if (entry.chain > 1) tags.push(`chain x${entry.chain}`);
  if (entry.volatile) tags.push('golden x2');
  if (entry.wholeRack) tags.push("Philosopher's Word");
  return tags.join(' · ');
}

/** A list item reading "WORD — +points" for a brew in a summary list. */
function brewLine(entry) {
  return textElement('li', `${entry.word} — +${entry.points}`);
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

/** Fill the how-to-play list on the title screen from the config copy. */
export function renderHowTo(el) {
  el.howTo.replaceChildren(...HOW_TO_PLAY.map((line) => textElement('li', line)));
}

/** Show one screen and hide the other three. */
export function showScreen(el, screen) {
  const pane = {
    [SCREEN_TITLE]: el.title,
    [SCREEN_PLAY]: el.play,
    [SCREEN_ROUND_END]: el.roundEnd,
    [SCREEN_OVER]: el.over,
  };
  for (const name of SCREENS) pane[name].hidden = name !== screen;
}

// ---------------------------------------------------------------------------
// The play screen
// ---------------------------------------------------------------------------

/** The cauldron's letter tiles; golden ones are the volatile letters. */
export function renderRack(el, game) {
  const tiles = game.rackDisplay.map((letter) => {
    const golden = game.volatile.includes(letter);
    const tile = textElement('button', letter, golden ? 'tile tile-volatile' : 'tile');
    tile.type = 'button';
    tile.dataset.letter = letter;
    tile.setAttribute(
      'aria-label',
      `letter ${letter}${golden ? ', golden, scores double' : ''}`,
    );
    return tile;
  });
  el.rack.replaceChildren(...tiles);
  el.volatileNote.textContent =
    `Golden letters this round: ${game.volatile.join(' and ')} — any brew using one scores double.`;
}

/** Score, round, clock, and chain badge on the play screen. */
export function renderHud(el, game) {
  el.roundLabel.textContent = `Cauldron ${game.round} of ${ROUNDS}`;
  el.scoreValue.textContent = String(game.score);
  el.timeValue.textContent = `${Math.ceil(game.timeLeft)}s`;
  el.timeBar.style.setProperty('--fill', `${(100 * game.timeLeft) / ROUND_SECONDS}%`);
  el.timeBar.classList.toggle('time-low', game.timeLeft <= 15);
  if (game.chain > 1) {
    el.chainBadge.hidden = false;
    el.chainBadge.textContent = `Chain x${game.chain} — keep it going`;
  } else {
    el.chainBadge.hidden = true;
  }
}

/** The words brewed this round, newest first, with their points and tags. */
export function renderFound(el, game) {
  el.foundCount.textContent = `${game.roundWords.length} brewed`;
  const rows = [...game.roundWords].reverse().map((entry) => {
    const li = document.createElement('li');
    li.append(textElement('strong', entry.word), textElement('span', brewTags(entry)));
    return li;
  });
  el.foundList.replaceChildren(...rows);
}

/** One line of feedback under the brew box: praise or the plain reason. */
export function say(el, kind, text) {
  el.feedback.textContent = text;
  el.feedback.dataset.kind = kind; // good | bad | info
}

/** Praise for a good brew, naming what made it pay. */
export function praiseFor(result) {
  const bits = [`${result.word} brewed for +${result.points}.`];
  if (result.wholeRack) {
    bits.push("The Philosopher's Word! All six letters, +150.");
  } else if (result.chain > 1) {
    bits.push(`Chain x${result.chain} — start the next word with ${result.word.slice(-1)}.`);
  }
  if (result.volatile) bits.push('Golden letter — doubled.');
  return bits.join(' ');
}

/** Draw everything the play screen shows from the engine's state. */
export function renderPlay(el, game) {
  renderHud(el, game);
  renderRack(el, game);
  renderFound(el, game);
}

// ---------------------------------------------------------------------------
// The round-end and final screens
// ---------------------------------------------------------------------------

/** The round-end screen: what the round paid and what was brewed. */
export function renderRoundEnd(el, summary) {
  el.roundEndTitle.textContent = summary.how === 'philosophers-word'
    ? `Cauldron ${summary.round} — the Philosopher's Word!`
    : `Cauldron ${summary.round} — time's up!`;
  el.roundEndScore.textContent = `Round score: ${summary.score}`;
  el.roundEndWords.replaceChildren(...summary.words.map(brewLine));
  el.nextButton.textContent = summary.round >= ROUNDS
    ? 'See the final tally'
    : 'Next cauldron';
}

/** The final screen: total, best word, chain, accuracy, and every brew. */
export function renderFinal(el, tally) {
  el.finalScore.textContent = `${tally.score} points`;
  const best = tally.bestWord ? `${tally.bestWord.word} (+${tally.bestWord.points})` : '—';
  const stats = [
    `${tally.words} words brewed`,
    `Best chain: x${tally.bestChain}`,
    `Best brew: ${best}`,
    `Accuracy: ${tally.accuracy}%`,
  ];
  el.finalStats.replaceChildren(...stats.map((line) => textElement('li', line)));
  const everyBrew = tally.rounds.flatMap((round) => round.words);
  el.finalWords.replaceChildren(...everyBrew.map(brewLine));
}
