import { ladeGesamtstand } from "./beerdarts-ch-stand.js";

async function berechneGesamtstand() {
  const standings = await ladeGesamtstand();
  const tabelleBody = document.getElementById("gesamtstandBody2");
  if (!tabelleBody) {
    console.warn("Element #gesamtstandBody nicht gefunden.");
    return;
  }

  tabelleBody.innerHTML = "";
  standings.forEach(player => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${player.platz}</td>
      <td>${player.name}</td>
      <td>${player.punkte}</td>
      <td>${player.siegeV}</td>
      <td>${player.gesamtS}</td>
      <td>${player.avg}</td>
      <td>${player.doppelQuot} %</td>
    `;
    tabelleBody.appendChild(tr);
  });
}

berechneGesamtstand().catch(error => {
  console.error("Fehler beim Laden der Gesamtstand-Daten:", error);
  document.body.insertAdjacentHTML("afterbegin", `
    <div style="background:#e84a4a;color:#fff;padding:12px;font-family:sans-serif">
      ⚠️ Gesamtstand konnte nicht geladen werden: ${error.message}
    </div>
  `);
});
