import { newCareer, playNextMatch, trainCareer, updateTactics, userClub, signStaff, answerInterview, renewPlayerContract, talkToPlayer, migrateCareer } from "./career.js";
import { setLineup } from "./tactics.js";
import { sellPlayer, signPlayer, loanPlayer } from "./transfers.js";
import { saveCareer, loadCareers, loadActiveCareer, selectCareer, removeCareer, careerExport, careerImport } from "./save-system.js";
import { renderApplication, bindInterface, showToast } from "./interface.js";

let career = null;
let saves = [];
let view = "home";
let speed = 1;
let saving = false;
let saveAgain = false;

async function refreshSaves() {
  saves = await loadCareers();
}

function render() {
  renderApplication({ career, view, saves, speed });
}

async function persist() {
  if (!career) return;
  if (saving) {
    saveAgain = true;
    return;
  }
  saving = true;
  try {
    await saveCareer(career);
    await refreshSaves();
  } catch (error) {
    console.error("Could not save career.", error);
    showToast("Não foi possível salvar. Verifique o espaço disponível no dispositivo.", "error");
  } finally {
    saving = false;
    if (saveAgain) {
      saveAgain = false;
      persist();
    }
  }
}

async function changed(message) {
  await persist();
  render();
  if (message) showToast(message);
}

async function handleAction(action, data = {}) {
  try {
    switch (action) {
      case "view":
        view = data.view;
        render();
        return;
      case "create-career": {
        const form = Object.fromEntries(data.form.entries());
        const customClub = form.clubName.trim() ? {
          sourceId: form.clubId, name: form.clubName.trim(), city: "", stadium: form.stadium.trim(),
          crest: form.crest.trim() || "⚽", color: form.color
        } : null;
        career = newCareer({
          clubId: form.clubId, country: form.country, league: form.league, role: form.role,
          difficulty: form.difficulty, name: form.careerName.trim(), customClub
        });
        view = "home";
        await changed("Carreira criada e salva automaticamente.");
        return;
      }
      case "load-career":
        career = await selectCareer(data.id);
        if (!career) return showToast("Não foi possível abrir esta carreira.", "error");
        migrateCareer(career);
        view = "home";
        render();
        return;
      case "delete-career":
        if (data.id === career?.id) return showToast("Não é possível excluir a carreira ativa.", "error");
        await removeCareer(data.id);
        await refreshSaves();
        render();
        showToast("Espaço de carreira excluído.");
        return;
      case "new-career":
        career = null;
        view = "home";
        render();
        return;
      case "play-match": {
        const result = playNextMatch(career);
        if (!result.ok) return showToast(result.reason, "error");
        view = "matches";
        await changed("Partida encerrada. Resultado, tabela e finanças atualizados.");
        return;
      }
      case "auto-lineup":
        setLineup(career.tactics, userClub(career).players);
        await changed("Escalação ajustada com os melhores jogadores disponíveis.");
        return;
      case "sell-player": {
        const result = sellPlayer(career, data.id);
        if (!result.ok) return showToast(result.reason, "error");
        setLineup(career.tactics, userClub(career).players);
        await changed(`${result.player.name} vendido por ${result.fee.toLocaleString("pt-BR")} R$.`);
        return;
      }
      case "sign-player": {
        const result = signPlayer(career, data.id);
        if (!result.ok) return showToast(result.reason, "error");
        await changed(`${result.player.name} contratado por ${result.fee.toLocaleString("pt-BR")} R$.`);
        return;
      }
      case "loan-player": {
        const result = loanPlayer(career, data.id);
        if (!result.ok) return showToast(result.reason, "error");
        await changed(`${result.player.name} chegou por empréstimo.`);
        return;
      }
      case "renew-contract": {
        const result = renewPlayerContract(career, data.id);
        if (!result.ok) return showToast(result.reason, "error");
        await changed(`Contrato renovado: ${result.player.name}, bônus ${result.bonus.toLocaleString("pt-BR")} R$.`);
        return;
      }
      case "talk-player": {
        const result = talkToPlayer(career, data.id);
        if (!result.ok) return showToast(result.reason, "error");
        await changed(`Conversa concluída: moral de ${result.player.name} +${result.improvement}.`);
        return;
      }
      case "answer-interview": {
        const result = answerInterview(career, data.id);
        if (!result.ok) return showToast(result.reason, "error");
        await changed("Entrevista respondida. O elenco e a diretoria reagiram.");
        return;
      }
      case "train":
        if (career.role === "Treinador" || career.role === "Gerente") {
          const result = trainCareer(career, career.trainingFocus);
          await changed(`Treino realizado: ${result.trained} jogadores participaram, ${result.improved} evoluíram.`);
        } else showToast("Neste cargo, o treino é delegado à comissão técnica.", "error");
        return;
      case "upgrade": {
        const result = signStaff(career, data.department);
        if (!result.ok) return showToast(result.reason, "error");
        await changed(`${data.department} melhorado.`);
        return;
      }
      case "speed":
        speed = Number(data.value) || 1;
        render();
        return;
      case "replay":
        render();
        return;
      case "export": {
        const blob = new Blob([careerExport(career)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `football-manager-${career.clubId}-s${career.season}.json`;
        link.click();
        URL.revokeObjectURL(url);
        showToast("Arquivo de carreira exportado.");
        return;
      }
      case "import":
        document.querySelector("#import-file")?.click();
        return;
      case "import-file": {
        if (!data.file) return;
        const imported = careerImport(await data.file.text());
        migrateCareer(imported);
        await saveCareer(imported);
        await refreshSaves();
        career = imported;
        view = "home";
        render();
        showToast("Carreira importada em um novo espaço.");
        return;
      }
      default:
        return;
    }
  } catch (error) {
    console.error(`Action "${action}" failed.`, error);
    showToast(error.message || "Não foi possível concluir esta ação.", "error");
  }
}

async function handleChange(action, data = {}) {
  try {
    switch (action) {
      case "tactic-change":
        updateTactics(career, { [data.key]: data.value });
        await changed("Instruções táticas atualizadas.");
        return;
      case "lineup-change": {
        const previous = career.tactics.lineup[data.index];
        if (career.tactics.lineup.some((id, index) => id === data.playerId && index !== data.index)) {
          showToast("Um jogador não pode ocupar duas posições.", "error");
          render();
          return;
        }
        career.tactics.lineup[data.index] = data.playerId;
        const selected = new Set(career.tactics.lineup);
        career.tactics.bench = userClub(career).players.filter(player => !selected.has(player.id))
          .sort((a, b) => b.overall - a.overall).slice(0, 7).map(player => player.id);
        if (!career.tactics.lineup[data.index]) career.tactics.lineup[data.index] = previous;
        await changed("Escalação salva.");
        return;
      }
      case "training-focus":
        career.trainingFocus = data.value;
        await persist();
        return;
      case "import-file":
        await handleAction("import-file", data);
        return;
      default:
        return;
    }
  } catch (error) {
    console.error(`Change "${action}" failed.`, error);
    showToast(error.message || "Não foi possível atualizar esta configuração.", "error");
  }
}

async function start() {
  bindInterface((action, data) => {
    if (["view", "country-change", "league-change"].includes(action)) {
      if (action === "view") handleAction(action, data);
      return;
    }
    if (["tactic-change", "lineup-change", "training-focus", "import-file"].includes(action)) handleChange(action, data);
    else handleAction(action, data);
  });
  try {
    await refreshSaves();
    career = await loadActiveCareer();
    if (career) migrateCareer(career);
    if (career && !career.clubs?.some(club => club.id === career.clubId)) {
      career = null;
      localStorage.removeItem("fmu-active-career");
    }
  } catch (error) {
    console.error("Could not initialize saved careers.", error);
    showToast("Erro ao carregar carreiras salvas.", "error");
  }
  render();
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker.register("./sw.js").catch(error => console.error("Service worker registration failed.", error));
  }
}

start();
