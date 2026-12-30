# Film du jour

Logiciel Windows : une roue tire le film à regarder dans la watchlist. Répondre brièvement en français.

- Stack : Electron + HTML/CSS/JS vanilla, sans étape de build. `main.js` (fenêtre, réseau, clé), `preload.js`, `letterboxd.js` (flux RSS et export ZIP), `ui/` (interface)
- appId : `com.alexx.filmdujour`, à ne pas changer (il lie les mises à jour)
- Workflow : `.github/workflows/windows.yml`. Chaque push hors `.md` compile, installe et teste sur Windows, puis publie la Release `vX.Y.Z` avec `Film-du-jour-Setup-X.Y.Z.exe`
- Version : `version` dans `package.json` (semver), à augmenter à chaque livraison
- Signature : aucune, SmartScreen avertit à l'installation
- Données : `localStorage` clé `fdj.v1` (watchlist, fiches, film du soir, vus, profil) dans `%APPDATA%/film-du-jour` ; position de la fenêtre dans `fenetre.json`
- Clé TMDB : secret GitHub `TMDB_KEY`, écrit dans `cle.json` (ignoré par Git) à la compilation, donc extractible du .exe. Une clé personnelle saisie dans l'app passe avant, chiffrée par `safeStorage` dans `tmdb.cle`. Jamais dans le dépôt ni dans l'interface
- Letterboxd : pas d'API publique. Pseudo → flux RSS (derniers films) ; favoris, totaux et watchlist → export ZIP. Noter un film se fait sur leur site
- Tests : `npm test` (lecture Letterboxd), `node test/essai.js [exe]` (parcours complet avec réponses d'essai, captures dans `dist/essai`)
- Sons : uniquement ceux de la roue. Contrôles de fenêtre façon Windows, pas de pastilles macOS
