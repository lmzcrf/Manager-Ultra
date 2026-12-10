import { CareerDatabase } from "./database.js";

const ACTIVE_KEY = "fmu-active-career";

export async function saveCareer(career) {
  career.updatedAt = new Date().toISOString();
  await CareerDatabase.put(career);
  localStorage.setItem(ACTIVE_KEY, career.id);
  return career;
}

export async function loadCareers() {
  return (await CareerDatabase.list()).sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

export async function loadActiveCareer() {
  const activeId = localStorage.getItem(ACTIVE_KEY);
  return activeId ? CareerDatabase.get(activeId) : null;
}

export async function selectCareer(id) {
  const career = await CareerDatabase.get(id);
  if (career) localStorage.setItem(ACTIVE_KEY, id);
  return career;
}

export async function removeCareer(id) {
  await CareerDatabase.delete(id);
  if (localStorage.getItem(ACTIVE_KEY) === id) localStorage.removeItem(ACTIVE_KEY);
}

export function careerExport(career) {
  return JSON.stringify({ format: "football-manager-ultimate", version: 1, career }, null, 2);
}

export function careerImport(text) {
  const parsed = JSON.parse(text);
  const career = parsed?.career;
  if (parsed?.format !== "football-manager-ultimate" || !career?.id || !Array.isArray(career.clubs) || !Array.isArray(career.fixtures) || !career.clubs.some(club => club.id === career.clubId)) {
    throw new Error("Arquivo de carreira invalido ou incompatível.");
  }
  career.id = crypto.randomUUID();
  career.name = `${career.name || "Carreira importada"} (importada)`;
  return career;
}
