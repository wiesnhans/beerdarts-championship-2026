import { loadMatchdayGames } from "./beerdarts-ch-data.js";
import { ladeGesamtstand } from "./beerdarts-ch-stand.js";
import { BEERDARTS_CH_MATCHDAYS } from "./beerdarts-ch-matchdays.js";

const ARCHIVE_BASELINE = {
  highscore: 153,
  average: 51.07,
  bestLeg: 23,
  highestCheckout: 68,
  scores100To139: 30,
  scores140To179: 0,
  scores180: 0,
  headToHead: {
    Herminator9247: { wins: 11, losses: 5 },
    Juju1337: { wins: 5, losses: 11 },
    Wiesnhans60: { wins: 8, losses: 8 }
  }
};

const numberFormat = new Intl.NumberFormat("de-DE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
});

function updateProfile(games, currentPlacement) {
  const stats = {
    highscore: ARCHIVE_BASELINE.highscore,
    average: ARCHIVE_BASELINE.average,
    bestLeg: ARCHIVE_BASELINE.bestLeg,
    highestCheckout: ARCHIVE_BASELINE.highestCheckout,
    scores100To139: ARCHIVE_BASELINE.scores100To139,
    scores140To179: ARCHIVE_BASELINE.scores140To179,
    scores180: ARCHIVE_BASELINE.scores180,
    headToHead: Object.fromEntries(
      Object.entries(ARCHIVE_BASELINE.headToHead)
        .map(([name, result]) => [name, { ...result }])
    ),
    haseGames: 0
  };

  games.forEach(game => {
    const hase = game.players.find(player => player.name === "Hase4");
    if (!hase) return;

    const opponent = game.players.find(player => player.id !== hase.id);
    if (!opponent) return;

    stats.haseGames++;
    if (!stats.headToHead[opponent.name]) {
      stats.headToHead[opponent.name] = { wins: 0, losses: 0 };
    }

    if (game.winnerId === hase.id) {
      stats.headToHead[opponent.name].wins++;
    } else {
      stats.headToHead[opponent.name].losses++;
    }

    stats.highscore = Math.max(stats.highscore, hase.highscore);
    stats.average = Math.max(stats.average, hase.average);
    if (hase.bestLeg > 0) {
      stats.bestLeg = Math.min(stats.bestLeg, hase.bestLeg);
    }
    stats.highestCheckout = Math.max(
      stats.highestCheckout,
      hase.highestCheckout
    );
    stats.scores100To139 += hase.scores100To139;
    stats.scores140To179 += hase.scores140To179;
    stats.scores180 += hase.scores180;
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

  const status = document.getElementById("profileStatsStatus");
  status.textContent = "";
  status.hidden = true;
  document.getElementById("currentChPlacement").textContent =
    `${currentPlacement}. Platz`;
}

function showLoadError(error) {
  console.error("Fehler beim Laden der Hase4-Statistiken:", error);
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
  const [matchdayGames, standings] = await Promise.all([
    Promise.all(BEERDARTS_CH_MATCHDAYS.map(loadMatchdayGames)),
    ladeGesamtstand()
  ]);
  const haseStanding = standings.find(player => player.name === "Hase4");
  if (!haseStanding) {
    throw new Error("Aktuelle CH-Platzierung von Hase4 nicht gefunden.");
  }

  updateProfile(matchdayGames.flat(), haseStanding.platz);
}

renderProfile().catch(showLoadError);
