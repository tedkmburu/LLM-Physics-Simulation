window.PhysicsApp = window.PhysicsApp || {};

window.PhysicsApp.utils = {
  clone(value) {
    return JSON.parse(JSON.stringify(value));
  },

  clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  },

  radians(degrees) {
    return (degrees * Math.PI) / 180;
  },

  degrees(radians) {
    return (radians * 180) / Math.PI;
  },

  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
  },

  getImageSize(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width_px: img.naturalWidth, height_px: img.naturalHeight });
      img.onerror = reject;
      img.src = dataUrl;
    });
  },

  extractOutputText(data) {
    if (data.output_text) return data.output_text;

    if (!Array.isArray(data.output)) return null;

    for (const item of data.output) {
      if (!Array.isArray(item.content)) continue;
      for (const contentItem of item.content) {
        if (contentItem.type === "output_text" && contentItem.text) {
          return contentItem.text;
        }
      }
    }

    return null;
  },

  parseJSONFromText(text) {
    if (!text) {
      throw new Error("No text returned by the model.");
    }

    try {
      return JSON.parse(text);
    } catch (firstError) {
      const match = text.match(/\{[\s\S]*\}/);
      if (!match) throw firstError;
      return JSON.parse(match[0]);
    }
  },

  getDecimalPlaces(step) {
    const stepString = String(step);
    if (!stepString.includes(".")) return 0;
    return stepString.split(".")[1].length;
  },

  pointOrDefault(point, fallback) {
    if (Array.isArray(point) && point.length >= 2) {
      return [Number(point[0]), Number(point[1])];
    }
    return fallback;
  },

  numberOrDefault(value, fallback) {
    if (value === null || value === undefined || value === "") {
      return fallback;
    }
  
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
};
