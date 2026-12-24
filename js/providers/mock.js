// Answers from a small made-up list of placeholder codes. See ../terminology.js for the interface.
export function createMockProvider({ concepts }) {
  const byCode = new Map(concepts.map((concept) => [concept.code, concept]));

  return {
    name: 'mock terminology',

    lookup(code) {
      const concept = byCode.get(code);
      if (!concept) return { found: false };
      return { found: true, display: concept.display, active: concept.active };
    },

    validateCode(code, valueSet) {
      const concept = byCode.get(code);
      if (concept?.valueSet !== valueSet) return { valid: false };
      return { valid: true, display: concept.display, active: concept.active };
    },

    search(text, valueSet) {
      const wanted = text.trim().toLowerCase();
      return concepts
        .filter((c) => c.valueSet === valueSet && c.active && c.display.toLowerCase().includes(wanted))
        .map(({ code, display }) => ({ code, display }));
    },
  };
}
