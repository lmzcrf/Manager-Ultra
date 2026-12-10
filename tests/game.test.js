import test from "node:test";
import assert from "node:assert/strict";
import { newCareer, playNextMatch, trainCareer, updateTactics, answerInterview, renewPlayerContract, talkToPlayer, migrateCareer } from "../career.js";
import { standings, nextFixture } from "../competitions.js";
import { transferMarket, signPlayer, sellPlayer, loanPlayer } from "../transfers.js";
import { careerExport, careerImport } from "../save-system.js";
import { renderApplication } from "../interface.js";
import { simulateMatch, updatePlayerMatchStats } from "../match-engine.js";

function playAndAnswerInterview(career) {
  const result = playNextMatch(career);
  if (result.ok && career.pendingInterview) {
    const answer = answerInterview(career, career.pendingInterview.options[0].id);
    assert.equal(answer.ok, true);
  }
  return result;
}

test("league schedule is a complete double round robin without duplicate fixtures", () => {
  const career = newCareer({ clubId: "aurora", name: "Schedule test" });
  assert.equal(career.fixtures.length, 90);
  for (const club of career.clubs) {
    const fixtures = career.fixtures.filter(match => match.homeId === club.id || match.awayId === club.id);
    assert.equal(fixtures.length, 18);
    for (const opponent of career.clubs.filter(item => item.id !== club.id)) {
      const versus = fixtures.filter(match => [match.homeId, match.awayId].includes(opponent.id));
      assert.equal(versus.length, 2);
      assert.equal(versus.filter(match => match.homeId === club.id).length, 1);
    }
  }
  assert.equal(new Set(career.fixtures.map(match => match.id)).size, career.fixtures.length);
});

test("transfers move a player exactly once and enforce windows and available cash", () => {
  const career = newCareer({ clubId: "aurora" });
  const target = transferMarket(career)[0];
  const originalOwner = career.clubs.find(club => club.id === target.clubId);
  const balance = career.clubs.find(club => club.id === career.clubId).cash;
  career.week = 5;
  assert.equal(signPlayer(career, target.id).ok, false);
  assert.equal(career.clubs.find(club => club.id === career.clubId).cash, balance);
  career.week = 1;
  const signed = signPlayer(career, target.id);
  assert.equal(signed.ok, true);
  assert.equal(originalOwner.players.some(player => player.id === target.id), false);
  assert.equal(career.clubs.flatMap(club => club.players).filter(player => player.id === target.id).length, 1);
  const buyer = career.clubs.find(club => club.id === career.clubId);
  buyer.cash = 0;
  assert.equal(signPlayer(career, transferMarket(career)[0].id).ok, false);
  const sale = sellPlayer(career, signed.player.id);
  assert.equal(sale.ok, true);
  assert.notEqual(sale.buyer.id, career.clubId);
  assert.equal(career.clubs.flatMap(club => club.players).filter(player => player.id === signed.player.id).length, 1);
  assert.equal(sale.buyer.players.some(player => player.id === signed.player.id), true);
});

test("loaned players return to their original club after the season", () => {
  const career = newCareer({ clubId: "aurora" });
  const player = transferMarket(career).find(candidate => candidate.value < 10000000);
  assert.ok(player);
  const oldWage = player.wage;
  const loan = loanPlayer(career, player.id);
  assert.equal(loan.ok, true);
  assert.notEqual(loan.player.wage, oldWage);
  for (let round = 1; round <= 18; round++) assert.equal(playAndAnswerInterview(career).ok, true);
  const returned = career.clubs.find(club => club.id === player.clubId).players.find(item => item.id === player.id);
  assert.ok(returned);
  assert.equal(returned.wage, oldWage);
  assert.equal(returned.loan, undefined);
  assert.equal(career.clubs.flatMap(club => club.players).filter(item => item.id === player.id).length, 1);
});

test("tactics, training, match results, standings and season rollover stay consistent", () => {
  const career = newCareer({ clubId: "aurora" });
  const initialPlayers = career.clubs.flatMap(club => club.players);
  assert.equal(new Set(initialPlayers.map(player => player.id)).size, initialPlayers.length);
  updateTactics(career, { formation: "4-2-3-1", style: "Contra-ataque", pressure: 70 });
  assert.equal(career.tactics.lineup.length, 11);
  assert.equal(career.tactics.formation, "4-2-3-1");
  assert.equal(trainCareer(career, "Tecnico").trained, 22);
  career.boardObjective.targetPosition = 10;
  career.boardObjective.reward = 1234567;
  for (let round = 1; round <= 18; round++) {
    const fixture = nextFixture(career);
    assert.ok(fixture);
    assert.equal(fixture.round, round);
    const match = playAndAnswerInterview(career);
    assert.equal(match.ok, true);
    assert.ok(Number.isInteger(match.result.homeScore));
    assert.ok(Number.isInteger(match.result.awayScore));
    if (round < 18) {
      assert.equal(career.fixtures.filter(item => item.round === round).length, 5);
      assert.equal(career.fixtures.filter(item => item.round === round).every(item => item.played), true);
    }
  }
  assert.equal(career.season, 2);
  assert.equal(career.history.length, 1);
  assert.equal(career.fixtures.filter(item => item.played).length, 0);
  assert.ok(standings(career).every(row => row.played === 0));
  assert.ok(career.ledger.some(item => item.description === "Bonus por objetivo da diretoria" && item.amount === 1234567));
});

test("contracts, player meetings and press conferences change career state", () => {
  const career = newCareer({ clubId: "aurora" });
  const club = career.clubs.find(item => item.id === career.clubId);
  const player = club.players[0];
  player.contractYears = 1;
  player.morale = 30;
  const oldWage = player.wage;
  const oldBalance = club.cash;
  const renewal = renewPlayerContract(career, player.id);
  assert.equal(renewal.ok, true);
  assert.equal(player.contractYears, 3);
  assert.ok(player.wage > oldWage);
  assert.equal(club.weeklyWages, club.players.reduce((sum, item) => sum + item.wage, 0));
  assert.ok(club.cash < oldBalance);
  assert.equal(renewPlayerContract(career, player.id).ok, false);

  player.morale = 25;
  const meeting = talkToPlayer(career, player.id);
  assert.equal(meeting.ok, true);
  assert.ok(player.morale > 25);
  assert.equal(talkToPlayer(career, player.id).ok, false);

  assert.equal(playNextMatch(career).ok, true);
  assert.ok(career.pendingInterview);
  assert.equal(playNextMatch(career).ok, false);
  const moraleBefore = player.morale;
  const answer = answerInterview(career, career.pendingInterview.options[0].id);
  assert.equal(answer.ok, true);
  assert.equal(career.pendingInterview, null);
  assert.notEqual(player.morale, moraleBefore);
  assert.equal(answerInterview(career, "squad").ok, false);
});

test("career export/import preserves gameplay data and creates a separate slot", () => {
  const career = newCareer({ clubId: "capital", name: "Save round trip" });
  const restored = careerImport(careerExport(career));
  assert.notEqual(restored.id, career.id);
  assert.equal(restored.name, "Save round trip (importada)");
  assert.equal(restored.clubId, career.clubId);
  assert.equal(restored.fixtures.length, career.fixtures.length);
  assert.throws(() => careerImport(JSON.stringify({ format: "bad", career })), /invalido/i);
});

test("older career saves receive defaults for newly added board and press systems", () => {
  const career = newCareer({ clubId: "serra" });
  delete career.boardObjective;
  delete career.pendingInterview;
  const keeper = career.clubs.find(club => club.id === career.clubId).players.find(player => player.position === "GK");
  delete keeper.goalkeeping;
  delete keeper.reflexes;
  delete keeper.positioning;
  delete keeper.handling;
  delete keeper.stats.saves;
  assert.equal(migrateCareer(career), career);
  assert.ok(career.boardObjective.targetPosition > 0);
  assert.equal(career.pendingInterview, null);
  assert.ok(keeper.goalkeeping > 0);
  assert.equal(keeper.stats.saves, 0);
});

test("match engine returns coherent xG, possession, event and player statistics", () => {
  const career = newCareer({ clubId: "aurora" });
  const home = career.clubs.find(club => club.id === career.clubId);
  const away = career.clubs.find(club => club.id !== career.clubId);
  let totalGoals = 0;
  let totalXg = 0;
  const samples = 100;
  for (let index = 0; index < samples; index++) {
    const result = simulateMatch(home, away, career.tactics, null);
    const homeGoals = result.events.filter(event => event.type === "goal" && event.teamId === home.id).length;
    const awayGoals = result.events.filter(event => event.type === "goal" && event.teamId === away.id).length;
    assert.equal(result.homeScore, homeGoals);
    assert.equal(result.awayScore, awayGoals);
    assert.equal(result.stats.home.possession + result.stats.away.possession, 100);
    assert.ok(result.stats.home.shotsOnTarget <= result.stats.home.shots);
    assert.ok(result.stats.away.shotsOnTarget <= result.stats.away.shots);
    assert.ok(result.stats.home.xG > 0 && result.stats.away.xG > 0);
    assert.ok(result.events.every((event, eventIndex) => eventIndex === 0 || result.events[eventIndex - 1].minute <= event.minute));
    for (const [clubId, stats] of [[home.id, result.stats.home], [away.id, result.stats.away]]) {
      const shots = result.events.filter(event => event.teamId === clubId && ["goal", "save", "shot"].includes(event.type));
      assert.equal(stats.shots, shots.length);
      assert.ok(Math.abs(stats.xG - shots.reduce((sum, event) => sum + event.xg, 0)) < 0.000001);
      assert.equal(stats.shotsOnTarget, shots.filter(event => event.onTarget).length);
    }
    assert.equal(Object.keys(result.lineups.home.minutes).length >= 11, true);
    totalGoals += result.homeScore + result.awayScore;
    totalXg += result.stats.home.xG + result.stats.away.xG;
    if (index === 0) updatePlayerMatchStats(career, { homeId: home.id, awayId: away.id }, result);
  }
  assert.ok(totalGoals / samples > 1 && totalGoals / samples < 3.8, `average goals: ${totalGoals / samples}`);
  assert.ok(totalXg / samples > 1.4 && totalXg / samples < 3.4, `average xG: ${totalXg / samples}`);
  assert.equal(home.players.filter(player => player.stats.apps === 1).length >= 11, true);
  assert.equal(away.players.filter(player => player.stats.apps === 1).length >= 11, true);
});

test("press and squad screens expose their actionable management options", () => {
  const career = newCareer({ clubId: "aurora" });
  const player = career.clubs.find(club => club.id === career.clubId).players[0];
  player.contractYears = 1;
  player.morale = 35;
  career.pendingInterview = {
    week: 1,
    outcome: "loss",
    question: "Como vai reagir?",
    options: [{ id: "support", label: "Apoiar o elenco", squad: 5, board: 1 }]
  };
  const elements = { "#app": { innerHTML: "" }, "#bottom-nav": { innerHTML: "" }, "#top-status": { innerHTML: "", textContent: "" } };
  const originalDocument = globalThis.document;
  globalThis.document = { querySelector: selector => elements[selector] || null };
  try {
    renderApplication({ career, view: "press", saves: [], speed: 1 });
    assert.match(elements["#app"].innerHTML, /Como vai reagir/);
    assert.match(elements["#app"].innerHTML, /data-action="answer-interview"/);
    renderApplication({ career, view: "squad", saves: [], speed: 1 });
    assert.match(elements["#app"].innerHTML, /data-action="renew-contract"/);
    assert.match(elements["#app"].innerHTML, /data-action="talk-player"/);
  } finally {
    globalThis.document = originalDocument;
  }
});
