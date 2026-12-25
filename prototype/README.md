# From Diagram to Simulation: Computer Vision for Interpreting Physics Diagrams into Interactive Models

A local browser-based prototype that converts introductory physics diagrams into editable JSON and uses that JSON to run predefined interactive p5.js simulations.

The core design constraint is that the vision-language model does not generate executable simulation code. It only produces structured JSON. The browser then normalizes, validates, and dispatches that JSON to trusted simulation templates.

## Project overview

This project explores whether an off-the-shelf vision-language pipeline can convert images of common introductory physics diagrams into structured representations that are accurate enough to drive usable interactive simulations without training a custom computer vision model.

The current prototype supports four diagram categories:

1. Incline plane
2. Projectile motion
3. Spring-mass system
4. DC resistive circuit

The app runs entirely in the browser. It uses JavaScript, p5.js, hand-written JSON schemas, prompt-based extraction, rule-based normalization, validation logic, and predefined simulation templates.

## Research motivation

Physics diagrams often encode a mixture of visual structure, mathematical assumptions, and disciplinary conventions. A useful diagram-to-simulation system cannot simply describe an image. It must extract enough structure to support physically meaningful interaction while keeping the result interpretable and editable.

This project is built around two questions:

1. Can an off-the-shelf vision-language model extract structured information from common physics diagrams well enough to produce usable simulations?
2. What constraints are needed so AI-generated simulations preserve physics fidelity while remaining transparent and modifiable by students?

The working answer in this prototype is a constrained pipeline:

![Pipeline Diagram](ImageToSimulation.png)

The model interprets the diagram. The browser owns the physics, validation, rendering, and interactivity.

## Current status

This is a proof-of-concept local demo. It is not a deployed web application.

Implemented:

- Image upload and preview
- OpenAI API call from browser JavaScript
- Diagram classification
- JSON extraction for incline plane, projectile motion, spring-mass, and circuits
- Editable JSON contract
- Test JSON configurations for all supported modes
- Simulation dispatcher
- p5.js simulations for all supported modes
- Circuit-specific multi-stage extraction pipeline
- Formal circuit extraction schemas for components, connectivity, and graph critique
- Circuit canonicalization from staged extraction output into a stable app representation
- Circuit normalization, validation, and solving
- Solver preflight checks for missing sources, missing loads, missing ground, invalid voltage sources, disconnected subgraphs, and unsupported active elements
- Improved singular-matrix messages with likely causes
- Interactive sliders, toggles, overlays, vectors, readouts, visual annotations, and circuit debug overlays

## Important security note

This project sends OpenAI API requests directly from the browser. That means the API key is exposed to the local page runtime. This is acceptable only for a private local demo. This version should not be made public without adding a backend or another secure key-handling approach.

## Requirements

- A modern browser
- Internet access to the OpenAI API
- An OpenAI API key

No Node build system is required. The project is plain HTML, CSS, and JavaScript.

## Quick start

Open the `index.html` file in a browser.

Some browsers restrict local file behavior. If that is the case, start a local static server from the project root:

```bash
python -m http.server 8000
```

Then open:

```text
http://localhost:8000
```

You can also use a VS Code Live Server extension or another static server.

## Basic use

1. Open the app in a browser.
2. Upload a physics diagram image.
3. Enter an API key.
4. Use the preselected OpenAI VLM model or change it.
5. Click **Classify + Extract JSON**.
6. Review or edit the generated JSON contract.
7. Click **Run Simulation**.
8. Use sliders, toggles, pause/play, overlay, vector controls, and debug controls to inspect the simulation.

You can also click one of the built-in test buttons:

- Test incline
- Test projectile
- Test spring
- Test circuit

These load hardcoded JSON configurations from `js/testConfigs.js`.

## Directory structure

The current project structure is:

```text
├── README.md
├── app.js
├── index.html
├── styles.css
├── js
│   ├── api.js
│   ├── circuitCanonicalizer.js
│   ├── circuitDefaults.js
│   ├── circuitSchema.js
│   ├── circuitSolver.js
│   ├── circuitValidator.js
│   ├── dispatcher.js
│   ├── normalizers.js
│   ├── schemas.js
│   ├── state.js
│   ├── testConfigs.js
│   ├── ui.js
│   └── utils.js
├── prompts
│   ├── circuitPrompts.js
│   └── prompts.js
└── simulations
    ├── circuit.js
    ├── incline.js
    ├── projectile.js
    └── spring.js
```

## High-level architecture

The app is organized as a small browser application using a shared global namespace:

```js
window.PhysicsApp = window.PhysicsApp || {};
```

Each file attaches one part of the system to `window.PhysicsApp`.

This avoids a build step and makes the project easy to run as a static site. The tradeoff is that script loading order matters.

The system has six main layers:

1. User interface layer
2. API and prompt layer
3. JSON schema layer
4. Normalization and canonicalization layer
5. Dispatch and simulation layer
6. Circuit graph, validation, critique, and solver layer

## Runtime pipeline

### 1. User interface

`index.html` defines the three-panel interface:

1. Image and extraction
2. JSON contract
3. Simulation

The UI includes:

- Image upload input
- Image preview
- API key input
- Model input
- Classify and extract button
- Classify-only button
- Run simulation button
- Reset button
- Test config buttons
- Editable JSON textarea
- Simulation canvas container
- Controls container
- Overlay toggle
- Vector/force toggle
- Pause/play button
- Circuit debug toggles for boxes, terminals, nodes, branches, and wire paths

`styles.css` controls the responsive layout, panels, buttons, code editor area, simulation frame, and control rows.

`js/ui.js` centralizes DOM access and reusable UI widgets such as sliders and checkboxes.

### 2. App bootstrap

`app.js` initializes the app after page load. It:

- Calls `ui.init()`
- Binds button and input events
- Loads the default incline test JSON
- Handles image upload
- Sends classify/extract requests
- Runs simulations from the JSON textarea
- Toggles pause/play
- Toggles image overlay and vector display
- Loads test configurations

The image upload path converts the uploaded file to a base64 data URL and records the image dimensions.

### 3. API layer

`js/api.js` contains the OpenAI API integration.

The main function is:

```js
callOpenAIJSON({ apiKey, model, prompt, imageDataUrl, schemaName, schema })
```

It sends a request to the OpenAI Responses API with:

- A text prompt
- The uploaded image
- A requested JSON output format
- `store: false`

For mechanics diagrams, the app uses strict JSON Schema outputs when a schema is supplied.

For circuits, the app now uses a staged, schema-constrained extraction pipeline:

1. Extract visible electrical components and their terminals.
2. Extract connectivity, wires, nodes, branches, measurements, and ambiguities using the component extraction from step 1.
3. Build a canonical circuit representation using `js/circuitCanonicalizer.js`.
4. Normalize the canonical circuit through `js/normalizers.js` and `js/circuitDefaults.js`.
5. Validate and attempt to solve the circuit.
6. If graph validation, ambiguities, or solve failures are present, optionally run a graph critique step.

This staged structure makes the circuit pipeline more stable than a single monolithic prompt because visual component recognition and electrical graph inference are separated.

### 4. Prompt layer

The prompt files are separated from the runtime API code.

#### `prompts/prompts.js`

Contains prompts for:

- Classification
- Incline-plane extraction
- Projectile-motion extraction
- Spring-mass extraction

The classification prompt restricts outputs to:

```text
incline_plane
projectile_motion
spring_mass
circuit
unsupported
```

The mechanics extraction prompts instruct the model to:

- Return valid JSON only
- Avoid generating code
- Avoid inventing hidden physics values
- Use `null` for values not visible in the diagram
- Estimate visual geometry when appropriate
- Keep the output minimal

#### `prompts/circuitPrompts.js`

Contains circuit-specific prompts for:

- Component extraction
- Connectivity extraction
- Graph checking

The circuit prompts separate visual symbol detection from graph extraction. This was added because circuit diagrams require both object localization and electrical connectivity. A single monolithic prompt tends to mix component boxes, wire paths, node inference, and solver assumptions.

The component extraction step asks for:

- Component ids
- Component types
- Labels
- Values if visible
- Bounding boxes tightly around component symbols
- Terminal points where components connect to wires
- Terminal side information
- Polarity for voltage sources
- Switch state
- Component confidence values
- Ambiguities for unclear symbols, values, terminals, polarity, or switch state

The component prompt also tells the model not to extract ordinary wires, junction dots, node labels, or text labels as components. Normal textbook junction dots are treated as node evidence, not as separate components.

The connectivity step asks for:

- Wires
- Wire paths
- Connected terminal ids
- Nodes
- Branches
- Measurements
- Ambiguities

The connectivity step must use the exact component ids and terminal ids from the component extraction step. It should not rename components or terminals.

The graph checking prompt is used after local validation and solving. It receives the local graph validation result, solver result, and canonical circuit JSON, then returns a structured critique with errors, warnings, and likely fixes.

## JSON contracts

Every simulation mode uses a JSON contract with a `diagram_type` field.

Supported values:

```json
"incline_plane"
"projectile_motion"
"spring_mass"
"circuit"
"unsupported"
```

The JSON contract is intentionally editable. The user can inspect or modify the extracted structure before running the simulation.

### Incline-plane contract

Core fields:

```json
{
  "diagram_type": "incline_plane",
  "image": {
    "width_px": 800,
    "height_px": 500
  },
  "detected_elements": {
    "ramp": {
      "angle_deg": 24,
      "downhill_direction": "left_to_right",
      "bottom_point_px": [650, 400],
      "length_px": 610
    },
    "block": {
      "present": true,
      "position_along_ramp_0_to_1": 0.42
    }
  },
  "parameters": {
    "mass_kg": null,
    "friction_coefficient": null,
    "initial_velocity_m_s": null,
    "gravity_m_s2": 9.8
  },
  "missing_fields": []
}
```

### Projectile-motion contract

Core fields:

```json
{
  "diagram_type": "projectile_motion",
  "image": {
    "width_px": 800,
    "height_px": 500
  },
  "detected_elements": {
    "launch": {
      "point_px": [110, 390],
      "angle_deg": 42
    },
    "trajectory": {
      "present": true
    }
  },
  "parameters": {
    "initial_velocity_m_s": null,
    "launch_height_m": null,
    "gravity_m_s2": 9.8
  },
  "missing_fields": []
}
```

### Spring-mass contract

Core fields:

```json
{
  "diagram_type": "spring_mass",
  "image": {
    "width_px": 800,
    "height_px": 500
  },
  "detected_elements": {
    "spring": {
      "orientation": "horizontal",
      "anchor_point_px": [130, 250],
      "length_px": 230
    },
    "mass": {
      "present": true,
      "center_px": [420, 250]
    }
  },
  "parameters": {
    "mass_kg": null,
    "spring_constant_N_m": null,
    "damping_coefficient": null,
    "initial_displacement_m": null,
    "initial_velocity_m_s": null
  },
  "missing_fields": []
}
```

### Circuit contract

Circuit mode uses a canonical app representation built from two schema-constrained model outputs:

1. Component extraction
2. Connectivity extraction

The model does not directly produce the final canonical object. The canonicalizer builds it.

Core canonical fields:

```json
{
  "schema_version": "circuit_v1",
  "diagram_type": "circuit",
  "circuit_kind": "dc_resistive",
  "image": {
    "width_px": 800,
    "height_px": 500
  },
  "coordinate_system": {
    "origin": "top_left",
    "x_axis": "right",
    "y_axis": "down",
    "units": "px"
  },
  "components": [],
  "nodes": [],
  "branches": [],
  "wires": [],
  "measurements": [],
  "defaults": {
    "resistance_ohm": 100,
    "bulb_resistance_ohm": 50,
    "voltage_V": 9,
    "current_A": 0.1
  },
  "ambiguities": [],
  "validity": {
    "status": "unchecked",
    "can_simulate": false,
    "messages": []
  },
  "extraction_debug": null
}
```

The circuit contract separates:

- Components: physical electrical symbols
- Terminals: connection points on components
- Wires: visual wire paths
- Nodes: electrically equivalent connection groups
- Branches: graph edges associated with components
- Measurements: extracted labels or values associated with components or branches
- Ambiguities: uncertain extraction decisions
- Extraction debug: intermediate component extraction, connectivity extraction, validation results, solver validation, and graph critique

This lets the renderer draw the original circuit layout while the solver operates on the electrical graph.

## Circuit extraction and canonicalization

Circuit handling is the most developed part of the current architecture.

### Stage 1: component extraction

The first circuit API call extracts only visible physical components. It should not solve the circuit and should not infer the graph.

Expected output includes:

- `diagram_type`
- `circuit_kind`
- `image`
- `components`
- `ambiguities`

Each component includes:

- `id`
- `type`
- `label`
- `value`
- `state`
- `enabled`
- `polarity`
- `bbox_px`
- `terminals`
- `orientation`
- `confidence`

Each terminal includes:

- `id`
- `point_px`
- `side`
- `confidence`

This stage is responsible for tight component bounding boxes and correct terminal placement.

### Stage 2: connectivity extraction

The second circuit API call receives the component extraction from stage 1. It then extracts the electrical graph.

Expected output includes:

- `diagram_type`
- `circuit_kind`
- `image`
- `wires`
- `nodes`
- `branches`
- `measurements`
- `ambiguities`

Each branch includes:

- `id`
- `component_id`
- `from_terminal`
- `to_terminal`
- `from_node`
- `to_node`
- `role`
- `confidence`

This stage is responsible for deciding which terminals belong to the same node and which component branches connect which nodes.

### Stage 3: canonicalization

`js/circuitCanonicalizer.js` merges component extraction and connectivity extraction into a canonical `circuit_v1` object.

It handles:

- Stable component ids
- Stable terminal ids
- Stable node ids
- Mapping raw terminal ids into canonical terminal ids
- Mapping raw component ids into canonical component ids
- Mapping raw node ids into canonical node ids
- Normalizing component values, states, polarity, bounding boxes, terminals, orientation, and confidence
- Normalizing nodes, wires, branches, measurements, and ambiguities
- Adding a coordinate system
- Preserving intermediate extraction outputs in `extraction_debug`
- Removing non-solving wire junctions
- Ensuring a ground/reference node exists when possible

This canonical layer is important because model output can vary, but the renderer, validator, and solver need stable field names and stable relationships.

### Stage 4: normalization

`js/normalizers.js` detects canonical circuit objects by checking:

```js
schema_version === "circuit_v1"
```

For canonical circuits, graph repair is reduced because the canonicalizer has already built the representation. For older or non-canonical circuit objects, `js/circuitDefaults.js` can still apply more repair logic for backward compatibility.

## Circuit schemas

`js/circuitSchema.js` defines circuit-specific schemas for three structured outputs:

1. `componentExtraction`
2. `connectivityExtraction`
3. `graphCritique`

It also documents the canonical object:

```js
schema_version: "circuit_v1"
```

The API uses the component and connectivity schemas during circuit extraction. The graph critique schema is used when the app asks the model to review a problematic canonical graph.

This is a change from the earlier version of the project. Circuits are no longer just loosely parsed JSON. The current pipeline uses formal schemas for the two model-output stages, then uses rule-based JavaScript to construct the canonical simulation object.

## Normalization and validation

### `js/normalizers.js`

`normalizers.js` converts raw model JSON into stable simulation-ready configurations.

It handles:

- Missing image dimensions
- Missing geometry
- Default physics values
- Alternate field names
- Ramp direction normalization
- Spring orientation normalization
- Circuit normalization through `circuitDefaults`
- Unsupported diagram handling
- Warning generation when fields were marked missing

For example, the incline normalizer can infer angle, length, and downhill direction from ramp endpoints when available. It also applies defaults for values such as gravity.

### `js/circuitDefaults.js`

`circuitDefaults.js` applies circuit-specific defaults and repairs incomplete circuit objects where possible.

It handles:

- Component type normalization
- Battery/cell aliases
- Bulb/lamp aliases
- Default values for resistors, bulbs, voltage sources, and current sources
- Default terminal placement from component bounding boxes
- Node normalization
- Wire normalization
- Branch normalization
- Ground node selection
- Branch creation for simple components when nodes already exist
- Loose node creation for branches that reference missing nodes
- Backward compatibility for non-canonical circuit JSON

This file is important because vision-language extraction often returns partial but usable structure. The normalizer makes the downstream solver and renderer more robust.

### `js/circuitValidator.js`

`circuitValidator.js` checks whether a circuit graph is structurally usable.

It checks for:

- Missing components
- Missing nodes
- Missing branches
- Duplicate component, node, branch, wire, or terminal ids
- Unsupported component types
- Components with too few terminals
- Voltage source polarity references
- Branches that reference missing components
- Branches that reference missing nodes
- Branch terminal references that belong to the wrong component
- Branch terminal references whose node membership disagrees with the branch
- Terminals assigned to more than one node
- Terminals not assigned to any node
- Wires that reference missing terminals or nodes
- Missing ground nodes
- Multiple ground nodes
- Extraction ambiguities
- Solvable two-terminal components with no branch
- Solvable two-terminal components with more than one branch

It returns:

```json
{
  "status": "valid | warning | invalid",
  "can_simulate": true,
  "errors": [],
  "warnings": []
}
```

Warnings do not necessarily stop rendering. Errors can prevent solving.

### Solver readiness checks

`js/circuitSolver.js` adds a second validation layer before solving. It checks solve-readiness after graph validation.

It checks for:

- At least one branch
- At least one active branch
- At least one active voltage or current source
- At least one passive branch
- Exactly one ground/reference node
- At least two nodes
- Unknown components in the active solve graph
- Voltage source branches connected across the same node
- Multiple disconnected active subgraphs
- Whether an active source is connected to the active node graph
- Potential missing return paths from source positive to source negative
- Low-resistance approximations for closed switches and ammeters

The solver combines graph validation and solver validation into one result.

## Simulation dispatch

`js/dispatcher.js` is responsible for turning a JSON object into a running simulation.

Its main function is:

```js
runSimulationFromJSON(rawConfig)
```

It:

1. Normalizes the raw JSON.
2. Validates the normalized config.
3. Clears any existing p5 sketch.
4. Stores the current config in global state.
5. Updates the UI.
6. Calls the appropriate simulation function.

Dispatch table:

```js
incline_plane       -> simulations.runInclinePlane(config)
projectile_motion   -> simulations.runProjectileMotion(config)
spring_mass         -> simulations.runSpringMass(config)
circuit             -> simulations.runCircuit(config)
```

## Simulation implementation details

All simulations are implemented as p5.js sketches. Each simulation file creates its own controls and attaches a canvas to the shared `simulationContainer`.

### Incline-plane simulation

```text
simulations/incline.js
```

Main features:

- Textbook-style right-triangle ramp
- Adjustable angle
- Adjustable downhill direction
- Adjustable friction coefficient
- Adjustable mass
- Adjustable initial velocity
- Adjustable starting position
- Adjustable gravity
- Static and kinetic friction handling
- Gravity, normal force, downhill component, and friction vectors
- Image overlay option
- Numeric readout

The geometry is derived from:

- Ramp angle
- Ramp length in pixels
- Downhill direction
- Lower endpoint of the ramp
- Block position along the ramp

The simulation uses one-dimensional motion along the ramp. Position is stored as a normalized value from 0 to 1 along the ramp. Velocity is measured in meters per second. The visual ramp length is converted to an approximate physical length using a pixels-to-meters scale.

The core acceleration logic is:

```text
gravity along ramp = g sin(theta)
maximum friction acceleration = mu g cos(theta)
```

If the block is moving, kinetic friction opposes the velocity. If the block is nearly stationary and the downhill gravitational component is less than maximum static friction, the block remains at rest.

### Projectile-motion simulation

```text
simulations/projectile.js
```

Main features:

- Adjustable launch angle
- Adjustable initial speed
- Adjustable launch height
- Adjustable gravity
- Trail dots
- Trajectory preview
- Launch platform
- Height measurement
- Angle marker
- Velocity vector components
- Time-in-air readout
- Image overlay option

The simulation uses standard constant-acceleration projectile equations:

```text
x(t) = v0 cos(theta) t
y(t) = h0 + v0 sin(theta) t - 0.5 g t^2
```

Impact time is computed by solving:

```text
0 = h0 + v0 sin(theta) t - 0.5 g t^2
```

The positive root is used:

```text
t_impact = (v0 sin(theta) + sqrt((v0 sin(theta))^2 + 2 g h0)) / g
```

The simulation stops at impact. The readout reports launch speed, angle, height, current time, time in air, horizontal velocity, vertical velocity, and horizontal pixel position.

### Spring-mass simulation

```text
simulations/spring.js
```

Main features:

- Horizontal or vertical orientation
- Adjustable mass
- Adjustable spring constant
- Adjustable damping
- Adjustable gravity
- Adjustable initial displacement
- Adjustable initial velocity
- Natural length marker
- Equilibrium marker
- Spring force vector
- Gravity vector
- Velocity vector
- Displacement measurement
- Wave/history panel showing oscillation over time
- Period and frequency readouts
- Image overlay option

The simulation models a damped spring-mass system using a simple time-stepped integration.

Coordinate convention:

- Horizontal spring: positive displacement stretches the spring to the right.
- Vertical spring: positive displacement stretches the spring downward.

The equation of motion is:

```text
a = gravityAlongSpring - (k / m) x - damping v
```

For a horizontal spring, `gravityAlongSpring` is zero. For a vertical spring, `gravityAlongSpring` is `g`, which shifts the equilibrium position downward.

The equilibrium displacement is:

```text
x_eq = m g_along_spring / k
```

The simulation also computes approximate undamped and damped angular frequencies:

```text
omega_0 = sqrt(k / m)
omega_d = sqrt(max(0, omega_0^2 - dampingRate^2))
```

The displayed period and frequency come from `omega_d` when finite.

### Circuit simulation

```text
simulations/circuit.js
```

Main features:

- Visual circuit rendering from JSON components and wires
- Click-to-select circuit components
- Resistor value slider
- Voltage source value slider
- Voltage source enable toggle
- Switch open/closed toggle
- Resistor-to-bulb toggle
- Bulb brightness visualization
- Current dots moving around wires and components
- Current arrows
- Component labels
- Branch current, voltage, and power labels
- Circuit status readout
- Image overlay option
- Debug overlays for component boxes, terminals, nodes, branches, and wire paths

Circuit mode is built around two representations:

1. Visual representation: components, bounding boxes, terminals, wires, and wire paths.
2. Electrical graph: nodes and branches.

The renderer uses the visual representation. The solver uses the graph representation.

The renderer also keeps the JSON textarea synchronized with component edits. For example, if the user selects a resistor and changes its resistance slider, the circuit is recomputed and the edited JSON is written back to the textarea.

## Circuit solver algorithm

```text
js/circuitSolver.js
```

The circuit solver uses a basic Modified Nodal Analysis style formulation for DC resistive circuits.

Supported active elements include:

- Resistors
- Bulbs, modeled as resistors
- Switches, modeled as very small resistance when closed
- Ammeters, modeled as very small resistance
- Voltage sources
- Current sources

Ignored or non-solving elements include:

- Voltmeters, treated as no-current branches
- Unknown components
- Wire junction marker components
- Open switches
- Disabled voltage sources
- Disabled current sources

The solver workflow is:

1. Run graph validation.
2. Run solver-readiness validation.
3. Combine graph and solver validation.
4. Stop early if the circuit cannot be simulated.
5. Select active branches.
6. Select a ground node.
7. Index all non-ground nodes.
8. Identify independent voltage source branches.
9. Build a linear system.
10. Stamp resistors, bulbs, switches, and ammeters as conductances.
11. Stamp current sources into the right-hand side vector.
12. Stamp voltage sources with additional current unknowns.
13. Add a tiny conductance to ground for numerical stability.
14. Solve the matrix using Gaussian elimination.
15. Compute node voltages.
16. Compute branch currents, voltages, power, and bulb brightness.
17. If solving fails, return likely causes such as floating subcircuits, voltage-source loops, missing return paths, or underconstrained graphs.

For a resistor-like branch:

```text
I = (V_from - V_to) / R
P = V I
```

For a voltage source, current is recovered from the extra MNA unknown associated with that source.

For a bulb, brightness is derived from power in the solver and from voltage in the renderer. This makes brightness visibly responsive even when power values are small.

## Algorithms and models used

### Vision-language model

The project uses an off-the-shelf vision-language model through the OpenAI API.

The model is used for:

- Diagram classification
- Visual element extraction
- Parameter extraction
- Circuit component extraction
- Circuit connectivity extraction
- Optional graph critique for problematic circuit graphs

The model is not trained or fine-tuned in this project.

### Structured output

The mechanics diagram modes use JSON Schema-constrained outputs. The goal is to make the output machine-readable and reduce post-processing failures.

The current circuit pipeline also uses formal structured output schemas, but it does so in stages rather than asking the model to directly produce the final simulation object.

Circuit structured outputs:

1. `componentExtraction`: visible circuit components and terminals
2. `connectivityExtraction`: wires, nodes, branches, measurements, and ambiguities
3. `graphCritique`: optional structured critique of graph and solver problems

The final canonical circuit representation is built locally by `js/circuitCanonicalizer.js`. This keeps the model responsible for interpretation while keeping the browser responsible for stable representation, validation, and simulation.

### Rule-based post-processing

The app uses rule-based JavaScript code to:

- Normalize raw model output
- Apply safe defaults
- Repair missing but inferable fields
- Canonicalize circuit ids and graph references
- Validate structure
- Check solver readiness
- Map diagram types to simulation templates
- Prevent unsupported diagrams from being run as valid simulations

### Physics algorithms

The simulations use standard introductory physics models:

- Incline plane: force decomposition, friction, one-dimensional kinematics along ramp
- Projectile motion: constant acceleration kinematics
- Spring-mass: Hooke's law with damping and optional gravity along the spring axis
- Circuits: DC resistive Modified Nodal Analysis

### Rendering algorithms

The simulations use p5.js drawing primitives:

- Lines, arcs, polygons, circles, rectangles
- Vector arrows
- Dotted trails
- Overlays
- Component-specific drawing functions
- Debug overlays
- Continuous p5 draw loops

The simulations are educational visualizations rather than high-fidelity numerical solvers.

## Design constraints

The project intentionally uses constraints to preserve interpretability and physics fidelity.

### The model returns JSON only

The model is never asked to generate JavaScript or executable simulation code. This reduces the risk of invalid, unsafe, or physically inconsistent code.

### The browser chooses the simulation template

The only valid simulation types are those explicitly supported by the app. Unknown diagrams return `unsupported`.

### The JSON contract is editable

The user can inspect and correct the extracted representation before running it.

### Missing physics values are not invented

Prompts ask the model to use `null` when values are not visible. The app then applies defaults or records missing fields.

### Rule-based code owns the physics

The physics behavior is implemented in deterministic JavaScript, not generated by the model.

### Validation is explicit

Circuit graphs are checked for missing references, missing terminals, invalid branch references, ambiguous extraction, disconnected active subgraphs, missing active sources, missing passive loads, missing ground, invalid voltage-source branches, and solve-readiness.

### Circuit extraction is staged

Circuit interpretation is separated into component extraction, connectivity extraction, canonicalization, validation, solving, and optional critique. This makes errors easier to inspect and repair.

## File-by-file explanation

### Root files

#### `index.html`

Defines the app structure and loads all scripts. The order matters because each script attaches to the global `window.PhysicsApp` object.

Current script order:

```text
prompts/prompts.js
prompts/circuitPrompts.js
js/state.js
js/testConfigs.js
js/utils.js
js/schemas.js
js/circuitSchema.js
js/circuitCanonicalizer.js
js/ui.js
js/normalizers.js
js/api.js
simulations/incline.js
simulations/projectile.js
simulations/spring.js
js/circuitDefaults.js
js/circuitValidator.js
js/circuitSolver.js
simulations/circuit.js
js/dispatcher.js
app.js
```

#### `app.js`

Bootstraps the application, binds UI events, handles image upload, and connects buttons to the API and dispatcher.

#### `styles.css`

Defines layout, panel styling, buttons, control rows, JSON editor styling, simulation canvas container, and responsive behavior.

#### `README.md`

This documentation file.

### `js/`

#### `state.js`

Stores global runtime state:

- Uploaded image
- Uploaded image size
- Current JSON config
- Current p5 sketch
- Pause state
- Overlay toggle
- Vector toggle
- Active simulation type

#### `utils.js`

Provides small helper functions:

- Deep clone
- Clamp
- Radians/degrees conversion
- File-to-base64 conversion
- Image size extraction
- Response output text extraction
- JSON parsing from text
- Numeric defaults
- Point defaults
- Decimal-place inference for sliders

#### `ui.js`

Centralizes DOM references and UI helper methods.

Important functions:

- `init()`
- `setJSON(config)`
- `getJSON()`
- `setMessage(message, kind)`
- `setStatus(message, kind)`
- `setBusy(isBusy, label)`
- `setActiveSimulation(type)`
- `clearSimulationArea()`
- `showEmptySimulationMessage()`
- `createSliderControl(...)`
- `createCheckboxControl(...)`

#### `schemas.js`

Defines JSON schemas for:

- Classification
- Incline plane
- Projectile motion
- Spring-mass

These schemas are passed to the API layer for structured model output.

#### `circuitSchema.js`

Defines circuit-specific structured output schemas for:

- Component extraction
- Connectivity extraction
- Graph critique

It also documents the canonical `circuit_v1` representation. The model does not directly produce the final canonical representation. The canonicalizer builds it locally.

#### `circuitCanonicalizer.js`

Builds the canonical circuit representation from the two staged circuit extraction outputs.

It normalizes:

- Component ids
- Terminal ids
- Node ids
- Branch references
- Wire references
- Values
- Polarity
- States
- Orientations
- Measurements
- Ambiguities
- Extraction debug information

It also removes non-solving wire junctions and ensures a usable ground node when possible.

#### `normalizers.js`

Turns raw extracted JSON into simulation-ready configs and validates top-level diagram types.

For circuits, it passes the object through `circuitDefaults.applyCircuitDefaults(...)`. Canonical circuits use reduced repair behavior because the canonicalizer has already built the graph.

#### `api.js`

Calls the OpenAI API and implements the classify/extract pipeline.

For circuits, it implements:

- `extractCircuitComponents()`
- `extractCircuitConnectivity(componentExtraction)`
- `mergeCircuitExtraction(componentExtraction, connectivityExtraction)`
- `extractCircuit()`
- `maybeCritiqueCircuit(circuitConfig)`

#### `dispatcher.js`

Routes normalized JSON configs to the correct simulation function.

#### `testConfigs.js`

Contains built-in example JSON configs for all supported simulation modes.

#### `circuitDefaults.js`

Normalizes and repairs circuit configs, especially older or non-canonical circuit JSON.

#### `circuitValidator.js`

Checks circuit graph structure.

#### `circuitSolver.js`

Solves DC resistive circuits using a simple MNA-style linear system and performs solver-readiness checks before solving.

### `prompts/`

#### `prompts.js`

Contains the general classification and mechanics extraction prompts.

#### `circuitPrompts.js`

Contains circuit-specific component extraction, connectivity extraction, and graph-checking prompts.

### `simulations/`

#### `incline.js`

p5.js incline-plane simulation.

#### `projectile.js`

p5.js projectile-motion simulation.

#### `spring.js`

p5.js spring-mass simulation.

#### `circuit.js`

p5.js circuit renderer and interactive circuit editor.

It handles:

- Component drawing
- Wire drawing
- Current dots
- Current arrows
- Component selection
- Sliders and toggles
- Bulb brightness
- Circuit readout
- Debug overlays

## Known limitations

### API key exposure

The current project is local-only and sends API calls directly from browser JavaScript.

### Model output can be wrong

The model can misclassify diagrams, return loose bounding boxes, miss labels, infer incorrect connections, or assign terminals to the wrong nodes.

### Circuit extraction is still fragile

Circuit graphs require both visual recognition and connectivity reasoning. The staged schema pipeline helps, but extracted bounding boxes, terminals, wires, and nodes may still require manual correction.

### Circuit critique is advisory

The graph critique step can help explain likely issues, but local validation and the local solver remain the source of truth for whether a circuit can run.

### Circuit solver scope is limited

The solver supports DC resistive circuits. It does not model capacitors, inductors, transient behavior, AC analysis, diode behavior, transistor behavior, or non-linear bulbs.

### Ideal components are approximated

Closed switches and ammeters are modeled as very small resistances. This is acceptable for a classroom visualization, but it is not a full circuit simulator.

### Pixel geometry is approximate

The model estimates geometry from images. The simulations use those values for visualization, not precise measurement.

### No backend

The local static architecture is useful for a short demo, but it is not appropriate for deployment.

## Project contribution

The main contribution is a working prototype for constrained diagram-to-simulation conversion. It shows how a vision-language model can be used as an interpreter without handing over control of the simulation code or physics model.

The updated circuit pipeline adds a more formal intermediate representation. Circuits are now handled through schema-constrained extraction, canonicalization, graph validation, solver preflight checks, and optional critique. This makes the circuit mode more inspectable, more stable, and easier to debug than the earlier single-pass JSON approach.
