export const FORMATIONS = {
  "4-3-3": ["GK", "RB", "CB", "CB", "LB", "CM", "DM", "CM", "RW", "ST", "LW"],
  "4-4-2": ["GK", "RB", "CB", "CB", "LB", "RM", "CM", "CM", "LM", "ST", "ST"],
  "4-2-3-1": ["GK", "RB", "CB", "CB", "LB", "DM", "DM", "RW", "AM", "LW", "ST"],
  "3-5-2": ["GK", "CB", "CB", "CB", "RM", "CM", "DM", "CM", "LM", "ST", "ST"],
  "4-1-4-1": ["GK", "RB", "CB", "CB", "LB", "DM", "RM", "CM", "CM", "LM", "ST"]
};

export function defaultTactics() {
  return { formation: "4-3-3", mentality: "Equilibrado", pressure: 55, line: "Média", style: "Posse de bola", marking: "Zonal", lineup: [], bench: [] };
}

export function setLineup(tactics, players) {
  const formation = FORMATIONS[tactics.formation] || FORMATIONS["4-3-3"];
  const sorted = [...players].sort((a, b) => b.overall - a.overall);
  const selected = [];
  for (const position of formation) {
    const best = sorted.filter(player => !selected.includes(player)).sort((a, b) => positionScore(b, position) - positionScore(a, position))[0];
    if (best) selected.push(best);
  }
  tactics.lineup = selected.map(player => player.id);
  tactics.bench = sorted.filter(player => !selected.includes(player)).slice(0, 7).map(player => player.id);
  return tactics;
}

function positionScore(player, position) {
  let score = player.overall;
  if (player.position === position) score += 12;
  if (position === "GK" && player.position !== "GK") score -= 45;
  if (position !== "GK" && player.position === "GK") score -= 45;
  if (["CB", "LB", "RB", "DM"].includes(position) && ["CB", "LB", "RB", "DM"].includes(player.position)) score += 4;
  if (["ST", "LW", "RW"].includes(position) && ["ST", "LW", "RW"].includes(player.position)) score += 4;
  return score;
}

export function tacticalStrength(club, tactics) {
  const starters = (tactics.lineup || []).map(id => club.players.find(player => player.id === id)).filter(Boolean);
  const average = starters.reduce((sum, player) => sum + player.overall * (player.fitness / 100) * (0.85 + player.morale / 400), 0) / Math.max(1, starters.length);
  const styleBonus = tactics.style === "Contra-ataque" ? 1.2 : tactics.style === "Posse de bola" ? 1.5 : 0;
  const mentalityBonus = tactics.mentality === "Ofensivo" ? 1.5 : tactics.mentality === "Defensivo" ? -0.5 : 0;
  return average + styleBonus + mentalityBonus + (tactics.pressure - 50) * 0.035;
}
