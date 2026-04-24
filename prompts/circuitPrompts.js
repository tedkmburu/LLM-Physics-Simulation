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

Rules:
- Do not invent hidden values.
- If a value is not visible, use null.
- Use pixel coordinates relative to the uploaded image.
- Each physical component must have a stable id.
- Use labels from the diagram when visible, such as R1, R2, V1, A, S1.
- If no label is visible, create ids like R1, R2, V1, S1.
- Every two-terminal component should have exactly two terminals.
- For batteries or voltage sources, identify polarity if visible.
- For switches, identify state as "open", "closed", or null.
- Do not solve the circuit.
- Do not infer node connectivity in this step except for terminal positions.
- bbox_px must tightly bound only the component symbol itself.
- Do not include long wire segments in bbox_px.
- Do not include the whole branch in bbox_px.
- For a resistor, bbox_px should tightly surround the zigzag or rectangle resistor symbol only.
- For a battery, bbox_px should tightly surround the battery plates only.
- For a switch, bbox_px should tightly surround the switch contacts and blade only.
- Terminals should be placed where the component symbol connects to the wires, not at the far ends of wire paths.
- Keep the output compact.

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
        "unit": "ohm"
      },
      "state": null,
      "enabled": true,
      "polarity": {
        "positive_terminal": null,
        "negative_terminal": null
      },
      "bbox_px": [0, 0, 0, 0],
      "terminals": [
        {
          "id": "R1.a",
          "point_px": [0, 0]
        },
        {
          "id": "R1.b",
          "point_px": [0, 0]
        }
      ],
      "orientation": "horizontal"
    }
  ],
  "ambiguities": []
}
`.trim(),

  extractConnectivity: `
You are a circuit connectivity analyzer for an AI-powered physics simulation builder.

You will receive:
1. The uploaded circuit image.
2. A previous JSON extraction listing the detected components and terminals.

Your task is to infer how the component terminals are connected by wires.

Return only valid JSON. Do not include markdown or explanation.

Rules:
- Use the exact component ids and terminal ids from the previous extraction.
- Group electrically connected terminals into nodes.
- A continuous wire path with no component between points is one electrical node.
- A visible junction dot usually means wires are connected.
- A wire crossing without a junction dot should usually be treated as not connected.
- If a crossing or connection is ambiguous, include it in ambiguities.
- Do not solve the circuit.
- Do not change component values.
- Use pixel coordinates relative to the uploaded image.
- Wire paths may be approximate polylines.
- Branch direction is arbitrary but must be consistent with component terminal order.
- Include a ground node if one is visually labeled. If not, mark the battery negative node as ground if a battery is present.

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
      "path_px": [[0, 0], [0, 0]],
      "connected_terminal_ids": []
    }
  ],
  "nodes": [
    {
      "id": "N0",
      "terminal_ids": [],
      "position_px": [0, 0],
      "is_ground": false
    }
  ],
  "branches": [
    {
      "component_id": "R1",
      "from_node": "N1",
      "to_node": "N2",
      "terminal_map": {
        "R1.a": "N1",
        "R1.b": "N2"
      }
    }
  ],
  "measurements": [],
  "ambiguities": []
}
`.trim(),

  checkGraph: `
You are checking a circuit graph extracted from an image.

Return only valid JSON. Do not include markdown or explanation.

Check whether:
- every component has the right number of terminals
- every branch references a real component
- every branch references real nodes
- every terminal appears in a node
- wire crossings are handled correctly
- open switches are represented as open switches, not as invalid circuits
- voltage source polarity is reasonable
- any extracted ambiguity needs user review

Return:

{
  "status": "valid",
  "can_simulate": true,
  "errors": [],
  "warnings": []
}
`.trim()
};