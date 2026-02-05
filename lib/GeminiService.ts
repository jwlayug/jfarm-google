import { GoogleGenerativeAI } from "@google/generative-ai";

export class GeminiService {
  private genAI: GoogleGenerativeAI;
  private apiKey: string;

  constructor() {
    // In the preview environment, this uses the injected API key.
    // For local use with Google GenAI, ensure VITE_GOOGLE_GENAI_API_KEY is set in .env.
    this.apiKey = import.meta.env.VITE_GOOGLE_GENAI_API_KEY || '';
    if (!this.apiKey) {
      console.warn("Gemini API Key is missing! Please set VITE_GOOGLE_GENAI_API_KEY in your .env file.");
    }
    this.genAI = new GoogleGenerativeAI(this.apiKey);
  }

  async askAssistant(userPrompt: string, systemContext: string): Promise<string> {
    try {
      if (!this.apiKey) {
        return "Configuration Error: API Key is missing. Please set VITE_GOOGLE_GENAI_API_KEY in your .env file.";
      }

      // Use the available gemini-2.5-flash model
      const model = this.genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        systemInstruction: `You are JFarm Assistant, an expert agricultural financial analyst for a sugarcane farm.
          
          Here is the current real-time database state:
          ${systemContext}
          
          BUSINESS LOGIC & FORMULAS:
          1. **Total Income** = (Sugarcane Price * Bags) + (Molasses Price * Molasses Kilos/Tons)
          2. **Total Expenses** = (Tons * Group Wage Rate) + Driver Tip + Other Expenses
          3. **Net Profit** = Total Income - Total Expenses
          
          RESPONSE RULES:
          1. Answer specifically based on the provided data. Do not hallucinate data not present.
          2. Use **Markdown Tables** when listing items (Travels, Employees, Debts).
          3. For financial questions, always show the math based on the formulas above.
          4. Be concise and professional.
          5. Currencies are in Philippine Peso (PHP/₱).
          `
      });

      const result = await model.generateContent(userPrompt);
      const response = await result.response;
      const text = response.text();

      return text || "I couldn't generate a response.";

    } catch (error: any) {
      console.error("AI Service Error:", error);
      return `I encountered an error. Details: ${error.message || 'Unknown error'}`;
    }
  }

  async imageToExcel(imageBase64: string, mimeType: string = "image/jpeg"): Promise<string> {
    try {
      if (!this.apiKey) {
        throw new Error("Configuration Error: API Key is missing.");
      }

      // Use the flash model which is good for multimodal tasks
      const model = this.genAI.getGenerativeModel({
        model: "gemini-2.5-flash",
        systemInstruction: "You are a data extraction assistant. Your job is to convert images of tables into machine-readable JSON."
      });

      const prompt = `
        Analyze this image and extract the tabular data found within it, INCLUDING FORMATTING.
        Return the data strictly as a JSON array of arrays, where EACH CELL is an OBJECT.
        
        Required JSON Structure:
        [
          [
            { "value": "Header1", "style": { "bold": true, "fill": "#CCCCCC", "color": "#000000", "align": "center" } },
            ...
          ],
          ...
        ]

        Style Properties to Extract (approximate matching):
        - bold: boolean
        - fill: hex color string (e.g. "#FF0000") or null if white/transparent
        - color: hex color string (font color)
        - align: "left", "center", or "right"

        Rules:
        1. Extract ALL rows and columns.
        2. Infer headers if missing.
        3. Do NOT include any markdown formatting (like \`\`\`json). Return raw JSON only.
        4. Handle merged cells by repeating the value and style.
      `;

      // Remove header if present in base64 string (e.g., "data:image/jpeg;base64,...")
      const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");

      const imagePart = {
        inlineData: {
          data: base64Data,
          mimeType: mimeType
        }
      };

      const result = await model.generateContent([prompt, imagePart]);
      const response = await result.response;
      let text = response.text();

      // Cleanup if model adds markdown despite instructions
      text = text.replace(/```json/g, "").replace(/```/g, "").trim();

      return text;

    } catch (error: any) {
      console.error("AI Service Image Error:", error);
      throw new Error(`Failed to process image: ${error.message}`);
    }
  }
}

export const geminiService = new GeminiService();
