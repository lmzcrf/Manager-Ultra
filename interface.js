import { clubById, squadAverage } from "./clubs.js";
import { standings, nextFixture, upcomingFixtures } from "./competitions.js";
import { formatMoney, financeSummary } from "./finance.js";
import { FORMATIONS } from "./tactics.js";
import { transferMarket, transferWindowOpen } from "./transfers.js";

const $ = (selector, root = document) => root.querySelector(selector);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const NAV_ITEMS = [
  ["home", "⌂", "Início"], ["squad", "♙", "Elenco"], ["tactics", "⌘", "Táticas"],
  ["matches", "◉", "Partidas"], ["club", "▦", "Clube"]
];
const EXTRA_ITEMS = [
  ["transfers", "Mercado"], ["competition", "Competições"], ["finance", "Finanças"],
  ["training", "Treinamento"], ["academy", "Base"], ["press", "Imprensa"], ["news", "Notícias"], ["history", "Histórico"]
];
const POSITION_NAMES = { GK: "GOL", CB: "ZAG", RB: "LD", LB: "LE", DM: "VOL", CM: "MC", AM: "MEI", RW: "PD", LW: "PE", ST: "ATA", RM: "MD", LM: "ME" };
const CREST_EMOJI = ["⚽", "🛡️", "🔷", "⭐", "🦅", "🐺", "🔥", "🌊", "⚡", "🏆"];

function crest(club, size = "") {
  const index = Math.max(0, club.id.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % CREST_EMOJI.length;
  return `<span class="club-crest ${size}" style="--crest:${escapeHTML(club.color)}">${escapeHTML(club.crest || CREST_EMOJI[index])}</span>`;
}

function pressPage(career) {
  const interview = career.pendingInterview;
  if (!interview) {
    return `${heading("Relações com a imprensa", "Sala de imprensa", "Responda às coletivas e acompanhe como suas palavras impactam o elenco e a diretoria.")}${panel("Sem entrevistas pendentes", `<div class="empty"><div class="empty-icon">🎙️</div><h3>Microfones desligados</h3><p class="subtle">Após a próxima partida, a imprensa fará perguntas sobre o resultado.</p></div>`)}`;
  }
  const club = clubById(career, career.clubId);
  return `${heading("Entrevista pós-jogo", "Sala de imprensa", `Rodada ${interview.week} · ${escapeHTML(club.name)}`)}
    <div class="grid grid-2">${panel("Pergunta dos jornalistas", `<div class="eyebrow">${interview.outcome === "win" ? "APÓS UMA VITÓRIA" : interview.outcome === "loss" ? "APÓS UMA DERROTA" : "APÓS UM EMPATE"}</div><h2 style="margin-top:10px;line-height:1.45">${escapeHTML(interview.question)}</h2><p class="subtle">Sua resposta afetará a moral de todo o elenco e a confiança da diretoria. Você precisa responder antes de avançar a rodada.</p>${interview.options.map(option => `<button class="button secondary full interview-choice" data-action="answer-interview" data-id="${escapeHTML(option.id)}"><span>${escapeHTML(option.label)}</span><small>Elenco ${option.squad >= 0 ? "+" : ""}${option.squad} · Diretoria ${option.board >= 0 ? "+" : ""}${option.board}</small></button>`).join("")}`)}
      ${panel("Clima do clube", `<div class="ledger-row"><span>Moral média do elenco</span><strong>${Math.round(club.players.reduce((sum, player) => sum + player.morale, 0) / club.players.length)}%</strong></div><div class="ledger-row"><span>Confiança da diretoria</span><strong>${club.boardConfidence || 65}%</strong></div><div class="ledger-row"><span>Condição do plantel</span><strong>${Math.round(club.players.reduce((sum, player) => sum + player.fitness, 0) / club.players.length)}%</strong></div>`)}</div>`;
}

function heading(kicker, title, description = "") {
  return `<div class="page-heading"><div><div class="eyebrow">${escapeHTML(kicker)}</div><h1>${escapeHTML(title)}</h1>${description ? `<p class="subtle" style="margin:7px 0 0">${escapeHTML(description)}</p>` : ""}</div></div>`;
}

function panel(title, body, extra = "") {
  return `<section class="panel ${extra}"><div class="panel-header"><h2>${title}</h2></div>${body}</section>`;
}

function selectField(label, name, options, selected, wide = false) {
  return `<div class="field-control ${wide ? "full-width" : ""}"><label for="${escapeHTML(name)}">${escapeHTML(label)}</label><select id="${escapeHTML(name)}" name="${escapeHTML(name)}">${options.map(option => {
    const value = typeof option === "string" ? option : option.value;
    const text = typeof option === "string" ? option : option.label;
    return `<option value="${escapeHTML(value)}" ${value === selected ? "selected" : ""}>${escapeHTML(text)}</option>`;
  }).join("")}</select></div>`;
}

function careerCreation(saves) {
  const clubs = [
    ["aurora", "Aurora FC · Porto Alegre"], ["capital", "Capital United · São Paulo"],
    ["atlantic", "Atlético Atlântico · Rio de Janeiro"], ["serra", "Serra Azul · Belo Horizonte"],
    ["realnorte", "Real do Norte · Recife"], ["vitoria", "Vitória do Vale · Curitiba"],
    ["portuario", "Portuário · Santos"], ["estrela", "Estrela Rubra · Salvador"],
    ["montanha", "Montanha FC · Goiânia"], ["litoral", "Litoral Esporte · Florianópolis"]
  ].map(([value, label]) => ({ value, label }));
  const form = `<form id="career-form">
    <div class="form-grid">
      ${selectField("País", "country", ["Brasil", "Portugal", "Argentina"], "Brasil")}
      ${selectField("Liga", "league", ["Liga Nacional", "Primeira Divisão", "Liga de Desenvolvimento"], "Liga Nacional")}
      ${selectField("Clube", "clubId", clubs, "aurora", true)}
      <div class="field-control"><label for="club-name">Nome do clube (opcional)</label><input id="club-name" name="clubName" maxlength="28" placeholder="Use o nome oficial do clube"></div>
      <div class="field-control"><label for="stadium">Estádio (opcional)</label><input id="stadium" name="stadium" maxlength="32" placeholder="Estádio municipal"></div>
      <div class="field-control"><label for="crest">Escudo</label><input id="crest" name="crest" maxlength="4" value="⚽" aria-label="Emoji do escudo"></div>
      ${selectField("Cargo", "role", ["Treinador", "Gerente", "Diretor de futebol", "Presidente"], "Treinador")}
      ${selectField("Dificuldade", "difficulty", ["Normal", "Difícil", "Lendária"], "Normal")}
      <div class="field-control full-width"><label for="career-name">Nome da carreira</label><input id="career-name" name="careerName" maxlength="40" placeholder="Minha carreira" required></div>
      <div class="field-control full-width"><label for="club-color">Cor do uniforme</label><input id="club-color" name="color" type="color" value="#59e1be"></div>
    </div>
    <div class="hint" style="margin:14px 0">Cada carreira cria um universo independente com clubes, elenco, calendário e finanças próprios.</div>
    <button class="button full" type="submit">Começar minha carreira <span aria-hidden="true">→</span></button>
  </form>`;
  const saveList = saves.length
    ? `<div class="career-slots">${saves.map(save => `<div class="career-slot"><div><strong>${escapeHTML(save.name)}</strong><small class="player-meta">${escapeHTML(save.clubs?.find(club => club.id === save.clubId)?.name || "Carreira")} · Temporada ${save.season}</small></div><button class="button secondary small" data-action="load-career" data-id="${escapeHTML(save.id)}">Continuar</button></div>`).join("")}</div>`
    : `<div class="empty"><div class="empty-icon">💾</div><h3>Nenhuma carreira salva</h3><p class="subtle">Crie sua primeira carreira. O progresso será salvo automaticamente.</p></div>`;
  return `<div class="welcome-layout"><div>${heading("A sua próxima história começa aqui", "Construa um legado", "Escolha seu clube, assuma o comando e faça cada decisão contar.")}${panel("Nova carreira", form)}</div><div>${panel("Continuar carreira", saveList)}<div class="footer-note">Football Manager Ultimate · Universo gerado localmente</div></div></div>`;
}

function nav(selected) {
  return NAV_ITEMS.map(([id, icon, label]) => `<button class="nav-item ${selected === id ? "active" : ""}" data-view="${id}" aria-label="${label}"><span class="nav-icon">${icon}</span><span>${label}</span></button>`).join("");
}

function quickNav(selected, career) {
  return `<div class="tabs extra-nav" aria-label="Outras áreas">${EXTRA_ITEMS.map(([id, label]) => {
    const labelText = id === "press" && career.pendingInterview ? "Imprensa · 1" : label;
    return `<button class="tab-button ${selected === id ? "active" : ""}" data-view="${id}">${labelText}</button>`;
  }).join("")}</div>`;
}

function playerRow(player, action = "") {
  const condition = player.fitness >= 75 ? "green" : player.fitness >= 50 ? "gold" : "red";
  return `<div class="player-row show-actions">
    <span class="player-number">${escapeHTML(POSITION_NAMES[player.position] || player.position)}</span>
    <span><span class="player-name">${escapeHTML(player.name)}</span><small class="player-meta">${player.age} anos · ${escapeHTML(player.nationality)} · ${escapeHTML(player.personality)} · ${player.stats.apps} jogos / ${player.stats.goals} gols</small></span>
    <span class="rating">${player.overall}</span><span class="pill ${condition} player-fitness">${player.fitness}%</span>
    ${player.value != null ? `<span class="player-value subtle">${formatMoney(player.value)}</span>` : ""}
    ${action ? `<span class="player-action">${action}</span>` : ""}
  </div>`;
}

function standingsTable(career, limit = 10) {
  const rows = standings(career).slice(0, limit);
  return `<div class="table-wrap"><table><thead><tr><th>#</th><th>Clube</th><th>J</th><th>V</th><th>E</th><th>D</th><th>SG</th><th>Pts</th></tr></thead><tbody>${rows.map(row =>
    `<tr><td class="position ${row.clubId === career.clubId ? "user" : ""}">${row.position}</td><td><span class="table-club">${crest(row.club)}${escapeHTML(row.club.name)}</span></td><td>${row.played}</td><td>${row.wins}</td><td>${row.draws}</td><td>${row.losses}</td><td>${row.gd > 0 ? "+" : ""}${row.gd}</td><td><strong>${row.points}</strong></td></tr>`
  ).join("")}</tbody></table></div>`;
}

function fixtureLine(career, fixture, next = false) {
  const home = clubById(career, fixture.homeId);
  const away = clubById(career, fixture.awayId);
  if (!home || !away) return "";
  const score = fixture.played ? `${fixture.homeScore} – ${fixture.awayScore}` : `RODADA ${fixture.round}`;
  return `<div class="fixture-card" style="padding:12px 0;border-top:1px solid #ffffff0a">
    <div class="fixture-team">${crest(home)}<span>${escapeHTML(home.name)}</span></div>
    <span class="fixture-score ${next ? "positive" : ""}">${score}</span>
    <div class="fixture-team away"><span>${escapeHTML(away.name)}</span>${crest(away)}</div>
  </div>`;
}

function dashboard(career) {
  const club = clubById(career, career.clubId);
  const fixture = nextFixture(career);
  const position = standings(career).find(row => row.clubId === club.id)?.position || "–";
  const average = squadAverage(club);
  const objective = career.boardObjective || { targetPosition: 7, reward: 0, description: "Manter a equipe competitiva" };
  const featured = `<section class="hero-card"><div class="eyebrow">Temporada ${career.season} · Rodada ${Math.min(career.week, 18)} · ${escapeHTML(career.league)}</div>
    <div class="club-line" style="margin-top:12px">${crest(club)}<div><div class="hero-title">${escapeHTML(club.name)}</div><div class="hero-meta">${escapeHTML(club.city)} · ${escapeHTML(club.stadium)}</div></div></div>
    <div class="hero-actions"><button class="button" data-action="${fixture ? "play-match" : "new-season"}">${fixture ? "Jogar próxima partida" : "Temporada concluída"} <span>→</span></button><button class="button secondary" data-view="tactics">Ver tática</button></div>
  </section>`;
  const fixtureCard = fixture
    ? `<div>${fixtureLine(career, fixture, true)}<div class="subtle">A partida será disputada no estádio do ${clubById(career, fixture.homeId).name}.</div><button class="button full" style="margin-top:14px" data-action="play-match" ${career.pendingInterview ? "disabled" : ""}>${career.pendingInterview ? "Responda à entrevista primeiro" : "Preparar para a partida"}</button></div>`
    : `<div class="empty"><div class="empty-icon">🏆</div><h3>Temporada encerrada</h3><p class="subtle">A nova temporada começará automaticamente após o último resultado.</p></div>`;
  const news = career.news.slice(0, 3).map(item => `<div class="news-item"><div class="eyebrow">Rodada ${item.week}</div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.text)}</p></div>`).join("") || `<p class="subtle">Nenhuma notícia por enquanto.</p>`;
  return `${heading("Painel do clube", "Bom dia, comandante", `Seu cargo: ${career.role} · Dificuldade ${career.difficulty}`)}
    ${featured}
    <div class="stat-grid" style="margin:14px 0"><div class="stat-card"><span class="label">Posição</span><strong class="value">#${position}</strong><span class="subtle">na liga</span></div><div class="stat-card"><span class="label">Força do elenco</span><strong class="value">${average}</strong><span class="subtle">overall médio</span></div><div class="stat-card"><span class="label">Saldo</span><strong class="value" style="font-size:18px">${formatMoney(club.cash)}</strong><span class="subtle">disponível</span></div><div class="stat-card"><span class="label">Moral diretoria</span><strong class="value">${club.boardConfidence || 65}%</strong><span class="subtle">confiança</span></div></div>
    <div class="grid dashboard-grid"><div class="grid">${panel("Próximo compromisso", fixtureCard)}${career.pendingInterview ? panel("A imprensa quer falar com você", `<p class="subtle">${escapeHTML(career.pendingInterview.question)}</p><button class="button full" data-view="press">Responder entrevista →</button>`) : ""}${panel("Notícias do clube", news)}</div><div class="grid">${panel("Meta da diretoria", `<div class="eyebrow">OBJETIVO DA TEMPORADA</div><h3 style="margin-top:8px">${escapeHTML(objective.description)}</h3><div class="ledger-row"><span>Premiação por meta</span><strong class="positive">${formatMoney(objective.reward)}</strong></div><div class="ledger-row"><span>Confiança atual</span><strong>${club.boardConfidence || 65}%</strong></div>`)}${panel("Classificação", standingsTable(career, 6))}${panel("Próximos jogos", upcomingFixtures(career, 3).map(item => fixtureLine(career, item)).join("") || `<p class="subtle">Não há jogos futuros.</p>`)}</div></div>`;
}

function squadPage(career) {
  const club = clubById(career, career.clubId);
  const players = [...club.players].sort((a, b) => b.overall - a.overall);
  const list = players.map(player => {
    const actions = [
      player.contractYears <= 2 && !player.loan ? `<button class="button secondary small" data-action="renew-contract" data-id="${escapeHTML(player.id)}">Renovar · ${player.contractYears}a</button>` : "",
      player.morale < 55 ? `<button class="button secondary small" data-action="talk-player" data-id="${escapeHTML(player.id)}">Conversar · ${player.morale}%</button>` : "",
      `<button class="button danger small" data-action="sell-player" data-id="${escapeHTML(player.id)}">Vender</button>`
    ].filter(Boolean).join("");
    return playerRow(player, `<div class="actions-row">${actions}</div>`);
  }).join("");
  return `${heading("Gestão do plantel", "Elenco principal", `${club.players.length} jogadores · folha semanal ${formatMoney(club.weeklyWages)}`)}
    <div class="grid grid-2 mobile-two" style="margin-bottom:14px"><div class="stat-card"><span class="label">Idade média</span><strong class="value">${(club.players.reduce((sum, p) => sum + p.age, 0) / club.players.length).toFixed(1)}</strong><span class="subtle">anos</span></div><div class="stat-card"><span class="label">Valor do elenco</span><strong class="value">${formatMoney(club.players.reduce((sum, p) => sum + p.value, 0))}</strong><span class="subtle">estimativa de mercado</span></div></div>
    ${panel("Jogadores", `<div class="player-row subtle" style="font-size:9px"><span></span><span>JOGADOR</span><span>OVR</span><span>COND.</span><span>VALOR</span><span></span></div>${list}`)}`;
}

function tacticsPage(career) {
  const club = clubById(career, career.clubId);
  const tactics = career.tactics;
  const positions = FORMATIONS[tactics.formation] || FORMATIONS["4-3-3"];
  const lineup = positions.map((position, index) => {
    const player = club.players.find(item => item.id === tactics.lineup[index]) || club.players[0];
    return `<label class="field-slot"><small>${escapeHTML(POSITION_NAMES[position] || position)}</small><select class="lineup-select" data-lineup-index="${index}" aria-label="Jogador para ${escapeHTML(POSITION_NAMES[position] || position)}">
      ${club.players.map(candidate => `<option value="${escapeHTML(candidate.id)}" ${candidate.id === player?.id ? "selected" : ""}>${escapeHTML(candidate.name)} (${candidate.overall})</option>`).join("")}
    </select><b class="rating">${player?.overall || "–"}</b></label>`;
  }).join("");
  const starters = (tactics.lineup || []).map(id => club.players.find(player => player.id === id)).filter(Boolean);
  const bench = (tactics.bench || []).map(id => club.players.find(player => player.id === id)).filter(Boolean);
  return `${heading("Preparação da equipe", "Táticas", "A escalação e o plano de jogo afetam o desempenho nas partidas.")}
    <div class="grid grid-2"><div class="grid">${panel("Plano de jogo", `<div class="form-grid">
      ${selectField("Formação", "formation", Object.keys(FORMATIONS), tactics.formation)}
      ${selectField("Mentalidade", "mentality", ["Defensivo", "Equilibrado", "Ofensivo"], tactics.mentality)}
      ${selectField("Construção", "style", ["Posse de bola", "Contra-ataque", "Jogo direto"], tactics.style)}
      ${selectField("Marcação", "marking", ["Zonal", "Individual"], tactics.marking)}
      ${selectField("Linha defensiva", "line", ["Baixa", "Média", "Alta"], tactics.line)}
      <div class="field-control"><label for="pressure">Pressão: <span id="pressure-value">${tactics.pressure}</span></label><input id="pressure" name="pressure" type="range" min="20" max="90" value="${tactics.pressure}"></div>
    </div><div class="separator"></div><div class="actions-row"><button class="button secondary" data-action="auto-lineup">Escalar melhores jogadores</button><span class="pill green">${starters.length} titulares</span></div>`)}</div>
      <div class="grid">${panel("Onze inicial", `<div class="formation-grid">${lineup}</div><div class="separator"></div><h3>Banco de reservas</h3><div class="actions-row">${bench.map(player => `<span class="pill">${escapeHTML(player.name)} · ${player.overall}</span>`).join("") || `<span class="subtle">Selecione até 7 reservas.</span>`}</div>`)}
      ${panel("Instruções", `<div class="grid grid-2 mobile-two"><div><span class="pill">${escapeHTML(tactics.mentality)}</span><p class="subtle" style="margin:8px 0 0">Mentalidade</p></div><div><span class="pill">${escapeHTML(tactics.style)}</span><p class="subtle" style="margin:8px 0 0">Estilo</p></div></div>`)}</div></div>`;
}

function matchPage(career, speed) {
  const match = career.lastMatch;
  const fixture = nextFixture(career);
  if (!match) {
    return `${heading("Dia de jogo", "Partidas", "Prepare a equipe e acompanhe os melhores momentos no campo 2D.")}<div class="grid grid-2">
      ${panel("Próximo jogo", fixture ? `${fixtureLine(career, fixture, true)}<p class="subtle">Rodada ${fixture.round} · ${clubById(career, fixture.homeId).stadium}</p><button class="button full" data-action="play-match">Simular partida e ver melhores momentos →</button>` : `<div class="empty"><div class="empty-icon">🏆</div><h3>Temporada concluída</h3><p class="subtle">Todas as partidas foram disputadas.</p></div>`)}
      ${panel("Último resultado", `<p class="subtle">Ainda não há partidas disputadas nesta carreira.</p>`)}</div>`;
  }
  const home = clubById(career, match.homeId);
  const away = clubById(career, match.awayId);
  const speedOptions = [["1", "1×"], ["2", "2×"], ["4", "4×"]];
  const commentary = (match.events || []).filter(event => ["goal", "save", "shot", "yellow", "red", "corner", "offside", "substitution", "foul", "tackle"].includes(event.type)).map(event => `<div class="commentary-item ${event.type === "goal" ? "goal" : event.type === "yellow" || event.type === "red" ? "card" : ""}" data-comment-event="${event.minute}"><span class="commentary-minute">${event.minute}'</span><p style="margin:0">${escapeHTML(event.description)}</p></div>`).join("");
  const homeStats = match.stats?.home;
  const awayStats = match.stats?.away;
  const gameStats = homeStats && awayStats ? [
    ["Posse", `${homeStats.possession}%`, `${awayStats.possession}%`],
    ["Finalizações", homeStats.shots, awayStats.shots],
    ["No alvo", homeStats.shotsOnTarget, awayStats.shotsOnTarget],
    ["Gols esperados (xG)", homeStats.xG.toFixed(2), awayStats.xG.toFixed(2)],
    ["Escanteios", homeStats.corners, awayStats.corners],
    ["Faltas", homeStats.fouls, awayStats.fouls],
    ["Cartões", `${homeStats.yellowCards} 🟨 ${homeStats.redCards} 🟥`, `${awayStats.yellowCards} 🟨 ${awayStats.redCards} 🟥`]
  ].map(([label, homeValue, awayValue]) => `<div class="match-stat"><span>${escapeHTML(label)}</span><strong>${homeValue}</strong><strong>${awayValue}</strong></div>`).join("") : `<p class="subtle">Estatísticas detalhadas não estão disponíveis para este resultado salvo.</p>`;
  const future = fixture ? `${fixtureLine(career, fixture, true)}<button class="button full" data-action="play-match" style="margin-top:10px" ${career.pendingInterview ? "disabled" : ""}>${career.pendingInterview ? "Responda à coletiva antes de avançar" : "Próxima partida →"}</button>` : `<p class="subtle">Temporada concluída.</p>`;
  return `${heading("Melhores momentos", "Centro de partidas", `Rodada ${match.week} · ${career.league}`)}
    <div class="grid grid-2"><div class="grid">${panel("Placar final", `<div class="fixture-card" style="padding:10px 0 20px"><div class="fixture-team">${crest(home)}<span>${escapeHTML(home.name)}</span></div><strong class="fixture-score" style="font-size:25px">${match.homeScore} – ${match.awayScore}</strong><div class="fixture-team away"><span>${escapeHTML(away.name)}</span>${crest(away)}</div></div>
      <canvas id="match-canvas" class="field" width="720" height="400" aria-label="Animação de melhores momentos da partida"></canvas>
      <div class="actions-row">${speedOptions.map(([value, label]) => `<button class="tab-button ${String(speed) === value ? "active" : ""}" data-action="speed" data-value="${value}">${label}</button>`).join("")}<button class="tab-button" data-action="replay">↻ Rever</button></div>
      <div class="commentary" id="commentary">${commentary || `<p class="subtle">Partida sem eventos destacados.</p>`}</div>`)}
      <div class="grid">${panel("Estatísticas", `<div class="match-stat match-stat-heading"><span></span><strong>${escapeHTML(home.name)}</strong><strong>${escapeHTML(away.name)}</strong></div>${gameStats}`)}${career.pendingInterview ? panel("A coletiva pós-jogo", `<p class="subtle">${escapeHTML(career.pendingInterview.question)}</p><button class="button full" data-view="press">Responder à imprensa →</button>`) : ""}${panel("Próximo compromisso", future)}${panel("Força da equipe", `<div class="ledger-row"><span>${escapeHTML(home.name)}</span><strong>${Math.round(match.homeStrength || 0)} OVR</strong></div><div class="ledger-row"><span>${escapeHTML(away.name)}</span><strong>${Math.round(match.awayStrength || 0)} OVR</strong></div><p class="subtle" style="margin:12px 0 0">Fadiga, moral, finalização, goleiro, tática e mando influenciam as chances. Surpresas também acontecem.</p>`)}</div></div>`;
}

function marketPage(career) {
  const club = clubById(career, career.clubId);
  const list = transferMarket(career).slice(0, 40);
  const windowOpen = transferWindowOpen(career);
  return `${heading("Recrutamento", "Mercado de transferências", `Saldo ${formatMoney(club.cash)} · ${list.length} jogadores disponíveis`)}
    <div class="hint" style="margin-bottom:14px">Janela ${windowOpen ? "aberta" : "fechada"} · abre nas rodadas 1–4 e 10–13. As contratações atualizam caixa, clube de origem e folha salarial. Máximo de 35 jogadores.</div>
    ${panel("Oportunidades", list.map(player => playerRow(player, `<div class="actions-row"><button class="button small" data-action="sign-player" data-id="${escapeHTML(player.id)}" ${windowOpen ? "" : "disabled"}>Comprar</button><button class="button secondary small" data-action="loan-player" data-id="${escapeHTML(player.id)}" ${windowOpen ? "" : "disabled"}>Empréstimo</button></div>`)).join("") || `<div class="empty"><div class="empty-icon">🔎</div><h3>Mercado sem opções</h3><p class="subtle">Os clubes não têm jogadores disponíveis.</p></div>`)}`;
}

function competitionPage(career) {
  const fixtures = career.fixtures.filter(fixture => fixture.round === career.week || fixture.round === career.week - 1).slice(0, 18);
  return `${heading("Liga nacional", "Competições", `${career.league} · Temporada ${career.season} · ${career.fixtures.filter(fixture => fixture.played).length}/${career.fixtures.length} partidas realizadas`)}
    ${panel("Meta da diretoria", `<h3>${escapeHTML(career.boardObjective?.description || "Meta ainda não definida")}</h3><p class="subtle">Termine na posição ${career.boardObjective?.targetPosition || "–"} ou melhor para receber ${formatMoney(career.boardObjective?.reward || 0)} e elevar a confiança da diretoria.</p>`)}
    <div style="margin-top:14px">${panel("Classificação", standingsTable(career))}</div>
    <div class="grid grid-2" style="margin-top:14px">${panel("Resultados recentes", fixtures.filter(fixture => fixture.played).map(fixture => fixtureLine(career, fixture)).join("") || `<p class="subtle">Os resultados aparecerão após a primeira rodada.</p>`)}${panel("Próximas rodadas", upcomingFixtures(career, 6).map(fixture => fixtureLine(career, fixture)).join("") || `<p class="subtle">Temporada concluída.</p>`)}</div>`;
}

function financePage(career) {
  const club = clubById(career, career.clubId);
  const summary = financeSummary(club);
  const ledger = career.ledger.map(item => `<div class="ledger-row"><span>${escapeHTML(item.description)} <small class="player-meta">Rodada ${item.week}</small></span><strong class="${item.amount >= 0 ? "positive" : "negative"}">${item.amount >= 0 ? "+" : ""}${formatMoney(item.amount)}</strong></div>`).join("");
  return `${heading("Administração", "Finanças", "Acompanhe o caixa, a folha salarial e a sustentabilidade do clube.")}
    <div class="stat-grid" style="margin-bottom:14px"><div class="stat-card"><span class="label">Saldo em caixa</span><strong class="value">${formatMoney(club.cash)}</strong><span class="subtle">disponível</span></div><div class="stat-card"><span class="label">Folha salarial</span><strong class="value">${formatMoney(summary.weeklyWages)}</strong><span class="subtle">por semana</span></div><div class="stat-card"><span class="label">Valor do elenco</span><strong class="value">${formatMoney(summary.squadValue)}</strong><span class="subtle">mercado</span></div><div class="stat-card"><span class="label">Pressão salarial</span><strong class="value">${summary.wageRatio}%</strong><span class="subtle">caixa / folha mensal</span></div></div>
    <div class="grid grid-2">${panel("Livro-caixa", ledger || `<p class="subtle">As movimentações financeiras aparecerão aqui após a primeira partida ou contratação.</p>`)}${panel("Receitas e despesas", `<div class="ledger-row"><span>Bilheteria (quando mandante)</span><strong class="positive">Receita</strong></div><div class="ledger-row"><span>Folha salarial (por rodada)</span><strong class="negative">Despesa</strong></div><div class="ledger-row"><span>Transferências</span><strong>Saldo atualizado na hora</strong></div><p class="subtle" style="margin-top:12px">O jogo bloqueia contratações e investimentos que não podem ser pagos com o saldo disponível.</p>`)}</div>`;
}

function trainingPage(career) {
  const club = clubById(career, career.clubId);
  const injured = club.players.filter(player => player.fitness < 60).sort((a, b) => a.fitness - b.fitness);
  return `${heading("Centro de treinamento", "Treinamento", "Treine atributos selecionados, mas gerencie a fadiga e a condição física.")}
    <div class="grid grid-2">${panel("Sessão da equipe", `<div class="form-grid">${selectField("Foco de treino", "training-focus", ["Tecnico", "Ataque", "Defesa", "Fisico"], career.trainingFocus || "Tecnico")}</div><div class="separator"></div><button class="button full" data-action="train">Realizar sessão de treino →</button><p class="subtle" style="margin:10px 0 0">Treinos podem desenvolver jogadores jovens; sessões físicas aumentam mais a fadiga.</p>`)}
      ${panel("Condição e recuperação", injured.map(player => `<div class="ledger-row"><span>${escapeHTML(player.name)} <small class="player-meta">${player.position}</small></span><strong class="${player.fitness < 50 ? "negative" : ""}">${player.fitness}%</strong></div>`).join("") || `<div class="empty"><div class="empty-icon">💚</div><h3>Elenco em boas condições</h3><p class="subtle">A condição física é recuperada entre as rodadas.</p></div>`)}</div>`;
}

function academyPage(career) {
  const club = clubById(career, career.clubId);
  const prospects = club.players.filter(player => player.age <= 21).sort((a, b) => b.potential - a.potential);
  return `${heading("Formação de talentos", "Categorias de base", `Academia nível ${club.facilities.academy} · ${prospects.length} jovens no elenco`)}
    <div class="grid grid-2">${panel("Jovens promessas", prospects.map(player => `<div class="ledger-row"><span>${escapeHTML(player.name)} <small class="player-meta">${player.age} anos · ${player.position} · ${player.nationality}</small></span><strong class="positive">${player.overall} → ${player.potential}</strong></div>`).join("") || `<p class="subtle">Nenhum jovem disponível.</p>`)}${panel("Desenvolvimento", `<p class="subtle">A cada temporada, novos jovens são promovidos automaticamente. Jogadores abaixo de 23 anos podem evoluir conforme o potencial durante as sessões de treino.</p><div class="staff-level">${"★".repeat(club.facilities.academy)}${"☆".repeat(5 - club.facilities.academy)}</div><span class="subtle">Nível de academia</span><button class="button secondary full" style="margin-top:14px" data-action="upgrade" data-department="Academia">Investir na academia · ${formatMoney(650000)}</button>`)}</div>`;
}

function newsPage(career) {
  const news = career.news.map(item => `<div class="news-item"><div class="eyebrow">Temporada ${career.season} · Rodada ${item.week}</div><h3>${escapeHTML(item.title)}</h3><p>${escapeHTML(item.text)}</p></div>`).join("");
  return `${heading("Central de mídia", "Notícias", "Acompanhe os resultados, negociações e acontecimentos do universo.")}${panel("Últimas notícias", news || `<p class="subtle">Ainda não há notícias para exibir.</p>`)}`;
}

function historyPage(career) {
  const table = standings(career);
  const scorers = career.clubs.flatMap(club => club.players.map(player => ({ ...player, clubName: club.name, clubColor: club.color })))
    .sort((a, b) => b.stats.goals - a.stats.goals).slice(0, 10);
  return `${heading("Memória do clube", "Histórico", "Temporadas, campeões e artilheiros do seu universo.")}
    <div class="grid grid-2">${panel("Temporadas anteriores", career.history.map(item => `<div class="ledger-row"><span>Temporada ${item.season}<small class="player-meta">Seu clube: ${item.position}º lugar</small></span><strong class="positive">${escapeHTML(item.champion)}</strong></div>`).join("") || `<p class="subtle">O histórico será registrado ao fim de cada temporada.</p>`)}
    ${panel("Artilheiros da temporada", scorers.map((player, index) => `<div class="ledger-row"><span>${index + 1}. ${escapeHTML(player.name)}<small class="player-meta">${escapeHTML(player.clubName)}</small></span><strong>${player.stats.goals} gols</strong></div>`).join("") || `<p class="subtle">Os gols aparecerão após as partidas.</p>`)}</div>
    <div class="panel" style="margin-top:14px"><div class="panel-header"><h2>Classificação atual</h2></div>${standingsTable(career)}</div>`;
}

function clubPage(career, saves) {
  const club = clubById(career, career.clubId);
  const upgrades = [
    ["Centro de treinamento", "Treinamento", "training", 750000],
    ["Departamento médico", "Medico", "medical", 500000],
    ["Categorias de base", "Academia", "academy", 650000]
  ];
  const staff = upgrades.map(([name, department, key, cost]) => `<div class="panel staff-card"><span class="pill">${escapeHTML(name)}</span><div class="staff-level">${"★".repeat(club.facilities[key])}${"☆".repeat(5 - club.facilities[key])}</div><small class="subtle">Nível ${club.facilities[key]} de 5</small><button class="button secondary small" data-action="upgrade" data-department="${department}" ${club.facilities[key] >= 5 || club.cash < cost ? "disabled" : ""}>Melhorar · ${formatMoney(cost)}</button></div>`).join("");
  const slotList = saves.map(save => `<div class="career-slot"><div><strong>${escapeHTML(save.name)}</strong><small class="player-meta">Temporada ${save.season} · ${escapeHTML(save.clubs?.find(item => item.id === save.clubId)?.name || "Carreira")}</small></div><div class="actions-row">${save.id !== career.id ? `<button class="button secondary small" data-action="load-career" data-id="${escapeHTML(save.id)}">Abrir</button>` : `<span class="pill green">Atual</span>`}<button class="button danger small" data-action="delete-career" data-id="${escapeHTML(save.id)}" ${save.id === career.id ? "disabled" : ""}>Excluir</button></div></div>`).join("");
  return `${heading("Sede do clube", club.name, `${career.country} · ${career.league} · ${career.role}`)}
    <div class="grid grid-2"><div class="grid">${panel("Identidade do clube", `<div class="club-line">${crest(club)}<div><strong>${escapeHTML(club.name)}</strong><small>${escapeHTML(club.city)} · ${escapeHTML(club.stadium)}</small></div></div><div class="separator"></div><div class="ledger-row"><span>Torcida</span><strong>${(club.capacity * 2.4).toLocaleString("pt-BR")} torcedores</strong></div><div class="ledger-row"><span>Estádio</span><strong>${club.capacity.toLocaleString("pt-BR")} lugares</strong></div><div class="ledger-row"><span>Reputação</span><strong>${club.reputation}/100</strong></div><div class="ledger-row"><span>Confiança da diretoria</span><strong>${club.boardConfidence || 65}%</strong></div>`)}
      ${panel("Dados da carreira", `<div class="ledger-row"><span>Temporada / rodada</span><strong>${career.season} / ${career.week}</strong></div><div class="ledger-row"><span>Universo</span><strong>${career.clubs.length} clubes</strong></div><div class="ledger-row"><span>Salvamento automático</span><strong class="positive">Ativo</strong></div><div class="actions-row" style="margin-top:14px"><button class="button secondary" data-action="export">Exportar JSON</button><button class="button secondary" data-action="import">Importar carreira</button><input id="import-file" type="file" accept="application/json,.json" hidden></div><p class="subtle" style="margin:10px 0 0">Exportar cria uma cópia portátil. Importar cria um novo espaço de carreira.</p>`)}</div>
    <div class="grid">${panel("Equipe técnica e instalações", `<div class="grid grid-3">${staff}</div><p class="subtle" style="margin:12px 0 0">Investimentos são pagos imediatamente e não podem deixar o caixa negativo.</p>`)}
      ${panel("Espaços de carreira", `${slotList}<div class="separator"></div><button class="button ghost full" data-action="new-career">＋ Criar outra carreira</button>`)}</div></div>`;
}

export function renderApplication({ career, view = "home", saves = [], speed = 1 }) {
  const app = $("#app");
  const bottom = $("#bottom-nav");
  const status = $("#top-status");
  if (!career) {
    app.innerHTML = careerCreation(saves);
    bottom.innerHTML = "";
    status.textContent = "Sua jornada começa aqui";
    return;
  }
  status.innerHTML = `TEMP. ${career.season} <span style="color:var(--line)">/</span> RODADA ${career.week} <span style="color:var(--line)">·</span> ${formatMoney(clubById(career, career.clubId).cash)}`;
  bottom.innerHTML = nav(view);
  const screens = {
    home: () => dashboard(career), squad: () => squadPage(career), tactics: () => tacticsPage(career),
    matches: () => matchPage(career, speed), club: () => clubPage(career, saves),
    transfers: () => marketPage(career), competition: () => competitionPage(career),
    finance: () => financePage(career), training: () => trainingPage(career),
    academy: () => academyPage(career), press: () => pressPage(career),
    news: () => newsPage(career), history: () => historyPage(career)
  };
  app.innerHTML = `${quickNav(view, career)}${(screens[view] || screens.home)()}`;
  if (view === "matches" && career.lastMatch) animateMatch(career.lastMatch, speed);
}

let animationToken = 0;
function animateMatch(match, speed = 1) {
  const canvas = $("#match-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const events = (match.events || []).filter(event => ["goal", "save", "shot", "yellow", "red", "corner", "offside", "substitution", "tackle"].includes(event.type));
  const token = ++animationToken;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = 720;
  const height = 400;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);
  let index = 0;
  let lastTime = 0;
  const interval = 960 / Number(speed || 1);
  const draw = time => {
    if (token !== animationToken || !canvas.isConnected) return;
    if (time - lastTime >= interval && index < events.length) {
      lastTime = time;
      const event = events[index++];
      drawField(ctx, width, height, event, index);
      const item = $(`[data-comment-event="${event.minute}"]`);
      item?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    } else {
      drawField(ctx, width, height, events[Math.max(0, index - 1)], index);
    }
    if (index < events.length) requestAnimationFrame(draw);
  };
  drawField(ctx, width, height, events[0], 0);
  if (events.length) requestAnimationFrame(draw);
}

function drawField(ctx, width, height, event, phase) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#0e493b";
  ctx.fillRect(0, 0, width, height);
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = i % 2 ? "#ffffff05" : "#00000005";
    ctx.fillRect(i * width / 10, 0, width / 10, height);
  }
  ctx.strokeStyle = "#d1f6e544";
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, width - 28, height - 28);
  ctx.beginPath(); ctx.moveTo(width / 2, 14); ctx.lineTo(width / 2, height - 14); ctx.stroke();
  ctx.beginPath(); ctx.arc(width / 2, height / 2, 60, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeRect(14, height / 2 - 90, 90, 180);
  ctx.strokeRect(width - 104, height / 2 - 90, 90, 180);
  const ballX = event ? event.x / 100 * width : width * (0.28 + (phase % 8) * 0.06);
  const ballY = event ? event.y / 100 * height : height / 2;
  const offset = (phase % 5) * 5;
  for (let i = 0; i < 10; i++) {
    const x = ((i * 73 + offset * (i % 2 ? 1 : -1) + width) % (width - 100)) + 50;
    const y = ((i * 107 + offset * (i % 3 ? 1 : -1) + height) % (height - 50)) + 25;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 ? "#f8fafc" : "#59e1be";
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(ballX, ballY, 8, 0, Math.PI * 2); ctx.fillStyle = "#ffd166"; ctx.fill();
  ctx.beginPath(); ctx.arc(ballX, ballY, 13, 0, Math.PI * 2); ctx.strokeStyle = "#ffd16677"; ctx.stroke();
  if (event) {
    ctx.fillStyle = "#f3fbf9";
    ctx.font = "700 13px DM Sans, sans-serif";
    ctx.fillText(`${event.minute}' · ${event.type === "goal" ? "GOOOL!" : event.type === "save" ? "DEFESA!" : "MELHORES MOMENTOS"}`, 24, height - 25);
  }
}

export function showToast(message, type = "success") {
  const toast = $("#toast");
  if (!toast) return;
  toast.textContent = message;
  toast.style.borderColor = type === "error" ? "#ff777d88" : "";
  toast.classList.add("show");
  clearTimeout(showToast.timeout);
  showToast.timeout = setTimeout(() => toast.classList.remove("show"), 2800);
}

export function bindInterface(handler) {
  document.addEventListener("click", event => {
    const viewButton = event.target.closest("[data-view]");
    if (viewButton) return handler("view", { view: viewButton.dataset.view });
    const action = event.target.closest("[data-action]");
    if (action) handler(action.dataset.action, { id: action.dataset.id, value: action.dataset.value, department: action.dataset.department });
  });
  document.addEventListener("change", event => {
    const target = event.target;
    if (target.matches("#country")) handler("country-change", { value: target.value });
    else if (target.matches("#league")) handler("league-change", { value: target.value });
    else if (target.matches("#formation, #mentality, #style, #marking, #line")) handler("tactic-change", { key: target.name, value: target.value });
    else if (target.matches("#pressure")) handler("tactic-change", { key: "pressure", value: Number(target.value) });
    else if (target.matches(".lineup-select")) handler("lineup-change", { index: Number(target.dataset.lineupIndex), playerId: target.value });
    else if (target.matches("#training-focus")) handler("training-focus", { value: target.value });
    else if (target.matches("#import-file")) handler("import-file", { file: target.files?.[0] });
  });
  document.addEventListener("input", event => {
    if (event.target.matches("#pressure")) {
      const label = $("#pressure-value");
      if (label) label.textContent = event.target.value;
    }
  });
  document.addEventListener("submit", event => {
    if (event.target.matches("#career-form")) {
      event.preventDefault();
      handler("create-career", { form: new FormData(event.target) });
    }
  });
}
