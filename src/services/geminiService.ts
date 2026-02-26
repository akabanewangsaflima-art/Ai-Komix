import { GoogleGenAI, Type } from "@google/genai";

// Helper to get AI instance with the latest key
function getAI() {
  // Use platform-managed keys (API_KEY or GEMINI_API_KEY)
  const apiKey = process.env.API_KEY || process.env.GEMINI_API_KEY || "";
  return new GoogleGenAI({ apiKey });
}

export type Genre = "Action" | "Romance" | "Horror" | "Fantasy" | "Sci-Fi" | "Slice of Life";
// ... (rest of interfaces remain same)

export interface Character {
  name: string;
  age: string;
  gender: string;
  hairStyle: string;
  hairColor: string;
  clothing: string;
  physicalTraits: string;
  personality: string;
  baseEmotion: string;
}

export interface PanelDetail {
  location: string;
  characterPositions: string;
  facialExpression: string;
  bodyLanguage: string;
  cameraAngle: string;
  mood: string;
  dialog?: string;
  actionDescription: string;
}

export interface StoryAnalysis {
  title: string;
  characters: Character[];
  panels: PanelDetail[];
  summary: string;
  plotStructure: {
    phase: "Awal" | "Konflik" | "Klimaks" | "Akhir";
    details: string;
  };
}

export interface PublicationAssets {
  catchyTitle: string;
  description: string;
  tags: string[];
  summary: string;
  storytellingScript: string;
}

export interface ComicPage {
  imageUrl: string;
  analysis: StoryAnalysis;
  seed: number;
}

export async function analyzeStory(
  prompt: string, 
  genre: Genre,
  previousContext?: string, 
  manualCharacters?: string
): Promise<StoryAnalysis> {
  const ai = getAI();
  const systemInstruction = `Anda adalah AI Studio Komik Profesional. 
  Tugas Anda adalah menganalisis cerita dan memecahnya menjadi struktur komik profesional dalam Bahasa Indonesia.
  
  TAHAP 1: Analisis Cerita
  - Pahami alur, konflik, dan klimaks.
  - Gunakan Bahasa Indonesia yang baik dan benar.
  
  TAHAP 2: Sistem Karakter Terkunci
  - Jika ada deskripsi karakter manual, gunakan itu.
  - Jika tidak, buat karakter otomatis yang ikonik.
  - Karakter harus konsisten di seluruh halaman.
  
  TAHAP 3: Pemecahan Panel
  - Buat 3-6 panel terstruktur untuk halaman ini.
  - Genre: ${genre}. Genre mempengaruhi atmosfer dan sudut kamera.
  
  Format output harus JSON sesuai skema yang diminta.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `
      Genre: ${genre}
      ${manualCharacters ? `Deskripsi Karakter Manual: ${manualCharacters}` : ""}
      ${previousContext ? `Konteks Halaman Sebelumnya: ${previousContext}` : ""}
      Instruksi Cerita/Lanjutan: ${prompt}
    `,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          summary: { type: Type.STRING, description: "Ringkasan kejadian di halaman ini" },
          plotStructure: {
            type: Type.OBJECT,
            properties: {
              phase: { type: Type.STRING, enum: ["Awal", "Konflik", "Klimaks", "Akhir"] },
              details: { type: Type.STRING }
            },
            required: ["phase", "details"]
          },
          characters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                age: { type: Type.STRING },
                gender: { type: Type.STRING },
                hairStyle: { type: Type.STRING },
                hairColor: { type: Type.STRING },
                clothing: { type: Type.STRING },
                physicalTraits: { type: Type.STRING },
                personality: { type: Type.STRING },
                baseEmotion: { type: Type.STRING }
              },
              required: ["name", "clothing", "hairStyle", "hairColor"]
            }
          },
          panels: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                location: { type: Type.STRING },
                characterPositions: { type: Type.STRING },
                facialExpression: { type: Type.STRING },
                bodyLanguage: { type: Type.STRING },
                cameraAngle: { type: Type.STRING },
                mood: { type: Type.STRING },
                dialog: { type: Type.STRING },
                actionDescription: { type: Type.STRING }
              },
              required: ["location", "actionDescription", "cameraAngle"]
            },
            minItems: 3,
            maxItems: 6
          }
        },
        required: ["title", "characters", "panels", "summary", "plotStructure"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}") as StoryAnalysis;
  } catch (e) {
    console.error("Failed to parse story analysis", e);
    throw new Error("Gagal menganalisis struktur cerita.");
  }
}

export async function generateComicPageImage(analysis: StoryAnalysis, genre: Genre, seed: number): Promise<string> {
  const ai = getAI();
  const characterDescriptions = analysis.characters.map(c => 
    `${c.name}: ${c.gender}, ${c.age}, ${c.hairStyle} ${c.hairColor} hair, wearing ${c.clothing}. Traits: ${c.physicalTraits}.`
  ).join(" ");

  const panelDescriptions = analysis.panels.map((p, i) => 
    `Panel ${i+1}: [${p.cameraAngle}] ${p.location}. ${p.characterPositions}. Expression: ${p.facialExpression}. Action: ${p.actionDescription}. Mood: ${p.mood}. ${p.dialog ? `Dialog: "${p.dialog}"` : ""}`
  ).join("\n");

  const genrePrompts: Record<Genre, string> = {
    "Action": "Dynamic angles, high contrast, intense speed lines, aggressive shading.",
    "Romance": "Soft lighting, detailed eyes, floral patterns, warm tones, emotional close-ups.",
    "Horror": "Heavy shadows, distorted angles, gritty textures, eerie atmosphere, high contrast black.",
    "Fantasy": "Ornate backgrounds, magical effects, ethereal lighting, majestic compositions.",
    "Sci-Fi": "Technological details, neon glows, clean futuristic lines, cold metallic tones.",
    "Slice of Life": "Natural lighting, cozy backgrounds, realistic proportions, gentle shading."
  };

  const fullPrompt = `A professional single-page manga/comic sheet with ${analysis.panels.length} panels separated by clear white gutters. 
  STYLE: Professional manga style, clean ink lines, cinematic shading, dramatic lighting, detailed backgrounds.
  GENRE ATMOSPHERE: ${genrePrompts[genre]}
  CHARACTERS: ${characterDescriptions}
  LAYOUT: 
  ${panelDescriptions}
  
  REQUIREMENTS: 
  - Consistent character designs across all panels.
  - Clear panel borders.
  - Speech bubbles for dialog in Indonesian.
  - High contrast black and white with screentones.`;
  
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image",
    contents: [{ parts: [{ text: fullPrompt }] }],
    config: {
      seed,
      imageConfig: {
        aspectRatio: "3:4",
      }
    }
  });

  const imagePart = response.candidates?.[0]?.content?.parts.find(p => p.inlineData);
  if (imagePart?.inlineData?.data) {
    return `data:image/png;base64,${imagePart.inlineData.data}`;
  }
  
  throw new Error("Gagal menghasilkan gambar halaman komik.");
}

export async function generatePublicationAssets(pages: ComicPage[]): Promise<PublicationAssets> {
  const ai = getAI();
  const fullStorySummary = pages.map((p, i) => `Page ${i+1}: ${p.analysis.summary}`).join("\n");
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: `Berdasarkan komik berikut, buatkan aset publikasi profesional dalam Bahasa Indonesia:
    
    Ringkasan Cerita per Halaman:
    ${fullStorySummary}
    
    Karakter:
    ${JSON.stringify(pages[0].analysis.characters)}`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          catchyTitle: { type: Type.STRING },
          description: { type: Type.STRING },
          tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING },
          storytellingScript: { type: Type.STRING, description: "Script narasi untuk video YouTube/TikTok" }
        },
        required: ["catchyTitle", "description", "tags", "summary", "storytellingScript"]
      }
    }
  });

  try {
    return JSON.parse(response.text || "{}") as PublicationAssets;
  } catch (e) {
    console.error("Failed to parse publication assets", e);
    throw new Error("Gagal membuat aset publikasi.");
  }
}
