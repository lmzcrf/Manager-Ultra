const FIRST_NAMES = ["Alex", "Bruno", "Caio", "Davi", "Enzo", "Felipe", "Gabriel", "Hugo", "Ian", "Joao", "Kai", "Lucas", "Mateo", "Nico", "Otavio", "Pedro", "Rafael", "Samuel", "Thiago", "Vinicius"];
const LAST_NAMES = ["Almeida", "Barros", "Costa", "Dias", "Esteves", "Ferreira", "Gomes", "Henrique", "Ibrahim", "Junior", "Lima", "Mendes", "Nunes", "Oliveira", "Pereira", "Queiroz", "Ramos", "Silva", "Teixeira", "Vieira"];
const POSITIONS = ["GK", "RB", "CB", "CB", "LB", "DM", "CM", "CM", "AM", "RW", "ST", "LW", "CB", "CM", "ST", "RB", "LB", "GK"];
let created = 0;

function seeded(seed, index) {
  const value = Math.sin((seed + 1) * 127.1 + (index + 1) * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

export function playerOverall(player) {
  if (player.position === "GK") {
    const goalkeeper = ["goalkeeping", "reflexes", "positioning", "handling", "passing"];
    const weights = [0.34, 0.24, 0.2, 0.14, 0.08];
    return Math.round(goalkeeper.reduce((total, key, index) => total + (player[key] || 0) * weights[index], 0));
  }
  const keys = ["pace", "shooting", "passing", "dribbling", "defending", "physical"];
  const weights = player.position === "ST"
    ? [0.2, 0.28, 0.12, 0.18, 0.02, 0.12]
    : ["CB", "LB", "RB", "DM"].includes(player.position)
      ? [0.12, 0.05, 0.14, 0.08, 0.34, 0.19]
      : [0.16, 0.13, 0.24, 0.2, 0.09, 0.1];
  const sum = keys.reduce((total, key, index) => total + (player[key] || 0) * weights[index], 0);
  return Math.round(sum / weights.reduce((a, b) => a + b, 0));
}

export function createPlayer(clubId, index, level = 62, youth = false) {
  const seed = clubId.charCodeAt(0) + clubId.length * 37 + index * 13 + created++;
  const position = POSITIONS[index % POSITIONS.length];
  const age = youth ? 16 + Math.floor(seeded(seed, 1) * 3) : 18 + Math.floor(seeded(seed, 1) * 16);
  const base = Math.max(38, Math.min(87, level + (seeded(seed, 2) - 0.5) * 24));
  const player = {
    id: `${clubId}-p${index}-${created}`,
    name: `${FIRST_NAMES[Math.floor(seeded(seed, 3) * FIRST_NAMES.length)]} ${LAST_NAMES[Math.floor(seeded(seed, 4) * LAST_NAMES.length)]}`,
    age,
    nationality: ["BRA", "ARG", "POR", "FRA", "ESP", "URU", "ENG"][Math.floor(seeded(seed, 5) * 7)],
    position,
    preferredFoot: seeded(seed, 6) > 0.72 ? "E" : "D",
    pace: Math.round(base + (seeded(seed, 7) - 0.5) * 18),
    shooting: Math.round(base + (seeded(seed, 8) - 0.5) * 18),
    passing: Math.round(base + (seeded(seed, 9) - 0.5) * 18),
    dribbling: Math.round(base + (seeded(seed, 10) - 0.5) * 18),
    defending: Math.round(base + (seeded(seed, 11) - 0.5) * 18),
    physical: Math.round(base + (seeded(seed, 12) - 0.5) * 18),
    goalkeeping: position === "GK" ? Math.round(base + (seeded(seed, 16) - 0.5) * 16) : 25,
    reflexes: position === "GK" ? Math.round(base + (seeded(seed, 17) - 0.5) * 18) : 25,
    positioning: position === "GK" ? Math.round(base + (seeded(seed, 18) - 0.5) * 16) : 25,
    handling: position === "GK" ? Math.round(base + (seeded(seed, 19) - 0.5) * 18) : 25,
    potential: Math.min(96, Math.round(base + (youth ? 15 : 5 + seeded(seed, 13) * 14))),
    morale: 65,
    confidence: 60,
    fitness: 92,
    fatigue: 8,
    value: Math.round((Math.max(1, base - 34) ** 2) * (age < 22 ? 0.11 : 0.075) * 100000),
    wage: Math.round((base ** 2) * 6),
    contractYears: 2 + Math.floor(seeded(seed, 14) * 4),
    personality: ["Profissional", "Ambicioso", "Leal", "Temperamental"][Math.floor(seeded(seed, 15) * 4)],
    traits: [position === "ST" ? "Atacante móvel" : position === "GK" ? "Goleiro ágil" : "Trabalhador"],
    stats: { apps: 0, goals: 0, assists: 0, cleanSheets: 0, saves: 0, shots: 0, shotsOnTarget: 0, minutes: 0, yellowCards: 0, redCards: 0, tackles: 0, rating: 6.5 }
  };
  player.overall = playerOverall(player);
  return player;
}

export function developSquad(club) {
  const players = club.players || [];
  for (const player of players) {
    const growth = player.age < 23 && player.overall < player.potential ? 1 : player.age > 31 ? -1 : 0;
    if (growth) {
      const skills = ["pace", "shooting", "passing", "dribbling", "defending", "physical"];
      if (player.position === "GK") skills.push("goalkeeping", "reflexes", "positioning", "handling");
      for (const key of skills) {
        if (growth > 0 && player[key] < player.potential) player[key] += 1;
        if (growth < 0 && player[key] > 35) player[key] -= 1;
      }
      player.overall = playerOverall(player);
    }
    player.age += 1;
    player.contractYears = Math.max(0, player.contractYears - 1);
    player.fitness = 90;
    player.fatigue = 10;
  }
  const youth = createPlayer(club.id, players.length + 100, Math.max(42, club.rating - 15), true);
  club.players.push(youth);
  return youth;
}
