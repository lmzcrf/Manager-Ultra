export function formatMoney(value) {
  const absolute = Math.abs(value);
  if (absolute >= 1000000) return `R$ ${(value / 1000000).toFixed(1)} mi`;
  if (absolute >= 1000) return `R$ ${(value / 1000).toFixed(0)} mil`;
  return `R$ ${Math.round(value)}`;
}

export function bookTransaction(club, amount, description, career) {
  if (!Number.isFinite(amount) || club.cash + amount < 0) return false;
  club.cash += amount;
  if (club.id === career.clubId) {
    career.ledger.unshift({ id: crypto.randomUUID(), week: career.week, amount, description, balance: club.cash });
    career.ledger = career.ledger.slice(0, 60);
  }
  return true;
}

export function matchIncome(club, home, career) {
  if (!home) return 0;
  const ticketIncome = Math.round(club.capacity * (0.46 + club.reputation / 250) * 22);
  bookTransaction(club, ticketIncome, "Bilheteria da partida", career);
  return ticketIncome;
}

export function weeklyCosts(club, career) {
  const cost = Math.round(club.weeklyWages);
  bookTransaction(club, -cost, "Folha salarial", career);
  return cost;
}

export function financeSummary(club) {
  return {
    squadValue: club.players.reduce((sum, player) => sum + player.value, 0),
    weeklyWages: club.weeklyWages,
    wageRatio: club.cash > 0 ? Math.round((club.weeklyWages * 4 / club.cash) * 100) : 100
  };
}
