/**
 * Fichier : index.js
 * Rôle : Gérer l'affichage des projets sur la page d'accueil
 */

// ---------- Constantes ----------

const champRecherche = document.getElementById("q");
const listeProjets = document.getElementById("repos");
const compteur = document.getElementById("count");
const barreLangages = document.getElementById("langbar");
const aideLangage = document.getElementById("langhint");

const couleursLangages = {
  "JavaScript": "#b08900",
  "TypeScript": "#2b6cb0",
  "Python": "#2f6f9f",
  "Java": "#b3541e",
  "C++": "#a0306a",
  "C": "#555e6e",
  "C#": "#2f7d32",
  "HTML": "#c4451c",
  "CSS": "#6b46c1",
  "Assembly": "#6d5a3a",
  "SQL": "#3b6ea5"
};

const couleurParDefaut = "#525a7a";

// ---------- Variables ----------

let projets = [];
let langageChoisi = null;

// ---------- Chargement ----------

/**
 * Charge les projets à partir du fichier json
 */
async function chargerProjets() {
  const reponse = await fetch("json/projects.json", { cache: "no-cache" });

  if (!reponse.ok) throw new Error("Erreur");

  const data = await reponse.json();

  projets = data.projects.filter(projet => projet.name);

  // Les projets mis en avant passent en premier
  projets.sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));

  afficherLangages();
  afficherProjets(projets);
}

// ---------- Outils ----------

/**
 * Transforme le nom d'un projet en identifiant pour l'adresse
 *
 * @param {Object} projet Le projet
 * @returns {string} L'identifiant, par exemple "game-engine"
 */
function creerIdentifiant(projet) {
  if (projet.slug) return projet.slug;

  return projet.name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Transforme une date en texte relatif
 *
 * @param {string} date La date du projet
 * @returns {string} Par exemple "3 days ago"
 */
function calculerAnciennete(date) {
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const jours = Math.round((Date.parse(date) - Date.now()) / 86400000);

  if (Math.abs(jours) < 31) return format.format(jours, "day");
  if (Math.abs(jours) < 365) return format.format(Math.round(jours / 30), "month");

  return format.format(Math.round(jours / 365), "year");
}

// ---------- Barre des langages ----------

/**
 * Affiche un bouton par langage, proportionnel au nombre de projets
 */
function afficherLangages() {
  const totaux = {};

  projets.forEach(projet => {
    if (projet.language && !projet.fork) {
      totaux[projet.language] = (totaux[projet.language] || 0) + 1;
    }
  });

  const langages = Object.entries(totaux).sort((a, b) => b[1] - a[1]);

  if (langages.length === 0) return;

  barreLangages.innerHTML = "";

  langages.forEach(([langage, total]) => {
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.textContent = langage + " " + total;
    bouton.style.flexGrow = total;
    bouton.style.flexBasis = "0";
    bouton.style.background = couleursLangages[langage] || couleurParDefaut;
    bouton.setAttribute("aria-pressed", "false");

    bouton.addEventListener("click", () => choisirLangage(langage, bouton));

    barreLangages.append(bouton);
  });

  document.getElementById("langs").hidden = false;
}

/**
 * Active ou désactive le filtre sur un langage
 *
 * @param {string} langage Le langage cliqué
 * @param {HTMLButtonElement} boutonClique Le bouton cliqué
 */
function choisirLangage(langage, boutonClique) {
  langageChoisi = langageChoisi === langage ? null : langage;

  barreLangages.querySelectorAll("button").forEach(bouton => {
    bouton.setAttribute("aria-pressed", bouton === boutonClique && langageChoisi !== null);
  });

  aideLangage.textContent = langageChoisi
    ? "Showing " + langageChoisi + " only. Select it again to clear."
    : "";

  afficherProjets(filtrerProjets());

  if (langageChoisi) {
    document.getElementById("work").scrollIntoView();
  }
}

// ---------- Affichage des projets ----------

/**
 * Affiche la liste des projets reçus
 *
 * @param {Array} liste Tableau de projets
 */
function afficherProjets(liste) {
  listeProjets.innerHTML = "";
  listeProjets.setAttribute("aria-busy", "false");

  compteur.textContent = liste.length + (liste.length === 1 ? " repository" : " repositories");

  if (liste.length === 0) {
    const message = document.createElement("li");
    message.classList.add("state");
    message.textContent = "No repositories match.";

    listeProjets.append(message);
    return;
  }

  liste.forEach(projet => listeProjets.append(creerLigne(projet)));
}

/**
 * Crée la ligne d'un projet
 *
 * @param {Object} projet Le projet à afficher
 * @returns {HTMLLIElement} La ligne prête à être ajoutée
 */
function creerLigne(projet) {
  const ligne = document.createElement("li");
  ligne.classList.add("repo");

  const lien = document.createElement("a");
  lien.classList.add("row");
  lien.href = "project.html?p=" + encodeURIComponent(creerIdentifiant(projet));

  const nom = document.createElement("span");
  nom.classList.add("name");
  nom.textContent = projet.name;

  const etiquettes = [];
  if (projet.featured) etiquettes.push("featured");
  if (projet.fork) etiquettes.push("fork");
  if (projet.archived) etiquettes.push("archived");
  if (projet.status === "wip") etiquettes.push("in progress");
  if (projet.status === "private") etiquettes.push("private");

  etiquettes.forEach(texte => {
    const etiquette = document.createElement("small");
    etiquette.textContent = texte;
    nom.append(etiquette);
  });

  const description = document.createElement("p");
  description.classList.add("desc");
  description.textContent = projet.description || "No description yet.";

  const infos = document.createElement("span");
  infos.classList.add("meta");

  if (projet.language) {
    const langage = document.createElement("span");

    const point = document.createElement("span");
    point.classList.add("dot");
    point.style.background = couleursLangages[projet.language] || couleurParDefaut;

    langage.append(point, projet.language);
    infos.append(langage);
  }

  if (projet.stars) {
    const etoiles = document.createElement("span");
    etoiles.classList.add("stars");
    etoiles.textContent = "★ " + projet.stars;
    infos.append(etoiles);
  }

  const date = projet.pushed || projet.updated;

  if (date) {
    const miseAJour = document.createElement("span");
    miseAJour.textContent = "Updated " + calculerAnciennete(date);
    infos.append(miseAJour);
  }

  lien.append(nom, description, infos);
  ligne.append(lien);

  return ligne;
}


/**
 * Filtre les projets selon la recherche et le langage choisi
 *
 * @returns {Array} Les projets correspondants
 */
function filtrerProjets() {
  const recherche = champRecherche.value.trim().toLowerCase();

  return projets.filter(projet => {
    const texte = [projet.name, projet.description, ...(projet.topics || [])].join(" ").toLowerCase();

    return texte.includes(recherche) &&
      (!langageChoisi || projet.language === langageChoisi);
  });
}

champRecherche.addEventListener("input", () => {
  afficherProjets(filtrerProjets());
});

// ---------- Démarrage ----------

document.getElementById("year").textContent = "© " + new Date().getFullYear();
chargerProjets();