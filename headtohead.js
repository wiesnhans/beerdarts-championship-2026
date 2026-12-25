import { loadMatchdayGames } from "./beerdarts-ch-data.js";
import { BEERDARTS_CH_MATCHDAYS } from "./beerdarts-ch-matchdays.js";

async function renderHeadToHead() {
  const matchdayGames = await Promise.all(
    BEERDARTS_CH_MATCHDAYS.map(loadMatchdayGames)
  );
  const games = matchdayGames.flat();
  const players = Array.from(new Set(games.flatMap(game =>
    game.players.map(player => player.name)
  ))).sort((a, b) => a.localeCompare(b));
  const wins = Object.fromEntries(players.map(name => [
    name,
    Object.fromEntries(players.map(opponent => [opponent, 0]))
  ]));

  games.forEach(game => {
    const winner = game.players.find(player => player.id === game.winnerId);
    const loser = game.players.find(player => player.id !== game.winnerId);
    if (winner && loser) wins[winner.name][loser.name]++;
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
