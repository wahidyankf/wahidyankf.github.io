# Biome Plugins

GritQL plugins that `biome.json` registers under `plugins`, each with the `includes` globs it runs on. A plugin reports

its diagnostic at `error` severity, so `npm run lint` fails on a match.
