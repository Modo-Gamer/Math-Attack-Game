import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function recognizeHandwriting(base64Image: string, expectedAnswer?: string): Promise<string> {
  try {
    const model = "gemini-3-flash-preview";
    const prompt = expectedAnswer 
      ? `This image contains a handwritten number. Is it "${expectedAnswer}"? If it's clearly a number, return just that number. If it's ambiguous but looks like "${expectedAnswer}", return "${expectedAnswer}". Return only the number or "unknown".`
      : "What number is written in this image? Return only the number or 'unknown'.";

    const response = await ai.models.generateContent({
      model,
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: "image/png",
                data: base64Image.split(',')[1],
              },
            },
          ],
        },
      ],
    });

    const text = response.text?.trim() || "unknown";
    return text.toLowerCase();
  } catch (error) {
    console.error("OCR Error:", error);
    return "unknown";
  }
}
