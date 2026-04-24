# AI Physics Simulation Builder

Local-only static browser demo for a computer vision final project.

## What it does

1. Upload an introductory physics diagram.
2. Classify it as one of:
   - `incline_plane`
   - `projectile_motion`
   - `spring_mass`
   - `unsupported`
3. Run a second, simulation-specific extraction prompt.
4. Return a small JSON config.
5. Let you edit the JSON.
6. Run a predefined p5.js simulation template.

The LLM never generates runnable JavaScript. It only returns JSON.

## Run

Open `index.html` in a browser.

Because this project uses classic script tags instead of ES modules, it should work from `file://` without needing a local server.

## Notes

- This intentionally calls the OpenAI API directly from browser JavaScript.
- That exposes your API key in DevTools.
- Use only for a local demo.
- Do not deploy this or commit your key.

## Main files

- `app.js`: event wiring
- `js/api.js`: two-stage OpenAI call
- `prompts/prompts.js`: classifier and extractor prompts
- `js/schemas.js`: strict JSON schemas
- `js/normalizers.js`: fills defaults and tolerates missing fields
- `js/dispatcher.js`: chooses the predefined p5.js simulation
- `simulations/incline.js`: incline plane simulation
- `simulations/projectile.js`: projectile motion simulation
- `simulations/spring.js`: spring-mass simulation


Update: incline ramps are now direction-aware. The JSON supports `detected_elements.ramp.downhill_direction` with values `left_to_right` or `right_to_left`, and the simulation includes a Downhill selector. Geometry is also shifted/scaled to stay on canvas when extraction is imperfect.
