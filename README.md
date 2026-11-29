# Santé de mon Mac

Application native macOS autonome conçue pour permettre à n'importe quel utilisateur (sans connaissance informatique) de voir si son Mac va bien et de faire le ménage sans aucun risque pour ses fichiers personnels.

---

## Utilisation en double-clic (Application macOS)

1. Double-cliquez simplement sur l'application **`Santé de mon Mac.app`** (vous pouvez la glisser dans le dossier **Applications** ou sur le **Bureau**).
2. Une vraie fenêtre macOS s'ouvre (aucun Terminal ni onglet de navigateur).
3. Cliquez sur **Nettoyer sans risque** si du ménage est proposé, puis fermez simplement la fenêtre quand vous avez terminé : tout s'arrête proprement en arrière-plan.

> **Pour la donner à un proche (AirDrop / clé USB) :**
> - Assurez-vous que **Node.js** est installé sur son Mac (si ce n'est pas le cas, l'application affichera un écran en français avec le bouton direct pour l'installer en 1 minute).
> - Au tout premier lancement sur un autre Mac, si macOS affiche un message de sécurité : faites **Clic droit sur `Santé de mon Mac.app` > Ouvrir**.

---

## Générer ou mettre à jour l'application `.app`

```bash
npm run build:app
```

Cette commande compile l'interface React, génère l'icône Retina `.icns`, compile le conteneur natif Swift (`WKWebView`) en binaire universel (Apple Silicon + Intel), embarque uniquement les dépendances serveur nécessaires (~3 Mo au total) et signe localement **`Santé de mon Mac.app`**.

### Autres commandes utiles

- `./start.sh` ou `Ouvrir Assistant Mac.command` : lance la version navigateur sur `http://127.0.0.1:4321`.
- `npm run dev` : mode développement (Express + Vite).
- `npm run check` : validation syntaxique backend + build frontend.
