import { bookTransaction } from "./finance.js";

export function transferMarket(career) {
  return career.clubs.flatMap(club => club.players
    .filter(player => club.id !== career.clubId && !player.loan)
    .map(player => ({ ...player, clubId: club.id, clubName: club.name })))
    .sort((a, b) => a.value - b.value);
}

export function signPlayer(career, playerId) {
  if (!transferWindowOpen(career)) return { ok: false, reason: "A janela de transferências está fechada. Reabra na rodada 10." };
  const buyer = career.clubs.find(club => club.id === career.clubId);
  const seller = career.clubs.find(club => club.players.some(player => player.id === playerId));
  if (!seller || !buyer || seller.id === buyer.id) return { ok: false, reason: "Jogador indisponivel." };
  const player = seller.players.find(item => item.id === playerId);
  const fee = Math.round(player.value * (1.05 + (career.difficulty === "Lendária" ? 0.12 : 0)));
  if (buyer.players.length >= 35) return { ok: false, reason: "Elenco cheio: venda um jogador antes de contratar." };
  if (buyer.cash < fee) return { ok: false, reason: "Saldo insuficiente para pagar a transferencia." };
  if (buyer.weeklyWages + player.wage > buyer.cash * 0.22) return { ok: false, reason: "A folha salarial ficaria acima do limite recomendado." };
  if (!bookTransaction(buyer, -fee, `Contratacao: ${player.name}`, career)) return { ok: false, reason: "Nao foi possivel concluir o pagamento." };
  bookTransaction(seller, fee, `Venda: ${player.name}`, career);
  seller.players = seller.players.filter(item => item.id !== playerId);
  seller.weeklyWages = Math.max(0, seller.weeklyWages - player.wage);
  buyer.players.push(player);
  buyer.weeklyWages += player.wage;
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Novo reforco", text: `${player.name} chega ao ${buyer.name} por ${fee.toLocaleString("pt-BR")} R$.` });
  return { ok: true, player, fee };
}

export function sellPlayer(career, playerId) {
  const club = career.clubs.find(item => item.id === career.clubId);
  if (!club || club.players.length <= 16) return { ok: false, reason: "Mantenha pelo menos 16 jogadores no elenco." };
  const player = club.players.find(item => item.id === playerId);
  if (!player) return { ok: false, reason: "Jogador nao encontrado." };
  if (player.loan) return { ok: false, reason: "Um jogador emprestado não pode ser revendido." };
  const fee = Math.round(player.value * 0.82);
  const buyers = career.clubs
    .filter(candidate => candidate.id !== club.id && candidate.players.length < 35 && candidate.cash >= fee
      && candidate.weeklyWages + player.wage <= candidate.cash * 0.22)
    .map(candidate => ({
      club: candidate,
      need: candidate.players.filter(item => item.position === player.position).sort((a, b) => a.overall - b.overall)[0]?.overall ?? 0
    }))
    .sort((a, b) => a.need - b.need || b.club.cash - a.club.cash);
  const buyer = buyers[0]?.club;
  if (!buyer) return { ok: false, reason: "Nenhum clube pode pagar o valor e o salário deste jogador agora." };
  if (!bookTransaction(buyer, -fee, `Contratacao: ${player.name}`, career)) return { ok: false, reason: "O clube interessado não conseguiu concluir o pagamento." };
  if (!bookTransaction(club, fee, `Venda: ${player.name}`, career)) return { ok: false, reason: "Falha ao registrar a venda." };
  club.players = club.players.filter(item => item.id !== playerId);
  club.weeklyWages = Math.max(0, club.weeklyWages - player.wage);
  buyer.players.push(player);
  buyer.weeklyWages += player.wage;
  career.tactics.lineup = career.tactics.lineup.filter(id => id !== playerId);
  career.tactics.bench = career.tactics.bench.filter(id => id !== playerId);
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Venda concluida", text: `${player.name} foi para ${buyer.name} por ${fee.toLocaleString("pt-BR")} R$.` });
  return { ok: true, player, fee, buyer };
}

export function loanPlayer(career, playerId) {
  if (!transferWindowOpen(career)) return { ok: false, reason: "A janela de transferências está fechada. Reabra na rodada 10." };
  const buyer = career.clubs.find(club => club.id === career.clubId);
  const seller = career.clubs.find(club => club.players.some(player => player.id === playerId));
  const player = seller?.players.find(item => item.id === playerId);
  if (!buyer || !seller || !player || seller.id === buyer.id) return { ok: false, reason: "Jogador indisponivel." };
  if (buyer.players.length >= 35) return { ok: false, reason: "Elenco cheio." };
  const fee = Math.round(player.value * 0.06);
  if (buyer.cash < fee) return { ok: false, reason: "Saldo insuficiente para a taxa de emprestimo." };
  bookTransaction(buyer, -fee, `Emprestimo: ${player.name}`, career);
  bookTransaction(seller, fee, `Emprestimo: ${player.name}`, career);
  seller.players = seller.players.filter(item => item.id !== playerId);
  seller.weeklyWages = Math.max(0, seller.weeklyWages - Math.round(player.wage * 0.5));
  player.loan = { from: seller.id, untilSeason: career.season, originalWage: player.wage };
  player.wage = Math.round(player.wage * 0.5);
  buyer.players.push(player);
  buyer.weeklyWages += player.wage;
  career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Emprestimo fechado", text: `${player.name} chega por emprestimo ate o fim da temporada.` });
  return { ok: true, player, fee };
}

export function transferWindowOpen(career) {
  return career.week <= 4 || (career.week >= 10 && career.week <= 13);
}
