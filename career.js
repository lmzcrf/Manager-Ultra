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

function objectiveFor(club) {
  const targetPosition = club.rating >= 75 ? 3 : club.rating >= 68 ? 5 : club.rating >= 62 ? 7 : 9;
  return {
    targetPosition,
    reward: Math.round(club.reputation * 90000),
    description: targetPosition <= 3 ? "Classificar entre os três primeiros" : `Terminar entre os ${targetPosition} primeiros`
  };
}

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
    trainingFocus: "Tecnico",
    boardObjective: objectiveFor(club),
    pendingInterview: null
  };
  career.table = standings(career);
  return career;
}

export function userClub(career) {
  return clubById(career, career.clubId);
}

export function migrateCareer(career) {
  career.boardObjective ||= objectiveFor(userClub(career));
  career.pendingInterview ??= null;
  for (const club of career.clubs) {
    for (const player of club.players) {
      if (player.position === "GK") {
        const base = player.overall || player.defending || 55;
        player.goalkeeping ??= base;
        player.reflexes ??= base;
        player.positioning ??= base;
        player.handling ??= base;
      }
      player.stats ||= {};
      for (const [key, value] of Object.entries({ saves: 0, shots: 0, shotsOnTarget: 0, minutes: 0, yellowCards: 0, redCards: 0, tackles: 0 })) {
        player.stats[key] ??= value;
      }
    }
  }
  return career;
}

function wrapSeason(career) {
  const table = standings(career);
  const champion = table[0];
  career.history.unshift({ season: career.season, champion: champion?.club.name || "N/A", position: table.find(row => row.clubId === career.clubId)?.position || 0 });
  career.history = career.history.slice(0, 20);
  const finalPosition = career.history[0].position;
  const club = userClub(career);
  if (finalPosition <= career.boardObjective.targetPosition) {
    bookTransaction(club, career.boardObjective.reward, "Bonus por objetivo da diretoria", career);
    club.boardConfidence = Math.min(100, (club.boardConfidence || 65) + 12);
    career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Objetivo da diretoria cumprido", text: `O clube terminou em ${finalPosition}º e recebeu bônus de ${career.boardObjective.reward.toLocaleString("pt-BR")} R$.` });
  } else {
    club.boardConfidence = Math.max(0, (club.boardConfidence || 65) - 12);
    career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Objetivo da diretoria não cumprido", text: `A diretoria esperava ${career.boardObjective.description}; o clube terminou em ${finalPosition}º.` });
  }
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: `${champion?.club.name || "A liga"} e campeao`, text: `Temporada ${career.season} encerrada. Seu clube terminou em ${career.history[0].position}o lugar.` });
  career.season++;
  career.week = 1;
  career.boardObjective = objectiveFor(club);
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
  if (career.pendingInterview) return { ok: false, reason: "Responda à entrevista coletiva antes de avançar para a próxima rodada." };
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
    const simulated = simulateMatch(otherHome, otherAway, null, null);
    otherFixture.homeScore = simulated.homeScore;
    otherFixture.awayScore = simulated.awayScore;
    otherFixture.played = true;
    updatePlayerMatchStats(career, otherFixture, simulated);
    matchIncome(otherHome, true, career);
  }
  const scoreText = `${home.name} ${result.homeScore}–${result.awayScore} ${away.name}`;
  career.lastMatch = {
    fixtureId: fixture.id, week: career.week, homeId: home.id, awayId: away.id,
    homeName: home.name, awayName: away.name, homeScore: result.homeScore, awayScore: result.awayScore,
    events: result.events, stats: result.stats, homeStrength: result.homeStrength, awayStrength: result.awayStrength
  };
  career.pendingInterview = createInterview(career, result, home, away, isHome);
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

function createInterview(career, result, home, away, isHome) {
  const userScore = isHome ? result.homeScore : result.awayScore;
  const opponentScore = isHome ? result.awayScore : result.homeScore;
  const outcome = userScore > opponentScore ? "win" : userScore < opponentScore ? "loss" : "draw";
  const opponent = isHome ? away : home;
  const prompts = {
    win: {
      question: `Uma vitória importante contra ${opponent.name}. A quem você dedica o resultado?`,
      options: [
        { id: "squad", label: "O mérito é dos jogadores", squad: 5, board: 1 },
        { id: "plan", label: "O plano tático funcionou", squad: 2, board: 3 },
        { id: "humble", label: "Ainda há muito a melhorar", squad: 1, board: 2 }
      ]
    },
    loss: {
      question: `Depois do resultado contra ${opponent.name}, como você responde à pressão?`,
      options: [
        { id: "support", label: "Vou proteger e apoiar o elenco", squad: 6, board: 0 },
        { id: "responsible", label: "Assumo a responsabilidade", squad: 2, board: 3 },
        { id: "demand", label: "Exigirei uma reação imediata", squad: -4, board: -1 }
      ]
    },
    draw: {
      question: `O empate contra ${opponent.name} deixou lições. Qual é a sua leitura?`,
      options: [
        { id: "resilient", label: "A equipe mostrou personalidade", squad: 4, board: 1 },
        { id: "improve", label: "Precisamos ser mais eficientes", squad: 1, board: 2 },
        { id: "patience", label: "O projeto precisa de tempo", squad: 2, board: 0 }
      ]
    }
  };
  return { id: crypto.randomUUID(), week: career.week, outcome, question: prompts[outcome].question, options: prompts[outcome].options };
}

export function answerInterview(career, optionId) {
  const interview = career.pendingInterview;
  const option = interview?.options.find(item => item.id === optionId);
  if (!interview || !option) return { ok: false, reason: "Esta entrevista já foi respondida ou não existe." };
  const club = userClub(career);
  for (const player of club.players) player.morale = Math.max(10, Math.min(100, player.morale + option.squad));
  club.boardConfidence = Math.max(0, Math.min(100, (club.boardConfidence || 65) + option.board));
  career.news.unshift({
    id: crypto.randomUUID(), week: interview.week, title: "Entrevista coletiva",
    text: `${option.label}. Moral do elenco ${option.squad >= 0 ? "+" : ""}${option.squad}; confiança da diretoria ${option.board >= 0 ? "+" : ""}${option.board}.`
  });
  career.pendingInterview = null;
  return { ok: true, morale: option.squad, boardConfidence: club.boardConfidence };
}

export function renewPlayerContract(career, playerId) {
  const club = userClub(career);
  const player = club.players.find(item => item.id === playerId);
  if (!player) return { ok: false, reason: "Jogador não encontrado no seu elenco." };
  if (player.loan) return { ok: false, reason: "Contratos de atletas emprestados são negociados pelo clube de origem." };
  if (player.contractYears > 2) return { ok: false, reason: "O contrato ainda não está perto do vencimento." };
  const wage = Math.round(player.wage * (player.morale < 40 ? 1.3 : 1.18));
  const bonus = wage * 4;
  if (club.cash < bonus) return { ok: false, reason: `Saldo insuficiente para o bônus de assinatura de ${bonus.toLocaleString("pt-BR")} R$.` };
  if (club.weeklyWages - player.wage + wage > club.cash * 0.22) return { ok: false, reason: "A nova folha salarial ultrapassaria o limite recomendado para o caixa." };
  if (!bookTransaction(club, -bonus, `Bônus de renovação: ${player.name}`, career)) return { ok: false, reason: "Não foi possível registrar o bônus de assinatura." };
  const previousWage = player.wage;
  player.wage = wage;
  player.contractYears = 3;
  player.morale = Math.min(100, player.morale + 12);
  player.lastContractMeeting = { season: career.season, week: career.week };
  club.weeklyWages += wage - previousWage;
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Contrato renovado", text: `${player.name} renovou até o fim da temporada ${career.season + 3}.` });
  return { ok: true, player, wage, bonus };
}

export function talkToPlayer(career, playerId) {
  const player = userClub(career).players.find(item => item.id === playerId);
  if (!player) return { ok: false, reason: "Jogador não encontrado no seu elenco." };
  if (player.morale >= 55) return { ok: false, reason: "Este jogador está satisfeito e não precisa de uma conversa agora." };
  const last = player.lastMeeting;
  if (last && last.season === career.season && career.week - last.week < 3) {
    return { ok: false, reason: "A comissão já conversou com este atleta recentemente." };
  }
  const improvement = Math.min(18, 55 - player.morale);
  player.morale += improvement;
  player.lastMeeting = { season: career.season, week: career.week };
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Conversa com jogador", text: `${player.name} conversou com a comissão e recuperou confiança.` });
  return { ok: true, player, improvement };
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
