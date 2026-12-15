import { getMasterPlayerId } from "./playermatcher.js";

const MATCHDAYS = [
  {
    url: "https://raw.githubusercontent.com/wiesnhans/beerdarts-championship-2026/refs/heads/main/2026-01-16.db",
    date: "2026-01-09",
    playerIds: [2, 3, 4, 6]
  },
  {
    url: "https://raw.githubusercontent.com/wiesnhans/beerdarts-championship-2026/refs/heads/main/2026-06-30.db",
    date: "2026-06-30"
  },
  {
    url: "https://raw.githubusercontent.com/wiesnhans/beerdarts-championship-2026/refs/heads/main/2026-10-30.db",
    date: "2026-10-30"
  }
];

const SQL_READY = initSqlJs({
  locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/${file}`
});

function getDateFilter(date) {
  const start = `${date} 00:00:00`;
  const end = new Date(`${date}T00:00:00`);
  end.setDate(end.getDate() + 1);
  const endDate = [
    end.getFullYear(),
    String(end.getMonth() + 1).padStart(2, "0"),
    String(end.getDate()).padStart(2, "0")
  ].join("-");

  return { start, end: `${endDate} 01:00:00` };
}

function query(db, sql) {
  const statement = db.prepare(sql);
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
}

async function loadMatchday(matchday, SQL) {
  const response = await fetch(matchday.url);
  if (!response.ok) throw new Error(`DB nicht erreichbar: ${response.status}`);
  const db = new SQL.Database(new Uint8Array(await response.arrayBuffer()));
  const { start, end } = getDateFilter(matchday.date);
  const dateFilter = `m.created_at >= '${start}' AND m.created_at < '${end}'`;

  const playerIds = matchday.playerIds || query(db, `
    SELECT gs.spielerId, COUNT(*) AS games
    FROM xGameSpieler gs
    JOIN xGameMpLeg l ON gs.legId = l.id
    JOIN xGameMpSet ms ON l.setId = ms.id
    JOIN xGameMp m ON ms.xGameMpId = m.id
    WHERE ${dateFilter}
    GROUP BY gs.spielerId
    ORDER BY games DESC
    LIMIT 4
  `).map(row => Number(row.spielerId));

  if (playerIds.length !== 4) {
    throw new Error(`Spieler für den Spieltag ${matchday.date} konnten nicht ermittelt werden.`);
  }

  const allowedPlayers = playerIds.join(",");
  const rows = query(db, `
    SELECT
      ms.xGameMpId AS gameId,
      gs.spielerId,
      sp.name,
      m.siegerId
    FROM xGameSpieler gs
    JOIN xGameMpLeg l ON gs.legId = l.id
    JOIN xGameMpSet ms ON l.setId = ms.id
    JOIN xGameMp m ON ms.xGameMpId = m.id
    JOIN Spieler sp ON gs.spielerId = sp.id
    WHERE ${dateFilter}
      AND gs.spielerId IN (${allowedPlayers})
      AND ms.xGameMpId IN (
        SELECT ms2.xGameMpId
        FROM xGameSpieler gs2
        JOIN xGameMpLeg l2 ON gs2.legId = l2.id
        JOIN xGameMpSet ms2 ON l2.setId = ms2.id
        JOIN xGameMp m2 ON ms2.xGameMpId = m2.id
        WHERE m2.created_at >= '${start}' AND m2.created_at < '${end}'
        GROUP BY ms2.xGameMpId
        HAVING COUNT(DISTINCT gs2.spielerId) = 2
          AND MIN(gs2.spielerId) IN (${allowedPlayers})
          AND MAX(gs2.spielerId) IN (${allowedPlayers})
      )
    GROUP BY ms.xGameMpId, gs.spielerId, sp.name, m.siegerId
    ORDER BY m.created_at, ms.xGameMpId, gs.spielerId
  `);

  const gamesById = new Map();
  rows.forEach(row => {
    if (!gamesById.has(row.gameId)) {
      gamesById.set(row.gameId, {
        players: new Map(),
        winnerId: Number(row.siegerId)
      });
    }

    const game = gamesById.get(row.gameId);
    game.players.set(Number(row.spielerId), getMasterPlayerId(row.name) || row.name);
  });

  return Array.from(gamesById.values())
    .filter(game => game.players.size === 2 && game.players.has(game.winnerId))
    .map(game => ({
      players: Array.from(game.players.entries()),
      winnerId: game.winnerId
    }));
}

async function renderHeadToHead() {
  const SQL = await SQL_READY;
  const matchdayGames = await Promise.all(
    MATCHDAYS.map(matchday => loadMatchday(matchday, SQL))
  );
  const games = matchdayGames.flat();
  const players = Array.from(new Set(games.flatMap(game =>
    game.players.map(([, name]) => name)
  ))).sort((a, b) => a.localeCompare(b));
  const wins = Object.fromEntries(players.map(name => [
    name,
    Object.fromEntries(players.map(opponent => [opponent, 0]))
  ]));

  games.forEach(game => {
    const winner = game.players.find(([id]) => id === game.winnerId);
    const loser = game.players.find(([id]) => id !== game.winnerId);
    if (winner && loser) wins[winner[1]][loser[1]]++;
  });

  const head = document.getElementById("headToHeadHead");
  const body = document.getElementById("headToHeadBody");
  if (!head || !body) return;

  const headerRow = document.createElement("tr");
  const corner = document.createElement("th");
  corner.scope = "col";
  corner.textContent = "Spieler";
  headerRow.appendChild(corner);

  players.forEach(name => {
    const cell = document.createElement("th");
    cell.scope = "col";
    cell.textContent = name;
    headerRow.appendChild(cell);
  });
  head.replaceChildren(headerRow);

  body.replaceChildren();
  players.forEach(name => {
    const row = document.createElement("tr");
    const rowHeader = document.createElement("th");
    rowHeader.scope = "row";
    rowHeader.textContent = name;
    row.appendChild(rowHeader);

    players.forEach(opponent => {
      const cell = document.createElement("td");
      cell.textContent = name === opponent
        ? "—"
        : `${wins[name][opponent]}:${wins[opponent][name]}`;
      row.appendChild(cell);
    });
    body.appendChild(row);
  });
}

renderHeadToHead().catch(error => {
  console.error("Fehler beim Laden der Head-to-Head-Daten:", error);
  document.body.insertAdjacentHTML("afterbegin", `
    <div style="background:#e84a4a;color:#fff;padding:12px;font-family:sans-serif">
      ⚠️ Head-to-Head konnte nicht geladen werden: ${error.message}
    </div>
  `);
});
