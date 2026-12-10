import { tacticalStrength, defaultTactics, setLineup } from "./tactics.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rand = (min, max) => min + Math.random() * (max - min);

function choosePlayer(club, tactics, position) {
  const selected = (tactics.lineup || []).map(id => club.players.find(player => player.id === id)).filter(Boolean);
  const candidates = position === "ST"
    ? selected.filter(player => ["ST", "RW", "LW", "AM"].includes(player.position))
    : position === "MID"
      ? selected.filter(player => ["CM", "DM", "AM", "RM", "LM"].includes(player.position))
      : selected.filter(player => ["CB", "RB", "LB"].includes(player.position));
  const pool = candidates.length ? candidates : selected;
  return pool[Math.floor(Math.random() * Math.max(1, pool.length))] || club.players[0];
}

function teamEvents(club, opponent, tactics, otherTactics, home, strength, otherStrength) {
  const attack = clamp(13 + (strength - otherStrength) * 0.22 + (home ? 1.8 : 0), 7, 23);
  const events = [];
  for (let shot = 0; shot < attack; shot++) {
    const minute = Math.floor(rand(2, 90));
    const shooter = choosePlayer(club, tactics, Math.random() < 0.68 ? "ST" : "MID");
    const keeper = choosePlayer(opponent, otherTactics, "GK");
    const onTarget = Math.random() < clamp(0.28 + (shooter.shooting - 55) * 0.004, 0.18, 0.62);
    const goalChance = clamp(0.2 + (shooter.shooting - keeper.defending) * 0.004 + (strength - otherStrength) * 0.002, 0.07, 0.43);
    const goal = onTarget && Math.random() < goalChance;
    events.push({
      minute,
      type: goal ? "goal" : onTarget ? "save" : Math.random() < 0.55 ? "shot" : "tackle",
      teamId: club.id,
      teamName: club.name,
      playerId: shooter.id,
      playerName: shooter.name,
      description: goal ? `GOOOOL! ${shooter.name} marca para ${club.name}!`
        : onTarget ? `${keeper.name} defende a finalizacao de ${shooter.name}.`
          : Math.random() < 0.5 ? `${shooter.name} finaliza para fora.` : `${shooter.name} ganha a disputa no meio-campo.`,
      x: home ? Math.round(rand(58, 94)) : Math.round(rand(6, 42)),
      y: Math.round(rand(12, 88))
    });
  }
  const extras = Math.floor(rand(2, 5));
  for (let i = 0; i < extras; i++) {
    const player = choosePlayer(club, tactics, "MID");
    const minute = Math.floor(rand(4, 88));
    const type = Math.random() < 0.6 ? "pass" : "foul";
    events.push({
      minute, type, teamId: club.id, teamName: club.name, playerId: player.id, playerName: player.name,
      description: type === "pass" ? `${player.name} distribui o jogo com qualidade.` : `Falta de ${player.name}.`,
      x: home ? Math.round(rand(24, 76)) : Math.round(rand(24, 76)), y: Math.round(rand(15, 85))
    });
  }
  return events;
}

export function simulateMatch(home, away, homeTactics, awayTactics) {
  const homeSetup = homeTactics || setLineup(defaultTactics(), home.players);
  const awaySetup = awayTactics || setLineup(defaultTactics(), away.players);
  const homeStrength = tacticalStrength(home, homeSetup);
  const awayStrength = tacticalStrength(away, awaySetup);
  const events = [
    ...teamEvents(home, away, homeSetup, awaySetup, true, homeStrength, awayStrength),
    ...teamEvents(away, home, awaySetup, homeSetup, false, awayStrength, homeStrength)
  ].sort((a, b) => a.minute - b.minute);
  const score = { home: events.filter(event => event.type === "goal" && event.teamId === home.id).length,
    away: events.filter(event => event.type === "goal" && event.teamId === away.id).length };
  return { homeScore: score.home, awayScore: score.away, events, homeStrength, awayStrength };
}

export function updatePlayerMatchStats(career, fixture, result) {
  for (const clubId of [fixture.homeId, fixture.awayId]) {
    const club = career.clubs.find(item => item.id === clubId);
    const goalsAgainst = clubId === fixture.homeId ? result.awayScore : result.homeScore;
    const goalsFor = clubId === fixture.homeId ? result.homeScore : result.awayScore;
    const lineupIds = clubId === career.clubId ? career.tactics.lineup : club.players.slice(0, 11).map(player => player.id);
    for (const id of lineupIds) {
      const player = club.players.find(item => item.id === id);
      if (!player) continue;
      player.stats.apps++;
      player.stats.rating = Number(((player.stats.rating * (player.stats.apps - 1) + rand(5.8, 8.3)) / player.stats.apps).toFixed(1));
      player.fitness = Math.max(35, player.fitness - Math.round(rand(8, 16)));
      player.fatigue = Math.min(100, player.fatigue + Math.round(rand(8, 15)));
      if (goalsAgainst === 0 && player.position === "GK") player.stats.cleanSheets++;
      if (goalsFor > 0) player.morale = Math.min(100, player.morale + 2);
      else if (goalsAgainst > goalsFor) player.morale = Math.max(15, player.morale - 3);
    }
  }
  for (const event of result.events) {
    if (event.type !== "goal") continue;
    const player = career.clubs.flatMap(club => club.players).find(item => item.id === event.playerId);
    if (player) player.stats.goals++;
  }
  const home = career.clubs.find(club => club.id === fixture.homeId);
  const away = career.clubs.find(club => club.id === fixture.awayId);
  const homeIds = (career.tactics.lineup || []);
  const homeScorers = result.events.filter(event => event.type === "goal" && event.teamId === home.id);
  for (const event of homeScorers) {
    const scorer = home.players.find(player => player.id === event.playerId);
    if (scorer && !homeIds.includes(scorer.id)) scorer.stats.apps++;
  }
}

export function expectedChance(teamStrength, opponentStrength, home = false) {
  return 0.5 + (teamStrength - opponentStrength) * 0.01 + (home ? 0.05 : 0);
}
