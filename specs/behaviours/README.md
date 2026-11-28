# wahidyankf-www Behaviour

The canonical Gherkin corpus for `wahidyankf-www`. Ten feature files carry 45 scenario declarations and 47 expanded
scenarios. A scenario added here needs one unit binding, one integration binding or a valid `@integration-exempt`, and
one browser binding or a valid `@e2e-exempt`. `npm run test:behaviour:coverage` enforces that contract.

Each scenario carries a `# Behaviour: <ID>` comment above its `Scenario` line. Each test binds a scenario with a
`// @scenario specs/behaviours/<feature>.feature: <name>` comment.

The site's own features bind under `tests/bdd/`. `tier-env-loading.feature` describes the environment loader that was
inlined into the application during the migration and would otherwise have arrived with no corpus at all. It is here
rather than under a `libs/` corpus because this repository publishes no libraries and the module it specifies now lives
inside the app.

Local-boundary features execute the same thin adapter in two modes. Unit uses injected filesystem or environment seams;
Integration uses isolated real temporary directories, `process.env`, or child processes under the Node environment.
Browser-only scenarios carry `@integration-exempt`; local-only scenarios carry `@e2e-exempt` and name their Integration
proof. A scenario may carry both tags when each omitted boundary is independently justified and the mandatory Unit
adapter provides substantive alternative proof.

Scenario shape and cardinality belong to the specs policy; how a scenario reaches a test belongs to the TDD policy. The
as-built boundaries these scenarios exercise live in [architecture.md](../architecture.md).

The dedicated `e2e/` project recursively consumes this corpus. RHINO checks the bindings and the exemption syntax, and
Playwright generation rejects undefined, ambiguous, or unused browser bindings.

## Directory Map

- [accessibility.feature](accessibility.feature) — keyboard reachability and assistive-technology labelling across the
  site.
- [cv-export.feature](cv-export.feature) — the CV PDF export at the filesystem boundary; bound from `tests/integration/`
  with an in-memory Unit driver and real Integration driver.
- [cv.feature](cv.feature) — the CV page and its rendered record.
- [home.feature](home.feature) — the landing page and its entry points.
- [personal-projects.feature](personal-projects.feature) — the projects listing and its detail routes.
- [responsive.feature](responsive.feature) — layout across viewport widths.
- [search.feature](search.feature) — site search and its result set.
- [static-filterable-routes.feature](static-filterable-routes.feature) — the statically generated filtered portfolio
  routes.
- [theme.feature](theme.feature) — the light and dark theme toggle.
- [tier-env-loading.feature](tier-env-loading.feature) — tier env-file loading in the inlined loader module, bound at
  the unit and integration levels; the integration binding also runs a real `vite build`.
