window.PhysicsApp = window.PhysicsApp || {};

(() => {
  const circuitNullableNumber = {
    anyOf: [{ type: "number" }, { type: "null" }]
  };

  const circuitNullableString = {
    anyOf: [{ type: "string" }, { type: "null" }]
  };

  const circuitPoint = {
    type: "array",
    items: { type: "number" },
    minItems: 2,
    maxItems: 2
  };

  const circuitNullablePoint = {
    anyOf: [circuitPoint, { type: "null" }]
  };

  const circuitBbox = {
    type: "array",
    items: { type: "number" },
    minItems: 4,
    maxItems: 4
  };

  const circuitValue = {
    type: "object",
    additionalProperties: false,
    required: ["quantity", "value", "unit", "source", "confidence"],
    properties: {
      quantity: {
        anyOf: [
          {
            type: "string",
            enum: ["resistance", "voltage", "current", "unknown"]
          },
          { type: "null" }
        ]
      },
      value: circuitNullableNumber,
      unit: circuitNullableString,
      source: {
        type: "string",
        enum: ["visible", "defaulted", "user_edited", "inferred", "unknown"]
      },
      confidence: circuitNullableNumber
    }
  };

  const circuitPolarity = {
    type: "object",
    additionalProperties: false,
    required: ["positive_terminal", "negative_terminal"],
    properties: {
      positive_terminal: circuitNullableString,
      negative_terminal: circuitNullableString
    }
  };

  const circuitTerminal = {
    type: "object",
    additionalProperties: false,
    required: ["id", "point_px", "side", "confidence"],
    properties: {
      id: { type: "string" },
      point_px: circuitPoint,
      side: {
        type: "string",
        enum: ["left", "right", "top", "bottom", "unknown"]
      },
      confidence: circuitNullableNumber
    }
  };

  const circuitAmbiguity = {
    type: "object",
    additionalProperties: false,
    required: ["kind", "message", "location_px", "severity", "confidence"],
    properties: {
      kind: { type: "string" },
      message: { type: "string" },
      location_px: circuitNullablePoint,
      severity: {
        type: "string",
        enum: ["info", "needs_review", "warning", "error"]
      },
      confidence: circuitNullableNumber
    }
  };

  const circuitMeasurement = {
    type: "object",
    additionalProperties: false,
    required: ["id", "kind", "target_id", "value", "unit", "confidence"],
    properties: {
      id: { type: "string" },
      kind: {
        type: "string",
        enum: ["voltage", "current", "resistance", "power", "label", "unknown"]
      },
      target_id: circuitNullableString,
      value: circuitNullableNumber,
      unit: circuitNullableString,
      confidence: circuitNullableNumber
    }
  };

  const componentExtraction = {
    type: "object",
    additionalProperties: false,
    required: [
      "diagram_type",
      "circuit_kind",
      "image",
      "components",
      "ambiguities"
    ],
    properties: {
      diagram_type: { type: "string", enum: ["circuit"] },
      circuit_kind: { type: "string", enum: ["dc_resistive"] },
      image: {
        type: "object",
        additionalProperties: false,
        required: ["width_px", "height_px"],
        properties: {
          width_px: circuitNullableNumber,
          height_px: circuitNullableNumber
        }
      },
      components: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "id",
            "type",
            "label",
            "value",
            "state",
            "enabled",
            "polarity",
            "bbox_px",
            "terminals",
            "orientation",
            "confidence"
          ],
          properties: {
            id: { type: "string" },
            type: {
              type: "string",
              enum: [
                "resistor",
                "bulb",
                "voltage_source",
                "current_source",
                "switch",
                "ammeter",
                "voltmeter",
                "wire_junction",
                "unknown"
              ]
            },
            label: circuitNullableString,
            value: circuitValue,
            state: {
              anyOf: [
                { type: "string", enum: ["open", "closed", "unknown"] },
                { type: "null" }
              ]
            },
            enabled: { type: "boolean" },
            polarity: circuitPolarity,
            bbox_px: circuitBbox,
            terminals: {
              type: "array",
              items: circuitTerminal
            },
            orientation: {
              type: "string",
              enum: ["horizontal", "vertical", "unknown"]
            },
            confidence: circuitNullableNumber
          }
        }
      },
      ambiguities: {
        type: "array",
        items: circuitAmbiguity
      }
    }
  };

  const connectivityExtraction = {
    type: "object",
    additionalProperties: false,
    required: [
      "diagram_type",
      "circuit_kind",
      "image",
      "wires",
      "nodes",
      "branches",
      "measurements",
      "ambiguities"
    ],
    properties: {
      diagram_type: { type: "string", enum: ["circuit"] },
      circuit_kind: { type: "string", enum: ["dc_resistive"] },
      image: {
        type: "object",
        additionalProperties: false,
        required: ["width_px", "height_px"],
        properties: {
          width_px: circuitNullableNumber,
          height_px: circuitNullableNumber
        }
      },
      wires: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "id",
            "path_px",
            "connected_terminal_ids",
            "node_id",
            "confidence"
          ],
          properties: {
            id: { type: "string" },
            path_px: {
              type: "array",
              items: circuitPoint
            },
            connected_terminal_ids: {
              type: "array",
              items: { type: "string" }
            },
            node_id: circuitNullableString,
            confidence: circuitNullableNumber
          }
        }
      },
      nodes: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "id",
            "terminal_ids",
            "position_px",
            "is_ground",
            "confidence"
          ],
          properties: {
            id: { type: "string" },
            terminal_ids: {
              type: "array",
              items: { type: "string" }
            },
            position_px: circuitPoint,
            is_ground: { type: "boolean" },
            confidence: circuitNullableNumber
          }
        }
      },
      branches: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: [
            "id",
            "component_id",
            "from_terminal",
            "to_terminal",
            "from_node",
            "to_node",
            "role",
            "confidence"
          ],
          properties: {
            id: { type: "string" },
            component_id: { type: "string" },
            from_terminal: { type: "string" },
            to_terminal: { type: "string" },
            from_node: { type: "string" },
            to_node: { type: "string" },
            role: {
              type: "string",
              enum: ["passive", "source", "switch", "meter", "unknown"]
            },
            confidence: circuitNullableNumber
          }
        }
      },
      measurements: {
        type: "array",
        items: circuitMeasurement
      },
      ambiguities: {
        type: "array",
        items: circuitAmbiguity
      }
    }
  };

  const canonical = {
    schema_version: "circuit_v1",
    diagram_type: "circuit",
    circuit_kind: "dc_resistive",
    note: "This is a documentation object for the canonical app representation. The API does not directly produce this schema. The canonicalizer builds it from componentExtraction and connectivityExtraction."
  };

  const graphCritique = {
    type: "object",
    additionalProperties: false,
    required: ["status", "can_simulate", "errors", "warnings", "likely_fixes"],
    properties: {
      status: {
        type: "string",
        enum: ["valid", "warning", "invalid"]
      },
      can_simulate: { type: "boolean" },
      errors: {
        type: "array",
        items: { type: "string" }
      },
      warnings: {
        type: "array",
        items: { type: "string" }
      },
      likely_fixes: {
        type: "array",
        items: { type: "string" }
      }
    }
  };

  window.PhysicsApp.circuitSchemas = {
    componentExtraction,
    connectivityExtraction,
    graphCritique,
    canonical
  };
})();