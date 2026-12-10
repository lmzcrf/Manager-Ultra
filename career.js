import { createLeague, clubById } from "./clubs.js";
import { createLeagueSchedule, nextFixture, seasonComplete, standings } from "./competitions.js";
import { defaultTactics, setLineup } from "./tactics.js";
import { simulateMatch, updatePlayerMatchStats } from "./match-engine.js";
import { matchIncome, weeklyCosts, bookTransaction } from "./finance.js";
import { recoverSquad, trainSquad } from "./training.js";
import { runClubAI, evaluateBoard } from "./artificial-intelligence.js";
import { developSquad } from "./players.js";

export const ROLES = ["Treinador", "Gerente", "Diretor de futebol", "Presidente"];
export const DIFFICULTIES = ["Normal", "Dificil", "Lendaria"];

export function newCareer(options = {}) {
  const clubs = createLeague(options.customClub || null);
  const clubId = options.customClub ? clubs.find(club => club.sourceId === options.customClub.sourceId)?.id || options.clubId : options.clubId;
  const selectedId = clubId || clubs[0].id;
  const club = clubById({ clubs }, selectedId);
  const tactics = setLineup(defaultTactics(), club.players);
  const career = {
    id: crypto.randomUUID(),
    name: options.name || `${club.name} - Temporada 1`,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    country: options.country || "Brasil",
    league: options.league || "Liga Nacional",
    role: options.role || "Treinador",
    difficulty: options.difficulty || "Normal",
    season: 1,
    week: 1,
    clubId: selectedId,
    clubs,
    tactics,
    fixtures: createLeagueSchedule(clubs, 1),
    table: [],
    news: [{ id: crypto.randomUUID(), week: 1, title: "Uma nova temporada", text: `A diretoria do ${club.name} apresenta seu novo ${options.role || "Treinador"}.` }],
    ledger: [],
    history: [],
    lastMatch: null,
    trainingFocus: "Tecnico"
  };
  career.table = standings(career);
  return career;
}

export function userClub(career) {
  return clubById(career, career.clubId);
}

function quickResult(home, away) {
  const skillDiff = (home.rating - away.rating) / 30;
  const homeScore = Math.random() < 0.1 ? 0 : Math.min(5, Math.floor(Math.random() * 3) + (skillDiff > 0.35 && Math.random() < 0.3 ? 1 : 0));
  const awayScore = Math.random() < 0.13 ? 0 : Math.min(4, Math.floor(Math.random() * 2.4) + (skillDiff < -0.5 && Math.random() < 0.35 ? 1 : 0));
  return { homeScore, awayScore };
}

function wrapSeason(career) {
  const table = standings(career);
  const champion = table[0];
  career.history.unshift({ season: career.season, champion: champion?.club.name || "N/A", position: table.find(row => row.clubId === career.clubId)?.position || 0 });
  career.history = career.history.slice(0, 20);
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: `${champion?.club.name || "A liga"} e campeao`, text: `Temporada ${career.season} encerrada. Seu clube terminou em ${career.history[0].position}o lugar.` });
  career.season++;
  career.week = 1;
  for (const borrower of career.clubs) {
    const returning = borrower.players.filter(player => player.loan && player.loan.untilSeason <= career.season - 1);
    for (const player of returning) {
      const lender = clubById(career, player.loan.from);
      borrower.players = borrower.players.filter(item => item.id !== player.id);
      borrower.weeklyWages = Math.max(0, borrower.weeklyWages - player.wage);
      player.wage = player.loan.originalWage;
      delete player.loan;
      if (lender) {
        lender.players.push(player);
        lender.weeklyWages += player.wage;
      }
    }
  }
  for (const club of career.clubs) {
    developSquad(club);
    club.weeklyWages = club.players.reduce((sum, player) => sum + player.wage, 0);
    if (club.id !== career.clubId) club.cash += Math.round(club.reputation * 12000);
  }
  career.fixtures = createLeagueSchedule(career.clubs, career.season);
  career.table = standings(career);
}

export function playNextMatch(career) {
  const fixture = nextFixture(career);
  if (!fixture) return { ok: false, reason: "Nao ha partidas pendentes." };
  const home = clubById(career, fixture.homeId);
  const away = clubById(career, fixture.awayId);
  const isHome = home.id === career.clubId;
  const user = userClub(career);
  const opponent = isHome ? away : home;
  const result = isHome
    ? simulateMatch(home, away, career.tactics, null)
    : simulateMatch(home, away, null, career.tactics);
  fixture.homeScore = result.homeScore;
  fixture.awayScore = result.awayScore;
  fixture.played = true;
  updatePlayerMatchStats(career, fixture, result);
  matchIncome(home, true, career);
  for (const club of career.clubs) weeklyCosts(club, career);
  if (isHome && result.homeScore > result.awayScore || !isHome && result.awayScore > result.homeScore) {
    user.reputation = Math.min(95, user.reputation + 1);
    user.boardConfidence = Math.min(100, (user.boardConfidence || 65) + 3);
  } else if (result.homeScore === result.awayScore) {
    user.boardConfidence = Math.min(100, (user.boardConfidence || 65) + 1);
  } else {
    user.boardConfidence = Math.max(0, (user.boardConfidence || 65) - 4);
  }
  for (const otherFixture of career.fixtures.filter(item => item.round === fixture.round && !item.played)) {
    const otherHome = clubById(career, otherFixture.homeId);
    const otherAway = clubById(career, otherFixture.awayId);
    const score = quickResult(otherHome, otherAway);
    otherFixture.homeScore = score.homeScore;
    otherFixture.awayScore = score.awayScore;
    otherFixture.played = true;
    matchIncome(otherHome, true, career);
  }
  const scoreText = `${home.name} ${result.homeScore}–${result.awayScore} ${away.name}`;
  career.lastMatch = {
    fixtureId: fixture.id, week: career.week, homeId: home.id, awayId: away.id,
    homeName: home.name, awayName: away.name, homeScore: result.homeScore, awayScore: result.awayScore,
    events: result.events, homeStrength: result.homeStrength, awayStrength: result.awayStrength
  };
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: scoreText, text: `Rodada ${fixture.round}: ${user.name} enfrentou ${opponent.name}.` });
  career.news = career.news.slice(0, 40);
  career.table = standings(career);
  runClubAI(career, career.clubId);
  evaluateBoard(career, user);
  for (const club of career.clubs) recoverSquad(club);
  career.week++;
  if (seasonComplete(career)) wrapSeason(career);
  career.updatedAt = new Date().toISOString();
  return { ok: true, result: career.lastMatch };
}

export function updateTactics(career, patch) {
  career.tactics = { ...career.tactics, ...patch };
  if (patch.formation || !career.tactics.lineup?.length) setLineup(career.tactics, userClub(career).players);
}

export function trainCareer(career, focus) {
  career.trainingFocus = focus;
  return trainSquad(userClub(career), focus, career);
}

export function signStaff(career, department) {
  const club = userClub(career);
  const cost = department === "Academia" ? 650000 : department === "Medico" ? 500000 : 750000;
  const key = department === "Academia" ? "academy" : department === "Medico" ? "medical" : "training";
  if (club.facilities[key] >= 5) return { ok: false, reason: "Este departamento ja esta no nivel maximo." };
  if (!bookTransaction(club, -cost, `Investimento: ${department}`, career)) return { ok: false, reason: "Saldo insuficiente para este investimento." };
  club.facilities[key]++;
  if (department === "Academia") club.youthLevel = (club.youthLevel || 0) + 1;
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Estrutura melhorada", text: `${department} agora esta no nivel ${club.facilities[key]}.` });
  return { ok: true };
}
