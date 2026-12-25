import { ladeSpieltagDaten } from "./spieltag1.js";
import { ladeSpieltagDaten as ladeSpieltagDaten2 } from "./spieltag2.js";
import { ladeSpieltagDaten as ladeSpieltagDaten3 } from "./spieltag3.js";

export async function ladeGesamtstand() {
  const matchdays = await Promise.all([
    ladeSpieltagDaten(),
    ladeSpieltagDaten2(),
    ladeSpieltagDaten3()
  ]);
  const players = new Map();

  matchdays.flat().forEach(player => {
    if (!players.has(player.name)) {
      players.set(player.name, {
        name: player.name,
        punkte: 0,
        siegeV: 0,
        gesamtS: 0,
        totalScore: 0,
        totalDarts: 0,
        spieltage: 0,
        legsPlus: 0,
        doppelSum: 0,
        doppelQuot: 0
      });
    }

    const standing = players.get(player.name);
    standing.punkte += player.punkte;
    standing.siegeV += player.vorrundenSieger;
    standing.gesamtS += player.gesamtSieger;
    standing.totalScore += player.totalScore;
    standing.totalDarts += player.totalDarts;
    standing.legsPlus += player.legsPlus;
    standing.doppelSum += player.doppelSum;
    standing.spieltage++;
  });

  return Array.from(players.values())
    .map(player => ({
      ...player,
      avg: player.totalDarts
        ? (player.totalScore * 3 / player.totalDarts).toFixed(2)
        : "0.00",
      doppelQuot: player.doppelSum
        ? (player.legsPlus / player.doppelSum * 100).toFixed(2)
        : "0.00"
    }))
    .sort((playerA, playerB) => playerB.punkte - playerA.punkte)
    .map((player, index) => ({ ...player, platz: index + 1 }));
}
