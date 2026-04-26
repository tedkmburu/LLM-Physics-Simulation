window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.normalizers = {
  normalizeConfig(config) {
    if (!config || typeof config !== "object") {
      throw new Error("Config must be a JSON object.");
    }

    if (config.diagram_type === "incline_plane") return this.normalizeIncline(config);
    if (config.diagram_type === "projectile_motion") return this.normalizeProjectile(config);
    if (config.diagram_type === "spring_mass") return this.normalizeSpring(config);
    if (config.diagram_type === "lens") return this.normalizeLens(config);
    if (config.diagram_type === "circuit") return this.normalizeCircuit(config);

    return {
      diagram_type: config.diagram_type || "unsupported",
      reason: config.reason || "Unsupported or unknown diagram type.",
      confidence: config.confidence ?? null
    };
  },

  normalizeIncline(config) {
    const u = window.PhysicsApp.utils;
    const ramp = config.detected_elements?.ramp ?? {};
    const block = config.detected_elements?.block ?? {};
    const params = config.parameters ?? {};
    const image = config.image ?? {};

    let angleDeg = ramp.angle_deg ?? params.angle_deg ?? null;
    let lengthPx = ramp.length_px ?? null;
    let bottomPoint = u.pointOrDefault(ramp.bottom_point_px ?? ramp.downhill_point_px, null);
    let downhillDirection = normalizeRampDirection(ramp.downhill_direction ?? ramp.direction ?? null);

    const topPoint = u.pointOrDefault(ramp.top_point_px ?? ramp.uphill_point_px, null);
    if ((angleDeg == null || lengthPx == null || bottomPoint == null || downhillDirection == null) && topPoint && bottomPoint) {
      const dx = bottomPoint[0] - topPoint[0];
      const dy = bottomPoint[1] - topPoint[1];
      if (angleDeg == null) angleDeg = Math.abs(u.degrees(Math.atan2(Math.abs(dy), Math.abs(dx))));
      if (lengthPx == null) lengthPx = Math.sqrt(dx * dx + dy * dy);
      if (downhillDirection == null) downhillDirection = dx >= 0 ? "left_to_right" : "right_to_left";
    }

    downhillDirection = downhillDirection ?? "left_to_right";
    if (!bottomPoint) {
      bottomPoint = downhillDirection === "left_to_right" ? [690, 400] : [110, 400];
    }

    return {
      diagram_type: "incline_plane",
      image: {
        width_px: u.numberOrDefault(image.width_px, 800),
        height_px: u.numberOrDefault(image.height_px, 500)
      },
      detected_elements: {
        ramp: {
          angle_deg: u.numberOrDefault(angleDeg, 24),
          downhill_direction: downhillDirection,
          bottom_point_px: bottomPoint,
          length_px: u.numberOrDefault(lengthPx, 610)
        },
        block: {
          present: block.present ?? true,
          position_along_ramp_0_to_1: u.clamp(u.numberOrDefault(block.position_along_ramp_0_to_1, 0.45), 0, 1)
        }
      },
      parameters: {
        mass_kg: params.mass_kg ?? null,
        friction_coefficient: params.friction_coefficient ?? null,
        initial_velocity_m_s: params.initial_velocity_m_s ?? null,
        gravity_m_s2: u.numberOrDefault(params.gravity_m_s2, 9.8)
      },
      missing_fields: Array.isArray(config.missing_fields) ? config.missing_fields : []
    };
  },

  normalizeProjectile(config) {
    const u = window.PhysicsApp.utils;
    const launch = config.detected_elements?.launch ?? {};
    const trajectory = config.detected_elements?.trajectory ?? {};
    const params = config.parameters ?? {};
    const image = config.image ?? {};

    return {
      diagram_type: "projectile_motion",
      image: {
        width_px: u.numberOrDefault(image.width_px, 800),
        height_px: u.numberOrDefault(image.height_px, 500)
      },
      detected_elements: {
        launch: {
          point_px: u.pointOrDefault(launch.point_px, [110, 390]),
          angle_deg: u.numberOrDefault(launch.angle_deg ?? params.launch_angle_deg, 40)
        },
        trajectory: {
          present: trajectory.present ?? true
        }
      },
      parameters: {
        initial_velocity_m_s: params.initial_velocity_m_s ?? null,
        launch_height_m: params.launch_height_m ?? null,
        gravity_m_s2: u.numberOrDefault(params.gravity_m_s2, 9.8)
      },
      missing_fields: Array.isArray(config.missing_fields) ? config.missing_fields : []
    };
  },

  normalizeSpring(config) {
    const u = window.PhysicsApp.utils;
    const spring = config.detected_elements?.spring ?? {};
    const mass = config.detected_elements?.mass ?? {};
    const params = config.parameters ?? {};
    const image = config.image ?? {};

    const orientation = ["horizontal", "vertical"].includes(spring.orientation)
      ? spring.orientation
      : params.orientation === "vertical"
        ? "vertical"
        : "horizontal";

    return {
      diagram_type: "spring_mass",
      image: {
        width_px: u.numberOrDefault(image.width_px, 800),
        height_px: u.numberOrDefault(image.height_px, 500)
      },
      detected_elements: {
        spring: {
          orientation,
          anchor_point_px: u.pointOrDefault(spring.anchor_point_px, orientation === "horizontal" ? [130, 250] : [400, 90]),
          length_px: u.numberOrDefault(spring.length_px, 230)
        },
        mass: {
          present: mass.present ?? true,
          center_px: u.pointOrDefault(mass.center_px, orientation === "horizontal" ? [420, 250] : [400, 330])
        }
      },
      parameters: {
        mass_kg: params.mass_kg ?? null,
        spring_constant_N_m: params.spring_constant_N_m ?? null,
        damping_coefficient: params.damping_coefficient ?? null,
        initial_displacement_m: params.initial_displacement_m ?? null,
        initial_velocity_m_s: params.initial_velocity_m_s ?? null
      },
      missing_fields: Array.isArray(config.missing_fields) ? config.missing_fields : []
    };
  },

  normalizeLens(config) {
    const u = window.PhysicsApp.utils;
    const lens = config.detected_elements?.lens ?? {};
    const object = config.detected_elements?.object ?? {};
    const focalPoints = config.detected_elements?.focal_points ?? {};
    const params = config.parameters ?? {};
    const image = config.image ?? {};

    const lensType =
      lens.type === "concave" || lens.type === "convex"
        ? lens.type
        : "convex";

    const center = u.pointOrDefault(lens.center_px, [400, 250]);
    const focalLengthPx = u.numberOrDefault(lens.focal_length_px, 120);

    return {
      diagram_type: "lens",
      image: {
        width_px: u.numberOrDefault(image.width_px, 800),
        height_px: u.numberOrDefault(image.height_px, 500)
      },
      detected_elements: {
        lens: {
          type: lensType,
          center_px: center,
          height_px: u.numberOrDefault(lens.height_px, 260),
          focal_length_px: focalLengthPx
        },
        object: {
          base_px: u.pointOrDefault(object.base_px, [250, center[1]]),
          height_px: u.numberOrDefault(object.height_px, 110)
        },
        focal_points: {
          left_px: u.pointOrDefault(focalPoints.left_px, [center[0] - focalLengthPx, center[1]]),
          right_px: u.pointOrDefault(focalPoints.right_px, [center[0] + focalLengthPx, center[1]]),
          visible: focalPoints.visible ?? true
        }
      },
      parameters: {
        object_distance_cm: params.object_distance_cm ?? null,
        object_height_cm: params.object_height_cm ?? null,
        focal_length_cm: params.focal_length_cm ?? null
      },
      missing_fields: Array.isArray(config.missing_fields) ? config.missing_fields : []
    };
  },

  normalizeCircuit(config) {
    const isCanonicalCircuit = config.schema_version === "circuit_v1";

    return window.PhysicsApp.circuitDefaults.applyCircuitDefaults(config, {
      repairGraph: !isCanonicalCircuit
    });
  },

  validateConfig(config) {
    const errors = [];
    const warnings = [];

    if (!config.diagram_type) {
      errors.push("Missing diagram_type.");
    }

    if (!["incline_plane", "projectile_motion", "spring_mass", "circuit", "lens", "unsupported"].includes(config.diagram_type)) {
      errors.push(`Unknown diagram_type: ${config.diagram_type}`);
    }

    if (config.diagram_type === "unsupported") {
      errors.push("Unsupported diagram type. Try one of the supported simulation types.");
    }

    if (config.missing_fields?.length) {
      warnings.push(`Model marked missing fields: ${config.missing_fields.join(", ")}. Defaults will be used where possible.`);
    }

    return { errors, warnings };
  }
};

function normalizeRampDirection(value) {
  if (value === "left_to_right" || value === "right_to_left") return value;
  if (value === "left" || value === "down_left" || value === "downhill_left") return "right_to_left";
  if (value === "right" || value === "down_right" || value === "downhill_right") return "left_to_right";
  return null;
}
