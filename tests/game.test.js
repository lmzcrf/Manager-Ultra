import test from "node:test";
import assert from "node:assert/strict";
import { newCareer, playNextMatch, trainCareer, updateTactics } from "../career.js";
import { standings, nextFixture } from "../competitions.js";
import { transferMarket, signPlayer, sellPlayer, loanPlayer } from "../transfers.js";
import { careerExport, careerImport } from "../save-system.js";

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
  for (let round = 1; round <= 18; round++) assert.equal(playNextMatch(career).ok, true);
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
  for (let round = 1; round <= 18; round++) {
    const fixture = nextFixture(career);
    assert.ok(fixture);
    assert.equal(fixture.round, round);
    const match = playNextMatch(career);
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
