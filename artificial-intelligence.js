import { clubById, squadAverage } from "./clubs.js";
import { bookTransaction } from "./finance.js";

export function runClubAI(career, humanClubId) {
  const notes = [];
  for (const club of career.clubs) {
    if (club.id === humanClubId) continue;
    const freeCash = club.cash - club.weeklyWages * 8;
    const weakest = [...club.players].sort((a, b) => a.overall - b.overall)[0];
    if (freeCash > 300000 && weakest && weakest.overall < club.rating - 8 && Math.random() < 0.12) {
      const replacement = career.clubs
        .filter(candidate => candidate.id !== club.id && candidate.id !== humanClubId)
        .flatMap(candidate => candidate.players.map(player => ({ player, owner: candidate })))
        .filter(entry => entry.owner.players.length > 16 && !entry.player.loan && entry.player.position === weakest.position && entry.player.overall > weakest.overall + 4 && entry.player.value < freeCash * 0.35)
        .sort((a, b) => a.player.value - b.player.value)[0];
      if (replacement && bookTransaction(club, -replacement.player.value, `Contratacao de ${replacement.player.name}`, career)) {
        replacement.owner.players = replacement.owner.players.filter(player => player.id !== replacement.player.id);
        club.players = club.players.filter(player => player.id !== weakest.id);
        club.players.push(replacement.player);
        club.weeklyWages += replacement.player.wage - weakest.wage;
        replacement.owner.weeklyWages = Math.max(0, replacement.owner.weeklyWages - replacement.player.wage);
        notes.push(`${club.name} contratou ${replacement.player.name}.`);
      }
    }
    const average = squadAverage(club);
    club.rating = Math.round((club.rating * 3 + average) / 4);
  }
  if (notes.length) {
    career.news.unshift({ id: crypto.randomUUID(), week: career.week, title: "Movimentacoes no mercado", text: notes[0] });
  }
  return notes;
}

export function evaluateBoard(career, club) {
  const position = career.table.findIndex(row => row.clubId === club.id) + 1;
  if (position > 0 && position <= 3) club.boardConfidence = Math.min(100, (club.boardConfidence || 65) + 4);
  else if (position > career.clubs.length - 3) club.boardConfidence = Math.max(0, (club.boardConfidence || 65) - 5);
  else club.boardConfidence = Math.min(100, (club.boardConfidence || 65) + 1);
  return club.boardConfidence;
}

export function clubForCareer(career, id) {
  return clubById(career, id);
}
