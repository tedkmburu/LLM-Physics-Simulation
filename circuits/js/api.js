window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.api = {
  async callOpenAIJSON({ apiKey, model, prompt, imageDataUrl, schemaName, schema }) {
    if (!apiKey) throw new Error("Enter an OpenAI API key.");
    if (!imageDataUrl) throw new Error("Upload an image first.");

    const textFormat = schema
      ? {
          type: "json_schema",
          name: schemaName,
          strict: true,
          schema
        }
      : {
          type: "json_object"
        };

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "user",
            content: [
              {
                type: "input_text",
                text: prompt
              },
              {
                type: "input_image",
                image_url: imageDataUrl
              }
            ]
          }
        ],
        text: {
          format: textFormat
        },
        store: false
      })
    });

    const data = await response.json();
    console.log("OpenAI response:", data);

    if (!response.ok) {
      const message =
        data.error?.message || `OpenAI request failed with status ${response.status}`;
      throw new Error(message);
    }

    const outputText = window.PhysicsApp.utils.extractOutputText(data);

    if (!outputText) {
      throw new Error("No output text found in OpenAI response. Check console output.");
    }

    return window.PhysicsApp.utils.parseJSONFromText(outputText);
  },

  async classifyImage() {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const prompts = window.PhysicsApp.prompts;
    const schemas = window.PhysicsApp.schemas;

    return await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-4.1-mini",
      prompt: prompts.classify,
      imageDataUrl: state.uploadedImageBase64,
      schemaName: "physics_diagram_classification",
      schema: schemas.classification
    });
  },

  async extractByType(diagramType) {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const prompts = window.PhysicsApp.prompts;
    const schemas = window.PhysicsApp.schemas;

    const promptByType = {
      incline_plane: prompts.incline,
      projectile_motion: prompts.projectile,
      spring_mass: prompts.spring
    };

    const schemaByType = {
      incline_plane: schemas.incline,
      projectile_motion: schemas.projectile,
      spring_mass: schemas.spring
    };

    const nameByType = {
      incline_plane: "incline_config",
      projectile_motion: "projectile_config",
      spring_mass: "spring_config"
    };

    if (!promptByType[diagramType]) {
      return {
        diagram_type: "unsupported",
        reason: `No extraction prompt available for ${diagramType}.`,
        confidence: null
      };
    }

    return await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-4.1-mini",
      prompt: promptByType[diagramType],
      imageDataUrl: state.uploadedImageBase64,
      schemaName: nameByType[diagramType],
      schema: schemaByType[diagramType]
    });
  },

  async extractCircuitComponents() {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const circuitPrompts = window.PhysicsApp.circuitPrompts;

    if (!circuitPrompts?.extractComponents) {
      throw new Error("Missing window.PhysicsApp.circuitPrompts.extractComponents.");
    }

    return await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-4.1-mini",
      prompt: circuitPrompts.extractComponents,
      imageDataUrl: state.uploadedImageBase64,
      schemaName: "circuit_components",
      schema: null
    });
  },

  async extractCircuitConnectivity(componentExtraction) {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const circuitPrompts = window.PhysicsApp.circuitPrompts;

    if (!circuitPrompts?.extractConnectivity) {
      throw new Error("Missing window.PhysicsApp.circuitPrompts.extractConnectivity.");
    }

    const prompt = `
${circuitPrompts.extractConnectivity}

Use this component extraction from the previous step.

Important:
- Use the exact component ids.
- Use the exact terminal ids.
- Do not rename components.
- Do not invent extra components unless a visible component was missed and must be included.
- Build the electrical graph using nodes and branches.
- A wire path should visually follow the uploaded diagram.
- If a wire crossing is ambiguous, include it in ambiguities.

Previous component extraction:
${JSON.stringify(componentExtraction, null, 2)}
`.trim();

    return await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-4.1-mini",
      prompt,
      imageDataUrl: state.uploadedImageBase64,
      schemaName: "circuit_connectivity",
      schema: null
    });
  },

  mergeCircuitExtraction(componentExtraction, connectivityExtraction) {
    const image =
      componentExtraction.image ||
      connectivityExtraction.image ||
      {
        width_px: null,
        height_px: null
      };

    const components = Array.isArray(componentExtraction.components)
      ? componentExtraction.components
      : [];

    const wires = Array.isArray(connectivityExtraction.wires)
      ? connectivityExtraction.wires
      : [];

    const nodes = Array.isArray(connectivityExtraction.nodes)
      ? connectivityExtraction.nodes
      : [];

    const branches = Array.isArray(connectivityExtraction.branches)
      ? connectivityExtraction.branches
      : [];

    const measurements = Array.isArray(connectivityExtraction.measurements)
      ? connectivityExtraction.measurements
      : [];

    const ambiguities = [
      ...(Array.isArray(componentExtraction.ambiguities)
        ? componentExtraction.ambiguities
        : []),
      ...(Array.isArray(connectivityExtraction.ambiguities)
        ? connectivityExtraction.ambiguities
        : [])
    ];

    return {
      diagram_type: "circuit",
      circuit_kind:
        componentExtraction.circuit_kind ||
        connectivityExtraction.circuit_kind ||
        "dc_resistive",

      image,

      components,
      wires,
      nodes,
      branches,
      measurements,
      ambiguities,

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

      extraction_debug: {
        component_extraction: componentExtraction,
        connectivity_extraction: connectivityExtraction
      }
    };
  },

  async extractCircuit() {
    const ui = window.PhysicsApp.ui;
    const normalizers = window.PhysicsApp.normalizers;

    ui.setBusy(true, "Extracting circuit components...");
    const componentExtraction = await this.extractCircuitComponents();

    ui.setBusy(true, "Extracting circuit connectivity...");
    const connectivityExtraction =
      await this.extractCircuitConnectivity(componentExtraction);

    const merged = this.mergeCircuitExtraction(
      componentExtraction,
      connectivityExtraction
    );

    return normalizers.normalizeConfig(merged);
  },

  async classifyAndExtract() {
    const ui = window.PhysicsApp.ui;
    const normalizers = window.PhysicsApp.normalizers;

    ui.setBusy(true, "Classifying...");
    const classification = await this.classifyImage();

    if (classification.diagram_type === "unsupported") {
      return classification;
    }

    if (classification.diagram_type === "circuit") {
      return await this.extractCircuit();
    }

    ui.setBusy(
      true,
      `Extracting ${classification.diagram_type.replaceAll("_", " ")}...`
    );

    const extracted = await this.extractByType(classification.diagram_type);
    return normalizers.normalizeConfig(extracted);
  }
};