# Méthode du Simplexe — Projet 1

**Module** : Recherche Opérationnelle · Chapitre 1
**Binôme** : Amara Azeddine & Tamazirt Walid

## Description
Une application web développée en React/TypeScript permettant de résoudre des problèmes de programmation linéaire à l'aide de la méthode du Simplexe. Le solveur prend en charge la mise sous forme standard, l'ajout de variables artificielles (méthode des deux phases), et détecte les 4 cas limites du cours :
- Solution optimale unique
- Solutions multiples (exploration des sommets optimaux)
- Solution non bornée
- Système irréalisable

L'application affiche le parcours des tableaux pas à pas, avec des explications pour la variable entrante, sortante, et le pivot, ainsi qu'une représentation graphique de la région admissible (pour les problèmes à 2 variables).

## Lancer le projet en local

1. Installer les dépendances :
```bash
npm install
```

2. Lancer le serveur de développement :
```bash
npm run dev
```

3. Construire pour la production :
```bash
npm run build
```

## Technologies utilisées
- React 19
- TypeScript
- Vite
- Tailwind CSS v4
