
//  app.js
// ============================================================

'use strict';

// ------------------------------------------------------------
// GLOBALNO STANJE
// ------------------------------------------------------------
let currentGame = null;

// ------------------------------------------------------------
// NAVIGACIJA EKRANA
// ------------------------------------------------------------
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-' + id).classList.add('active');
}

function goHome() {
  Stars.stop();
  showScreen('home');
}

function startGame(game) {
  currentGame = game;
  if      (game === 'letters') LettersGame.init();
  else if (game === 'stars')   Stars.init();
  else if (game === 'colors')  ColorsGame.init();
}

function replayGame() {
  startGame(currentGame);
}

// ------------------------------------------------------------
// TEXT-TO-SPEECH
// ------------------------------------------------------------
function speakText(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang  = 'hr-HR';
  utt.rate  = 0.85;
  utt.pitch = 1.1;
  window.speechSynthesis.speak(utt);
}

// ------------------------------------------------------------
// ZVUK (Web Audio API)
// ------------------------------------------------------------
const Sound = (() => {
  function _play(notes, duration) {
    try {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)();
      const gain = ctx.createGain();
      gain.connect(ctx.destination);
      let t = ctx.currentTime;
      notes.forEach(([freq, len]) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        osc.connect(gain);
        gain.gain.setValueAtTime(0.28, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + len);
        osc.start(t);
        osc.stop(t + len);
        t += len;
      });
    } catch (_) { /* browser bez AudioContext */ }
  }
  

  return {
    correct() { _play([[523,0.1],[659,0.1],[784,0.18]], 0.4); },
    wrong()   { _play([[220,0.08],[180,0.25]], 0.35); },
    click()   { _play([[440,0.07]], 0.07); },
    win()     { _play([[523,0.1],[659,0.1],[784,0.1],[1047,0.3]], 0.6); },
  };
})();
 

// ------------------------------------------------------------
// FEEDBACK OVERLAY
// ------------------------------------------------------------
const Feedback = (() => {
  const overlay = () => document.getElementById('feedback-overlay');
  const box     = () => document.getElementById('feedback-box');

  function show(correct) {
    const el = box();
    el.textContent = correct ? 'Točno!' : 'Pokušaj ponovo!';
    el.className   = 'feedback-box ' + (correct ? 'ok' : 'err');
    overlay().classList.add('show');
    correct ? Sound.correct() : Sound.wrong();
    setTimeout(() => overlay().classList.remove('show'), 900);
  }

  return { show };
})();

// ------------------------------------------------------------
// ZAVRŠNI EKRAN + CONFETTI
// ------------------------------------------------------------
function showEndScreen(score, max) {
  document.getElementById('end-score').textContent = `${score} / ${max}`;

  const pct    = score / max;
  const stars  = pct >= 0.9 ? '⭐⭐⭐' : pct >= 0.6 ? '⭐⭐' : '⭐';
  const msgs   = {
    3: 'SAVRŠENO!!',
    2: 'Odlično! Samo tako nastavi! ',
    1: 'Dobro! Vježbaj i bit ćeš bolji!',
  };
  const msg    = msgs[stars.length];

  document.getElementById('end-stars').innerHTML =
    [...stars].map(s => `<span>${s}</span>`).join('');
  document.getElementById('end-message').textContent = msg;

  Sound.win();
  speakText(msg);
  showScreen('end');
  if (pct >= 0.6) launchConfetti();
}

function launchConfetti() {
  const container = document.getElementById('confetti-container');
  const colors = [
    '#ff2d78','#00f5d4','#ffe600','#b44aff','#39ff14','#ff7b00'
  ];
  container.innerHTML = '';
  for (let i = 0; i < 90; i++) {
    const el       = document.createElement('div');
    el.className   = 'confetti-piece';
    el.style.left  = `${Math.random() * 100}vw`;
    el.style.width = el.style.height = `${8 + Math.random() * 10}px`;
    el.style.background        = colors[Math.floor(Math.random() * colors.length)];
    el.style.animationDuration = `${1.4 + Math.random() * 2}s`;
    el.style.animationDelay   = `${Math.random() * 1.2}s`;
    el.style.transform         = `rotate(${Math.random() * 360}deg)`;
    container.appendChild(el);
  }
  setTimeout(() => { container.innerHTML = ''; }, 4500);
}

// ============================================================
//  IGRA 1 — KLIKNI SLOVO
// ============================================================
const LettersGame = (() => {

  const QUESTIONS = [
    { target: 'A', options: ['A','B','C','D'] },
    { target: 'B', options: ['D','B','G','H'] },
    { target: 'C', options: ['G','C','O','Q'] },
    { target: 'D', options: ['B','D','P','R'] },
    { target: 'E', options: ['F','E','L','T'] },
    { target: 'M', options: ['N','M','W','H'] },
    { target: 'O', options: ['Q','C','O','G'] },
    { target: 'S', options: ['S','Z','N','G'] },
    { target: 'T', options: ['L','F','T','I'] },
    { target: 'U', options: ['V','N','U','H'] },
  ];

  let idx    = 0;
  let score  = 0;
  let locked = false;

  function init() {
    idx = score = 0;
    locked = false;
    _updateScore();
    showScreen('letters');
    _load();
  }

  function _load() {
    if (idx >= QUESTIONS.length) {
      showEndScreen(score, QUESTIONS.length);
      return;
    }

    const q  = QUESTIONS[idx];
    const pct = (idx / QUESTIONS.length) * 100;

    document.getElementById('letters-instruction').textContent = `Klikni slovo  ${q.target}!`;
    document.getElementById('letters-progress').style.width   = pct + '%';
    //speakText('Klikni slovo ' + q.target);

    const opts = [...q.options].sort(() => Math.random() - 0.5);
    const grid = document.getElementById('letters-grid');
    grid.innerHTML = '';

    opts.forEach(letter => {
      const btn   = document.createElement('button');
      btn.className    = 'letter-btn';
      btn.textContent  = letter;
      btn.onclick      = () => _handleClick(btn, letter, q.target);
      grid.appendChild(btn);
    });

    locked = false;
  }

  function _handleClick(btn, chosen, target) {
    if (locked) return;
    locked = true;

    const ok = chosen === target;
    btn.classList.add(ok ? 'correct' : 'wrong');
    if (ok) { score++; _updateScore(); }
    Feedback.show(ok);

    setTimeout(() => { idx++; _load(); }, 1100);
  }

  function _updateScore() {
    document.getElementById('letters-score').textContent = score;
  }

  return { init };
})();

// ============================================================
//  IGRA 2 — HVATI ZVIJEZDU
// ============================================================
const Stars = (() => {

  const DURATION   = 20;   // sekundi
  const STAR_LIFE  = 2000; // ms dok zvijezdica nestane
  const SPAWN_INT  = 1100; // ms između spawna

  let score        = 0;
  let timeLeft     = DURATION;
  let running      = false;
  let spawnTimer   = null;
  let countTimer   = null;

  function init() {
    score    = 0;
    timeLeft = DURATION;
    running  = false;

    _updateHUD();
    document.getElementById('stars-status').textContent   = 'Pritisni START da počneš!';
    document.getElementById('stars-start-btn').style.display = 'inline-flex';

    const arena   = document.getElementById('star-arena');
    const hud     = arena.querySelector('.arena-hud');
    arena.innerHTML = '';
    arena.appendChild(hud);

    showScreen('stars');
  }

  function start() {
    if (running) return;
    running = true;
    document.getElementById('stars-start-btn').style.display = 'none';
    document.getElementById('stars-status').textContent = 'Klikni zvijezdice! ⚡';
    document.getElementById('arena-timer').classList.remove('urgent');

    _spawn();
    spawnTimer = setInterval(_spawn, SPAWN_INT);
    countTimer = setInterval(() => {
      timeLeft--;
      _updateHUD();
      if (timeLeft <= 5) document.getElementById('arena-timer').classList.add('urgent');
      if (timeLeft <= 0) _end();
    }, 1000);
  }

  function stop() {
    clearInterval(spawnTimer);
    clearInterval(countTimer);
    running = false;
  }

  function _spawn() {
    const arena  = document.getElementById('star-arena');
    const el     = document.createElement('div');
    el.className = 'star-obj';
    el.textContent = '⭐';

    const maxX = arena.clientWidth  - 80;
    const maxY = arena.clientHeight - 80;
    el.style.left = (20 + Math.random() * (maxX - 20)) + 'px';
    el.style.top  = (48 + Math.random() * (maxY - 48)) + 'px';

    el.onclick = (e) => {
      e.stopPropagation();
      if (!running) return;
      score++;
      _updateHUD();
      Sound.click();

      // +1 animacija
      const pop   = document.createElement('div');
      pop.className    = 'click-pop';
      pop.textContent  = '+1 ⭐';
      pop.style.left   = el.style.left;
      pop.style.top    = el.style.top;
      arena.appendChild(pop);
      setTimeout(() => pop.remove(), 750);

      el.remove();
      _spawn(); // odmah nova
    };

    arena.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, STAR_LIFE);
  }

  function _end() {
    stop();
   
    showEndScreen(score,score);
  }

  function _updateHUD() {
    document.getElementById('arena-score').textContent = `⭐ ${score}`;
    document.getElementById('arena-timer').textContent = `⏱ ${timeLeft}s`;
    document.getElementById('stars-score-header').textContent = score;
  }

  return { init, start, stop };
})();

// ============================================================
//  IGRA 3 — PONOVI BOJE
// ============================================================
const ColorsGame = (() => {

  const PALETTE = [
    { name: 'Crvena',     hex: '#ff2d78' },
    { name: 'Cijan',      hex: '#00f5d4' },
    { name: 'Žuta',       hex: '#ffe600' },
    { name: 'Ljubičasta', hex: '#b44aff' },
    { name: 'Zelena',     hex: '#39ff14' },
  ];

  const MAX_ROUNDS = 6;

  let sequence    = [];
  let playerInput = [];
  let round       = 0;
  let score       = 0;
  let locked      = false;

  function init() {
    sequence = playerInput = [];
    round = score = 0;
    locked = true;
    _updateScore();
    _buildCircles();
    showScreen('colors');
    setTimeout(_nextRound, 600);
  }

  function _buildCircles() {
    const wrap = document.getElementById('colors-circles');
    wrap.innerHTML = '';
    PALETTE.forEach((c, i) => {
      const el        = document.createElement('div');
      el.className    = 'color-circle';
      el.style.background    = c.hex;
      el.style.boxShadow     = `0 4px 20px ${c.hex}55`;
      el.dataset.idx  = i;
      el.onclick      = () => _handleClick(i);
      wrap.appendChild(el);
    });
  }

  function _nextRound() {
    if (round >= MAX_ROUNDS) {
      showEndScreen(score, MAX_ROUNDS);
      return;
    }
    round++;
    playerInput = [];
    locked      = true;

    sequence.push(Math.floor(Math.random() * PALETTE.length));

    const pct = ((round - 1) / MAX_ROUNDS) * 100;
    document.getElementById('colors-progress').style.width = pct + '%';
    document.getElementById('colors-phase').innerHTML =
      `Runda <span>${round}</span> od ${MAX_ROUNDS}`;
    document.getElementById('colors-instruction').textContent = 'Gledaj i zapamti! 👀';
    //speakText('Gledaj i zapamti boje');

    _updateDots();
    _playSequence(() => {
      document.getElementById('colors-instruction').textContent = 'Sad je tvoj red! 👆';
      //speakText('Sad klikni boje');
      locked = false;
    });
  }

  function _playSequence(cb) {
    const circles = document.querySelectorAll('.color-circle');
    let i = 0;
    const next = () => {
      if (i >= sequence.length) { setTimeout(cb, 350); return; }
      const idx = sequence[i];
      circles[idx].classList.add('lit');
      Sound.click();
      setTimeout(() => {
        circles[idx].classList.remove('lit');
        i++;
        setTimeout(next, 280);
      }, 560);
    };
    setTimeout(next, 350);
  }

  function _handleClick(idx) {
    if (locked) return;

    playerInput.push(idx);
    _updateDots();

    const pos = playerInput.length - 1;
    const ok  = sequence[pos] === idx;
    const circles = document.querySelectorAll('.color-circle');

    if (ok) {
      circles[idx].classList.add('lit');
      Sound.click();
      setTimeout(() => circles[idx].classList.remove('lit'), 380);

      if (playerInput.length === sequence.length) {
        // Cijela sekvenca točna
        score++;
        _updateScore();
        Feedback.show(true);
        locked = true;
        setTimeout(_nextRound, 1200);
      }
    } else {
      circles[idx].classList.add('wrong-click');
      setTimeout(() => circles[idx].classList.remove('wrong-click'), 500);
      Feedback.show(false);
      locked = true;
      setTimeout(_nextRound, 1400);
    }
  }

  function _updateScore() {
    document.getElementById('colors-score').textContent = score;
  }

  function _updateDots() {
    const wrap = document.getElementById('colors-dots');
    wrap.innerHTML = '';
    sequence.forEach((_, i) => {
      const d       = document.createElement('div');
      d.className   = 'dot' + (i < playerInput.length ? ' filled' : '');
      wrap.appendChild(d);
    });
  }

  return { init };
})();
