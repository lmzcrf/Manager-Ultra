import { clubById } from "./clubs.js";

export function createLeagueSchedule(clubs, season) {
  const ids = clubs.map(club => club.id);
  const rotation = [...ids];
  if (rotation.length % 2) rotation.push(null);
  const half = rotation.length / 2;
  const rounds = rotation.length - 1;
  const fixtures = [];
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < half; i++) {
      const first = rotation[i];
      const second = rotation[rotation.length - 1 - i];
      if (first && second) {
        const homeId = (round + i) % 2 === 0 ? first : second;
        const awayId = homeId === first ? second : first;
        fixtures.push({ id: `s${season}-r${round + 1}-${i}`, round: round + 1, homeId, awayId, played: false, homeScore: null, awayScore: null });
        fixtures.push({ id: `s${season}-r${round + rounds + 1}-${i}`, round: round + rounds + 1, homeId: awayId, awayId: homeId, played: false, homeScore: null, awayScore: null });
      }
    }
    rotation.splice(1, 0, rotation.pop());
  }
  return fixtures.sort((a, b) => a.round - b.round);
}

export function nextFixture(career) {
  return career.fixtures.find(fixture => !fixture.played && (fixture.homeId === career.clubId || fixture.awayId === career.clubId)) || null;
}

export function standings(career) {
  const rows = new Map(career.clubs.map(club => [club.id, { clubId: club.id, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 }]));
  for (const fixture of career.fixtures) {
    if (!fixture.played) continue;
    const home = rows.get(fixture.homeId);
    const away = rows.get(fixture.awayId);
    if (!home || !away) continue;
    home.played++; away.played++;
    home.gf += fixture.homeScore; home.ga += fixture.awayScore;
    away.gf += fixture.awayScore; away.ga += fixture.homeScore;
    if (fixture.homeScore > fixture.awayScore) { home.wins++; home.points += 3; away.losses++; }
    else if (fixture.homeScore < fixture.awayScore) { away.wins++; away.points += 3; home.losses++; }
    else { home.draws++; away.draws++; home.points++; away.points++; }
  }
  return [...rows.values()].sort((a, b) => b.points - a.points || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf)
    .map((row, index) => ({ ...row, position: index + 1, gd: row.gf - row.ga, club: clubById(career, row.clubId) }));
}

export function seasonComplete(career) {
  return career.fixtures.every(fixture => fixture.played);
}

export function upcomingFixtures(career, count = 5) {
  return career.fixtures.filter(fixture => !fixture.played).slice(0, count);
}
