// ─────────────────────────────────────────────────────────────
// spieltag1.js – ES-Modul, Spieltag 1 (2026)
// ────
// 
// ─────────────────────────────────────────────────────────

import { getMasterPlayerId } from "./playermatcher.js";

const DB_URL = "https://raw.githubusercontent.com/wiesnhans/beerdarts-championship-2026/refs/heads/main/2026-01-16.db";
const DB_URL2 = "https://raw.githubusercontent.com/wiesnhans/beerdarts-championship-2026/refs/heads/main/2026-06-30.db";

const SPIELTAG_DATUM = {
  1: "2023-06-28",
  2: "2023-07-16",
  3: "2023-08-25",
  4: "2023-10-28",
  5: "2024-01-05",
  6: "2024-02-02",
  7: "2024-03-29",
  8: "2024-09-20"

};

const ARCHIV_SPIELTAGE = [
  { nr: 1, datum: SPIELTAG_DATUM[1], db: 1 },
  { nr: 2, datum: SPIELTAG_DATUM[2], db: 1 },
  { nr: 3, datum: SPIELTAG_DATUM[3], db: 1 },
  { nr: 4, datum: SPIELTAG_DATUM[4], db: 2 },
  { nr: 5, datum: SPIELTAG_DATUM[5], db: 1 },
  { nr: 6, datum: SPIELTAG_DATUM[6], db: 1 },
  { nr: 7, datum: SPIELTAG_DATUM[7], db: 1 },
  { nr: 8, datum: SPIELTAG_DATUM[8], db: 2 }
];

const CSV_FALLBACKS = {
  3: {
    players: {
      Hase4: {
        darts: [304, 296], averages: [33.27, 38.37], overallAverage: 35.79,
        doubleAttempts: [57, 23], highscores: [121, 102], checkouts: [38, 58],
        bestLegs: [34, 24]
      },
      Herminator9247: {
        darts: [304, 302], averages: [32.77, 34.80], overallAverage: 33.78,
        doubleAttempts: [62, 66], highscores: [140, 140], checkouts: [26, 20],
        bestLegs: [33, 29]
      },
      Wiesnhans60: {
        darts: [255, 300], averages: [35.24, 38.07], overallAverage: 36.77,
        doubleAttempts: [55, 44], highscores: [120, 120], checkouts: [34, 80],
        bestLegs: [29, 29]
      },
      Juju1337: {
        darts: [254, 296], averages: [31.93, 32.68], overallAverage: 32.33,
        doubleAttempts: [42, 29], highscores: [98, 100], checkouts: [40, 40],
        bestLegs: [38, 49]
      }
    },
    matches: [
      { p1: "Herminator9247", p2: "Hase4", legs: [3, 4], bestOfLegs: 7, statsIndex: 0 },
      { p1: "Wiesnhans60", p2: "Juju1337", legs: [4, 2], bestOfLegs: 7, statsIndex: 0 },
      { p1: "Herminator9247", p2: "Juju1337", legs: [5, 2], bestOfLegs: 9, statsIndex: 1 },
      { p1: "Hase4", p2: "Wiesnhans60", legs: [2, 6], bestOfLegs: 11, statsIndex: 1 }
    ]
  },
  7: {
    players: {
      Hase4: {
        darts: [307, 387], averages: [28.93, 36.80], overallAverage: 33.32,
        doubleAttempts: [70, 63], highscores: [133, 133], checkouts: [39, 61],
        bestLegs: [29, 33]
      },
      Herminator9247: {
        darts: [197, 170], averages: [44.33, 44.21], overallAverage: 44.27,
        doubleAttempts: [19, 32], highscores: [118, 140], checkouts: [40, 24],
        bestLegs: [31, 24]
      },
      Wiesnhans60: {
        darts: [198, 388], averages: [44.71, 38.42], overallAverage: 40.55,
        doubleAttempts: [34, 80], highscores: [136, 135], checkouts: [40, 20],
        bestLegs: [31, 34]
      },
      Juju1337: {
        darts: [306, 168], averages: [28.01, 38.73], overallAverage: 31.81,
        doubleAttempts: [73, 11], highscores: [120, 125], checkouts: [53, 0],
        bestLegs: [38, 0]
      }
    },
    matches: [
      { p1: "Wiesnhans60", p2: "Herminator9247", legs: [4, 2], bestOfLegs: 7, statsIndex: 0 },
      { p1: "Hase4", p2: "Juju1337", legs: [4, 2], bestOfLegs: 7, statsIndex: 0 },
      { p1: "Herminator9247", p2: "Juju1337", legs: [5, 0], bestOfLegs: 9, statsIndex: 1 },
      { p1: "Wiesnhans60", p2: "Hase4", legs: [6, 4], bestOfLegs: 11, statsIndex: 1 }
    ]
  }
};

const PLACEMENT_POINTS = { 1: 25, 2: 15, 3: 8, 4: 3 };
const LEG_DART_BONUS_POINTS = {
  9: 18, 10: 10, 11: 9, 12: 8, 13: 7,
  14: 6, 15: 5, 16: 4, 17: 3, 18: 2
};

// sql.js nur einmal initialisieren
const SQL_READY = initSqlJs({
  locateFile: f => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/${f}`
});

function formatDate(isoDate) {
  const [year, month, day] = isoDate.split("-");
  return `${day}.${month}.${year}`;
}

function loadSqlRows(db, sql) {
  const stmt = db.prepare(sql);
  const rows = [];

  try {
    while (stmt.step()) {
      rows.push(stmt.getAsObject());
    }
  } finally {
    stmt.free();
  }

  return rows;
}

const dbCache = new Map();


function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function loadDatabase(which) {
  if (dbCache.has(which)) {
    return dbCache.get(which);
  }

  const url = which === 1 ? DB_URL : DB_URL2;

  const promise = (async () => {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(
        `Datenbank ${which} konnte nicht geladen werden: HTTP ${response.status}`
      );
    }

    const buffer = await response.arrayBuffer();
    const SQL = await SQL_READY;

    return new SQL.Database(new Uint8Array(buffer));
  })();

  dbCache.set(which, promise);
  return promise;
}




function getGamesForDate(db, date) {
  const nextDate = new Date(`${date}T00:00:00`);
  nextDate.setDate(nextDate.getDate() + 1);

  const next =
    `${nextDate.getFullYear()}-` +
    `${String(nextDate.getMonth() + 1).padStart(2, "0")}-` +
    `${String(nextDate.getDate()).padStart(2, "0")} 00:00:00`;

  const start = `${date} 00:00:00`;

  const legDartCountColumns = Object.keys(LEG_DART_BONUS_POINTS)
    .map(darts => `
      SUM(
        CASE WHEN gs.spielerId = l.siegerId
          AND gs.gesamtDarts = ${darts}
        THEN 1 ELSE 0 END
      ) AS legs${darts}D
    `)
    .join(",");

  const rows = loadSqlRows(db, `
    SELECT
      ms.xGameMpId AS gameId,
      gs.spielerId,
      sp.name,
      m.siegerId,
      m.bestOfLegs,
      m.created_at AS createdAt,

      SUM(gs.gesamtDarts) AS totalDarts,
      SUM(gs.gesamtScore) AS totalScore,

      ROUND(
        SUM(gs.gesamtScore) * 3.0 /
        NULLIF(SUM(gs.gesamtDarts), 0), 2
      ) AS avg,

      SUM(
        CASE WHEN gs.spielerId = l.siegerId
        THEN 1 ELSE 0 END
      ) AS legsWon,

      MIN(
        CASE WHEN gs.spielerId = l.siegerId
        THEN gs.gesamtDarts END
      ) AS bestLeg,

      ${legDartCountColumns},

      COUNT(DISTINCT l.id) AS legsPlayed,

      SUM(COALESCE(auf.dartsOnDouble, 0))
        AS doppelVersuche,

      SUM(COALESCE(auf.score100To139Count, 0))
        AS score100To139Count,

      SUM(COALESCE(auf.score140To179Count, 0))
        AS score140To179Count,

      SUM(COALESCE(auf.score180Count, 0))
        AS score180Count,

      SUM(COALESCE(auf.score171To177Count, 0))
        AS score171To177Count,

      SUM(COALESCE(auf.highCheckoutCount, 0))
        AS highCheckoutCount,

      SUM(COALESCE(auf.bullFinishCount, 0))
        AS bullFinishCount,

      MAX(COALESCE(auf.highscore, 0))
        AS highscore,

      MAX(COALESCE(auf.highestcheckout, 0))
        AS highestcheckout

    FROM xGameSpieler gs
    JOIN xGameMpLeg l ON gs.legId = l.id
    JOIN xGameMpSet ms ON l.setId = ms.id
    JOIN xGameMp m ON ms.xGameMpId = m.id
    JOIN Spieler sp ON gs.spielerId = sp.id

    LEFT JOIN (
      SELECT
        entityId,
        SUM(dartsOnDouble) AS dartsOnDouble,
        SUM(CASE WHEN score BETWEEN 100 AND 139 THEN 1 ELSE 0 END)
          AS score100To139Count,
        SUM(CASE WHEN score BETWEEN 140 AND 179 THEN 1 ELSE 0 END)
          AS score140To179Count,
        SUM(CASE WHEN score = 180 THEN 1 ELSE 0 END)
          AS score180Count,
        SUM(CASE WHEN score BETWEEN 171 AND 177 THEN 1 ELSE 0 END)
          AS score171To177Count,
        SUM(CASE WHEN checkout = 1 AND score >= 100 THEN 1 ELSE 0 END)
          AS highCheckoutCount,
        SUM(
          CASE WHEN checkout = 1 AND score = 50 AND darts = 1
          THEN 1 ELSE 0 END
        ) AS bullFinishCount,
        MAX(score) AS highscore,
        MAX(
          CASE WHEN checkout = 1
          THEN score ELSE 0 END
        ) AS highestcheckout
      FROM AufnahmeMp
      GROUP BY entityId
    ) auf ON auf.entityId = gs.id

    WHERE m.created_at >= '${start}'
      AND m.created_at < '${next}'

    GROUP BY
      ms.xGameMpId,
      gs.spielerId,
      sp.name,
      m.siegerId,
      m.bestOfLegs,
      m.created_at

    ORDER BY m.created_at, ms.xGameMpId, gs.spielerId
  `);

  const byId = new Map();

  for (const row of rows) {
    row.name = getMasterPlayerId(row.name) || row.name;

    row.spielerId = Number(row.spielerId);
    row.siegerId = Number(row.siegerId);
    row.bestOfLegs = Number(row.bestOfLegs) || 0;
    row.legsWon = Number(row.legsWon) || 0;
    row.bestLeg = Number(row.bestLeg) || 0;
    row.score100To139Count = row.score100To139Count === null
      ? null
      : Number(row.score100To139Count) || 0;
    row.score140To179Count = row.score140To179Count === null
      ? null
      : Number(row.score140To179Count) || 0;
    row.score180Count = Number(row.score180Count) || 0;
    row.score171To177Count = Number(row.score171To177Count) || 0;
    row.highCheckoutCount = Number(row.highCheckoutCount) || 0;
    row.bullFinishCount = Number(row.bullFinishCount) || 0;
    row.legDartCounts = Object.fromEntries(
      Object.keys(LEG_DART_BONUS_POINTS).map(darts => [
        darts,
        Number(row[`legs${darts}D`]) || 0
      ])
    );
    row.legsPlayed = Number(row.legsPlayed) || 0;
    row.totalDarts = Number(row.totalDarts) || 0;
    row.totalScore = Number(row.totalScore) || 0;
    row.avg = Number(row.avg) || 0;
    row.doppelVersuche = Number(row.doppelVersuche) || 0;
    row.highscore = Number(row.highscore) || 0;
    row.highestcheckout = Number(row.highestcheckout) || 0;

    if (!byId.has(row.gameId)) {
      byId.set(row.gameId, {
        id: row.gameId,
        createdAt: row.createdAt,
        bestOfLegs: row.bestOfLegs,
        p1: null,
        p2: null,
        winnerId: row.siegerId
      });
    }

    const game = byId.get(row.gameId);

    if (!game.p1) {
      game.p1 = row;
    } else if (!game.p2) {
      game.p2 = row;
    }
  }

  return [...byId.values()]
    .filter(g => g.p1 && g.p2)
    .map(g => ({
      ...g,
      winner:
        g.p1.spielerId === g.winnerId ? g.p1 :
        g.p2.spielerId === g.winnerId ? g.p2 :
        null
    }));
}

function classifyGames(games, spieltagNr) {
  const letzterSpieltag = spieltagNr === 8;

  let halbfinale;
  let platz3;
  if (letzterSpieltag) {
    const bestOfNineGames = games.filter(g => g.bestOfLegs === 9);
    const loserId = game => {
      if (!game.winner) return null;
      return game.p1.spielerId === game.winner.spielerId
        ? game.p2.spielerId
        : game.p1.spielerId;
    };
    const platz3Game = bestOfNineGames.find(candidate => {
      const semifinalLosers = bestOfNineGames
        .filter(game => game !== candidate)
        .map(loserId);

      return semifinalLosers.length === 2 &&
        semifinalLosers.every(id => id !== null) &&
        [candidate.p1.spielerId, candidate.p2.spielerId]
          .every(id => semifinalLosers.includes(id));
    });

    halbfinale = bestOfNineGames.filter(game => game !== platz3Game);
    platz3 = platz3Game ? [platz3Game] : [];
  } else {
    halbfinale = games.filter(g => g.bestOfLegs === 7);
    platz3 = games.filter(g => g.bestOfLegs === 9);
  }

  const finale = games.filter(g =>
    g.bestOfLegs === (letzterSpieltag ? 13 : 11)
  );

  return { halbfinale, platz3, finale };
}

function scoreText(game) {
  return `${game.p1.legsWon} : ${game.p2.legsWon}`;
}

function getEventBonusPoints(player) {
  let points =
    (Number(player.score180Count) || 0) * 3 +
    (Number(player.score171To177Count) || 0) * 2 +
    (Number(player.highCheckoutCount) || 0) * 3 +
    (Number(player.bullFinishCount) || 0) * 2;

  Object.entries(LEG_DART_BONUS_POINTS).forEach(([darts, bonus]) => {
    points += (player.legDartCounts?.[darts] || 0) * bonus;
  });

  return points;
}

function getAverageBonusPoints(avg) {
  if (avg >= 60) return 5;
  if (avg >= 55) return 3;
  if (avg >= 50) return 2;
  return 0;
}

function renderMatchTable(games, title) {
  if (!games.length) {
    return `<p class="muted">Keine Spiele gefunden.</p>`;
  }

  return `
    <h3>${escapeHtml(title)}</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Spieler 1</th>
            <th>Avg.</th>
            <th>Ergebnis</th>
            <th>Avg.</th>
            <th>Spieler 2</th>
            <th>Best of</th>
          </tr>
        </thead>
        <tbody>
          ${games.map(g => `
            <tr>
              <td class="${
                g.winner?.spielerId === g.p1.spielerId ? "winner" : ""
              }">${escapeHtml(g.p1.name)}</td>
              <td>${g.p1.avg.toFixed(2)}</td>
              <td class="score">${scoreText(g)}</td>
              <td>${g.p2.avg.toFixed(2)}</td>
              <td class="${
                g.winner?.spielerId === g.p2.spielerId ? "winner" : ""
              }">${escapeHtml(g.p2.name)}</td>
              <td>${g.bestOfLegs || "–"}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
  `;
}


function buildStats(games, spieltagNr) {
  const stats = new Map();
  const platzierung = new Map();

  const parts = classifyGames(games, spieltagNr);

  function setPlacement(game, winnerRank, loserRank) {
    if (!game || !game.p1 || !game.p2 || !game.winner) {
      return;
    }

    const winnerId = game.winner.spielerId;
    const loser = game.p1.spielerId === winnerId
      ? game.p2
      : game.p1;

    platzierung.set(winnerId, winnerRank);
    platzierung.set(loser.spielerId, loserRank);
  }

  // Platz 1 und 2 ergeben sich aus dem Finale.
  setPlacement(parts.finale[0], 1, 2);

  // Platz 3 und 4 ergeben sich aus dem Spiel um Platz 3.
  setPlacement(parts.platz3[0], 3, 4);

  // Statistiken nur aus Halbfinals, Spiel um Platz 3 und Finale.
  const relevanteSpiele = [
    ...parts.halbfinale,
    ...parts.platz3,
    ...parts.finale
  ];

  for (const game of relevanteSpiele) {
    for (const player of [game.p1, game.p2]) {
      if (!stats.has(player.spielerId)) {
        stats.set(player.spielerId, {
          spielerId: player.spielerId,
          name: player.name,
          games: 0,
          wins: 0,
          losses: 0,
          legsFor: 0,
          legsAgainst: 0,
          bestLeg: 0,
          totalScore: 0,
          totalDarts: 0,
          eventBonusPoints: 0,
          highscore: 0,
          checkout: 0,
          doppelVersuche: 0,
          doppelTreffer: 0,
          score100To139Count: 0,
          score140To179Count: 0,
          score180Count: 0,
          scoreCountsAvailable: true
        });
      }

      const s = stats.get(player.spielerId);

      s.games++;

      if (game.winner &&
          player.spielerId === game.winner.spielerId) {
        s.wins++;
      } else {
        s.losses++;
      }

      s.legsFor += player.legsWon;
      s.legsAgainst += Math.max(
        0,
        player.legsPlayed - player.legsWon
      );

      if (player.bestLeg > 0 &&
          (!s.bestLeg || player.bestLeg < s.bestLeg)) {
        s.bestLeg = player.bestLeg;
      }

      s.doppelVersuche += Number(player.doppelVersuche) || 0;
s.doppelTreffer += Number(player.legsWon) || 0;
      s.totalScore += player.totalScore;
      s.totalDarts += player.totalDarts;
      s.eventBonusPoints += getEventBonusPoints(player);
      s.highscore = Math.max(s.highscore, player.highscore);
      s.checkout = Math.max(s.checkout, player.highestcheckout);
      const scoreCountsAvailable = [
        player.score100To139Count,
        player.score140To179Count,
        player.score180Count
      ].every(Number.isFinite);
      s.scoreCountsAvailable =
        s.scoreCountsAvailable && scoreCountsAvailable;
      if (scoreCountsAvailable) {
        s.score100To139Count += player.score100To139Count;
        s.score140To179Count += player.score140To179Count;
        s.score180Count += player.score180Count;
      }
      
    }
  }

  return [...stats.values()]
    .map(s => ({
      ...s,
      platz: platzierung.get(s.spielerId) ?? 99,
      avg: s.totalDarts
        ? s.totalScore * 3 / s.totalDarts
        : 0,
      legDiff: s.legsFor - s.legsAgainst,
       doppelQuote: s.doppelVersuche
        ? s.doppelTreffer / s.doppelVersuche * 100
        : 0
    }))
    .sort((a, b) => a.platz - b.platz);
}


function renderStatsTable(games,spieltagNr) {
  const stats = buildStats(games,spieltagNr);

  if (!stats.length) {
    return `<p class="muted">Keine Spielerdaten vorhanden.</p>`;
  }

  return `
    <h3>Spielerstatistik / Endstand</h3>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Pl.</th><th>Spieler</th><th>Spiele</th>
            <th>Siege</th><th>Niederlagen</th>
            <th>Legs +</th><th>Legs −</th>
            <th>Leg-Diff.</th><th>Best Leg</th><th>3-Dart-Avg.</th>
            <th>Doppelversuche</th>
<th>Doppelquote</th>
            <th>Highscore</th><th>High Checkout</th>
            <th>100+</th><th>140+</th><th>180</th>
          </tr>
        </thead>
        <tbody>
          ${stats.map((s, i) => `
            <tr>
              <td>${s.platz === 99 ? "–" : s.platz}</td>
              <td>${escapeHtml(s.name)}</td>
              <td>${s.games}</td>
              <td>${s.wins}</td>
              <td>${s.losses}</td>
              <td>${s.legsFor}</td>
              <td>${s.legsAgainst}</td>
              <td>${s.legDiff}</td>
              <td>${s.bestLeg || "–"}</td>
              <td>${s.avg.toFixed(2)}</td>
              <td>${s.doppelVersuche}</td>
<td>${s.doppelQuote.toFixed(1)} %</td>
              <td>${s.highscore}</td>
              <td>${s.checkout}</td>
              <td>${s.scoreCountsAvailable ? s.score100To139Count : "–"}</td>
              <td>${s.scoreCountsAvailable ? s.score140To179Count : "–"}</td>
              <td>${s.scoreCountsAvailable ? s.score180Count : "–"}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
    </div>
    
  `;
}

function renderSpieltag(config, games) {
  const parts = classifyGames(games, config.nr);

  const allSorted = [...games].sort((a, b) =>
    String(a.createdAt).localeCompare(String(b.createdAt)) ||
    String(a.id).localeCompare(String(b.id))
  );

  const warn = games.length === 0
    ? `<p class="empty">
         Für dieses Datum wurden keine Spiele gefunden.
         Bitte Datum und Datenbank prüfen.
       </p>`
    : "";

  return `
    <section class="spieltag" id="spieltag-${config.nr}">
      <h2>${config.nr === 8 ? "Finals" : `Spieltag ${config.nr}`}</h2>

      <p class="datum">
        ${formatDate(config.datum)} · ${games.length} Spiele
        · ${config.sourceLabel || `Datenbank ${config.db}`}
      </p>

      ${warn}

      ${renderMatchTable(
        parts.halbfinale,
        `Halbfinale – Best of ${config.nr === 8 ? 9 : 7}`
      )}
      ${renderMatchTable(parts.platz3, "Spiel um Platz 3 – Best of 9")}
      ${renderMatchTable(
        parts.finale,
        `Finale – Best of ${config.nr === 8 ? 13 : 11}`
      )}

     ${renderStatsTable([
  ...parts.halbfinale,
  ...parts.platz3,
  ...parts.finale
], config.nr)}

     
    </section>
  `;
}

function getCsvFallbackGames(spieltagNr, date) {
  const fallback = CSV_FALLBACKS[spieltagNr];
  if (!fallback) return null;

  const playerIds = new Map(
    Object.keys(fallback.players).map((name, index) => [name, index + 1])
  );
  const makePlayer = (name, statsIndex, legsWon, legsPlayed) => {
    const stats = fallback.players[name];
    const totalDarts = stats.darts[0] + stats.darts[1];
    const overallScore = Math.round(stats.overallAverage * totalDarts / 3);
    const firstGameScore = Math.round(stats.averages[0] * stats.darts[0] / 3);

    return {
      spielerId: playerIds.get(name),
      name,
      legsWon,
      legsPlayed,
      totalDarts: stats.darts[statsIndex],
      totalScore: statsIndex === 0 ? firstGameScore : overallScore - firstGameScore,
      avg: stats.averages[statsIndex],
      doppelVersuche: stats.doubleAttempts[statsIndex],
      highscore: stats.highscores[statsIndex],
      highestcheckout: stats.checkouts[statsIndex],
      bestLeg: stats.bestLegs[statsIndex],
      score100To139Count: null,
      score140To179Count: null,
      score180Count: 0,
      score171To177Count: 0,
      highCheckoutCount: 0,
      bullFinishCount: 0,
      legDartCounts: {}
    };
  };

  return fallback.matches.map((match, index) => {
    const [p1Legs, p2Legs] = match.legs;
    const legsPlayed = p1Legs + p2Legs;
    const p1 = makePlayer(match.p1, match.statsIndex, p1Legs, legsPlayed);
    const p2 = makePlayer(match.p2, match.statsIndex, p2Legs, legsPlayed);
    const winner = p1Legs > p2Legs ? p1 : p2;

    return {
      id: `csv-${spieltagNr}-${index + 1}`,
      createdAt: `${date} 00:00:00`,
      bestOfLegs: match.bestOfLegs,
      p1,
      p2,
      winnerId: winner.spielerId,
      winner
    };
  });
}

function renderFinalTable(matchdays) {
  const finalDay = matchdays.find(({ config }) => config.nr === 8);
  if (!finalDay) return "";

  const finalStats = buildStats(finalDay.games, 8);
  if (finalStats.length !== 4 || finalStats.some(player => player.platz > 4)) {
    return `
      <section class="spieltag" id="endtable">
        <h2>Endtabelle</h2>
        <p class="empty">Die Finalplatzierungen aus den Finals sind unvollständig.</p>
      </section>
    `;
  }

  const finalPlaceByName = new Map(
    finalStats.map(player => [player.name, player.platz])
  );
  const seasonPlayers = new Map();
  const seasonDays = matchdays.filter(({ config }) => config.nr >= 1 && config.nr <= 7);

  seasonDays.forEach(({ config, games }) => {
    buildStats(games, config.nr).forEach(player => {
      if (!seasonPlayers.has(player.name)) {
        seasonPlayers.set(player.name, {
          name: player.name,
          points: 0,
          totalScore: 0,
          totalDarts: 0,
          legsFor: 0,
          legsAgainst: 0,
          doppelVersuche: 0,
          doppelTreffer: 0,
          highscore: 0,
          checkout: 0,
          bestLeg: 0,
          score100To139Count: 0,
          score140To179Count: 0,
          score180Count: 0,
          scoreCountsAvailable: true
        });
      }

      const seasonPlayer = seasonPlayers.get(player.name);
      seasonPlayer.points += PLACEMENT_POINTS[player.platz] || 0;
      seasonPlayer.points += getAverageBonusPoints(player.avg);
      if (config.sourceLabel !== "CSV") {
        seasonPlayer.points += player.eventBonusPoints;
      }
      seasonPlayer.totalScore += player.totalScore;
      seasonPlayer.totalDarts += player.totalDarts;
      seasonPlayer.legsFor += player.legsFor;
      seasonPlayer.legsAgainst += player.legsAgainst;
      seasonPlayer.doppelVersuche += player.doppelVersuche;
      seasonPlayer.doppelTreffer += player.doppelTreffer;
      seasonPlayer.highscore = Math.max(seasonPlayer.highscore, player.highscore);
      seasonPlayer.checkout = Math.max(seasonPlayer.checkout, player.checkout);
      seasonPlayer.scoreCountsAvailable =
        seasonPlayer.scoreCountsAvailable && player.scoreCountsAvailable;
      if (player.scoreCountsAvailable) {
        seasonPlayer.score100To139Count += player.score100To139Count;
        seasonPlayer.score140To179Count += player.score140To179Count;
        seasonPlayer.score180Count += player.score180Count;
      }
      if (player.bestLeg > 0 &&
          (!seasonPlayer.bestLeg || player.bestLeg < seasonPlayer.bestLeg)) {
        seasonPlayer.bestLeg = player.bestLeg;
      }
    });
  });

  const standings = Array.from(seasonPlayers.values())
    .map(player => ({
      ...player,
      finalPlace: finalPlaceByName.get(player.name) || 99,
      avg: player.totalDarts
        ? player.totalScore * 3 / player.totalDarts
        : 0,
      doppelQuote: player.doppelVersuche
        ? player.doppelTreffer / player.doppelVersuche * 100
        : 0
    }))
    .sort((a, b) => b.points - a.points || a.finalPlace - b.finalPlace);

  const csvDays = seasonDays
    .filter(({ config }) => config.sourceLabel === "CSV")
    .map(({ config }) => config.nr);
  const missingBonusNote = csvDays.length
    ? `Punkte vorläufig: Event-Boni für Spieltag ${csvDays.join(" und ")} sind mangels Einzeldaten nicht enthalten. 100+/140+/180-Gesamtsummen sind wegen fehlender Wurfdaten an diesen Spieltagen nicht ausgewiesen.`
    : "";

  return `
    <section class="spieltag" id="endtable">
      <h2>Endtabelle</h2>
      <p class="datum">Statistiken und Punkte aus Spieltag 1–7; Endplatzierung nach den Finals.</p>
      ${missingBonusNote ? `<p class="muted">${escapeHtml(missingBonusNote)}</p>` : ""}
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Endplatz</th><th>Spieler</th><th>Gesamtpunkte</th>
              <th>AVG</th><th>Legs +</th><th>Legs −</th>
              <th>Doppelquote</th><th>High Checkout</th>
              <th>Highscore</th><th>Best Leg</th>
              <th>100+</th><th>140+</th><th>180</th>
            </tr>
          </thead>
          <tbody>
            ${standings.map(player => `
              <tr>
                <td>${player.finalPlace === 99 ? "–" : player.finalPlace}</td>
                <td>${escapeHtml(player.name)}</td>
                <td>${player.points}</td>
                <td>${player.avg.toFixed(2)}</td>
                <td>${player.legsFor}</td>
                <td>${player.legsAgainst}</td>
                <td>${player.doppelQuote.toFixed(1)} %</td>
                <td>${player.checkout}</td>
                <td>${player.highscore}</td>
                <td>${player.bestLeg || "–"}</td>
                <td>${player.scoreCountsAvailable ? player.score100To139Count : "–"}</td>
                <td>${player.scoreCountsAvailable ? player.score140To179Count : "–"}</td>
                <td>${player.scoreCountsAvailable ? player.score180Count : "–"}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderHeadToHead(matchdays) {
  const players = new Set();
  const wins = new Map();

  matchdays.forEach(({ config, games }) => {
    const parts = classifyGames(games, config.nr);
    const tournamentGames = [
      ...parts.halbfinale,
      ...parts.platz3,
      ...parts.finale
    ];

    tournamentGames.forEach(game => {
      if (!game.winner || !game.p1 || !game.p2) return;

      const winner = game.winner.name;
      const loser = game.p1.name === winner ? game.p2.name : game.p1.name;
      players.add(winner);
      players.add(loser);

      if (!wins.has(winner)) wins.set(winner, new Map());
      const opponentWins = wins.get(winner);
      opponentWins.set(loser, (opponentWins.get(loser) || 0) + 1);
    });
  });

  const sortedPlayers = Array.from(players).sort((a, b) => a.localeCompare(b));
  if (sortedPlayers.length < 2) {
    return `
      <section class="spieltag" id="head-to-head">
        <h2>Head-to-Head</h2>
        <p class="empty">Keine direkten Spielergebnisse vorhanden.</p>
      </section>
    `;
  }

  return `
    <section class="spieltag" id="head-to-head">
      <h2>Head-to-Head</h2>
      <p class="datum">Siege aus Spieltag 1–7 und den Finals; Zelle: Zeilenspieler : Spaltenspieler.</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col">Spieler</th>
              ${sortedPlayers.map(name => `<th scope="col">${escapeHtml(name)}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${sortedPlayers.map(name => `
              <tr>
                <th scope="row">${escapeHtml(name)}</th>
                ${sortedPlayers.map(opponent => `
                  <td>${name === opponent
                    ? "–"
                    : `${wins.get(name)?.get(opponent) || 0}:${wins.get(opponent)?.get(name) || 0}`}</td>
                `).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>
  `;
}

async function main() {

   const statusEl = document.getElementById("status");
  const archivEl = document.getElementById("archiv");

  if (!statusEl || !archivEl) {
    console.error(
      'HTML-Elemente mit id="status" und id="archiv" fehlen.'
    );
    return;
  }

  try {
    const results = [];
    const matchdays = [];

    for (const config of ARCHIV_SPIELTAGE) {
      const db = await loadDatabase(config.db);
      let games = getGamesForDate(db, config.datum);
      let renderConfig = config;

      if (games.length === 0 && CSV_FALLBACKS[config.nr]) {
        games = getCsvFallbackGames(config.nr, config.datum);
        renderConfig = { ...config, sourceLabel: "CSV" };
      }

      matchdays.push({ config: renderConfig, games });
      if (config.nr === 8) {
        results.push(renderFinalTable(matchdays));
      }
      results.push(renderSpieltag(renderConfig, games));
    }

    results.push(renderHeadToHead(matchdays));
    archivEl.innerHTML = results.join("\n");

    const found = ARCHIV_SPIELTAGE.filter(config => {
      const section = archivEl.querySelector(
        `#spieltag-${config.nr}`
      );

      return section && !section.querySelector(".empty");
    }).length;

    statusEl.textContent =
      `Archiv geladen: ${ARCHIV_SPIELTAGE.length} konfigurierte Spieltage; ` +
      `bei ${found} Spieltagen wurden Spiele gefunden.`;

    if (found < ARCHIV_SPIELTAGE.length) {
      statusEl.classList.add("error");
    }
  } catch (error) {
    console.error("Fehler beim Laden des Archivs:", error);

    statusEl.classList.add("error");
    statusEl.textContent =
      `Archiv konnte nicht geladen werden: ${error.message}`;
  }
}

main();
