import { getMasterPlayerId } from "./playermatcher.js";

const SQL_READY = initSqlJs({
  locateFile: file => `https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/${file}`
});
const databaseBytes = new Map();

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

function query(db, sql, params = []) {
  const statement = db.prepare(sql);
  if (params.length) statement.bind(params);
  const rows = [];
  while (statement.step()) rows.push(statement.getAsObject());
  statement.free();
  return rows;
}

async function loadDatabaseBytes(url) {
  if (!databaseBytes.has(url)) {
    databaseBytes.set(url, (async () => {
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`Datenbank nicht erreichbar (${response.status}): ${url}`);
      }
      return new Uint8Array(await response.arrayBuffer());
    })());
  }

  return databaseBytes.get(url);
}

function asNumber(value) {
  return Number(value) || 0;
}

export async function loadMatchdayGames(matchday) {
  const SQL = await SQL_READY;
  const bytes = await loadDatabaseBytes(matchday.url);
  const db = new SQL.Database(bytes);
  const { start, end } = getDateFilter(matchday.date);

  try {
    const playerIds = matchday.playerIds || query(db, `
      SELECT gs.spielerId, COUNT(*) AS games
      FROM xGameSpieler gs
      JOIN xGameMpLeg l ON gs.legId = l.id
      JOIN xGameMpSet ms ON l.setId = ms.id
      JOIN xGameMp m ON ms.xGameMpId = m.id
      WHERE m.created_at >= ? AND m.created_at < ?
      GROUP BY gs.spielerId
      ORDER BY games DESC
      LIMIT 4
    `, [start, end]).map(row => Number(row.spielerId));

    if (playerIds.length !== 4) {
      throw new Error(`Spieler für den Spieltag ${matchday.date} konnten nicht ermittelt werden.`);
    }

    const playerPlaceholders = playerIds.map(() => "?").join(",");
    const params = [
      start,
      end,
      ...playerIds,
      start,
      end,
      ...playerIds,
      ...playerIds
    ];
    const rows = query(db, `
      SELECT
        ms.xGameMpId AS gameId,
        m.siegerId AS winnerId,
        m.created_at AS createdAt,
        m.bestOfLegs,
        gs.spielerId,
        sp.name,
        SUM(gs.gesamtScore) AS totalScore,
        SUM(gs.gesamtDarts) AS totalDarts,
        SUM(gs.gesamtScore) * 3.0 /
          NULLIF(SUM(gs.gesamtDarts), 0) AS average,
        SUM(CASE WHEN gs.spielerId = l.siegerId THEN 1 ELSE 0 END) AS legsWon,
        MIN(CASE WHEN gs.spielerId = l.siegerId
          THEN gs.gesamtDarts END) AS bestLeg,
        MAX(COALESCE(visits.highscore, 0)) AS highscore,
        MAX(COALESCE(visits.highestCheckout, 0)) AS highestCheckout,
        SUM(COALESCE(visits.scores100To139, 0)) AS scores100To139,
        SUM(COALESCE(visits.scores140To179, 0)) AS scores140To179,
        SUM(COALESCE(visits.scores180, 0)) AS scores180
      FROM xGameSpieler gs
      JOIN xGameMpLeg l ON gs.legId = l.id
      JOIN xGameMpSet ms ON l.setId = ms.id
      JOIN xGameMp m ON ms.xGameMpId = m.id
      JOIN Spieler sp ON gs.spielerId = sp.id
      LEFT JOIN (
        SELECT
          entityId,
          MAX(score) AS highscore,
          MAX(CASE WHEN checkout = 1 THEN score ELSE 0 END)
            AS highestCheckout,
          SUM(CASE WHEN score BETWEEN 100 AND 139 THEN 1 ELSE 0 END)
            AS scores100To139,
          SUM(CASE WHEN score BETWEEN 140 AND 179 THEN 1 ELSE 0 END)
            AS scores140To179,
          SUM(CASE WHEN score = 180 THEN 1 ELSE 0 END)
            AS scores180
        FROM AufnahmeMp
        GROUP BY entityId
      ) visits ON visits.entityId = gs.id
      WHERE m.created_at >= ? AND m.created_at < ?
        AND gs.spielerId IN (${playerPlaceholders})
        AND ms.xGameMpId IN (
          SELECT ms2.xGameMpId
          FROM xGameSpieler gs2
          JOIN xGameMpLeg l2 ON gs2.legId = l2.id
          JOIN xGameMpSet ms2 ON l2.setId = ms2.id
          JOIN xGameMp m2 ON ms2.xGameMpId = m2.id
          WHERE m2.created_at >= ? AND m2.created_at < ?
          GROUP BY ms2.xGameMpId
          HAVING COUNT(DISTINCT gs2.spielerId) = 2
            AND MIN(gs2.spielerId) IN (${playerPlaceholders})
            AND MAX(gs2.spielerId) IN (${playerPlaceholders})
        )
      GROUP BY
        ms.xGameMpId,
        m.siegerId,
        m.created_at,
        m.bestOfLegs,
        gs.spielerId,
        sp.name
      ORDER BY m.created_at, ms.xGameMpId, gs.spielerId
    `, params);

    const gamesById = new Map();
    rows.forEach(row => {
      if (!gamesById.has(row.gameId)) {
        gamesById.set(row.gameId, {
          id: Number(row.gameId),
          winnerId: Number(row.winnerId),
          createdAt: row.createdAt,
          bestOfLegs: asNumber(row.bestOfLegs),
          players: new Map()
        });
      }

      const game = gamesById.get(row.gameId);
      game.players.set(Number(row.spielerId), {
        id: Number(row.spielerId),
        name: getMasterPlayerId(row.name) || row.name,
        totalScore: asNumber(row.totalScore),
        totalDarts: asNumber(row.totalDarts),
        average: asNumber(row.average),
        legsWon: asNumber(row.legsWon),
        bestLeg: asNumber(row.bestLeg),
        highscore: asNumber(row.highscore),
        highestCheckout: asNumber(row.highestCheckout),
        scores100To139: asNumber(row.scores100To139),
        scores140To179: asNumber(row.scores140To179),
        scores180: asNumber(row.scores180)
      });
    });

    return Array.from(gamesById.values())
      .filter(game => game.players.size === 2 && game.players.has(game.winnerId))
      .map(game => ({ ...game, players: Array.from(game.players.values()) }));
  } finally {
    db.close();
  }
}
