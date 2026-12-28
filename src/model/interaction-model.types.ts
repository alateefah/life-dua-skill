export interface ModelIntent {
  name: string;
  slots?: { name: string; type: string }[];
  samples: string[];
}

export interface ModelSlotType {
  name: string;
  values: { id: string; name: { value: string; synonyms: string[] } }[];
}

export interface InteractionModelFile {
  interactionModel: {
    languageModel: {
      invocationName: string;
      intents: ModelIntent[];
      types: ModelSlotType[];
    };
  };
}
