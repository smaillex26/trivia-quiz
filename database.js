const sqlite3 = require('sqlite3').verbose();
const { open } = require('sqlite');
const path = require('path');

let db;

async function initDB() {
  db = await open({
    filename: path.join(__dirname, 'trivia.db'),
    driver: sqlite3.Database,
  });

  await db.exec(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      reponse1 TEXT NOT NULL,
      reponse2 TEXT NOT NULL,
      reponse3 TEXT NOT NULL,
      reponse4 TEXT NOT NULL,
      bonne_reponse INTEGER NOT NULL CHECK (bonne_reponse BETWEEN 1 AND 4)
    )
  `);

  const { count } = await db.get('SELECT COUNT(*) as count FROM questions');
  if (count === 0) {
    await seedQuestions();
  }

  console.log(`Database ready (${(await db.get('SELECT COUNT(*) as count FROM questions')).count} questions)`);
}

async function getRandomQuestions(n) {
  return await db.all('SELECT * FROM questions ORDER BY RANDOM() LIMIT ?', [n]);
}

async function seedQuestions() {
  const questions = [
    // Sciences
    { q: "Quelle est la formule chimique de l'eau ?", r1: "H2O2", r2: "CO2", r3: "H2O", r4: "NaCl", br: 3 },
    { q: "Quelle planète est la plus proche du Soleil ?", r1: "Vénus", r2: "Terre", r3: "Mars", r4: "Mercure", br: 4 },
    { q: "Combien de chromosomes possède l'être humain ?", r1: "23", r2: "46", r3: "48", r4: "44", br: 2 },
    { q: "Quelle est la vitesse de la lumière (en km/s) ?", r1: "100 000", r2: "150 000", r3: "200 000", r4: "300 000", br: 4 },
    { q: "Quel élément chimique a pour symbole 'Fe' ?", r1: "Fluor", r2: "Fer", r3: "Francium", r4: "Fermium", br: 2 },
    { q: "Quelle est la distance moyenne Terre-Soleil en millions de km ?", r1: "100", r2: "150", r3: "200", r4: "250", br: 2 },
    { q: "Quel gaz est le plus abondant dans l'atmosphère terrestre ?", r1: "Oxygène", r2: "Dioxyde de carbone", r3: "Azote", r4: "Argon", br: 3 },
    { q: "Quelle est la formule de l'acide chlorhydrique ?", r1: "H2SO4", r2: "HNO3", r3: "HCl", r4: "H3PO4", br: 3 },
    { q: "Combien de pattes a une araignée ?", r1: "6", r2: "8", r3: "10", r4: "12", br: 2 },
    { q: "Quel est le symbole chimique de l'or ?", r1: "Or", r2: "Ag", r3: "Pt", r4: "Au", br: 4 },
    // Géographie
    { q: "Quelle est la capitale de l'Australie ?", r1: "Sydney", r2: "Melbourne", r3: "Brisbane", r4: "Canberra", br: 4 },
    { q: "Quel est le plus grand océan du monde ?", r1: "Atlantique", r2: "Indien", r3: "Arctique", r4: "Pacifique", br: 4 },
    { q: "Quel est le plus long fleuve du monde ?", r1: "Amazone", r2: "Yangtsé", r3: "Nil", r4: "Mississippi", br: 3 },
    { q: "Combien de pays composent l'Afrique ?", r1: "48", r2: "52", r3: "54", r4: "58", br: 3 },
    { q: "Quelle est la capitale du Canada ?", r1: "Toronto", r2: "Vancouver", r3: "Montréal", r4: "Ottawa", br: 4 },
    { q: "Dans quel pays se trouve Machu Picchu ?", r1: "Bolivie", r2: "Colombie", r3: "Chili", r4: "Pérou", br: 4 },
    { q: "Quelle est la capitale du Brésil ?", r1: "São Paulo", r2: "Rio de Janeiro", r3: "Brasilia", r4: "Salvador", br: 3 },
    { q: "Quel pays a la plus grande superficie du monde ?", r1: "Chine", r2: "Canada", r3: "États-Unis", r4: "Russie", br: 4 },
    // Histoire
    { q: "En quelle année a eu lieu la Révolution française ?", r1: "1776", r2: "1789", r3: "1799", r4: "1815", br: 2 },
    { q: "Qui a peint la Joconde ?", r1: "Michel-Ange", r2: "Raphaël", r3: "Botticelli", r4: "Léonard de Vinci", br: 4 },
    { q: "En quelle année s'est terminée la Seconde Guerre mondiale ?", r1: "1943", r2: "1944", r3: "1945", r4: "1946", br: 3 },
    { q: "Qui a été le premier homme à marcher sur la Lune ?", r1: "Buzz Aldrin", r2: "Yuri Gagarine", r3: "Neil Armstrong", r4: "John Glenn", br: 3 },
    { q: "En quelle année a été construite la Tour Eiffel ?", r1: "1879", r2: "1887", r3: "1889", r4: "1895", br: 3 },
    { q: "Quel événement a déclenché la Première Guerre mondiale ?", r1: "Invasion de la Pologne", r2: "Assassinat de François-Ferdinand", r3: "Chute de la bourse", r4: "Révolution russe", br: 2 },
    // Technologie
    { q: "Qui a fondé Microsoft ?", r1: "Steve Jobs", r2: "Bill Gates", r3: "Mark Zuckerberg", r4: "Jeff Bezos", br: 2 },
    { q: "En quelle année a été lancé le premier iPhone ?", r1: "2005", r2: "2006", r3: "2007", r4: "2008", br: 3 },
    { q: "Quel langage de programmation a été créé par Guido van Rossum ?", r1: "Ruby", r2: "Perl", r3: "Python", r4: "Java", br: 3 },
    { q: "Que signifie 'HTML' ?", r1: "HyperText Markup Language", r2: "HighText Machine Language", r3: "HyperText Modeling Language", r4: "Hyperlink Text Markup Language", br: 1 },
    { q: "Qui a inventé le World Wide Web ?", r1: "Bill Gates", r2: "Tim Berners-Lee", r3: "Vint Cerf", r4: "Steve Jobs", br: 2 },
    { q: "Quel protocole sécurise les échanges web ?", r1: "FTP", r2: "HTTP", r3: "HTTPS", r4: "SMTP", br: 3 },
    { q: "Que signifie 'CPU' ?", r1: "Central Process Unit", r2: "Core Processing Unit", r3: "Central Processing Unit", r4: "Computer Power Unit", br: 3 },
    { q: "Quel langage est principalement utilisé pour le style des pages web ?", r1: "HTML", r2: "JavaScript", r3: "PHP", r4: "CSS", br: 4 },
    // Sport
    { q: "Combien de joueurs composent une équipe de football ?", r1: "9", r2: "10", r3: "11", r4: "12", br: 3 },
    { q: "Dans quel sport utilise-t-on un volant ?", r1: "Tennis", r2: "Squash", r3: "Badminton", r4: "Ping-pong", br: 3 },
    { q: "Quelle ville a accueilli les Jeux Olympiques d'été 2024 ?", r1: "Los Angeles", r2: "Tokyo", r3: "Paris", r4: "Londres", br: 3 },
    { q: "Combien de sets composent un match de tennis en Grand Chelem (hommes) ?", r1: "2", r2: "3", r3: "4", r4: "5", br: 4 },
    // Culture générale
    { q: "Qui a écrit 'Les Misérables' ?", r1: "Émile Zola", r2: "Victor Hugo", r3: "Gustave Flaubert", r4: "Alexandre Dumas", br: 2 },
    { q: "Dans quel pays est né Mozart ?", r1: "Allemagne", r2: "Suisse", r3: "Autriche", r4: "Italie", br: 3 },
    { q: "Quelle est la monnaie officielle du Japon ?", r1: "Yuan", r2: "Won", r3: "Ringgit", r4: "Yen", br: 4 },
    { q: "Combien de couleurs y a-t-il dans un arc-en-ciel ?", r1: "5", r2: "6", r3: "7", r4: "8", br: 3 },
    { q: "Quelle couleur obtient-on en mélangeant bleu et jaune ?", r1: "Orange", r2: "Violet", r3: "Vert", r4: "Marron", br: 3 },
    { q: "Quel est le plus grand mammifère terrestre ?", r1: "Hippopotame", r2: "Girafe", r3: "Rhinocéros", r4: "Éléphant d'Afrique", br: 4 },
    { q: "Combien de cordes a une guitare classique ?", r1: "4", r2: "5", r3: "6", r4: "7", br: 3 },
    { q: "Quel est l'animal le plus rapide du monde ?", r1: "Guépard", r2: "Faucon pèlerin", r3: "Épervier", r4: "Aigle royal", br: 2 },
  ];

  const stmt = await db.prepare(
    'INSERT INTO questions (question, reponse1, reponse2, reponse3, reponse4, bonne_reponse) VALUES (?, ?, ?, ?, ?, ?)'
  );

  for (const q of questions) {
    await stmt.run(q.q, q.r1, q.r2, q.r3, q.r4, q.br);
  }

  await stmt.finalize();
  console.log(`Seeded ${questions.length} questions into the database`);
}

module.exports = { initDB, getRandomQuestions };
