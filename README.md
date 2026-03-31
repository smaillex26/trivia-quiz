# TriviaLive — Jeu de Questions-Réponses en Temps Réel

Projet Atelier Services Web — EPSI Bachelor 3

## Membres

- **[Votre Nom]**

## Description

Application web de trivia multijoueur en temps réel. Plusieurs joueurs peuvent rejoindre une même session via un code unique, répondre à des questions et voir le classement évoluer en direct.

## Stack technique

| Composant | Technologie |
|-----------|-------------|
| Serveur   | Node.js + Express |
| Sockets   | Socket.IO (TCP/IP) |
| Base de données | SQLite (via `sqlite` + `sqlite3`) |
| Client    | HTML / CSS / JavaScript (Vanilla) |

## Installation

```bash
# Cloner le dépôt
git clone <url-du-repo>
cd Service_web_projet

# Installer les dépendances
npm install

# Lancer le serveur
npm start
```

Le serveur démarre sur [http://localhost:3000](http://localhost:3000).

## Fonctionnalités

### Serveur
- Serveur NodeJS avec Express
- Communication en temps réel via Socket.IO
- Base de données SQLite avec 40+ questions pré-chargées
- Création de sessions avec code unique (6 caractères)
- Génération aléatoire de questions au démarrage de la partie
- Boucle de jeu complète avec timer configurable
- Calcul du score en fonction de la rapidité :
  - **10 pts** si réponse correcte dans la première moitié du temps imparti
  - **5 pts** si réponse correcte dans la deuxième moitié
  - **2 pts** si réponse correcte après le temps imparti (avant la fin)
  - **0 pt** si réponse incorrecte
- Classement mis à jour après chaque question

### Client
- Page d'accueil avec choix créer / rejoindre
- Création de partie : choix du nombre de questions (1–30) et durée du chrono (5–30s)
- Rejoindre une partie : saisie du code + pseudo
- Lobby avec affichage des joueurs en temps réel
- Lancement par le créateur quand il le souhaite
- Interface de jeu : question, 4 propositions, chronomètre visuel
- Retour immédiat sur la bonne réponse + score gagné
- Classement intermédiaire après chaque question
- Page de fin avec classement final et retour à l'accueil

### Bonus implémentés
- Durée du chrono personnalisable par le créateur
- Le calcul du score s'adapte dynamiquement au temps configuré
- Affichage du pseudo avec le marqueur "(vous)" dans le classement

## Structure du projet

```
Service_web_projet/
├── server.js          # Serveur principal (Express + Socket.IO)
├── database.js        # Initialisation SQLite + questions
├── package.json
├── trivia.db          # Généré automatiquement au 1er lancement
├── client/
│   ├── index.html     # Application SPA
│   ├── style.css      # Styles
│   └── app.js         # Logique client Socket.IO
└── README.md
```

## Schéma de la base de données

```sql
CREATE TABLE questions (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  question     TEXT    NOT NULL,
  reponse1     TEXT    NOT NULL,
  reponse2     TEXT    NOT NULL,
  reponse3     TEXT    NOT NULL,
  reponse4     TEXT    NOT NULL,
  bonne_reponse INTEGER NOT NULL CHECK (bonne_reponse BETWEEN 1 AND 4)
);
```

## Événements Socket.IO

| Émetteur | Événement | Description |
|----------|-----------|-------------|
| Client → Serveur | `create_session` | Créer une session |
| Client → Serveur | `join_session` | Rejoindre une session |
| Client → Serveur | `start_game` | Démarrer la partie (créateur) |
| Client → Serveur | `submit_answer` | Soumettre une réponse |
| Serveur → Client | `session_created` | Code de session créé |
| Serveur → Client | `session_joined` | Confirmation de rejoindre |
| Serveur → Client | `player_joined` | Liste des joueurs mise à jour |
| Serveur → Client | `game_started` | Partie lancée |
| Serveur → Client | `new_question` | Nouvelle question + réponses |
| Serveur → Client | `answer_feedback` | Résultat de la réponse |
| Serveur → Client | `question_ended` | Fin de question + bonne réponse |
| Serveur → Client | `game_over` | Fin de partie + classement final |
| Serveur → Client | `error_msg` | Message d'erreur |
