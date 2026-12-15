// ─────────────────────────────────────────────────────────────
// doppelspieltag1.js – lädt Doppelspiele aus DB
// ─────────────────────────────────────────────────────────────

const DB_URL = "https://raw.githubusercontent.com/wiesnhans/beerdarts-championship-2026/refs/heads/main/2026-10-30.db";

const SPIELTAG_NR = 3;

const SPIELTAG_DATUM = {
  3: "2026-10-30",
};

// Doppelspieler starten ab dieser ID
const DOPPEL_MIN_ID = 7;

// sql.js laden
const SQL_READY = initSqlJs({
  locateFile: f => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/${f}`
});

// ── Hauptfunktion
export async function ladeDoppelSpieltag3() {

  const [SQL, dbBuffer] = await Promise.all([
    SQL_READY,
    fetch(DB_URL).then(r => {
      if (!r.ok) throw new Error(`DB nicht erreichbar: ${r.status}`);
      return r.arrayBuffer();
    })
  ]);

  const db = new SQL.Database(new Uint8Array(dbBuffer));

  function q(sql) {
    const stmt = db.prepare(sql);
    const rows = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    stmt.free();
    return rows;
  }

  // ── Spieltagfilter
  const datum = SPIELTAG_DATUM[SPIELTAG_NR];
  const start = `${datum} 00:00:00`;

  const end = new Date(`${datum}T00:00:00`);
  end.setDate(end.getDate() + 1);

  const yyyy = end.getFullYear();
  const mm = String(end.getMonth() + 1).padStart(2, "0");
  const dd = String(end.getDate()).padStart(2, "0");

  const endStr = `${yyyy}-${mm}-${dd} 01:00:00`;

  const spieltagFilter = `
    AND m.created_at >= '${start}' 
    AND m.created_at < '${endStr}'
  `;

  // ── Doppel-Spiele laden
  const rows = q(`
    SELECT 
      ms.xGameMpId AS gameId,
      l.id AS legId,
      l.siegerId AS legWinnerId,
      gs.spielerId,
      sp.name,
      m.siegerId,
      m.bestOfLegs,
      SUM(gs.gesamtDarts) AS totalDarts,
      SUM(gs.gesamtScore) AS totalScore
    FROM xGameSpieler gs
    JOIN xGameMpLeg l ON gs.legId = l.id
    JOIN xGameMpSet ms ON l.setId = ms.id
    JOIN xGameMp m ON ms.xGameMpId = m.id
    JOIN Spieler sp ON gs.spielerId = sp.id
    WHERE 1=1 ${spieltagFilter}
      AND gs.spielerId >= ${DOPPEL_MIN_ID}
    GROUP BY ms.xGameMpId, ms.id, l.id, l.siegerId, gs.spielerId, sp.name, m.siegerId, m.bestOfLegs
    ORDER BY m.created_at, ms.xGameMpId, ms.id, l.id, gs.spielerId
  `);

  // ── Spiele nach Leg gruppieren
  const gamesById = new Map();

  rows.forEach(g => {
    if (!gamesById.has(g.gameId)) {
      gamesById.set(g.gameId, {
        gameId: g.gameId,
        bestOfLegs: Number(g.bestOfLegs),
        players: {},
        legs: []
      });
    }

    const game = gamesById.get(g.gameId);
    game.players[g.spielerId] = {
      spielerId: g.spielerId,
      name: g.name
    };

    let leg = game.legs[game.legs.length - 1];
    if (!leg || leg.legId !== g.legId) {
      leg = {
        legId: g.legId,
        winnerId: g.legWinnerId,
        players: {}
      };
      game.legs.push(leg);
    }

    leg.players[g.spielerId] = {
      totalDarts: Number(g.totalDarts) || 0,
      totalScore: Number(g.totalScore) || 0
    };
  });

  function createGame(game, legs) {
    const sourcePlayers = game.players || {
      [game.p1.spielerId]: game.p1,
      [game.p2.spielerId]: game.p2
    };
    const playerIds = Object.keys(sourcePlayers).sort((a, b) => Number(a) - Number(b));
    if (playerIds.length !== 2) return null;

    const players = playerIds.map(id => ({
      ...sourcePlayers[id],
      totalDarts: 0,
      totalScore: 0,
      legsWon: 0,
      avg: 0
    }));

    legs.forEach(leg => {
      players.forEach(player => {
        const legPlayer = leg.players[player.spielerId];
        if (legPlayer) {
          player.totalDarts += legPlayer.totalDarts;
          player.totalScore += legPlayer.totalScore;
        }
        if (Number(leg.winnerId) === Number(player.spielerId)) {
          player.legsWon++;
        }
      });
    });

    players.forEach(player => {
      player.avg = player.totalDarts > 0
        ? (player.totalScore * 3 / player.totalDarts).toFixed(2)
        : "0.00";
    });

    return {
      gameId: game.gameId,
      bestOfLegs: game.bestOfLegs,
      legs,
      p1: players[0],
      p2: players[1],
      winner: players[0].legsWon > players[1].legsWon
        ? players[0]
        : players[1].legsWon > players[0].legsWon
          ? players[1]
          : null
    };
  }

  const games = Array.from(gamesById.values(), game => createGame(game, game.legs))
    .filter(Boolean);

  // A mistaken best-of-three followed by a best-of-five is one match:
  // continue the first score in leg order until a team reaches three.
  const matchdayGames = [];
  for (let i = 0; i < games.length; i++) {
    const first = games[i];
    const next = games[i + 1];
    const samePlayers = next &&
      [first.p1.spielerId, first.p2.spielerId].sort().join(",") ===
      [next.p1.spielerId, next.p2.spielerId].sort().join(",");

    if (first.bestOfLegs === 3 && next && next.bestOfLegs === 5 && samePlayers) {
      const legs = [...first.legs];
      let p1Legs = first.p1.legsWon;
      let p2Legs = first.p2.legsWon;

      for (const leg of next.legs) {
        legs.push(leg);
        if (Number(leg.winnerId) === Number(first.p1.spielerId)) p1Legs++;
        if (Number(leg.winnerId) === Number(first.p2.spielerId)) p2Legs++;
        if (p1Legs === 3 || p2Legs === 3) break;
      }

      matchdayGames.push(createGame(first, legs));
      i++;
    } else {
      matchdayGames.push(first);
    }
  }

  // ── Tabelle füllen (nur wenn Seite vorhanden)
  const table = document.getElementById("doppelSpieleBody3");

  if (table) {
    table.innerHTML = "";

    matchdayGames.forEach(g => {
      const tr = document.createElement("tr");

      tr.innerHTML = `
        <td>
          <span>${g.p1.name}</span> 
          <small>${(+g.p1.avg).toFixed(2)}</small>
        </td>
        <td colspan="3" style="text-align:center">
          ${g.p1.legsWon}:${g.p2.legsWon}
        </td>
        <td>
          <span>${g.p2.name}</span> 
          <small>${(+g.p2.avg).toFixed(2)}</small>
        </td>
      `;

      table.appendChild(tr);
    });
  }

  console.log("Doppelspiele geladen:", matchdayGames.length);

  // ✅ WICHTIG: für Gesamtstand zurückgeben
  return matchdayGames;
}


// ── Auto-Start (nur für diese Seite)
if (document.getElementById("doppelSpieleBody")) {
  ladeDoppelSpieltag3().catch(err => {
    console.error("Fehler Doppel:", err);

    document.body.insertAdjacentHTML("afterbegin", `
      <div style="background:#e84a4a;color:#fff;padding:12px">
        ⚠️ Doppel konnte nicht geladen werden: ${err.message}
      </div>
    `);
  });
}