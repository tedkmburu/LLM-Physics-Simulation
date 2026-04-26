window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.prompts = {
  classify: `
You are a physics image analyzer.

Classify the uploaded image as exactly one of these simulation types:
- incline_plane
- projectile_motion
- spring_mass
- circuit
- lens
- unsupported

Definitions:
- incline_plane: a block, object, cart, or mass on a sloped ramp or inclined surface.
- projectile_motion: an object launched, thrown, fired, or moving through the air under gravity, often with a curved path or launch angle.
- spring_mass: a mass attached to a spring, either horizontally or vertically.
- circuit: an electrical circuit diagram containing wires and electrical components such as resistors, batteries, bulbs, switches, meters, voltage sources, or current sources.
- unsupported: anything else.

Return only valid JSON. Do not include markdown.
`.trim(),

  incline: `
You are a physics image analyzer. Extract only the visual and labeled information needed to configure a predefined incline-plane simulation.

Return only valid JSON. Do not include markdown.

Rules:
- Do not generate code.
- Do not invent hidden physics values.
- Use null for physics values that are not visibly labeled.
- Estimate visual geometry when it is clear.
- Pixel coordinates should be relative to the uploaded image.
- The ramp angle should be measured in degrees relative to horizontal ground.
- Determine downhill_direction as "left_to_right" if the object would slide down toward the right side of the image.
- Determine downhill_direction as "right_to_left" if the object would slide down toward the left side of the image.
- bottom_point_px means the downhill/lower end of the ramp, not necessarily the right endpoint.
- If exact ramp endpoints are unclear, still estimate angle_deg, downhill_direction, and length_px.
- Keep the JSON minimal.
`.trim(),

  projectile: `
You are a physics image analyzer. Extract only the visual and labeled information needed to configure a predefined projectile-motion simulation.

Return only valid JSON. Do not include markdown.

Rules:
- Do not generate code.
- Do not invent hidden physics values.
- Use null for physics values that are not visibly labeled.
- Estimate visual geometry when it is clear.
- Pixel coordinates should be relative to the uploaded image.
- Launch angle should be measured in degrees above horizontal.
- Keep the JSON minimal.
`.trim(),

  spring: `
You are a physics image analyzer. Extract only the visual and labeled information needed to configure a predefined spring-mass simulation.

Return only valid JSON. Do not include markdown.

Rules:
- Do not generate code.
- Do not invent hidden physics values.
- Use null for physics values that are not visibly labeled.
- Estimate visual geometry when it is clear.
- Pixel coordinates should be relative to the uploaded image.
- Orientation must be either "horizontal", "vertical", or null.
- Keep the JSON minimal.
`.trim(),

  lens: `
You are a physics image analyzer. Extract only the visual and labeled information needed to configure a predefined thin-lens simulation.

Return only valid JSON. Do not include markdown.

Rules:
- Do not generate code.
- Do not invent hidden physics values.
- Use null for physics values that are not visibly labeled.
- Estimate visual geometry when it is clear.
- Pixel coordinates should be relative to the uploaded image.
- Determine lens.type as "convex", "concave", or null.
- A convex lens is thicker in the middle and acts as a converging lens.
- A concave lens is thinner in the middle and acts as a diverging lens.
- lens.center_px should be the center of the lens on the principal axis.
- lens.height_px should be the approximate visible height of the lens.
- lens.focal_length_px should be the pixel distance from the lens center to a focal point if visible.
- object.base_px should be the base of the object arrow on the principal axis.
- object.height_px should be positive for an upright object above the axis.
- focal_points.left_px and focal_points.right_px should be estimated if focal points are visible.
- Keep the JSON minimal.
`.trim()
};
