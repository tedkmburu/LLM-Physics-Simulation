# Vector Lab

Photograph a hand-drawn physics sketch, then drop, paste or upload the image to turn it into an interactive simulation. The searchable library includes 40 experiments. The model supplies data and the local app supplies the equations and renderer.

## Start

Use Node.js 22.13+ or Node 24. No package installation is needed.

1. Copy `.env.example` to `.env` if you don't already have one.
2. Set `OPENAI_API_KEY=your_key_here` in `.env`. The server reads the file on each image run. An exported shell key takes precedence.
3. Run `npm start` from the project directory and open [Vector Lab](http://127.0.0.1:4176). Set the shell variable `PORT` to change the port.

Examples, manual edits, and replay work without a key. Node may print an experimental SQLite warning.

## Get started

The workspace opens with sketch instructions. Nothing plays or gets saved until you run a sketch, open an example or choose a saved simulation. **Try the pendulum** opens a local experiment without an API request. **New sketch** returns to the guide.

## Run a diagram

Drop, paste, or choose a PNG, JPEG, or WebP up to 20 MB. Click **Run simulation** once. The server sends the resized image to GPT-6.1 Terra using one Responses API request with low reasoning effort and structured output. This uses your API account. Selecting an image alone makes no model request.

Check the assumptions in the controls and measurements below the scene. Use sliders or numeric fields, pause and scrub in time, or restore the starting values. Very short and long runs start at an adjusted playback rate. Static models update as you change inputs. **Review / edit JSON** is optional. For example, try this configuration.

```json
{ "type": "pendulum", "params": { "length": 1.5, "angle": 55 } }
```

See [catalog.js](catalog.js) and [experiments.js](experiments.js) for each model's keys, defaults, ranges and units. The app rejects unsupported inputs. An image can be misread or mapped to a simplified model. Scenes are schematic, axes can use different scales, arrows indicate direction and the optional overlay is for visual comparison.

| Area        | Models                                                                                                                                                                                       |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mechanics   | Projectile, incline with friction, nonlinear rigid pendulum, damped spring, head-on collision, Atwood pulley, uniform circular motion, free fall with optional quadratic drag, bouncing ball |
| Mechanics   | Rolling cylinder, lever balance, flywheel, elevator scale, coupled springs, conical pendulum, energy on a track, force addition                                                              |
| Astronomy   | Elliptical orbit, binary stars                                                                                                                                                               |
| Waves       | Traveling sinusoid, standing wave with fixed ends, wave beats, Doppler effect                                                                                                                |
| Optics      | Thin lens, refraction with total internal reflection, double slit, plane mirror, curved mirror                                                                                               |
| Electricity | Simple series or parallel DC, mixed DC network, charging or discharging RC, Coulomb force, magnetic deflection, rotating coil                                                                |
| Thermal     | Newton’s cooling, isothermal gas compression                                                                                                                                                 |
| Fluids      | Hydraulic press, water jet, fluid pressure, buoyancy at equilibrium                                                                                                                          |

## Manipulate a scene

Use a mouse, pen or finger on the diagram. Dashed rings mark draggable objects and the hint under the scene describes what to try. Pull a pendulum or spring and release it, drag a force arrow, slide the weights on a lever, or push down a piston. In circuits, tap switches and drag sources and loads vertically. Measurements and numeric controls update during the gesture. A completed change creates one history record. Press Escape during a drag to cancel.

## Experiment with circuits

The workspace opens with a parallel circuit. Flip the switch directly on the diagram, then select a bulb to change its resistance or swap it for a resistor. Change the connection to series and compare the two brightness levels. The component panel also has keyboard-accessible buttons for the individual parts. Select a source to change its value or turn it off.

Bulb glow follows dissipated power in an ideal fixed resistance. Dots and arrows indicate conventional current. **Circuit display** can reverse their direction for electron flow and show terminals, nodes, branches, wire paths and component bounds. Particle speed is illustrative. Pausing freezes the animation while measurements continue to respond to edits. Negative power indicates a source delivering energy. Turning a voltage source off sets its voltage to zero.

**DC network** includes a mixed circuit with a meter. When available, image extraction supplies terminal coordinates in each branch’s `at` array, ordered as `[ax, ay, bx, by]` in a 0–1000 coordinate system. The renderer routes wires between terminals sharing a node. Layout and wire paths are approximate, especially for crowded diagrams or missing coordinates.

The DC network uses modified nodal analysis for up to ten branches. Node 0 is ground. Each branch has a kind and two endpoints `a` and `b`. Current is positive from a to b. Kinds are V, I, R, B, S, A and M for voltage source, current source, resistor, resistive bulb, switch, ammeter and voltmeter. Numeric parameters use the kind and one-based branch position. See [network.js](network.js). Open switches can disconnect a circuit and leave voltages undefined.

## History and privacy

Selecting a photo only prepares it in the browser. **Run simulation** starts a local record when the server receives the sketch. Failed attempts keep the image and whatever evidence was available. Retrying creates a separate run. Examples, applied JSON, completed parameter changes and bookmarks also create local records. Reopening a saved simulation replays its initial conditions without another model request.

Search History by code (for example `VL-000060`) or simulation name. Select a card to compare the sketch, extracted data, inferred values, defaults and final simulation settings. Use **Copy code** to reference a run on this computer. Older entries retain their original settings. When an old default conflicts with a clear lens or spring description, **Open corrected copy** saves a separate local version.

Processing time covers server receipt through extraction and validation. Image preparation and request duration are recorded separately when available. Estimated USD cost uses reported token counts and [standard pricing](https://developers.openai.com/api/docs/models/gpt-6.1-terra) at the time of implementation, including cache reads and 30-minute cache writes when reported. Local actions cost zero. Missing usage and historical timings are marked unavailable. Diagnostics can include file name, dimensions, raw output, prompt, schema, request identifiers, usage, errors, and links to source runs.

The local SQLite database at `.data/history.sqlite` contains the same JPEG sent to the model, up to 1920 pixels on the longest side. Variations share image data. The server requests `store: false`. History is local and unencrypted. The server listens on loopback and has no sign-in. Use it on a trusted computer. Keep the key and database private and avoid serving the repository through a static web server.

## Development

Run `npm test` for the physics and local HTTP tests. These use a mock model and in-memory storage. The archived [original prototype](prototype/README.md) is excluded from the local web server. Its old configuration format and browser-side API workflow are separate from Vector Lab.
