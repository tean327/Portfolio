/**
 * Fichier : project.js
 * Rôle : Gérer l'affichage de la page d'un projet
 */

// ---------- Constantes ----------

const contenu = document.getElementById("project");
const visionneuse = document.getElementById("lightbox");
const imageAgrandie = document.getElementById("lbImg");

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

const statuts = {
    "wip": "In progress",
    "private": "Private"
};


/**
 * Charge les projets et affiche celui demandé dans l'adresse
 */
async function chargerProjet() {
    const reponse = await fetch("json/projects.json", { cache: "no-cache" });

    if (!reponse.ok) throw new Error("Erreur");

    const data = await reponse.json();
    const projets = data.projects.filter(projet => projet.name);

    const identifiant = new URLSearchParams(window.location.search).get("p");
    const position = projets.findIndex(projet => creerIdentifiant(projet) === identifiant);

    if (position === -1) {
        contenu.innerHTML = "";
        contenu.append(
            creerLienRetour(),
            creerElement("p", "state", "Project not found.")
        );
        return;
    }

    afficherProjet(projets, position);
}

// ---------- Outils ----------

/**
 * Crée un élément avec une classe et un texte
 *
 * @param {string} balise Le nom de la balise
 * @param {string} classe La classe de l'élément
 * @param {string} texte Le texte de l'élément
 * @returns {HTMLElement} L'élément créé
 */
function creerElement(balise, classe = "", texte = "") {
    const element = document.createElement(balise);

    if (classe) element.className = classe;
    element.textContent = texte;

    return element;
}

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
 * Crée le lien de retour vers la liste des projets
 *
 * @returns {HTMLAnchorElement} Le lien
 */
function creerLienRetour() {
    const retour = creerElement("a", "back", "Back to all projects");
    retour.href = "index.html#work";

    return retour;
}

// ---------- Affichage ----------

/**
 * Affiche la page d'un projet
 *
 * @param {Array} projets Tableau de tous les projets
 * @param {number} position Position du projet à afficher
 */
function afficherProjet(projets, position) {
    const projet = projets[position];

    document.title = projet.name + " — Etan Grimault";
    document.querySelector('meta[name="description"]').content = projet.description || projet.name;

    contenu.innerHTML = "";
    contenu.append(creerLienRetour(), creerElement("h1", "", projet.name));

    afficherInfos(projet);

    if (projet.description) {
        contenu.append(creerElement("p", "lead", projet.description));
    }

    afficherDetails(projet);
    afficherSujets(projet);
    afficherImages(projet);
    afficherLienCode(projet);
    afficherNavigation(projets, position);
}

/**
 * Affiche le statut et le langage du projet
 *
 * @param {Object} projet Le projet
 */
function afficherInfos(projet) {
    const infos = creerElement("p", "pmeta");

    if (statuts[projet.status]) {
        infos.append(creerElement("span", "tag", statuts[projet.status]));
    }

    if (projet.language) {
        const langage = creerElement("span");
        const point = creerElement("span", "dot");
        point.style.background = couleursLangages[projet.language] || couleurParDefaut;

        langage.append(point, projet.language);
        infos.append(langage);
    }

    contenu.append(infos);
}

/**
 * Affiche la description longue, un paragraphe par bloc de texte
 *
 * @param {Object} projet Le projet
 */
function afficherDetails(projet) {
    const texte = projet["full-desc"];

    if (!texte) return;

    const bloc = creerElement("div", "prose");

    texte.split(/\n\s*\n/).forEach(paragraphe => {
        bloc.append(creerElement("p", "", paragraphe.trim()));
    });

    contenu.append(bloc);
}

/**
 * Affiche les sujets du projet
 *
 * @param {Object} projet Le projet
 */
function afficherSujets(projet) {
    if (!projet.topics || projet.topics.length === 0) return;

    const liste = creerElement("ul", "tags");
    liste.setAttribute("aria-label", "Topics");

    projet.topics.forEach(sujet => liste.append(creerElement("li", "", sujet)));

    contenu.append(liste);
}

/**
 * Affiche jusqu'à trois images du projet
 *
 * @param {Object} projet Le projet
 */
function afficherImages(projet) {
    // Les chemins vides sont ignorés
    const images = (projet.images || []).filter(source => source).slice(0, 3);

    if (images.length === 0) return;

    const galerie = creerElement("div", "gallery n" + images.length);

    images.forEach((source, i) => {
        const image = document.createElement("img");
        image.src = source;
        image.alt = projet.name + ", screenshot " + (i + 1);
        image.loading = "lazy";

        const bouton = creerElement("button");
        bouton.type = "button";
        bouton.setAttribute("aria-label", "Enlarge: " + image.alt);
        bouton.append(image);

        bouton.addEventListener("click", () => ouvrirImage(image));
        // Image introuvable : on retire le bouton
        image.addEventListener("error", () => bouton.remove());

        galerie.append(bouton);
    });

    contenu.append(galerie);
}

/**
 * Affiche le bouton vers le code du projet
 *
 * @param {Object} projet Le projet
 */
function afficherLienCode(projet) {
    if (!projet.url) return;

    const bloc = creerElement("div", "pactions");

    const lien = creerElement("a", "btn primary", "View the code on GitHub");
    lien.href = projet.url;
    lien.target = "_blank";
    lien.rel = "noopener";

    bloc.append(lien);
    contenu.append(bloc);
}

/**
 * Affiche les liens vers les projets précédent et suivant
 *
 * @param {Array} projets Tableau de tous les projets
 * @param {number} position Position du projet affiché
 */
function afficherNavigation(projets, position) {
    if (projets.length < 2) return;

    const navigation = creerElement("nav", "pnav");
    navigation.setAttribute("aria-label", "Other projects");

    if (position > 0) {
        navigation.append(creerLienProjet(projets[position - 1], "Previous project", "prev"));
    }

    if (position < projets.length - 1) {
        navigation.append(creerLienProjet(projets[position + 1], "Next project", "next"));
    }

    contenu.append(navigation);
}

/**
 * Crée un lien de navigation vers un autre projet
 *
 * @param {Object} projet Le projet visé
 * @param {string} libelle Le texte au-dessus du nom
 * @param {string} classe La classe du lien
 * @returns {HTMLAnchorElement} Le lien
 */
function creerLienProjet(projet, libelle, classe) {
    const lien = creerElement("a", classe);
    lien.href = "project.html?p=" + encodeURIComponent(creerIdentifiant(projet));

    lien.append(
        creerElement("small", "", libelle),
        creerElement("b", "", projet.name)
    );

    return lien;
}


/**
 * Ouvre une image en grand
 *
 * @param {HTMLImageElement} image L'image cliquée
 */
function ouvrirImage(image) {
    imageAgrandie.src = image.src;
    imageAgrandie.alt = image.alt;
    visionneuse.showModal();
}

document.getElementById("lbClose").addEventListener("click", () => visionneuse.close());

visionneuse.addEventListener("click", event => {
    if (event.target === visionneuse) visionneuse.close();
});


document.getElementById("year").textContent = "© " + new Date().getFullYear();
chargerProjet();
