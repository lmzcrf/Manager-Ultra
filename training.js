const TRAINING = {
  Ataque: ["shooting", "dribbling", "pace"],
  Defesa: ["defending", "physical"],
  Tecnico: ["passing", "dribbling"],
  Fisico: ["pace", "physical"]
};

export function trainSquad(club, focus, career) {
  const attributes = TRAINING[focus] || TRAINING.Tecnico;
  const eligible = club.players.filter(player => player.age < 34);
  let improved = 0;
  for (const player of eligible) {
    player.fitness = Math.max(48, player.fitness - (focus === "Fisico" ? 8 : 4));
    player.fatigue = Math.min(100, player.fatigue + 5);
    if (player.age < 28 && Math.random() < 0.38) {
      const key = attributes[Math.floor(Math.random() * attributes.length)];
      if (player[key] < player.potential) {
        player[key] += 1;
        player.overall = Math.round((player.overall * 5 + player[key]) / 6);
        improved++;
      }
    }
  }
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: `Treino ${focus.toLowerCase()}`, text: `${improved} jogador(es) evoluíram nesta sessão.` });
  return { improved, trained: eligible.length };
}

export function recoverSquad(club) {
  for (const player of club.players) {
    player.fitness = Math.min(100, player.fitness + 12);
    player.fatigue = Math.max(0, player.fatigue - 10);
  }
}
