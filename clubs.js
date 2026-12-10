import { createPlayer } from "./players.js";

export const CLUB_BLUEPRINTS = [
  { id: "aurora", name: "Aurora FC", city: "Porto Alegre", color: "#59e1be", rating: 78, budget: 24000000 },
  { id: "capital", name: "Capital United", city: "Sao Paulo", color: "#6e91ff", rating: 75, budget: 18500000 },
  { id: "atlantic", name: "Atletico Atlantico", city: "Rio de Janeiro", color: "#ff6d73", rating: 73, budget: 15000000 },
  { id: "serra", name: "Serra Azul", city: "Belo Horizonte", color: "#a988ff", rating: 71, budget: 12500000 },
  { id: "realnorte", name: "Real do Norte", city: "Recife", color: "#ffd166", rating: 69, budget: 10000000 },
  { id: "vitoria", name: "Vitoria do Vale", city: "Curitiba", color: "#54a9ff", rating: 67, budget: 8500000 },
  { id: "portuario", name: "Portuario", city: "Santos", color: "#45c98b", rating: 65, budget: 7000000 },
  { id: "estrela", name: "Estrela Rubra", city: "Salvador", color: "#ff855b", rating: 63, budget: 5500000 },
  { id: "montanha", name: "Montanha FC", city: "Goiania", color: "#d8dfe8", rating: 61, budget: 4500000 },
  { id: "litoral", name: "Litoral Esporte", city: "Florianopolis", color: "#54d9d0", rating: 59, budget: 3500000 }
];

export function createLeague(customClub = null) {
  return CLUB_BLUEPRINTS.map((blueprint, clubIndex) => {
    const custom = customClub?.sourceId === blueprint.id;
    const club = {
      ...blueprint,
      ...(custom ? { name: customClub.name, color: customClub.color, city: customClub.city || blueprint.city, rating: blueprint.rating } : {}),
      id: blueprint.id,
      players: [],
      stadium: custom && customClub.stadium ? customClub.stadium : `${blueprint.city} Arena`,
      capacity: 18000 + clubIndex * 3200,
      cash: blueprint.budget,
      weeklyWages: 0,
      reputation: blueprint.rating,
      manager: "Comissao tecnica",
      facilities: { training: 2, medical: 2, academy: 2 }
    };
    club.players = Array.from({ length: 22 }, (_, index) => createPlayer(club.id, index, blueprint.rating));
    club.weeklyWages = club.players.reduce((sum, player) => sum + player.wage, 0);
    if (custom) club.crest = customClub.crest || "⚽";
    return club;
  });
}

export function clubById(career, id) {
  return career.clubs.find(club => club.id === id);
}

export function squadAverage(club) {
  return Math.round(club.players.reduce((sum, player) => sum + player.overall, 0) / Math.max(1, club.players.length));
}
