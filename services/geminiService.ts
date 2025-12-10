import { GoogleGenAI, Chat, GenerateContentResponse } from "@google/genai";
import { MODEL_NAMES } from "../constants";
import { ImageSize } from "../types";

let ai: GoogleGenAI | null = null;

const getAI = () => {
  if (!ai) {
    ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });
  }
  return ai;
};

export const generateTreeImage = async (prompt: string, size: ImageSize): Promise<string> => {
  const client = getAI();
  try {
    // Check if key is selected (simulation for Veo/High-end models as per instruction context, though this is image)
    // Using generateContent for image generation as per latest SDK guidelines for nano banana series
    const response = await client.models.generateContent({
      model: MODEL_NAMES.IMAGE,
      contents: {
        parts: [{ text: prompt }],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: size,
        },
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image data found in response");
  } catch (error) {
    console.error("Gemini Image Gen Error:", error);
    throw error;
  }
};

let chatSession: Chat | null = null;

export const sendMessageToGemini = async (message: string): Promise<string> => {
  const client = getAI();
  if (!chatSession) {
    chatSession = client.chats.create({
      model: MODEL_NAMES.CHAT,
      config: {
        systemInstruction: "You are the sophisticated AI concierge of the Grand Luxury Christmas Tree. You speak with elegance, slight extravagance (Trump-style luxury), and warmth. Keep responses concise (under 50 words) but grand.",
      },
    });
  }

  try {
    const result: GenerateContentResponse = await chatSession.sendMessage({ message });
    return result.text || "I am currently polishing the gold ornaments. Please try again.";
  } catch (error) {
    console.error("Gemini Chat Error:", error);
    return "Apologies, the connection to the North Pole is experiencing interference.";
  }
};
