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
      spring_mass: prompts.spring,
      lens: prompts.lens
    };
    
    const schemaByType = {
      incline_plane: schemas.incline,
      projectile_motion: schemas.projectile,
      spring_mass: schemas.spring,
      lens: schemas.lens
    };
    
    const nameByType = {
      incline_plane: "incline_config",
      projectile_motion: "projectile_config",
      spring_mass: "spring_config",
      lens: "lens_config"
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
    const circuitSchemas = window.PhysicsApp.circuitSchemas;
  
    if (!circuitPrompts?.extractComponents) {
      throw new Error("Missing window.PhysicsApp.circuitPrompts.extractComponents.");
    }
  
    if (!circuitSchemas?.componentExtraction) {
      throw new Error("Missing window.PhysicsApp.circuitSchemas.componentExtraction.");
    }
  
    return await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-4.1-mini",
      prompt: circuitPrompts.extractComponents,
      imageDataUrl: state.uploadedImageBase64,
      schemaName: "circuit_components_v1",
      schema: circuitSchemas.componentExtraction
    });
  },

  async extractCircuitConnectivity(componentExtraction) {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const circuitPrompts = window.PhysicsApp.circuitPrompts;
    const circuitSchemas = window.PhysicsApp.circuitSchemas;
  
    if (!circuitPrompts?.extractConnectivity) {
      throw new Error("Missing window.PhysicsApp.circuitPrompts.extractConnectivity.");
    }
  
    if (!circuitSchemas?.connectivityExtraction) {
      throw new Error("Missing window.PhysicsApp.circuitSchemas.connectivityExtraction.");
    }
  
    const prompt = `
  ${circuitPrompts.extractConnectivity}
  
  Use this component extraction from the previous step.
  
  Important:
  - Use the exact component ids.
  - Use the exact terminal ids.
  - Do not rename components.
  - Do not rename terminals.
  - Do not invent extra components unless a visible component was missed and must be included in an ambiguity.
  - Build the electrical graph using nodes and branches.
  - Do not use terminal_map.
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
      schemaName: "circuit_connectivity_v1",
      schema: circuitSchemas.connectivityExtraction
    });
  },

  mergeCircuitExtraction(componentExtraction, connectivityExtraction) {
    const canonicalizer = window.PhysicsApp.circuitCanonicalizer;
  
    if (!canonicalizer?.buildCanonical) {
      throw new Error("Missing window.PhysicsApp.circuitCanonicalizer.buildCanonical.");
    }
  
    return canonicalizer.buildCanonical(componentExtraction, connectivityExtraction);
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
  
    const normalized = normalizers.normalizeConfig(merged);
  
    return await this.maybeCritiqueCircuit(normalized);
  },

  async maybeCritiqueCircuit(circuitConfig) {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const circuitPrompts = window.PhysicsApp.circuitPrompts;
    const circuitSchemas = window.PhysicsApp.circuitSchemas;
    const validator = window.PhysicsApp.circuitValidator;
    const solver = window.PhysicsApp.circuitSolver;
  
    if (!circuitPrompts?.checkGraph) {
      return circuitConfig;
    }
  
    const graphValidation = validator
      ? (
          typeof validator.validateGraph === "function"
            ? validator.validateGraph(circuitConfig)
            : validator.validate(circuitConfig)
        )
      : {
          errors: [],
          warnings: ["Circuit validator is not loaded."]
        };
  
    const solveResult = solver ? solver.solve(circuitConfig) : null;
  
    const hasGraphProblems =
      graphValidation.errors.length > 0 ||
      graphValidation.warnings.length > 0;
  
    const hasAmbiguities =
      Array.isArray(circuitConfig.ambiguities) &&
      circuitConfig.ambiguities.length > 0;
  
    const hasSolveFailure =
      solveResult && solveResult.ok === false;
  
    const shouldCritique =
      hasGraphProblems ||
      hasAmbiguities ||
      hasSolveFailure;
  
    if (!shouldCritique) {
      return circuitConfig;
    }
  
    ui.setBusy(true, "Critiquing circuit graph...");
  
    const prompt = `
  ${circuitPrompts.checkGraph}
  
  Graph validation result:
  ${JSON.stringify(graphValidation, null, 2)}
  
  Solver result:
  ${JSON.stringify(
    solveResult
      ? {
          ok: solveResult.ok,
          messages: solveResult.messages,
          validation: solveResult.validation
        }
      : null,
    null,
    2
  )}
  
  Canonical circuit JSON:
  ${JSON.stringify(circuitConfig, null, 2)}
  `.trim();
  
    const critique = await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-4.1-mini",
      prompt,
      imageDataUrl: state.uploadedImageBase64,
      schemaName: "circuit_graph_critique_v1",
      schema: circuitSchemas?.graphCritique || null
    });
  
    circuitConfig.ai_graph_critique = critique;
    circuitConfig.extraction_debug = {
      ...(circuitConfig.extraction_debug || {}),
      graph_validation: graphValidation,
      solver_validation: solveResult
        ? {
            ok: solveResult.ok,
            messages: solveResult.messages,
            validation: solveResult.validation
          }
        : null,
      graph_critique: critique
    };
  
    return circuitConfig;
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