const socket = io();

// ─── State ─────────────────────────────────────────────────────────────
const state = {
  sessionCode: null,
  isCreator: false,
  nickname: null,
  myScore: 0,
  numQuestions: 10,
  timeLimit: 10,
  answered: false,
  timerInterval: null,
  questionStartTime: null,
  currentTimeLimit: 10,
};

// ─── Screen management ─────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

// ─── Home screen helpers ────────────────────────────────────────────────
function showMainButtons() {
  document.getElementById('section-main-buttons').style.display = 'block';
  document.getElementById('section-create-form').style.display = 'none';
  document.getElementById('section-join-form').style.display = 'none';
  hideHomeError();
}

function showCreateForm() {
  document.getElementById('section-main-buttons').style.display = 'none';
  document.getElementById('section-create-form').style.display = 'block';
  document.getElementById('section-join-form').style.display = 'none';
  setTimeout(() => document.getElementById('create-nickname').focus(), 50);
}

function showJoinForm() {
  document.getElementById('section-main-buttons').style.display = 'none';
  document.getElementById('section-join-form').style.display = 'block';
  document.getElementById('section-create-form').style.display = 'none';
  setTimeout(() => document.getElementById('join-code').focus(), 50);
}

function showHomeError(msg) {
  const el = document.getElementById('home-error');
  el.textContent = msg;
  el.classList.add('visible');
}

function hideHomeError() {
  document.getElementById('home-error').classList.remove('visible');
}

// ─── Create session ─────────────────────────────────────────────────────
function createSession() {
  hideHomeError();
  const nickname = document.getElementById('create-nickname').value.trim();
  const numQuestions = parseInt(document.getElementById('create-num-questions').value) || 10;
  const timeLimit = parseInt(document.getElementById('create-time-limit').value) || 10;

  if (!nickname) {
    showHomeError('Veuillez entrer un pseudo.');
    return;
  }

  state.nickname = nickname;
  state.isCreator = true;
  state.numQuestions = numQuestions;
  state.timeLimit = timeLimit;

  socket.emit('create_session', { nickname, numQuestions, timeLimit });
}

// ─── Join session ────────────────────────────────────────────────────────
function joinSession() {
  hideHomeError();
  const code = document.getElementById('join-code').value.trim().toUpperCase();
  const nickname = document.getElementById('join-nickname').value.trim();

  if (!code || code.length < 4) {
    showHomeError('Veuillez entrer un code de session valide.');
    return;
  }
  if (!nickname) {
    showHomeError('Veuillez entrer un pseudo.');
    return;
  }

  state.nickname = nickname;
  state.isCreator = false;
  socket.emit('join_session', { code, nickname });
}

// ─── Start game (creator only) ───────────────────────────────────────────
function startGame() {
  socket.emit('start_game');
}

// ─── Go home ────────────────────────────────────────────────────────────
function goHome() {
  state.sessionCode = null;
  state.isCreator = false;
  state.myScore = 0;
  state.answered = false;
  clearTimerInterval();

  document.getElementById('create-nickname').value = '';
  document.getElementById('join-code').value = '';
  document.getElementById('join-nickname').value = '';
  showMainButtons();
  showScreen('screen-home');
}

// ─── Lobby helpers ───────────────────────────────────────────────────────
function renderLobby(players) {
  const list = document.getElementById('lobby-player-list');
  list.innerHTML = '';
  players.forEach((p) => {
    const chip = document.createElement('div');
    chip.className = 'player-chip';
    chip.innerHTML = `
      <div class="avatar">${p.nickname.charAt(0).toUpperCase()}</div>
      ${escapeHtml(p.nickname)}
    `;
    list.appendChild(chip);
  });
  document.getElementById('lobby-player-count').textContent = players.length;
}

function setupLobby(code, isCreator, players, numQuestions, timeLimit) {
  state.sessionCode = code;
  state.isCreator = isCreator;
  state.numQuestions = numQuestions || state.numQuestions;
  state.timeLimit = timeLimit || state.timeLimit;

  document.getElementById('lobby-code').textContent = code;
  document.getElementById('lobby-num-questions').textContent = state.numQuestions;
  document.getElementById('lobby-time-limit').textContent = state.timeLimit;

  renderLobby(players || []);

  document.getElementById('lobby-creator-section').style.display = isCreator ? 'block' : 'none';
  document.getElementById('lobby-waiting-section').style.display = isCreator ? 'none' : 'block';

  showScreen('screen-lobby');
}

// ─── Timer ───────────────────────────────────────────────────────────────
function clearTimerInterval() {
  if (state.timerInterval) {
    clearInterval(state.timerInterval);
    state.timerInterval = null;
  }
}

function startTimer(timeLimit) {
  clearTimerInterval();
  state.questionStartTime = Date.now();
  state.currentTimeLimit = timeLimit;

  const bar = document.getElementById('timer-bar');
  const text = document.getElementById('timer-text');

  function tick() {
    const elapsed = (Date.now() - state.questionStartTime) / 1000;
    const remaining = Math.max(0, timeLimit - elapsed);
    const pct = (remaining / timeLimit) * 100;

    text.textContent = Math.ceil(remaining);
    bar.style.width = pct + '%';

    bar.classList.remove('warning', 'danger');
    text.classList.remove('warning', 'danger');

    if (pct <= 25) {
      bar.classList.add('danger');
      text.classList.add('danger');
    } else if (pct <= 50) {
      bar.classList.add('warning');
      text.classList.add('warning');
    }

    if (remaining <= 0) {
      clearTimerInterval();
    }
  }

  tick();
  state.timerInterval = setInterval(tick, 100);
}

// ─── Game screen rendering ───────────────────────────────────────────────
function renderQuestion(data) {
  state.answered = false;

  document.getElementById('question-number').textContent = `Q ${data.index + 1} / ${data.total}`;
  document.getElementById('my-score-display').textContent = `${state.myScore} pts`;
  document.getElementById('question-text').textContent = data.question;

  const feedback = document.getElementById('feedback-banner');
  feedback.className = 'feedback-banner';

  const grid = document.getElementById('answers-grid');
  grid.innerHTML = '';

  const letters = ['A', 'B', 'C', 'D'];
  data.answers.forEach((answer, i) => {
    const btn = document.createElement('button');
    btn.className = 'answer-btn';
    btn.id = `answer-${i + 1}`;
    btn.innerHTML = `
      <span class="answer-letter">${letters[i]}</span>
      ${escapeHtml(answer)}
    `;
    btn.addEventListener('click', () => submitAnswer(i + 1));
    grid.appendChild(btn);
  });

  startTimer(data.timeLimit);
  showScreen('screen-game');
}

function submitAnswer(answerNum) {
  if (state.answered) return;
  state.answered = true;

  const elapsed = (Date.now() - state.questionStartTime) / 1000;

  clearTimerInterval();

  const allBtns = document.querySelectorAll('.answer-btn');
  allBtns.forEach((b) => (b.disabled = true));
  document.getElementById(`answer-${answerNum}`).classList.add('selected');

  socket.emit('submit_answer', { answerNum, timeElapsed: elapsed });
}

function applyAnswerFeedback(isCorrect, points, correctAnswer) {
  const feedback = document.getElementById('feedback-banner');

  if (isCorrect) {
    feedback.className = 'feedback-banner correct-fb visible';
    feedback.innerHTML = `<span>✓</span> <span>Bonne réponse ! <strong>+${points} pts</strong></span>`;
  } else {
    feedback.className = 'feedback-banner wrong-fb visible';
    const correctBtn = document.getElementById(`answer-${correctAnswer}`);
    if (correctBtn) correctBtn.classList.add('correct');
    const selectedBtn = document.querySelector('.answer-btn.selected');
    if (selectedBtn && !selectedBtn.classList.contains('correct')) selectedBtn.classList.add('wrong');
    feedback.innerHTML = `<span>✗</span> <span>Mauvaise réponse. 0 pt</span>`;
  }
}

// ─── Leaderboard rendering ───────────────────────────────────────────────
function renderLeaderboard(containerId, players) {
  const ul = document.getElementById(containerId);
  ul.innerHTML = '';
  const medals = ['🥇', '🥈', '🥉'];
  players.forEach((p, i) => {
    const li = document.createElement('li');
    li.className = 'leaderboard-item';
    li.style.animationDelay = `${i * 60}ms`;
    li.innerHTML = `
      <div class="rank">${medals[i] || i + 1}</div>
      <span class="lb-name">${escapeHtml(p.nickname)}${p.nickname === state.nickname ? ' <span style="font-size:0.7rem;color:var(--accent2)">(vous)</span>' : ''}</span>
      <span class="lb-score">${p.score} pts</span>
    `;
    ul.appendChild(li);
  });
}

// ─── Utility ────────────────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Socket events ───────────────────────────────────────────────────────

socket.on('session_created', ({ code, players }) => {
  setupLobby(code, true, players, state.numQuestions, state.timeLimit);
});

socket.on('session_joined', ({ code, isCreator, players, numQuestions, timeLimit }) => {
  setupLobby(code, isCreator, players, numQuestions, timeLimit);
});

socket.on('player_joined', ({ players }) => {
  renderLobby(players);
});

socket.on('game_started', ({ totalQuestions }) => {
  state.myScore = 0;
});

socket.on('new_question', (data) => {
  renderQuestion(data);
});

socket.on('answer_feedback', ({ isCorrect, points, correctAnswer }) => {
  if (isCorrect) state.myScore += points;
  document.getElementById('my-score-display').textContent = `${state.myScore} pts`;
  applyAnswerFeedback(isCorrect, points, correctAnswer);
});

socket.on('question_ended', ({ correctAnswer, correctText, leaderboard }) => {
  clearTimerInterval();

  // Reveal correct answer in the game screen briefly, then switch
  const allBtns = document.querySelectorAll('.answer-btn');
  allBtns.forEach((b) => (b.disabled = true));
  const correctBtn = document.getElementById(`answer-${correctAnswer}`);
  if (correctBtn) {
    correctBtn.classList.remove('selected', 'wrong');
    correctBtn.classList.add('correct');
  }

  setTimeout(() => {
    document.getElementById('result-correct-answer').textContent = correctText;
    renderLeaderboard('result-leaderboard', leaderboard);
    showScreen('screen-question-result');
  }, 800);
});

socket.on('game_over', ({ leaderboard }) => {
  renderLeaderboard('final-leaderboard', leaderboard);
  showScreen('screen-final');
});

socket.on('session_ended', ({ message }) => {
  alert(message || "La session a été fermée.");
  goHome();
});

socket.on('error_msg', ({ message }) => {
  showHomeError(message);
});

socket.on('disconnect', () => {
  const current = document.querySelector('.screen.active')?.id;
  if (current && current !== 'screen-home' && current !== 'screen-final') {
    alert('Connexion perdue avec le serveur. Retour à l\'accueil.');
    goHome();
  }
});

// ─── Enter key support ───────────────────────────────────────────────────
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const active = document.querySelector('.screen.active')?.id;
  if (active === 'screen-home') {
    const createVisible = document.getElementById('section-create-form').style.display !== 'none';
    const joinVisible = document.getElementById('section-join-form').style.display !== 'none';
    if (createVisible) createSession();
    else if (joinVisible) joinSession();
  }
});

// ─── Input formatting ─────────────────────────────────────────────────────
document.getElementById('join-code').addEventListener('input', function () {
  this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});
