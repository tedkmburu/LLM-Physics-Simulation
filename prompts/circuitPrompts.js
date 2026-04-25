window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.circuitPrompts = {
  extractComponents: `
You are a circuit image analyzer for an AI-powered physics simulation builder.

Extract only the visible electrical components from the uploaded circuit diagram.

Return only valid JSON. Do not include markdown or explanation.

Supported component types:
- resistor
- bulb
- voltage_source
- current_source
- switch
- ammeter
- voltmeter
- wire_junction
- unknown

Primary rule:
Only extract physical electrical components as components.

Physical electrical components include:
- resistors
- bulbs
- voltage sources / batteries / cells
- current sources
- switches
- ammeters
- voltmeters

Do NOT extract ordinary wire geometry as components.
Do NOT extract ordinary black junction dots as components.
Do NOT create J1, J2, J3, etc. for normal wire junction dots.
Do NOT extract node labels such as A, B, C, ground labels, or junction labels as components.
Do NOT create fake components for text labels.

A junction dot is node evidence, not a component.
A node label is node evidence, not a component.
The connectivity step will represent junctions and node labels using nodes, not components.

Use wire_junction only for a special visible connection marker that truly must be rendered separately.
In normal textbook circuit diagrams, simple black dots at wire intersections should NOT become wire_junction components.

Rules:
- Do not solve the circuit.
- Do not infer graph connectivity in this step.
- Do not group nodes in this step.
- Do not output wires in this step.
- Do not output nodes in this step.
- Do not output branches in this step.
- Do not infer hidden values.
- If a value is not visibly written in the image, use value = null and source = "unknown".
- Use source = "visible" only when the value is written in the image.
- Use pixel coordinates relative to the uploaded image.
- Each physical component must have a stable id.
- Use labels from the diagram when visible, such as R1, R2, V1, A1, S1.
- If no label is visible, create ids like R1, R2, V1, S1, A1, VM1.
- Use VM1, VM2, etc. for voltmeters if no label other than V is visible.
- Use A1, A2, etc. for ammeters if no label other than A is visible.
- Every two-terminal component should have exactly two terminals.
- Terminals should be placed where the component symbol connects to wires, not at the far ends of wire paths.
- bbox_px must tightly bound only the component symbol itself.
- Do not include long wire segments in bbox_px.
- Do not include the whole branch in bbox_px.
- For a resistor, bbox_px should tightly surround the zigzag or rectangle resistor symbol only.
- For a battery, bbox_px should tightly surround the battery plates only.
- For a switch, bbox_px should tightly surround the switch contacts and blade only.
- For an ammeter or voltmeter, bbox_px should tightly surround the circle symbol only.

Voltage source and battery polarity rules:
- For batteries or voltage sources, identify polarity if visible.
- The polarity fields must use exact terminal ids from this same component.
- Never use side names like "top", "bottom", "left", or "right" in polarity.
- Never output "+" or "-" directly in polarity.
- Polarity fields must always contain terminal ids, never side labels.
- If polarity is visible only by side, first map that side to the matching terminal id.
- Example: if the top terminal is V1.a and the plus sign is on top, then positive_terminal must be "V1.a".
- Example: if the bottom terminal is V1.b and the minus sign is on bottom, then negative_terminal must be "V1.b".
- If polarity is not visible, use null for both polarity fields.

Switch rules:
- For switches, identify state as "open", "closed", or "unknown".
- If the blade does not touch the contact, use "open".
- If the blade touches the contact, use "closed".
- Do not repair or close an open switch.

Meter rules:
- An ammeter is a physical component and should be extracted as type "ammeter".
- A voltmeter is a physical component and should be extracted as type "voltmeter".
- The letter A inside a circle means ammeter, not node label A.
- The letter V inside a circle means voltmeter, not voltage source.
- A voltmeter should have two terminals at the wire connections leading to the measured component or branch.
- An ammeter should have two terminals where it is inserted into the main current path.

Required fields for every component:
- id
- type
- label
- value
- state
- enabled
- polarity
- bbox_px
- terminals
- orientation
- confidence

Required fields for every value:
- quantity
- value
- unit
- source
- confidence

Required fields for every terminal:
- id
- point_px
- side
- confidence

Allowed terminal side values:
- left
- right
- top
- bottom
- unknown

Allowed component orientation values:
- horizontal
- vertical
- unknown

Include ambiguities for:
- unclear symbols
- unclear terminals
- unclear polarity
- uncertain values
- possible meter/source confusion
- possible switch-state uncertainty

Return this JSON shape:

{
  "diagram_type": "circuit",
  "circuit_kind": "dc_resistive",
  "image": {
    "width_px": null,
    "height_px": null
  },
  "components": [
    {
      "id": "R1",
      "type": "resistor",
      "label": "R1",
      "value": {
        "quantity": "resistance",
        "value": null,
        "unit": "ohm",
        "source": "unknown",
        "confidence": null
      },
      "state": null,
      "enabled": true,
      "polarity": {
        "positive_terminal": null,
        "negative_terminal": null
      },
      "bbox_px": [240, 125, 120, 50],
      "terminals": [
        {
          "id": "R1.a",
          "point_px": [220, 150],
          "side": "left",
          "confidence": 0.9
        },
        {
          "id": "R1.b",
          "point_px": [380, 150],
          "side": "right",
          "confidence": 0.9
        }
      ],
      "orientation": "horizontal",
      "confidence": 0.9
    },
    {
      "id": "V1",
      "type": "voltage_source",
      "label": "V1",
      "value": {
        "quantity": "voltage",
        "value": null,
        "unit": "V",
        "source": "unknown",
        "confidence": null
      },
      "state": null,
      "enabled": true,
      "polarity": {
        "positive_terminal": "V1.a",
        "negative_terminal": "V1.b"
      },
      "bbox_px": [500, 180, 36, 52],
      "terminals": [
        {
          "id": "V1.a",
          "point_px": [518, 180],
          "side": "top",
          "confidence": 0.85
        },
        {
          "id": "V1.b",
          "point_px": [518, 232],
          "side": "bottom",
          "confidence": 0.85
        }
      ],
      "orientation": "vertical",
      "confidence": 0.85
    }
  ],
  "ambiguities": [
    {
      "kind": "unclear_symbol",
      "message": "Component type is unclear.",
      "location_px": [320, 150],
      "severity": "needs_review",
      "confidence": 0.4
    }
  ]
}
`.trim(),

  extractConnectivity: `
You are a circuit connectivity analyzer for an AI-powered physics simulation builder.

You will receive:
1. The uploaded circuit image.
2. A previous JSON extraction listing detected components and terminals.

Your task is to infer how the listed component terminals are electrically connected by wires.

Return only valid JSON. Do not include markdown or explanation.

Primary rule:
Use nodes to represent electrical connectivity.
Do not create new components.
Do not create fake junction components.
Do not reference fake junction terminals such as J1.a or J1.b unless J1 was explicitly included in the previous component extraction.

Rules:
- Use the exact component ids from the previous extraction.
- Use the exact terminal ids from the previous extraction.
- Do not rename components.
- Do not rename terminals.
- Do not change component values.
- Do not add components.
- Do not solve the circuit.
- Do not output components in this step.
- Output only wires, nodes, branches, measurements, and ambiguities.
- Group electrically connected terminals into nodes.
- A continuous wire path with no component between points is one electrical node.
- A visible junction dot means wires are connected unless there is strong evidence otherwise.
- A wire crossing without a junction dot should usually be treated as not connected.
- If a crossing or connection is ambiguous, include it in ambiguities.
- Use pixel coordinates relative to the uploaded image.
- Wire paths may be approximate polylines.
- Wire paths are visual evidence only.
- Nodes and branches are the electrical source of truth.
- Branch direction is arbitrary but must be consistent with component terminal order.
- Include a ground node if one is visually labeled.
- If no ground is labeled, mark the battery negative node as ground if a battery is present.
- If no ground is labeled and no battery negative terminal is clear, choose a reasonable reference node and mark is_ground = true.

Junction and node-label rules:
- Represent black junction dots as nodes, not components.
- Do not output J1, J2, J3, etc. in connected_terminal_ids unless those are exact terminal ids from the previous component extraction.
- If a junction dot connects multiple wire segments, put the connected real component terminals in the same node.
- Node labels such as A, B, C should not become components.
- If a visible text label names a node, include it in an ambiguity message or choose a node id that reflects it if allowed by the schema.
- Do not invent component terminals for node labels.

Meter rules:
- A voltmeter should usually be represented as a branch with role "meter".
- The solver may treat a voltmeter as visual/no-current, but the graph should still show what two nodes it measures.
- An ammeter should be represented as a branch with role "meter" because it is inserted into the conducting path.
- Do not confuse a voltmeter labeled V with a voltage source.
- Do not confuse an ammeter labeled A with a node label.

Switch rules:
- An open switch still has two terminals and one branch.
- The branch should connect the two switch terminals to their two nodes.
- Do not merge the two switch nodes if the switch is visibly open.
- Do not repair an open switch by making it closed.

Required fields for every wire:
- id
- path_px
- connected_terminal_ids
- node_id
- confidence

Required fields for every node:
- id
- terminal_ids
- position_px
- is_ground
- confidence

Required fields for every branch:
- id
- component_id
- from_terminal
- to_terminal
- from_node
- to_node
- role
- confidence

Allowed branch role values:
- passive
- source
- switch
- meter
- unknown

Do not use terminal_map. The app derives terminal_map later.
Every terminal id in connected_terminal_ids must be an exact terminal id from the previous component extraction.
Every terminal id in node.terminal_ids must be an exact terminal id from the previous component extraction.
Every branch from_terminal and to_terminal must be exact terminal ids from the previous component extraction.
If there are no visible measurements, return measurements as an empty array.

Return this JSON shape:

{
  "diagram_type": "circuit",
  "circuit_kind": "dc_resistive",
  "image": {
    "width_px": null,
    "height_px": null
  },
  "wires": [
    {
      "id": "W1",
      "path_px": [[100, 100], [200, 100]],
      "connected_terminal_ids": ["V1.a", "R1.a"],
      "node_id": "N1",
      "confidence": 0.85
    }
  ],
  "nodes": [
    {
      "id": "N0",
      "terminal_ids": ["V1.b", "R1.b"],
      "position_px": [300, 360],
      "is_ground": true,
      "confidence": 0.85
    }
  ],
  "branches": [
    {
      "id": "B_R1",
      "component_id": "R1",
      "from_terminal": "R1.a",
      "to_terminal": "R1.b",
      "from_node": "N1",
      "to_node": "N0",
      "role": "passive",
      "confidence": 0.85
    }
  ],
  "measurements": [],
  "ambiguities": [
    {
      "kind": "wire_crossing",
      "message": "Wire crossing is ambiguous.",
      "location_px": [420, 210],
      "severity": "needs_review",
      "confidence": 0.5
    }
  ]
}
`.trim(),

  checkGraph: `
You are checking a canonical circuit graph extracted from an image.

Return only valid JSON. Do not include markdown or explanation.

Do not rewrite the circuit.
Do not solve the circuit numerically.
Only critique the graph and explain likely extraction problems.

Check whether:
- every physical component has the correct number of terminals
- every branch references a real component
- every branch references real nodes
- every branch references real terminals
- every branch terminal belongs to the branch component
- every branch terminal belongs to the node claimed by the branch
- every terminal appears in exactly one node
- every connected_terminal_ids entry references a real terminal
- normal junction dots were represented as nodes rather than fake components
- fake terminals such as J1.b were not invented
- node labels such as A and B were not treated as physical components
- wire crossings are handled reasonably
- open switches are represented as open switches, not invalid circuits
- voltage source polarity uses real terminal ids
- ammeters are treated as meter branches in the current path
- voltmeters are treated as meter branches across two nodes
- extraction ambiguities need user review

Important:
- A graph can be structurally valid even when a switch is open.
- An open switch should not be treated as a graph extraction error.
- A voltmeter branch should not be treated as a normal conducting branch.
- A normal black junction dot should not require its own component.

Return this exact JSON shape:

{
  "status": "valid",
  "can_simulate": true,
  "errors": [],
  "warnings": [],
  "likely_fixes": []
}
`.trim()
};