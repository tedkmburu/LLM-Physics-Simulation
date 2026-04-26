window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.testConfigs = {
  incline: {
    diagram_type: "incline_plane",
    image: { width_px: 800, height_px: 500 },
    detected_elements: {
      ramp: {
        angle_deg: 24,
        downhill_direction: "left_to_right",
        bottom_point_px: [650, 400],
        length_px: 610
      },
      block: {
        present: true,
        position_along_ramp_0_to_1: 0.42
      }
    },
    parameters: {
      mass_kg: null,
      friction_coefficient: null,
      initial_velocity_m_s: null,
      gravity_m_s2: 9.8
    },
    missing_fields: ["mass_kg", "friction_coefficient", "initial_velocity_m_s"]
  },

  projectile: {
    diagram_type: "projectile_motion",
    image: { width_px: 800, height_px: 500 },
    detected_elements: {
      launch: {
        point_px: [110, 390],
        angle_deg: 42
      },
      trajectory: {
        present: true
      }
    },
    parameters: {
      initial_velocity_m_s: null,
      launch_height_m: null,
      gravity_m_s2: 9.8
    },
    missing_fields: ["initial_velocity_m_s", "launch_height_m"]
  },

  spring: {
    diagram_type: "spring_mass",
    image: { width_px: 800, height_px: 500 },
    detected_elements: {
      spring: {
        orientation: "horizontal",
        anchor_point_px: [130, 250],
        length_px: 230
      },
      mass: {
        present: true,
        center_px: [420, 250]
      }
    },
    parameters: {
      mass_kg: null,
      spring_constant_N_m: null,
      damping_coefficient: null,
      initial_displacement_m: null,
      initial_velocity_m_s: null
    },
    missing_fields: [
      "mass_kg",
      "spring_constant_N_m",
      "damping_coefficient",
      "initial_displacement_m",
      "initial_velocity_m_s"
    ]
  },

  lens: {
    diagram_type: "lens",
    image: { width_px: 800, height_px: 500 },
    detected_elements: {
      lens: {
        type: "convex",
        center_px: [400, 250],
        height_px: 260,
        focal_length_px: 120
      },
      object: {
        base_px: [250, 250],
        height_px: 110
      },
      focal_points: {
        left_px: [280, 250],
        right_px: [520, 250],
        visible: true
      }
    },
    parameters: {
      object_distance_cm: null,
      object_height_cm: null,
      focal_length_cm: null
    },
    missing_fields: [
      "object_distance_cm",
      "object_height_cm",
      "focal_length_cm"
    ]
  },

  circuit: {
    diagram_type: "circuit",
    circuit_kind: "dc_resistive",
    image: { width_px: 800, height_px: 500 },
  
    components: [
      {
        id: "V1",
        type: "voltage_source",
        label: "9 V",
        value: { quantity: "voltage", value: 9, unit: "V" },
        enabled: true,
        polarity: {
          positive_terminal: "V1.plus",
          negative_terminal: "V1.minus"
        },
        bbox_px: [285, 330, 80, 60],
        terminals: [
          { id: "V1.plus", point_px: [285, 360] },
          { id: "V1.minus", point_px: [365, 360] }
        ],
        orientation: "horizontal"
      },
  
      {
        id: "R1",
        type: "resistor",
        label: "R1",
        value: { quantity: "resistance", value: 10, unit: "ohm" },
        bbox_px: [240, 125, 120, 50],
        terminals: [
          { id: "R1.a", point_px: [220, 150] },
          { id: "R1.b", point_px: [380, 150] }
        ],
        orientation: "horizontal"
      },
  
      {
        id: "R2",
        type: "resistor",
        label: "R2",
        value: { quantity: "resistance", value: 20, unit: "ohm" },
        bbox_px: [430, 95, 130, 50],
        terminals: [
          { id: "R2.a", point_px: [410, 120] },
          { id: "R2.b", point_px: [590, 120] }
        ],
        orientation: "horizontal"
      },
  
      {
        id: "S1",
        type: "switch",
        label: "S1",
        value: { quantity: "state", value: null, unit: null },
        state: "closed",
        enabled: true,
        bbox_px: [420, 210, 90, 60],
        terminals: [
          { id: "S1.a", point_px: [410, 240] },
          { id: "S1.b", point_px: [520, 240] }
        ],
        orientation: "horizontal"
      },
  
      {
        id: "R3",
        type: "resistor",
        label: "R3",
        value: { quantity: "resistance", value: 30, unit: "ohm" },
        bbox_px: [560, 215, 120, 50],
        terminals: [
          { id: "R3.a", point_px: [540, 240] },
          { id: "R3.b", point_px: [700, 240] }
        ],
        orientation: "horizontal"
      }
    ],
  
    wires: [
      {
        id: "W1",
        path_px: [
          [285, 360],
          [130, 360],
          [130, 150],
          [220, 150]
        ],
        connected_terminal_ids: ["V1.plus", "R1.a"]
      },
  
      {
        id: "W2",
        path_px: [
          [380, 150],
          [390, 150]
        ],
        connected_terminal_ids: ["R1.b"]
      },
  
      {
        id: "W3",
        path_px: [
          [390, 150],
          [390, 120],
          [410, 120]
        ],
        connected_terminal_ids: ["R1.b", "R2.a"]
      },
  
      {
        id: "W4",
        path_px: [
          [390, 150],
          [390, 240],
          [410, 240]
        ],
        connected_terminal_ids: ["R1.b", "S1.a"]
      },
  
      {
        id: "W5",
        path_px: [
          [520, 240],
          [540, 240]
        ],
        connected_terminal_ids: ["S1.b", "R3.a"]
      },
  
      {
        id: "W6",
        path_px: [
          [590, 120],
          [720, 120],
          [720, 360],
          [365, 360]
        ],
        connected_terminal_ids: ["R2.b", "V1.minus"]
      },
  
      {
        id: "W7",
        path_px: [
          [700, 240],
          [720, 240],
          [720, 360]
        ],
        connected_terminal_ids: ["R3.b", "V1.minus"]
      }
    ],
  
    nodes: [
      {
        id: "N0",
        terminal_ids: ["V1.minus", "R2.b", "R3.b"],
        position_px: [720, 360],
        is_ground: true
      },
  
      {
        id: "N1",
        terminal_ids: ["V1.plus", "R1.a"],
        position_px: [220, 150],
        is_ground: false
      },
  
      {
        id: "N2",
        terminal_ids: ["R1.b", "R2.a", "S1.a"],
        position_px: [390, 150],
        is_ground: false
      },
  
      {
        id: "N3",
        terminal_ids: ["S1.b", "R3.a"],
        position_px: [530, 240],
        is_ground: false
      }
    ],
  
    branches: [
      {
        id: "B_V1",
        component_id: "V1",
        from_terminal: "V1.plus",
        to_terminal: "V1.minus",
        from_node: "N1",
        to_node: "N0",
        role: "source",
        confidence: null,
        terminal_map: {
          "V1.plus": "N1",
          "V1.minus": "N0"
        }
      },

      {
        id: "B_R1",
        component_id: "R1",
        from_terminal: "R1.a",
        to_terminal: "R1.b",
        from_node: "N1",
        to_node: "N2",
        role: "passive",
        confidence: null,
        terminal_map: {
          "R1.a": "N1",
          "R1.b": "N2"
        }
      },

      {
        id: "B_R2",
        component_id: "R2",
        from_terminal: "R2.a",
        to_terminal: "R2.b",
        from_node: "N2",
        to_node: "N0",
        role: "passive",
        confidence: null,
        terminal_map: {
          "R2.a": "N2",
          "R2.b": "N0"
        }
      },

      {
        id: "B_S1",
        component_id: "S1",
        from_terminal: "S1.a",
        to_terminal: "S1.b",
        from_node: "N2",
        to_node: "N3",
        role: "switch",
        confidence: null,
        terminal_map: {
          "S1.a": "N2",
          "S1.b": "N3"
        }
      },

      {
        id: "B_R3",
        component_id: "R3",
        from_terminal: "R3.a",
        to_terminal: "R3.b",
        from_node: "N3",
        to_node: "N0",
        role: "passive",
        confidence: null,
        terminal_map: {
          "R3.a": "N3",
          "R3.b": "N0"
        }
      }
    ],
  
    measurements: [],
    ambiguities: [],
  
    defaults: {
      resistance_ohm: 100,
      bulb_resistance_ohm: 50,
      voltage_V: 9,
      current_A: 0.1
    },
  
    validity: {
      status: "unchecked",
      can_simulate: false,
      messages: []
    },
  
    extraction_debug: null
  }
};
