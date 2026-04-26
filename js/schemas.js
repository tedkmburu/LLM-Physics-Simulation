window.PhysicsApp = window.PhysicsApp || {};

const nullableNumber = { anyOf: [{ type: "number" }, { type: "null" }] };
const nullableBoolean = { anyOf: [{ type: "boolean" }, { type: "null" }] };
const nullableString = { anyOf: [{ type: "string" }, { type: "null" }] };
const nullablePoint = {
  anyOf: [
    { type: "array", items: { type: "number" }, minItems: 2, maxItems: 2 },
    { type: "null" }
  ]
};

window.PhysicsApp.schemas = {
  classification: {
    type: "object",
    additionalProperties: false,
    required: ["diagram_type", "reason", "confidence"],
    properties: {
      diagram_type: {
        type: "string",
        enum: ["incline_plane", "projectile_motion", "spring_mass", "circuit", "lens", "unsupported"]
      },
      reason: { type: "string" },
      confidence: { type: "number" }
    }
  },

  incline: {
    type: "object",
    additionalProperties: false,
    required: ["diagram_type", "image", "detected_elements", "parameters", "missing_fields"],
    properties: {
      diagram_type: { type: "string", enum: ["incline_plane"] },
      image: {
        type: "object",
        additionalProperties: false,
        required: ["width_px", "height_px"],
        properties: {
          width_px: nullableNumber,
          height_px: nullableNumber
        }
      },
      detected_elements: {
        type: "object",
        additionalProperties: false,
        required: ["ramp", "block"],
        properties: {
          ramp: {
            type: "object",
            additionalProperties: false,
            required: ["angle_deg", "downhill_direction", "bottom_point_px", "length_px"],
            properties: {
              angle_deg: nullableNumber,
              downhill_direction: { anyOf: [{ type: "string", enum: ["left_to_right", "right_to_left"] }, { type: "null" }] },
              bottom_point_px: nullablePoint,
              length_px: nullableNumber
            }
          },
          block: {
            type: "object",
            additionalProperties: false,
            required: ["present", "position_along_ramp_0_to_1"],
            properties: {
              present: { type: "boolean" },
              position_along_ramp_0_to_1: nullableNumber
            }
          }
        }
      },
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["mass_kg", "friction_coefficient", "initial_velocity_m_s", "gravity_m_s2"],
        properties: {
          mass_kg: nullableNumber,
          friction_coefficient: nullableNumber,
          initial_velocity_m_s: nullableNumber,
          gravity_m_s2: nullableNumber
        }
      },
      missing_fields: { type: "array", items: { type: "string" } }
    }
  },

  projectile: {
    type: "object",
    additionalProperties: false,
    required: ["diagram_type", "image", "detected_elements", "parameters", "missing_fields"],
    properties: {
      diagram_type: { type: "string", enum: ["projectile_motion"] },
      image: {
        type: "object",
        additionalProperties: false,
        required: ["width_px", "height_px"],
        properties: {
          width_px: nullableNumber,
          height_px: nullableNumber
        }
      },
      detected_elements: {
        type: "object",
        additionalProperties: false,
        required: ["launch", "trajectory"],
        properties: {
          launch: {
            type: "object",
            additionalProperties: false,
            required: ["point_px", "angle_deg"],
            properties: {
              point_px: nullablePoint,
              angle_deg: nullableNumber
            }
          },
          trajectory: {
            type: "object",
            additionalProperties: false,
            required: ["present"],
            properties: {
              present: { type: "boolean" }
            }
          }
        }
      },
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["initial_velocity_m_s", "launch_height_m", "gravity_m_s2"],
        properties: {
          initial_velocity_m_s: nullableNumber,
          launch_height_m: nullableNumber,
          gravity_m_s2: nullableNumber
        }
      },
      missing_fields: { type: "array", items: { type: "string" } }
    }
  },

  spring: {
    type: "object",
    additionalProperties: false,
    required: ["diagram_type", "image", "detected_elements", "parameters", "missing_fields"],
    properties: {
      diagram_type: { type: "string", enum: ["spring_mass"] },
      image: {
        type: "object",
        additionalProperties: false,
        required: ["width_px", "height_px"],
        properties: {
          width_px: nullableNumber,
          height_px: nullableNumber
        }
      },
      detected_elements: {
        type: "object",
        additionalProperties: false,
        required: ["spring", "mass"],
        properties: {
          spring: {
            type: "object",
            additionalProperties: false,
            required: ["orientation", "anchor_point_px", "length_px"],
            properties: {
              orientation: { anyOf: [{ type: "string", enum: ["horizontal", "vertical"] }, { type: "null" }] },
              anchor_point_px: nullablePoint,
              length_px: nullableNumber
            }
          },
          mass: {
            type: "object",
            additionalProperties: false,
            required: ["present", "center_px"],
            properties: {
              present: { type: "boolean" },
              center_px: nullablePoint
            }
          }
        }
      },
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["mass_kg", "spring_constant_N_m", "damping_coefficient", "initial_displacement_m", "initial_velocity_m_s"],
        properties: {
          mass_kg: nullableNumber,
          spring_constant_N_m: nullableNumber,
          damping_coefficient: nullableNumber,
          initial_displacement_m: nullableNumber,
          initial_velocity_m_s: nullableNumber
        }
      },
      missing_fields: { type: "array", items: { type: "string" } }
    }
  },

  lens: {
    type: "object",
    additionalProperties: false,
    required: ["diagram_type", "image", "detected_elements", "parameters", "missing_fields"],
    properties: {
      diagram_type: { type: "string", enum: ["lens"] },
      image: {
        type: "object",
        additionalProperties: false,
        required: ["width_px", "height_px"],
        properties: {
          width_px: nullableNumber,
          height_px: nullableNumber
        }
      },
      detected_elements: {
        type: "object",
        additionalProperties: false,
        required: ["lens", "object", "focal_points"],
        properties: {
          lens: {
            type: "object",
            additionalProperties: false,
            required: ["type", "center_px", "height_px", "focal_length_px"],
            properties: {
              type: {
                anyOf: [
                  { type: "string", enum: ["convex", "concave"] },
                  { type: "null" }
                ]
              },
              center_px: nullablePoint,
              height_px: nullableNumber,
              focal_length_px: nullableNumber
            }
          },
          object: {
            type: "object",
            additionalProperties: false,
            required: ["base_px", "height_px"],
            properties: {
              base_px: nullablePoint,
              height_px: nullableNumber
            }
          },
          focal_points: {
            type: "object",
            additionalProperties: false,
            required: ["left_px", "right_px", "visible"],
            properties: {
              left_px: nullablePoint,
              right_px: nullablePoint,
              visible: { type: "boolean" }
            }
          }
        }
      },
      parameters: {
        type: "object",
        additionalProperties: false,
        required: ["object_distance_cm", "object_height_cm", "focal_length_cm"],
        properties: {
          object_distance_cm: nullableNumber,
          object_height_cm: nullableNumber,
          focal_length_cm: nullableNumber
        }
      },
      missing_fields: { type: "array", items: { type: "string" } }
    }
  }
};
