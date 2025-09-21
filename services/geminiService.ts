import { GoogleGenAI, Type } from "@google/genai";
import { SUPPORTED_LANGUAGES } from "../constants";
import type { AnalysisResult, Emotion, NegotiationSuggestion, Language, Deadline } from "../types";
import type { Chat } from "@google/genai";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const model = ai.models;

const fileToGenerativePart = async (file: File) => {
  const base64EncodedDataPromise = new Promise<string>((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve((reader.result as string).split(',')[1]);
    reader.readAsDataURL(file);
  });
  return {
    inlineData: { data: await base64EncodedDataPromise, mimeType: file.type },
  };
};

export const detectLanguageAndExtractText = async (fileOrText: File | string): Promise<{ languageCode: string | null; languageName: string | null; extractedText: string | null; }> => {
  let parts: any[] = [];
  
  if (typeof fileOrText === 'string') {
      parts.push({ text: `DOCUMENT TEXT: ${fileOrText}` });
  } else {
      const filePart = await fileToGenerativePart(fileOrText);
      parts.push(filePart);
  }

  parts.push({text: "First, identify the ISO 639-1 code of the language in the document (e.g., 'en' for English, 'es' for Spanish). Second, extract all text from the document. Provide the response as a JSON object with 'languageCode' and 'extractedText' keys. If you cannot identify the language or extract text, set both values to null."})

  const response = await model.generateContent({
    model: 'gemini-2.5-flash',
    contents: { parts },
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          languageCode: { type: Type.STRING },
          extractedText: { type: Type.STRING },
        },
      },
    },
  });

  const jsonResponse = JSON.parse(response.text);
  const { languageCode, extractedText } = jsonResponse;

  if (!languageCode || !extractedText) {
      return { languageCode: null, languageName: null, extractedText: typeof fileOrText === 'string' ? fileOrText : null };
  }

  const languageName = SUPPORTED_LANGUAGES.find(l => l.code === languageCode)?.name || 'the detected language';

  return { languageCode, languageName, extractedText };
};


export const analyzeDocument = async (text: string, languageName: string): Promise<AnalysisResult> => {
    const prompt = `You are a multilingual legal AI assistant. You specialize in simplifying complex legal documents. ALL your output must be in ${languageName}. Your entire response MUST be a single JSON object. Do not include any text outside of the JSON object, not even markdown backticks.

Using the provided document text, and using Google Search to verify and ground your answers regarding standard practices or regulations, perform the following tasks:
1.  Provide a brief summary of the document's purpose.
2.  Identify and explain the most important clauses in simple, easy-to-understand terms.
3.  Perform a risk analysis: identify potential risks, provide a 'riskLevel' ('Low', 'Medium', or 'High') and a 'description' for each, and an overall 'riskScore' from 1 to 10.
4.  Perform a link safety analysis: scan for URLs, assess their safety ('Safe', 'Suspicious', or 'Malicious'), and explain why.
5.  Extract key dates and deadlines. For each, provide a 'title', a 'date' in 'YYYY-MM-DD' format, and a brief 'description'.

The JSON object must have this exact structure:
{
  "summary": "string",
  "clauses": [{ "title": "string", "explanation": "string" }],
  "riskScore": number,
  "riskFactors": [{ "riskLevel": "Low|Medium|High", "description": "string" }],
  "linkSafetyAnalysis": [{ "url": "string", "safety": "Safe|Suspicious|Malicious", "explanation": "string" }],
  "deadlines": [{ "title": "string", "date": "string", "description": "string" }]
}

DOCUMENT TEXT:
---
${text}
---
`;

    const response = await model.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            systemInstruction: `You are a multilingual legal AI assistant. Your entire response MUST be a single JSON object in ${languageName}.`,
            tools: [{googleSearch: {}}],
        },
    });

    let analysisResult: AnalysisResult;
    try {
        let jsonString = response.text;
        
        // The model can return a JSON object within a markdown block, sometimes with extra text.
        // This logic aims to extract the JSON content robustly.
        const markdownMatch = jsonString.match(/```json\n([\s\S]*?)\n```/);
        if (markdownMatch && markdownMatch[1]) {
            jsonString = markdownMatch[1];
        } else {
            // If no markdown block is found, it might be a raw JSON string that could have
            // leading or trailing text. We find the first '{' and last '}' to isolate the object.
            const firstBrace = jsonString.indexOf('{');
            const lastBrace = jsonString.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace > firstBrace) {
                jsonString = jsonString.substring(firstBrace, lastBrace + 1);
            }
        }
        
        analysisResult = JSON.parse(jsonString);
    } catch (e) {
        console.error("Failed to parse JSON from Gemini response", e, response.text);
        throw new Error("Could not understand the analysis from the AI. The format was incorrect.");
    }

    const groundingChunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
    if (groundingChunks) {
        analysisResult.groundingSources = groundingChunks
            .map((chunk: any) => chunk.web)
            .filter(Boolean)
            .map(({ uri, title }: { uri: string, title: string }) => ({ uri, title: title || uri }))
            .filter((source: any, index: number, self: any[]) =>
                index === self.findIndex((s) => s.uri === source.uri)
            );
    }

    return analysisResult;
};

export const getNegotiationSuggestions = async (riskDescription: string, languageName: string): Promise<NegotiationSuggestion[]> => {
    const response = await model.generateContent({
        model: 'gemini-2.5-flash',
        contents: `A legal document contains the following risk: "${riskDescription}". Please generate 2-3 polite and reasonable counter-proposals or questions that a user could send to the other party to mitigate this risk. The tone should be collaborative, not confrontational.`,
        config: {
            systemInstruction: `You are a negotiation expert AI. You provide actionable advice. All your output must be in ${languageName}.`,
            responseMimeType: "application/json",
            responseSchema: {
                type: Type.OBJECT,
                properties: {
                    suggestions: {
                        type: Type.ARRAY,
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                suggestion: {
                                    type: Type.STRING,
                                    description: "A single, actionable suggestion for negotiation."
                                }
                            },
                            required: ['suggestion']
                        }
                    }
                },
                required: ['suggestions']
            }
        }
    });

    const result = JSON.parse(response.text);
    return result.suggestions || [];
};


export const detectEmotion = async (text: string, languageName: string): Promise<Emotion> => {
    try {
        const response = await model.generateContent({
            model: 'gemini-2.5-flash',
            contents: `Analyze the emotional tone of the following text and classify it into one of these categories: 'Frustrated', 'Confused', 'Curious', 'Positive', 'Neutral'. \n\nTEXT: "${text}"`,
            config: {
                systemInstruction: `You are an expert emotion detection AI. Your response must be in JSON and only contain the classification. The user is speaking ${languageName}.`,
                responseMimeType: "application/json",
                responseSchema: {
                    type: Type.OBJECT,
                    properties: {
                        emotion: {
                            type: Type.STRING,
                            description: "The detected emotion, must be one of: 'Frustrated', 'Confused', 'Curious', 'Positive', 'Neutral'."
                        }
                    }
                }
            }
        });
        const result = JSON.parse(response.text);
        return result.emotion as Emotion;
    } catch (error) {
        console.error("Error detecting emotion:", error);
        return 'Neutral'; // Default to neutral on error
    }
};


export const startChatSession = async (documentText: string, languageName: string): Promise<Chat> => {
    const chat = ai.chats.create({
        model: 'gemini-2.5-flash',
        config: {
            systemInstruction: `You are a helpful legal AI assistant. Your role is to answer questions about a specific legal document, the text of which will be provided. You must answer exclusively based on the provided document text. If the answer is not in the document, say that you cannot find the information in the provided text. All your responses MUST be in ${languageName}.`,
        },
    });

    // Prime the chat with the document context
    await chat.sendMessage({ message: `Here is the legal document we will be discussing. Analyze it and prepare to answer my questions. \n\nDOCUMENT TEXT:\n---\n${documentText}\n---` });
    
    return chat;
};

// A type for the fields that can be translated
interface TranslatableContent {
    summary: string;
    clauses: { title: string; explanation: string; }[];
    riskFactors: { description: string; suggestions?: { suggestion: string }[]; }[];
    deadlines?: { title: string; description: string; }[];
}

export const translateAnalysis = async (analysis: AnalysisResult, targetLanguageName: string, sourceLanguageName: string): Promise<AnalysisResult> => {
    // 1. Extract only the text fields that need translation
    const contentToTranslate: TranslatableContent = {
        summary: analysis.summary,
        clauses: analysis.clauses.map(c => ({ title: c.title, explanation: c.explanation })),
        riskFactors: analysis.riskFactors.map(r => ({
            description: r.description,
            suggestions: r.suggestions?.map(s => ({ suggestion: s.suggestion }))
        })),
        deadlines: analysis.deadlines?.map(d => ({ title: d.title, description: d.description }))
    };

    // 2. Create the response schema that mirrors the input structure
    const responseSchema = {
        type: Type.OBJECT,
        properties: {
            summary: { type: Type.STRING },
            clauses: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        explanation: { type: Type.STRING }
                    },
                    required: ['title', 'explanation']
                }
            },
            riskFactors: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        description: { type: Type.STRING },
                        suggestions: {
                            type: Type.ARRAY,
                            items: {
                                type: Type.OBJECT,
                                properties: {
                                    suggestion: { type: Type.STRING }
                                }
                            }
                        }
                    },
                    required: ['description']
                }
            },
            deadlines: {
                type: Type.ARRAY,
                items: {
                    type: Type.OBJECT,
                    properties: {
                        title: { type: Type.STRING },
                        description: { type: Type.STRING }
                    },
                    required: ['title', 'description']
                }
            }
        },
        required: ['summary', 'clauses', 'riskFactors']
    };

    // 3. Construct the prompt
    const prompt = `Translate the following JSON object's string values from ${sourceLanguageName} to ${targetLanguageName}. Maintain the exact JSON structure. Do not translate keys, only the string values.

JSON to translate:
${JSON.stringify(contentToTranslate, null, 2)}`;

    // 4. Call the Gemini API
    const response = await model.generateContent({
        model: 'gemini-2.5-flash',
        contents: prompt,
        config: {
            responseMimeType: "application/json",
            responseSchema,
        }
    });

    const translatedContent: TranslatableContent = JSON.parse(response.text);

    // 5. Merge the translated text back into a copy of the original analysis object
    const newAnalysis: AnalysisResult = JSON.parse(JSON.stringify(analysis)); // Deep copy

    newAnalysis.summary = translatedContent.summary;

    newAnalysis.clauses = newAnalysis.clauses.map((originalClause, index) => ({
        ...originalClause,
        title: translatedContent.clauses[index]?.title || originalClause.title,
        explanation: translatedContent.clauses[index]?.explanation || originalClause.explanation,
    }));

    newAnalysis.riskFactors = newAnalysis.riskFactors.map((originalRisk, index) => ({
        ...originalRisk,
        description: translatedContent.riskFactors[index]?.description || originalRisk.description,
        suggestions: originalRisk.suggestions?.map((originalSuggestion, sIndex) => ({
            ...originalSuggestion,
            suggestion: translatedContent.riskFactors[index]?.suggestions?.[sIndex]?.suggestion || originalSuggestion.suggestion
        }))
    }));
    
    if (newAnalysis.deadlines && translatedContent.deadlines) {
        newAnalysis.deadlines = newAnalysis.deadlines.map((originalDeadline, index) => ({
            ...originalDeadline,
            title: translatedContent.deadlines?.[index]?.title || originalDeadline.title,
            description: translatedContent.deadlines?.[index]?.description || originalDeadline.description,
        }));
    }
    
    return newAnalysis;
};