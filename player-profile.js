import { loadMatchdayGames } from "./beerdarts-ch-data.js";
import { ladeGesamtstand } from "./beerdarts-ch-stand.js";
import { BEERDARTS_CH_MATCHDAYS } from "./beerdarts-ch-matchdays.js";

const PROFILES = {
  Wiesnhans60: {
    highscore: 160,
    average: 57.08,
    bestLeg: 22,
    highestCheckout: 126,
    scores100To139: 26,
    scores140To179: 7,
    scores180: 0,
    headToHead: {
      Herminator9247: { wins: 21, losses: 7 },
      Juju1337: { wins: 21, losses: 5 },
      Hase4: { wins: 8, losses: 8 }
    }
  },
  Herminator9247: {
    highscore: 152,
    average: 51.24,
    bestLeg: 22,
    highestCheckout: 86,
    scores100To139: 16,
    scores140To179: 3,
    scores180: 0,
    headToHead: {
      Hase4: { wins: 5, losses: 11 },
      Juju1337: { wins: 21, losses: 6 },
      Wiesnhans60: { wins: 7, losses: 21 }
    }
  },
  Juju1337: {
    highscore: 140,
    average: 41.52,
    bestLeg: 22,
    highestCheckout: 95,
    scores100To139: 13,
    scores140To179: 3,
    scores180: 0,
    headToHead: {
      Hase4: { wins: 11, losses: 5 },
      Herminator9247: { wins: 6, losses: 21 },
      Wiesnhans60: { wins: 5, losses: 21 }
    }
  }
};

const numberFormat = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function updateProfile(profile, playerName, games, currentPlacement) {
  const stats = {
    ...profile,
    headToHead: Object.fromEntries(
      Object.entries(profile.headToHead)
        .map(([name, result]) => [name, { ...result }])
    )
  };

  games.forEach(game => {
    const player = game.players.find(candidate => candidate.name === playerName);
    if (!player) return;

    const opponent = game.players.find(candidate => candidate.id !== player.id);
    if (!opponent) return;

    if (!stats.headToHead[opponent.name]) {
      stats.headToHead[opponent.name] = { wins: 0, losses: 0 };
    }

    if (game.winnerId === player.id) {
      stats.headToHead[opponent.name].wins++;
    } else {
      stats.headToHead[opponent.name].losses++;
    }

    stats.highscore = Math.max(stats.highscore, player.highscore);
    stats.average = Math.max(stats.average, player.average);
    if (player.bestLeg > 0) {
      stats.bestLeg = Math.min(stats.bestLeg, player.bestLeg);
    }
    stats.highestCheckout = Math.max(
      stats.highestCheckout,
      player.highestCheckout
    );
    stats.scores100To139 += player.scores100To139;
    stats.scores140To179 += player.scores140To179;
    stats.scores180 += player.scores180;
  });

  document.querySelector('[data-profile-stat="highscore"]').textContent =
    String(stats.highscore);
  document.querySelector('[data-profile-stat="average"]').textContent =
    numberFormat.format(stats.average);
  document.querySelector('[data-profile-stat="bestLeg"]').textContent =
    `${stats.bestLeg} Darts`;
  document.querySelector('[data-profile-stat="highestCheckout"]').textContent =
    String(stats.highestCheckout);
  document.querySelector('[data-profile-stat="scores100To139"]').textContent =
    String(stats.scores100To139);
  document.querySelector('[data-profile-stat="scores140To179"]').textContent =
    String(stats.scores140To179);
  document.querySelector('[data-profile-stat="scores180"]').textContent =
    String(stats.scores180);

  const headToHead = document.getElementById("headToHeadStats");
  headToHead.replaceChildren();
  Object.entries(stats.headToHead)
    .sort(([nameA], [nameB]) => nameA.localeCompare(nameB, "de"))
    .forEach(([opponent, result]) => {
      const term = document.createElement("dt");
      term.textContent = opponent;
      const definition = document.createElement("dd");
      definition.textContent = `${result.wins} : ${result.losses}`;
      headToHead.append(term, definition);
    });

  document.getElementById("currentChPlacement").textContent =
    `${currentPlacement}. Platz`;
}

function showLoadError(error) {
  console.error("Fehler beim Laden der Spielerstatistiken:", error);
  document.querySelectorAll("[data-profile-stat]").forEach(element => {
    element.textContent = "–";
  });
  document.getElementById("headToHeadStats").textContent = "–";
  const status = document.getElementById("profileStatsStatus");
  status.hidden = false;
  status.setAttribute("role", "alert");
  status.textContent = `Aktuelle CH-Statistiken konnten nicht geladen werden: ${error.message}`;
}

async function renderProfile() {
  const playerName = document.body.dataset.profilePlayer;
  const profile = PROFILES[playerName];
  if (!profile) {
    throw new Error(`Profilkonfiguration für ${playerName || "Spieler"} fehlt.`);
  }

  const [matchdayGames, standings] = await Promise.all([
    Promise.all(BEERDARTS_CH_MATCHDAYS.map(loadMatchdayGames)),
    ladeGesamtstand()
  ]);
  const standing = standings.find(player => player.name === playerName);
  if (!standing) {
    throw new Error(`Aktuelle CH-Platzierung von ${playerName} nicht gefunden.`);
  }

  updateProfile(profile, playerName, matchdayGames.flat(), standing.platz);
}

renderProfile().catch(showLoadError);
