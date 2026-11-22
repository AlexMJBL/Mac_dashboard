# 🍎 Mac Memory & Storage Dashboard

Tableau de bord local, moderne et ultra-léger pour surveiller et optimiser la mémoire vive (RAM) et l'espace disque de votre Mac.

![macOS](https://img.shields.io/badge/macOS-Apple_Silicon_%26_Intel-black?style=flat-square&logo=apple)
![Node](https://img.shields.io/badge/Node-v20+-green?style=flat-square&logo=node.js)
![React](https://img.shields.io/badge/React-19-blue?style=flat-square&logo=react)
![Tailwind](https://img.shields.io/badge/Tailwind-v4-cyan?style=flat-square&logo=tailwindcss)

---

## ⚡ Démarrage rapide

Double-cliquez sur `start.sh` ou lancez dans le terminal :

```bash
cd ~/Desktop/Mac_dashboard
./start.sh
```

Le serveur démarre et ouvre automatiquement le tableau de bord dans votre navigateur par défaut à l'adresse **http://localhost:4321**.

Alternativement :
```bash
npm start
```

---

## 🚀 Fonctionnalités principales

### 1. 🧠 Surveillance & Ménage de la Mémoire Vive (RAM)
- **Jauge en temps réel** : Visualisation précise de la RAM Active, Inactive (libérable), Compressée, Filaire et Libre.
- **Section intelligente « Ce que vous n'utilisez pas »** : Détection automatique des applications ouvertes en tâche de fond avec 0% de CPU qui monopolisent inutilement de la RAM.
- **Regroupement par Utilité** :
  - 🌐 *Navigateurs Web* (Safari, Chrome, Arc, Firefox...)
  - 💻 *Développement & Code* (VS Code, Antigravity, Terminal, Docker, Node...)
  - 💬 *Communication & Bureautique* (Slack, Discord, Mail, Teams, Notes...)
  - 🎨 *Multimédia & Création* (Preview, Spotify, VLC, Photoshop...)
  - ⚙️ *Système macOS* (Processus protégés)
  - 📦 *Autres applications*
- **Fermeture sélective en 1 clic** : Cochez les applications ou les groupes à fermer pour libérer immédiatement la RAM.
- **Purge de mémoire inactive** : Déclenche la réorganisation et le vidage des caches mémoires inactifs par macOS.

### 2. 💾 Surveillance & Nettoyage du Stockage (Disque SSD)
- **Jauge de capacité SSD** : Visualisation de l'espace occupé vs libre avec alerte de saturation.
- **Corbeille macOS** : Détection du nombre de fichiers dans la corbeille et vidange sécurisée en un clic.
- **Téléchargements volumineux & anciens** : Analyse intelligente du dossier `~/Downloads` (détection des installeurs `.dmg`, `.pkg`, `.zip` de plusieurs Go et des fichiers non touchés depuis plus de 30 jours).
- **Caches d'applications réinitialisables** : Analyse des dossiers de cache sûrs dans `~/Library/Caches` (JetBrains, navigateurs, Playwright, Homebrew, etc.).
- **Applications jamais ou peu utilisées** : Liste des applications dans `/Applications` qui n'ont jamais été ouvertes ou sont inactives depuis plusieurs mois.

### 3. 🛡️ Sécurité & Protection Absolue
- **Liste blanche système** : Les processus vitaux (`WindowServer`, `launchd`, `kernel_task`, ainsi que l'agent et le terminal) sont strictement protégés et ne peuvent jamais être arrêtés par mégarde.
- **Suppression sandboxed** : Les actions de nettoyage disque sont strictement restreintes aux caches autorisés et au dossier Téléchargements après confirmation visuelle.

---

## 🛠️ Stack Technique

- **Backend** : Node.js / Express léger (~20 Mo d'empreinte mémoire).
- **Frontend** : React 19 + Tailwind CSS v4 + Lucide Icons.
- **Système** : Commandes natives macOS (`vm_stat`, `sysctl`, `ps`, `lsappinfo`, `mdls`, `osascript`).
