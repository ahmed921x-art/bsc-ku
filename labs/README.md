# Virtual Biology Labs — المختبرات الافتراضية

Ten interactive laboratories for the Biological Sciences Club, Kuwait University.
Static site, vanilla ES modules, no build step. Three.js is loaded from `virtual-lab/vendor/` through the import map in `lab.html`.

| Page | Purpose |
|---|---|
| `labs.html` (also `/labs/`) | Hub: search, filters, progress, achievements, student name, instructor review, backup/restore, limitations |
| `lab.html?id=<lab-id>` | Lab shell: Introduction → Experiment (3D bench + 2D controls) → Results → Assessment → Completion/certificate |

## Files

```
labs/css/labs.css        all styles (hub + lab shell + bench)
labs/js/registry.js      list of labs (id, discipline, difficulty, module path, icon)
labs/js/engine.js        lab shell, protocol engine, notebook, results, quiz, certificate, report export
labs/js/bench3d.js       3D bench (Three.js): picking, drag/drop, menus, tags, views, surface forwarding
labs/js/models3d.js      shared 3D equipment models (microscope, beakers, spectrophotometer, …)
labs/js/charts.js        SVG line/bar charts
labs/js/progress.js      localStorage progress + achievements
labs/js/hub.js           labs.html
labs/js/labs/labNN-*.js  one module per laboratory
```

## Lab module contract

```js
export default {
  intro: { objective, objectives[], background (HTML), concepts[[term, def]], equipment[], safety[], simNote },
  references: [{ cite, url? }],
  initialState() { return {...} },            // randomised per run (seeded)
  steps: [{ id, title, text, hint?, why?, action, target3d?,
            validate(payload, state, ctx) → null | 'error text' | { warn } | { wait },
            onDone?(payload, state), success }],
  mount(ctx, workspaceEl) → { update(), api },  // 2D controls; api is used by the 3D bench
  get bench3d() { return bench3d; },          // optional 3D bench
  results(el, ctx) → { csv: () => ({ filename, rows }) },
  troubleshoot: [{ id, title, scenario, options, answer, explain, fix }],
  challenge: { title, intro, mount(el, ctx) },
  quiz: [{ type: 'mcq'|'calc'|'data', q, options, answer, explain }],
};
```

`ctx.act(action, payload)`: if the action belongs to the current step, the engine validates it. A string result counts as an error. `{wait}` is information only. `{warn}` completes the step with a note. Actions that belong to later steps are rejected as out of order.

### bench3d

```js
export const bench3d = {
  views: { name: { label, pos: [x,y,z], target: [x,y,z] } },
  shelf: [[label, colour]],
  targets: { stepId: objectId | (state) => objectId },   // pulsing highlight
  async build(B, ctx, api) { … B.add(id, object3d, { x, z, label, tap, drag, drop, accept, surface, keep }) … B.ready = true; },
  update(B, state) { … },                                  // called after every save
};
```

Units are metres. Use `B.menu(title, items, screenPt)` for choices, `B.tween(obj, to, ms)` / `B.animate(ms, fn)` for motion, `B.onFrame(fn)` for continuous effects, and `surface: { mesh, canvas }` to make a 2D canvas clickable on a 3D screen.

## Adding a lab

1. Write `labs/js/labs/labNN-name.js` following the contract.
2. Add an entry to `LABS` in `registry.js`.
3. Add the module to `STATIC` in `/sw.js` and bump `CACHE`.

## Data and privacy

- `bscku_vlabs_v1` (summary: status, scores, completion) is in `account.js` SECTIONS and syncs to the student's own anonymous `students/{uid}` document.
- `bscku_vlabs_work_v1` (full bench state, notebook, log) stays on the device. Students can export it from the hub.
- Instructor review reads report files locally in the browser. Nothing is uploaded.

## Scientific models (summary)

| Lab | Model |
|---|---|
| 01 Streak plate | Dilution across quadrants, Poisson colony placement, aseptic-technique contamination |
| 02 Growth curve | Logistic growth with lag and death phase, Beer–Lambert OD600 with nonlinearity |
| 03 DNA extraction | Step yields, A260/280 and A260/230 purity from contaminant carry-over |
| 04 PCR | Primer Tm (nearest-neighbour), annealing efficiency, cycle-by-cycle amplification with plateau, NTC |
| 05 Agarose gel | Log-linear migration vs fragment size and % agarose, ladder standard curve |
| 06 Photosynthesis | Light (inverse-square), CO₂ and temperature limitation of O₂ bubble rate |
| 07 Transpiration | Penman-type driving force (VPD, wind boundary layer, light-driven stomatal opening) |
| 08 Microscopy | Field of view = FN/objective, depth of field, calibration with a stage micrometer |
| 09 Histology | Procedural H&E sections at true scale with exact structure geometry for label checking |
| 10 Osmosis | Ψ = Ψs + Ψp tissue model, Boyle–van 't Hoff red-cell volume and fragility, erfc diffusion into agar |

All outputs are labelled as simulated educational data. Every lab lists its references.

## Limitations

- These are simulations, not measurements. They teach reasoning, protocol order and data analysis, not hand skills.
- The 3D benches need WebGL. The 2D controls under each bench provide the same functions.
- Certificates are club completion records, not university credit.
