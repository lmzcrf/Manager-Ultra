import { tacticalStrength, defaultTactics, setLineup } from "./tactics.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const rand = (min, max) => min + Math.random() * (max - min);
const integer = (min, max) => Math.floor(rand(min, max + 1));
const emptyStats = () => ({ possession: 50, shots: 0, shotsOnTarget: 0, xG: 0, corners: 0, fouls: 0, yellowCards: 0, redCards: 0 });

function playersFor(club, tactics) {
  const players = new Map(club.players.map(player => [player.id, player]));
  const starting = (tactics.lineup || []).map(id => players.get(id)).filter(Boolean);
  if (starting.length < 11) {
    for (const player of club.players) {
      if (!starting.includes(player)) starting.push(player);
      if (starting.length === 11) break;
    }
  }
  return {
    club,
    tactics,
    players,
    starting: starting.slice(0, 11),
    bench: (tactics.bench || []).map(id => players.get(id)).filter(player => player && !starting.includes(player)),
    changes: [],
    minutes: Object.fromEntries(starting.map(player => [player.id, 90])),
    usedSubs: new Set()
  };
}

function lineupAt(team, minute) {
  const lineup = [...team.starting];
  for (const change of team.changes) {
    if (change.minute > minute) break;
    const index = lineup.findIndex(player => player.id === change.outId);
    if (index < 0) continue;
    if (change.inPlayer) lineup[index] = change.inPlayer;
    else lineup.splice(index, 1);
  }
  return lineup;
}

function positionMatches(player, role) {
  if (role === "GK") return player.position === "GK";
  if (role === "ST") return ["ST", "RW", "LW", "AM"].includes(player.position);
  if (role === "MID") return ["CM", "DM", "AM", "RM", "LM"].includes(player.position);
  return ["CB", "RB", "LB", "DM"].includes(player.position);
}

function choosePlayer(team, role, minute, excludedId = null) {
  const active = lineupAt(team, minute);
  const candidates = active.filter(player => player.id !== excludedId && positionMatches(player, role));
  const pool = candidates.length ? candidates : active.filter(player => player.id !== excludedId);
  if (!pool.length) return active[0] || team.starting[0] || team.club.players[0];
  return pool[Math.floor(Math.random() * pool.length)];
}

function playerCondition(player) {
  return clamp((player.fitness || 80) / 100 * (0.82 + (player.morale || 60) / 350) * (1 - (player.fatigue || 0) / 350), 0.45, 1.12);
}

function tacticalAttack(tactics) {
  const mentality = tactics.mentality === "Ofensivo" ? 0.18 : tactics.mentality === "Defensivo" ? -0.17 : 0;
  const style = tactics.style === "Contra-ataque" ? 0.08 : tactics.style === "Jogo direto" ? 0.04 : 0;
  const pressure = ((tactics.pressure || 50) - 50) * 0.0015;
  const line = tactics.line === "Alta" ? 0.025 : tactics.line === "Baixa" ? -0.025 : 0;
  const formation = ["3-5-2", "4-3-3"].includes(tactics.formation) ? 0.035 : tactics.formation === "4-1-4-1" ? -0.025 : 0;
  return mentality + style + pressure + line + formation;
}

function tacticalDefense(tactics) {
  const mentality = tactics.mentality === "Defensivo" ? 0.14 : tactics.mentality === "Ofensivo" ? -0.06 : 0;
  const marking = tactics.marking === "Individual" ? 0.035 : 0;
  const pressure = clamp(((tactics.pressure || 50) - 50) * 0.001, -0.04, 0.04);
  const line = tactics.line === "Alta" ? -0.025 : tactics.line === "Baixa" ? 0.025 : 0;
  return mentality + marking + pressure + line;
}

function addEvent(events, team, minute, type, player, description, x, y, extra = {}) {
  events.push({
    minute: Math.round(minute),
    type,
    teamId: team.club.id,
    teamName: team.club.name,
    playerId: player?.id || null,
    playerName: player?.name || "",
    description,
    x: Math.round(x),
    y: Math.round(y),
    ...extra
  });
}

function scheduleDisciplineAndSubs(team, events) {
  for (let card = 0; card < integer(0, 2); card++) {
    const minute = integer(12, 86);
    const player = choosePlayer(team, "DEF", minute);
    addEvent(events, team, minute, "yellow", player, `Cartão amarelo para ${player.name}.`, 45, 50);
  }
  if (Math.random() < 0.025) {
    const minute = integer(35, 83);
    const player = choosePlayer(team, "DEF", minute);
    team.changes.push({ minute, outId: player.id, inPlayer: null, playerId: player.id, type: "red" });
    addEvent(events, team, minute, "red", player, `${player.name} expulso! ${team.club.name} fica com um a menos.`, 50, 50);
  }
  team.changes.sort((a, b) => a.minute - b.minute);

  const count = Math.min(integer(0, 3), team.bench.length);
  const minutes = Array.from({ length: count }, () => integer(55, 82)).sort((a, b) => a - b);
  for (const minute of minutes) {
    const active = lineupAt(team, minute);
    const outgoing = active
      .filter(player => player.position !== "GK" && !team.changes.some(change => change.outId === player.id))
      .sort((a, b) => (a.fitness || 80) - (b.fitness || 80))[0];
    const incoming = team.bench
      .filter(player => !team.usedSubs.has(player.id))
      .sort((a, b) => b.overall - a.overall)[0];
    if (!outgoing || !incoming) continue;
    team.usedSubs.add(incoming.id);
    team.changes.push({ minute, outId: outgoing.id, inPlayer: incoming, playerId: incoming.id, type: "substitution" });
    team.changes.sort((a, b) => a.minute - b.minute);
    team.minutes[outgoing.id] = Math.max(1, minute);
    team.minutes[incoming.id] = 90 - minute;
    addEvent(events, team, minute, "substitution", incoming, `${incoming.name} entra no lugar de ${outgoing.name}.`, 50, 50, { playerOutId: outgoing.id, playerOutName: outgoing.name });
  }
  for (const change of team.changes) {
    if (change.type === "red") team.minutes[change.outId] = Math.max(1, change.minute);
  }
  team.changes.sort((a, b) => a.minute - b.minute);
}

function midQuality(team) {
  const midfield = team.starting.filter(player => ["DM", "CM", "AM", "RM", "LM"].includes(player.position));
  if (!midfield.length) return 55;
  return midfield.reduce((sum, player) => sum + ((player.passing + player.dribbling) / 2) * playerCondition(player), 0) / midfield.length;
}

function xgTarget(teamStrength, opponentStrength, home, tactics, opponentTactics) {
  const difference = teamStrength - opponentStrength;
  return clamp((home ? 1.2 : 1.05) + difference * (home ? 0.042 : -0.038) + tacticalAttack(tactics)
    - tacticalDefense(opponentTactics) + (home ? 0.1 : 0), 0.25, 2.8);
}

function generateTeamMatch(team, otherTeam, home, ownStrength, otherStrength, events) {
  scheduleDisciplineAndSubs(team, events);
  const redCard = team.changes.some(change => change.type === "red");
  const targetXg = xgTarget(ownStrength - (redCard ? 5 : 0), otherStrength, home, team.tactics, otherTeam.tactics);
  const shotCount = clamp(Math.round(9 + targetXg * 2 + rand(-2, 3)), 5, 21);
  const shots = Array.from({ length: shotCount }, () => ({ minute: integer(2, 89), base: Math.random() })).sort((a, b) => a.minute - b.minute);
  const stats = emptyStats();
  const averageChance = 0.092;
  const qualityScale = clamp(targetXg / (shotCount * averageChance), 0.62, 1.55);
  const goalkeeper = choosePlayer(otherTeam, "GK", 45);

  for (const shot of shots) {
    const minute = shot.minute;
    const role = Math.random() < 0.7 ? "ST" : "MID";
    const shooter = choosePlayer(team, role, minute);
    if (!shooter) continue;
    stats.shots++;
    const chanceType = shot.base;
    const locationChance = chanceType < 0.08 ? 0.23 : chanceType < 0.42 ? 0.13 : chanceType < 0.84 ? 0.075 : 0.035;
    const shootingQuality = clamp(0.82 + ((shooter.shooting || 55) - 55) * 0.006, 0.72, 1.24);
    const technicalQuality = clamp(0.9 + ((shooter.dribbling || 55) - 55) * 0.0025, 0.78, 1.12);
    const keeperQuality = clamp(1 - ((goalkeeper.goalkeeping || goalkeeper.defending || 55) - 55) * 0.0045, 0.72, 1.24);
    const xg = clamp(locationChance * shootingQuality * technicalQuality * playerCondition(shooter) * qualityScale * keeperQuality, 0.012, 0.48);
    stats.xG += xg;
    const targetChance = clamp(0.28 + ((shooter.shooting || 55) - 55) * 0.004 + (chanceType < 0.42 ? 0.08 : 0), 0.16, 0.68);
    const onTarget = Math.random() < targetChance;
    if (onTarget) stats.shotsOnTarget++;
    const goal = onTarget && Math.random() < clamp(xg / targetChance, 0.015, 0.72);
    const x = home ? integer(62, 94) : integer(6, 38);
    const y = integer(12, 88);
    if (goal) {
      const assistPool = lineupAt(team, minute).filter(player => player.id !== shooter.id && player.position !== "GK");
      const assister = Math.random() < 0.72 && assistPool.length ? assistPool[Math.floor(Math.random() * assistPool.length)] : null;
      addEvent(events, team, minute, "goal", shooter, `GOOOOL! ${shooter.name} marca para ${team.club.name}${assister ? `, assistência de ${assister.name}` : ""}!`, home ? 94 : 6, y, { xg, onTarget: true, assistId: assister?.id || null, assistName: assister?.name || null });
    } else if (onTarget) {
      const saved = Math.random() < clamp(0.62 + ((goalkeeper.goalkeeping || 55) - 55) * 0.006, 0.42, 0.86);
      if (saved) {
        addEvent(events, team, minute, "save", shooter, `${goalkeeper.name} defende a finalização de ${shooter.name}.`, x, y, { xg, onTarget: true, goalkeeperId: goalkeeper.id });
      } else {
        addEvent(events, team, minute, "shot", shooter, `${shooter.name} acerta a trave!`, x, y, { xg, onTarget: true, outcome: "woodwork" });
      }
    } else {
      const blocked = Math.random() < 0.26;
      addEvent(events, team, minute, "shot", shooter, blocked ? `Finalização de ${shooter.name} bloqueada pela defesa.` : `${shooter.name} finaliza para fora.`, x, y, { xg, onTarget: false, outcome: blocked ? "blocked" : "missed" });
    }
    if (!onTarget && Math.random() < 0.13) {
      stats.corners++;
      addEvent(events, team, minute, "corner", shooter, `Escanteio para ${team.club.name}.`, x, y);
    }
    if (chanceType > 0.95 && team.tactics.line === "Alta") {
      addEvent(events, team, minute, "offside", shooter, `${shooter.name} é flagrado em impedimento.`, x, y);
    }
  }

  const foulCount = integer(7, 13);
  stats.fouls = foulCount;
  for (let foul = 0; foul < foulCount; foul++) {
    const minute = integer(3, 89);
    const player = choosePlayer(team, "DEF", minute);
    if (foul < 3 || Math.random() < 0.28) {
      addEvent(events, team, minute, "foul", player, `Falta de ${player.name}.`, integer(24, 76), integer(15, 85));
    }
  }
  const tackles = integer(5, 11);
  for (let tackle = 0; tackle < tackles; tackle++) {
    const minute = integer(4, 87);
    const player = choosePlayer(team, "DEF", minute);
    team.tackleCounts ||= {};
    team.tackleCounts[player.id] = (team.tackleCounts[player.id] || 0) + 1;
    if (tackle < 2) addEvent(events, team, minute, "tackle", player, `${player.name} recupera a bola com um desarme preciso.`, integer(24, 76), integer(15, 85));
  }
  for (let pass = 0; pass < 3; pass++) {
    const minute = integer(5, 85);
    const player = choosePlayer(team, "MID", minute);
    addEvent(events, team, minute, "pass", player, `${player.name} encontra espaço e distribui o jogo.`, integer(24, 76), integer(15, 85));
  }
  return { stats, team };
}

export function simulateMatch(home, away, homeTactics, awayTactics) {
  const homeSetup = homeTactics || setLineup(defaultTactics(), home.players);
  const awaySetup = awayTactics || setLineup(defaultTactics(), away.players);
  const homeTeam = playersFor(home, homeSetup);
  const awayTeam = playersFor(away, awaySetup);
  const homeStrength = tacticalStrength(home, homeSetup);
  const awayStrength = tacticalStrength(away, awaySetup);
  const midfieldDifference = midQuality(homeTeam) - midQuality(awayTeam);
  const possessionHome = clamp(Math.round(50 + midfieldDifference * 0.34
    + (homeSetup.style === "Posse de bola" ? 4 : homeSetup.style === "Contra-ataque" ? -3 : 0)
    - (awaySetup.style === "Posse de bola" ? 4 : awaySetup.style === "Contra-ataque" ? -3 : 0) + 2), 34, 66);
  const events = [];
  const homeMatch = generateTeamMatch(homeTeam, awayTeam, true, homeStrength, awayStrength, events);
  const awayMatch = generateTeamMatch(awayTeam, homeTeam, false, awayStrength, homeStrength, events);
  homeMatch.stats.possession = possessionHome;
  awayMatch.stats.possession = 100 - possessionHome;

  for (const event of events) {
    const stats = event.teamId === home.id ? homeMatch.stats : awayMatch.stats;
    if (event.type === "yellow") stats.yellowCards++;
    if (event.type === "red") stats.redCards++;
  }
  events.sort((a, b) => a.minute - b.minute);
  const homeScore = events.filter(event => event.type === "goal" && event.teamId === home.id).length;
  const awayScore = events.filter(event => event.type === "goal" && event.teamId === away.id).length;
  return {
    homeScore,
    awayScore,
    events,
    homeStrength,
    awayStrength,
    stats: { home: homeMatch.stats, away: awayMatch.stats },
    lineups: { home: homeMatch.team, away: awayMatch.team }
  };
}

function ensureStats(player) {
  player.stats ||= {};
  for (const [key, value] of Object.entries({ apps: 0, goals: 0, assists: 0, cleanSheets: 0, saves: 0, shots: 0, shotsOnTarget: 0, minutes: 0, yellowCards: 0, redCards: 0, tackles: 0, rating: 6.5 })) {
    player.stats[key] ??= value;
  }
}

export function updatePlayerMatchStats(career, fixture, result) {
  for (const clubId of [fixture.homeId, fixture.awayId]) {
    const club = career.clubs.find(item => item.id === clubId);
    const home = clubId === fixture.homeId;
    const goalsAgainst = home ? result.awayScore : result.homeScore;
    const goalsFor = home ? result.homeScore : result.awayScore;
    const side = home ? "home" : "away";
    const lineup = result.lineups?.[side];
    const minutes = lineup?.minutes || {};
    const matchEvents = result.events.filter(event => event.teamId === clubId);
    for (const [id, playedMinutes] of Object.entries(minutes)) {
      if (!playedMinutes) continue;
      const player = club.players.find(item => item.id === id);
      if (!player) continue;
      ensureStats(player);
      const goals = matchEvents.filter(event => event.type === "goal" && event.playerId === id).length;
      const assists = matchEvents.filter(event => event.type === "goal" && event.assistId === id).length;
      const saves = matchEvents.filter(event => event.type === "save" && event.goalkeeperId === id).length;
      const yellows = matchEvents.filter(event => event.type === "yellow" && event.playerId === id).length;
      const reds = matchEvents.filter(event => event.type === "red" && event.playerId === id).length;
      const shots = matchEvents.filter(event => ["goal", "save", "shot"].includes(event.type) && event.playerId === id).length;
      const shotsOnTarget = matchEvents.filter(event => event.onTarget && event.playerId === id).length;
      const tackles = lineup?.tackleCounts?.[id] || 0;
      const resultBonus = goalsFor > goalsAgainst ? 0.25 : goalsFor === goalsAgainst ? 0.05 : -0.2;
      const impact = goals * 0.65 + assists * 0.45 + Math.min(saves, 5) * 0.09
        + (player.position === "GK" && goalsAgainst === 0 ? 0.45 : 0)
        - goalsAgainst * (player.position === "GK" ? 0.16 : 0.025) - yellows * 0.18 - reds * 0.8;
      const matchRating = clamp(6.25 + resultBonus + impact + rand(-0.45, 0.45), 4, 10);
      player.stats.rating = Number(((player.stats.rating * player.stats.apps + matchRating) / (player.stats.apps + 1)).toFixed(1));
      player.stats.apps++;
      player.stats.minutes += playedMinutes;
      player.stats.goals += goals;
      player.stats.assists += assists;
      player.stats.saves += saves;
      player.stats.shots += shots;
      player.stats.shotsOnTarget += shotsOnTarget;
      player.stats.yellowCards += yellows;
      player.stats.redCards += reds;
      player.stats.tackles += tackles;
      if (player.position === "GK" && goalsAgainst === 0) player.stats.cleanSheets++;
      player.fitness = Math.max(25, player.fitness - Math.round(playedMinutes * 0.12));
      player.fatigue = Math.min(100, player.fatigue + Math.round(playedMinutes * 0.12));
      if (goalsFor > goalsAgainst) player.morale = Math.min(100, player.morale + 2);
      else if (goalsAgainst > goalsFor) player.morale = Math.max(15, player.morale - 3);
    }
  }
}
