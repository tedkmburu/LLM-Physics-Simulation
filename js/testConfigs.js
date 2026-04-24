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
  }
};
