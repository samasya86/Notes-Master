import { GoogleGenAI } from '@google/genai';

const geminiApiKey = import.meta.env.VITE_GEMINI_API_KEY;

const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

const tools = [
  {
    type: 'google_search',
  },
];

const generationConfig = {
  max_output_tokens: 65536,
  thinkingLevel: 'high',
};

function extractInteractionText(interaction) {
  if (typeof interaction?.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }

  const lastStep = interaction?.steps?.at(-1);
  if (!lastStep) return '';
  if (typeof lastStep === 'string') return lastStep.trim();
  if (typeof lastStep.text === 'string') return lastStep.text.trim();

  const content = lastStep.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('')
      .trim();
  }
  if (typeof content?.text === 'string') return content.text.trim();

  if (Array.isArray(lastStep.parts)) {
    return lastStep.parts
      .map((part) => (typeof part === 'string' ? part : part?.text || ''))
      .join('')
      .trim();
  }

  return '';
}

export async function generateTodoListFromTitle(title) {
  if (!ai) {
    throw new Error('Missing VITE_GEMINI_API_KEY in environment variables.');
  }

  const prompt = [
    `Create a clear, actionable to-do list of steps or tasks for the note title: "${title}".`,
    'Format the output as a clean plain-text checklist using "- [ ] " for each step, without extra intro or outro commentary.',
  ].join('\n');

  const interaction = await ai.interactions.create({
    model: 'models/gemini-4-hydrogen',
    input: prompt,
    tools,
    generation_config: generationConfig,
  });

  const text = extractInteractionText(interaction);
  if (!text) {
    throw new Error('Gemini returned an empty response. Please try again.');
  }

  return text;
}
