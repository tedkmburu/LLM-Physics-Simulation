window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.api = {
  async callOpenAIJSON({ apiKey, model, prompt, imageDataUrl, schemaName, schema }) {
    if (!apiKey) throw new Error("Enter an OpenAI API key.");
    if (!imageDataUrl) throw new Error("Upload an image first.");

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        input: [
          {
            role: "user",
            content: [
              { type: "input_text", text: prompt },
              { type: "input_image", image_url: imageDataUrl }
            ]
          }
        ],
        text: {
          format: {
            type: "json_schema",
            name: schemaName,
            strict: true,
            schema
          }
        },
        store: false
      })
    });

    const data = await response.json();
    console.log("OpenAI response", data);

    if (!response.ok) {
      const message = data.error?.message || `OpenAI request failed with status ${response.status}`;
      throw new Error(message);
    }

    const outputText = window.PhysicsApp.utils.extractOutputText(data);
    return window.PhysicsApp.utils.parseJSONFromText(outputText);
  },

  async classifyImage() {
    const ui = window.PhysicsApp.ui;
    const state = window.PhysicsApp.state;
    const prompts = window.PhysicsApp.prompts;
    const schemas = window.PhysicsApp.schemas;

    return await this.callOpenAIJSON({
      apiKey: ui.els.apiKeyInput.value.trim(),
      model: ui.els.modelInput.value.trim() || "gpt-5.4-mini",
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
      model: ui.els.modelInput.value.trim() || "gpt-5.4-mini",
      prompt: promptByType[diagramType],
      imageDataUrl: state.uploadedImageBase64,
      schemaName: nameByType[diagramType],
      schema: schemaByType[diagramType]
    });
  },

  async classifyAndExtract() {
    const ui = window.PhysicsApp.ui;
    const normalizers = window.PhysicsApp.normalizers;

    ui.setBusy(true, "Classifying...");
    const classification = await this.classifyImage();

    if (classification.diagram_type === "unsupported") {
      return classification;
    }

    ui.setBusy(true, `Extracting ${classification.diagram_type.replaceAll("_", " ")}...`);
    const extracted = await this.extractByType(classification.diagram_type);
    return normalizers.normalizeConfig(extracted);
  }
};
