# poad permalink

`poad.json` est lu par le CLI poad (2.38.0 et plus) pour choisir la version d'engine à proposer, par canal :

```json
{
  "engine": {
    "stable": "0.28.0",
    "beta": "0.29.0-beta.1"
  }
}
```

- `stable` : la version proposée par `poad init`, `poad start` et `poad upgrade`. La baisser revient en arrière pour les nouveaux projets ; les projets existants ne changent jamais tout seuls.
- `beta` (facultatif) : proposée aux projets du canal beta (`channel = "beta"` dans `poad/config.toml`, `POAD_CHANNEL=beta` ou `poad upgrade channel=beta`), seulement si elle est plus récente que `stable`.

Sans clé `engine`, le CLI prend le dernier engine x.y.z publié sur Docker Hub. Le CLI garde la réponse 6 heures en cache.

## changelog/ : les Nouveautés de poad

Les entrées de la page publique **poad.io/changelog** (et de `/changelog.xml`, `/changelog.json`, de la fenêtre de
mise à jour d'un projet). poad.io relit ce dossier toutes les 5 minutes : une entrée ajoutée ici est en ligne sans
redéployer le site. Un fichier invalide est ignoré (poad.io garde la dernière copie valide) et refusé par la CI.

**Publier un engine = UN commit dans ce dépôt : `poad.json` + `changelog/engine/<version>.json`.**

```
changelog/
  engine/<version>.json     une version d'engine (ou une plage : "since" = la première, nom et "version" = la plus haute)
  cloud/<AAAA-MM-JJ>.json   l'hébergement poad.io, sans version d'engine
  months/<AAAA-MM>.json     « Le mois en bref », en tête d'un mois chargé
  upcoming.json             facultatif : encart « En préparation » (retirer ce qui est publié)
```

Format (tous les textes en `{ "fr": "…", "en": "…" }`) :

```json
{
  "version": "0.92.59", "since": "0.92.59", "date": "2026-12-10", "milestone": true,
  "title": { "fr": "…", "en": "…" }, "intro": { "fr": "…", "en": "…" },
  "entries": [{
    "type": "new | improved | fixed | security | deprecated",
    "breaking": true, "maturity": "preview | beta", "scope": "cloud | local | both",
    "areas": ["designer", "database", "data", "auth", "storage", "functions", "flows", "api", "realtime", "ai", "mcp", "console", "logs", "hosting", "cli"],
    "title": { "fr": "Titre parlant" }, "text": { "fr": "Une phrase : ce que ça change pour toi." },
    "action": { "fr": "Action exacte (absente = aucune ; obligatoire pour une Rupture)" },
    "slug": "entree-phare",
    "page": { "what": {}, "how": { "fr": ["étape"], "en": ["step"] }, "example": {}, "doc": "flows", "why": {} }
  }]
}
```

Écrit pour des clients, en tutoyant : rien d'interne (ni nom de service de l'engine, ni fichier du code, ni numéro de
migration, ni client ou projet, ni détail d'une faille) et seulement ce qui a été livré. `slug` + `page` donnent une
page `/changelog/<slug>` (adresse stable, jamais réutilisée) ; `doc` = identifiant d'une page de docs.poad.io.

Contrôle local : `node .github/scripts/check-changelog.mjs` (la CI le rejoue à chaque push).
