const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const { initDB, getRandomQuestions } = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'client')));

// sessions[code] = { code, creator, players, questions, currentQuestion, started, numQuestions, questionTimer }
const sessions = {};

function generateCode() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

function getLeaderboard(session) {
  return Object.values(session.players)
    .map((p) => ({ nickname: p.nickname, score: p.score }))
    .sort((a, b) => b.score - a.score);
}

function sendQuestion(code) {
  const session = sessions[code];
  if (!session) return;

  session.currentQuestion++;

  if (session.currentQuestion >= session.questions.length) {
    endGame(code);
    return;
  }

  Object.values(session.players).forEach((p) => {
    p.answered = false;
  });

  const q = session.questions[session.currentQuestion];
  const timeLimit = session.timeLimit || 10;

  io.to(code).emit('new_question', {
    index: session.currentQuestion,
    total: session.questions.length,
    question: q.question,
    answers: [q.reponse1, q.reponse2, q.reponse3, q.reponse4],
    timeLimit,
  });

  session.questionStartTime = Date.now();
  session.questionTimer = setTimeout(() => endQuestion(code), timeLimit * 1000);
}

function endQuestion(code) {
  const session = sessions[code];
  if (!session) return;

  clearTimeout(session.questionTimer);

  const currentQ = session.questions[session.currentQuestion];
  const leaderboard = getLeaderboard(session);

  io.to(code).emit('question_ended', {
    correctAnswer: currentQ.bonne_reponse,
    correctText: currentQ[`reponse${currentQ.bonne_reponse}`],
    leaderboard,
  });

  setTimeout(() => sendQuestion(code), 4000);
}

function endGame(code) {
  const session = sessions[code];
  if (!session) return;

  const leaderboard = getLeaderboard(session);
  io.to(code).emit('game_over', { leaderboard });

  setTimeout(() => {
    delete sessions[code];
  }, 120000);
}

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('create_session', ({ nickname, numQuestions, timeLimit }) => {
    if (!nickname || !nickname.trim()) {
      socket.emit('error_msg', { message: 'Pseudo invalide' });
      return;
    }

    let code;
    do {
      code = generateCode();
    } while (sessions[code]);

    sessions[code] = {
      code,
      creator: socket.id,
      players: {},
      questions: [],
      currentQuestion: -1,
      started: false,
      numQuestions: Math.min(Math.max(parseInt(numQuestions) || 10, 1), 30),
      timeLimit: Math.min(Math.max(parseInt(timeLimit) || 10, 5), 30),
      questionTimer: null,
      questionStartTime: null,
    };

    sessions[code].players[socket.id] = {
      nickname: nickname.trim(),
      score: 0,
      answered: false,
    };

    socket.join(code);
    socket.sessionCode = code;
    socket.nickname = nickname.trim();

    const players = getLeaderboard(sessions[code]);
    socket.emit('session_created', { code, players });
  });

  socket.on('join_session', ({ code, nickname }) => {
    if (!nickname || !nickname.trim()) {
      socket.emit('error_msg', { message: 'Pseudo invalide' });
      return;
    }

    const session = sessions[code];
    if (!session) {
      socket.emit('error_msg', { message: 'Session introuvable. Vérifiez le code.' });
      return;
    }
    if (session.started) {
      socket.emit('error_msg', { message: 'La partie a déjà commencé.' });
      return;
    }

    const taken = Object.values(session.players).some(
      (p) => p.nickname.toLowerCase() === nickname.trim().toLowerCase()
    );
    if (taken) {
      socket.emit('error_msg', { message: 'Ce pseudo est déjà pris dans cette session.' });
      return;
    }

    session.players[socket.id] = {
      nickname: nickname.trim(),
      score: 0,
      answered: false,
    };

    socket.join(code);
    socket.sessionCode = code;
    socket.nickname = nickname.trim();

    const players = getLeaderboard(session);
    io.to(code).emit('player_joined', { players });

    socket.emit('session_joined', {
      code,
      isCreator: false,
      players,
      numQuestions: session.numQuestions,
      timeLimit: session.timeLimit,
    });
  });

  socket.on('start_game', () => {
    const code = socket.sessionCode;
    const session = sessions[code];

    if (!session || session.creator !== socket.id || session.started) return;

    if (Object.keys(session.players).length < 1) {
      socket.emit('error_msg', { message: 'Aucun joueur dans la session.' });
      return;
    }

    session.started = true;

    getRandomQuestions(session.numQuestions).then((questions) => {
      session.questions = questions;
      io.to(code).emit('game_started', { totalQuestions: questions.length });
      setTimeout(() => sendQuestion(code), 2000);
    });
  });

  socket.on('submit_answer', ({ answerNum, timeElapsed }) => {
    const code = socket.sessionCode;
    const session = sessions[code];
    if (!session || !session.started) return;

    const player = session.players[socket.id];
    if (!player || player.answered) return;

    const currentQ = session.questions[session.currentQuestion];
    if (!currentQ) return;

    player.answered = true;

    const isCorrect = answerNum === currentQ.bonne_reponse;
    const timeLimit = session.timeLimit || 10;
    let points = 0;

    if (isCorrect) {
      const halfTime = timeLimit / 2;
      if (timeElapsed <= halfTime) {
        points = 10;
      } else if (timeElapsed <= timeLimit) {
        points = 5;
      } else {
        points = 2;
      }
    }

    player.score += points;

    socket.emit('answer_feedback', {
      isCorrect,
      points,
      correctAnswer: isCorrect ? null : currentQ.bonne_reponse,
    });

    const allAnswered = Object.values(session.players).every((p) => p.answered);
    if (allAnswered) {
      clearTimeout(session.questionTimer);
      setTimeout(() => endQuestion(code), 500);
    }
  });

  socket.on('disconnect', () => {
    const code = socket.sessionCode;
    if (!code || !sessions[code]) return;

    const session = sessions[code];
    const wasCreator = session.creator === socket.id;
    delete session.players[socket.id];

    if (wasCreator && !session.started) {
      io.to(code).emit('session_ended', { message: "L'hôte a quitté la session." });
      clearTimeout(session.questionTimer);
      delete sessions[code];
      return;
    }

    if (!session.started) {
      const players = getLeaderboard(session);
      io.to(code).emit('player_joined', { players });
    } else {
      const remaining = Object.keys(session.players).length;
      if (remaining === 0) {
        clearTimeout(session.questionTimer);
        delete sessions[code];
        return;
      }
      const allAnswered = Object.values(session.players).every((p) => p.answered);
      if (allAnswered) {
        clearTimeout(session.questionTimer);
        setTimeout(() => endQuestion(code), 500);
      }
    }

    console.log(`Player disconnected from session ${code}, ${Object.keys(session.players).length} remaining`);
  });
});

async function start() {
  await initDB();
  const PORT = process.env.PORT || 3000;
  server.listen(PORT, () => {
    console.log(`\n🎮 Trivia Game Server running on http://localhost:${PORT}\n`);
  });
}

start();
