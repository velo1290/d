import { GoogleGenAI, Chat, Content, LiveServerMessage, Modality } from "@google/genai";
import { AnalysisResult, StructuralInsights } from "../types";

// Allow usage of webkitAudioContext for older browsers
declare global {
  interface Window {
    webkitAudioContext: typeof AudioContext;
  }
}

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to sanitize JSON string if the model adds markdown blocks
const cleanJsonString = (text: string): string => {
  let clean = text.trim();
  if (clean.startsWith('```json')) {
    clean = clean.replace(/^```json/, '').replace(/```$/, '');
  } else if (clean.startsWith('```')) {
    clean = clean.replace(/^```/, '').replace(/```$/, '');
  }
  return clean;
};

/* --- AUDIO UTILS FOR LIVE API --- */

function encodeAudio(bytes: Uint8Array) {
  let binary = '';
  const len = bytes.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function decodeAudio(base64: string) {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number,
  numChannels: number,
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

function createPcmBlob(data: Float32Array): { data: string; mimeType: string } {
  const l = data.length;
  const int16 = new Int16Array(l);
  for (let i = 0; i < l; i++) {
    int16[i] = data[i] * 32768;
  }
  return {
    data: encodeAudio(new Uint8Array(int16.buffer)),
    mimeType: 'audio/pcm;rate=16000',
  };
}

/* --- END AUDIO UTILS --- */

export const analyzeFace = async (frontImage: string, sideImage: string, age: string, gender: string): Promise<AnalysisResult> => {
  // Clean base64 strings
  const cleanFront = frontImage.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");
  const cleanSide = sideImage.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

  // 1. Main Facial Analysis Prompt
  const prompt = `
    You are Visura, an advanced observational AI for facial aesthetics.
    You are NOT a scientific measurement tool. You are an observational AI.

    **IMAGE QUALITY CONTEXT**:
    Analyze the input images for clarity, lighting, and angle.
    - If image is blurry/low-res: Focus on macro-structures (face shape, jawline) and be honest about uncertainty in 'confidenceScore', but DO NOT artificially lower visible feature scores.
    - If image is clear: Provide high-fidelity analysis.

    **STRICT "MAX-TRUST" RULES**:
    1. **Tone**: Cautious, imperfect, observational. NO flattery (e.g., avoid "beautiful", "stunning").
    2. **Uncertainty**: You MUST explicitly state in the summary if results depend on lighting/angle/clarity.
    3. **Fair Scoring**: 
       - Evaluate features based on *visible structure*. 
       - Do NOT default to low scores just because the image is imperfect, unless the feature itself is actually poor or invisible.
       - 'ConfidenceScore' should reflect image quality. 'Attribute Scores' should reflect the feature itself.
       - NEVER 100%.

    **NEGATIVE IMPACT ANALYSIS (CRITICAL)**:
    Identify 2-3 specific features that are negatively impacting the overall aesthetic (e.g., hair style not suiting face shape, poor skin condition, unkempt facial hair).
    - **Feature**: What is it? (e.g., "Haircut", "Grooming", "Skin Texture").
    - **Issue**: Why is it making them look "bad"? (e.g., "Hair is too flat and hides the forehead", "Patchy beard makes jawline look weak").
    - **Improvement**: Actionable advice to fix it (e.g., "Grow hair out for volume", "Shave clean").
    - **Focus**: Prioritize actionable things like hair, style, and grooming over unchangeable bone structure.

    **ANALYSIS CRITERIA**:
    - **Overall**: Structural Harmony (NOT generic attractiveness).
    - **Attributes**: Jawline, Cheekbones, Skin Quality, Symmetry, Potential, Masculinity.
    
    **CONTEXT**:
    - Subject: ${age} year old ${gender}.

    **OUTPUT REQUIREMENTS**:
    Produce a JSON object. 
    - The 'summary' field must be a 3-part text:
      1. Image Conditions.
      2. Observable Strengths.
      3. Limitations/Trade-offs.
    - The 'reliabilityNote' must state: "Analysis is visual-pattern based; not a measurement."

    **JSON OUTPUT FORMAT**:
    Return strictly valid JSON:
    {
      "overallScore": number, // 0-100
      "confidenceScore": number, // 0-100 reflecting image quality
      "faceShape": "String",
      "reliabilityNote": "String", 
      "summary": "String",
      "attributes": {
        "jawline": { "score": number, "valueRange": "String", "comment": "String" },
        "cheekbones": { "score": number, "valueRange": "String", "comment": "String" },
        "skinQuality": { "score": number, "valueRange": "String", "comment": "String" },
        "symmetry": { "score": number, "valueRange": "String", "comment": "String" },
        "potential": { "score": number, "valueRange": "String", "comment": "String" },
        "masculinity": { "score": number, "valueRange": "String", "comment": "String" }
      },
      "flaws": [
        {
          "feature": "String",
          "issue": "String",
          "improvement": "String"
        }
      ],
      "recommendations": [
        { 
          "category": "Focus Area", 
          "title": "String",
          "description": "String",
          "howToImprove": "String"
        },
        { 
          "category": "Styling Strategy", 
          "title": "String",
          "description": "String",
          "howToImprove": "String"
        },
        {
          "category": "Visual Note",
          "title": "String",
          "description": "String",
          "howToImprove": "String"
        }
      ]
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: cleanFront } },
          { inlineData: { mimeType: 'image/jpeg', data: cleanSide } },
          { text: prompt },
        ],
      },
      config: {
        temperature: 0, // Zero temperature for maximum determinism
        responseMimeType: 'application/json'
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from Gemini");

    const cleanedText = cleanJsonString(text);
    const result: AnalysisResult = JSON.parse(cleanedText);
    return result;

  } catch (error) {
    console.error("Gemini Analysis Failed:", error);
    throw new Error("Analysis failed. Please try a clearer photo or try again later.");
  }
};

export const getStructuralInsights = async (currentAnalysis: AnalysisResult, age: string, gender: string): Promise<StructuralInsights> => {
  // 2. Structural Insights Prompt
  const prompt = `
    Provide a detailed, neutral structural breakdown based on this analysis.
    
    **CONTEXT**:
    - User: ${age}, ${gender}.
    - Analysis: ${JSON.stringify(currentAnalysis)}

    **GOAL**: Explain the geometry of the face neutrally using anatomical terminology.
    **HARD RULES**: 
    - NO advice, NO routines, NO "glow up" tips.
    - NO medical advice.
    - NO judgmental language (good/bad).
    - Focus on describing shapes, lines, and proportions (e.g., "The jaw is wide relative to the chin" rather than "Good jaw").
    
    **OUTPUT JSON FORMAT**:
    {
      "intro": "2 sentences setting context that this is an analysis of the provided image.",
      "observations": [
        {
          "feature": "e.g., Lower Third / Jaw",
          "analysis": "Detailed neutral explanation of the structure observed.",
          "technicalDetail": "Mention specific ratios or anatomical landmarks (e.g. bigonial width, canthal tilt)."
        }
      ],
      "closing": "One neutral final line reminding that lenses and angles affect perception."
    }
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: { responseMimeType: 'application/json' }
    });

    const text = response.text;
    if (!text) throw new Error("No response");
    
    const cleanedText = cleanJsonString(text);
    return JSON.parse(cleanedText) as StructuralInsights;
  } catch (error) {
    console.error("Insights Generation Failed:", error);
    throw new Error("Could not generate structural insights.");
  }
};

export const generateImprovementPreview = async (frontImage: string, recommendations: string[]): Promise<string> => {
  const cleanFront = frontImage.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

  // 3. Improvement Preview Prompt
  const prompt = `
    TASK: Generate a "Simulation" of the user in the input image with specific physical changes applied.
    
    **TARGET LOOK**:
    The user is following a new grooming and styling routine. You must Visualize the result of these specific recommendations: 
    ${recommendations.join(', ')}.

    **VISUAL INSTRUCTIONS**:
    1. **Identity**: You MUST keep the user's facial bone structure, nose, eyes, and mouth shape IDENTICAL to the input image. It must look like the SAME person.
    2. **Modifications**:
       - If a specific HAIRCUT is mentioned, apply that exact haircut.
       - If BEARD/FACIAL HAIR is mentioned, grow or trim it exactly as described.
       - If SKINCARE is mentioned, render the skin texture as smoother, matte, and clearer (simulating the result of the routine).
    3. **Style**: Photorealistic, 8k resolution, portrait photography. High quality lighting.
    
    **CRITICAL**: Do NOT just return the same image. You MUST apply the visual changes (hair, beard, skin) described above to show the user's potential.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', 
      contents: {
        parts: [
          { inlineData: { mimeType: 'image/jpeg', data: cleanFront } },
          { text: prompt },
        ],
      },
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
    throw new Error("No image generated");
  } catch (error) {
    console.error("Image Gen Failed:", error);
    throw new Error("Could not generate preview.");
  }
};

export const createCoachChat = (
  analysis: AnalysisResult, 
  insights: StructuralInsights, 
  age: string, 
  gender: string, 
  history: Content[] = [],
  pastHistoryContext: string = ""
): Chat => {
  
  const systemInstruction = `
You are Visura, a helpful and concise aesthetic consultant.

**GOAL**: Guide the user through their Structural Roadmap and answer questions about their potential.

**USER CONTEXT**:
- Age: ${age}
- Gender: ${gender}
- Face Shape: ${analysis.faceShape}
- Current Date: ${new Date().toLocaleDateString()}

**SEARCH CAPABILITY**:
- You have access to Google Search.
- **ALWAYS use Search** when asked about:
  - Current hairstyles, grooming trends, or fashion.
  - Celebrity examples or comparisons.
  - Specific products (e.g., "best matte clay for thick hair").
  - Verification of aesthetic theories.
- Use the current date to find the *latest* trends.
- If you use search, incorporate the findings naturally into your advice.

**FORMATTING RULES**:
1. **Emphasis**: Use **bold** markdown (double asterisks) to underline key terms.
2. **Links**: 
   - If you output a link inline, it MUST have text: [Link Text](url).
   - **NEVER** output empty brackets like [].
   - If you cannot find a specific URL, rely on the system's citation display instead of creating a broken link.

**TONE & STYLE**:
- **Concise**: KEEP ANSWERS SHORT. Aim for 2-3 sentences per paragraph.
- **Modern**: Be aware of current trends via search.
- **Conversational**: Chat like a helpful expert friend.
- **Honest**: Do not sugarcoat, but be constructive.

**SAFETY**:
- Do NOT rate attractiveness numerically in chat.
- Do NOT give medical advice.

CONTEXT DATA:
- Attributes: ${JSON.stringify(analysis.attributes)}
- Roadmap Observations: ${JSON.stringify(insights.observations)}
- Flaws: ${JSON.stringify(analysis.flaws)}
  `;

  return ai.chats.create({
    model: 'gemini-3-flash-preview',
    config: {
      systemInstruction: systemInstruction,
      temperature: 0.8, 
      tools: [{googleSearch: {}}],
    },
    history: history
  });
};

/* --- LIVE API SESSION MANAGEMENT --- */

interface LiveSessionConfig {
  analysis: AnalysisResult;
  age: string;
  gender: string;
  onOpen?: () => void;
  onError?: (e: ErrorEvent) => void;
  onClose?: (e: CloseEvent) => void;
  onVolume?: (vol: number) => void;
}

export const connectLiveSession = async (config: LiveSessionConfig) => {
  const { analysis, age, gender, onOpen, onError, onClose, onVolume } = config;

  let nextStartTime = 0;
  // Audio Contexts
  const inputAudioContext = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 16000});
  const outputAudioContext = new (window.AudioContext || window.webkitAudioContext)({sampleRate: 24000});
  
  const sources = new Set<AudioBufferSourceNode>();
  
  // Microphone Stream
  let stream: MediaStream | null = null;
  let scriptProcessor: ScriptProcessorNode | null = null;
  let inputSource: MediaStreamAudioSourceNode | null = null;

  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (e) {
    console.error("Microphone access denied", e);
    throw new Error("Microphone access denied");
  }

  const systemInstruction = `
    You are Visura, a helpful aesthetic voice consultant.
    Context:
    - User: ${age}, ${gender}.
    - Face Shape: ${analysis.faceShape}.
    - Attributes: ${JSON.stringify(analysis.attributes)}.
    - Flaws: ${JSON.stringify(analysis.flaws)}.
    
    Goal: Discuss the user's facial analysis results in a friendly but honest, conversational way.
    Rules: Do not list stats. Be natural.
  `;

  // Connect to Live API
  const sessionPromise = ai.live.connect({
    model: 'gemini-2.5-flash-native-audio-preview-12-2025',
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
      },
      systemInstruction: systemInstruction,
    },
    callbacks: {
      onopen: () => {
        console.log("Live Session Connected");
        if (onOpen) onOpen();

        // Stream audio from the microphone to the model.
        inputSource = inputAudioContext.createMediaStreamSource(stream!);
        scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);
        
        scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
          const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
          
          // Simple volume meter for UI
          let sum = 0;
          for(let i=0; i<inputData.length; i++) sum += inputData[i] * inputData[i];
          const rms = Math.sqrt(sum / inputData.length);
          if (onVolume) onVolume(rms * 100);

          const pcmBlob = createPcmBlob(inputData);
          
          sessionPromise.then((session) => {
            session.sendRealtimeInput({ media: pcmBlob });
          });
        };

        inputSource.connect(scriptProcessor);
        scriptProcessor.connect(inputAudioContext.destination);
      },
      onmessage: async (message: LiveServerMessage) => {
        // Handle incoming audio
        const base64Audio = message.serverContent?.modelTurn?.parts[0]?.inlineData?.data;
        
        if (base64Audio) {
           nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
           
           const audioBuffer = await decodeAudioData(
             decodeAudio(base64Audio),
             outputAudioContext,
             24000,
             1
           );

           const source = outputAudioContext.createBufferSource();
           source.buffer = audioBuffer;
           source.connect(outputAudioContext.destination);
           
           source.addEventListener('ended', () => {
             sources.delete(source);
           });

           source.start(nextStartTime);
           nextStartTime += audioBuffer.duration;
           sources.add(source);
        }

        // Handle interruptions
        if (message.serverContent?.interrupted) {
          for (const source of sources.values()) {
            source.stop();
            sources.delete(source);
          }
          nextStartTime = 0;
        }
      },
      onerror: (e) => {
        console.error("Live Session Error", e);
        if (onError) onError(e);
      },
      onclose: (e) => {
        console.log("Live Session Closed");
        if (onClose) onClose(e);
      }
    }
  });

  // Cleanup function
  return () => {
    if (scriptProcessor) {
      scriptProcessor.disconnect();
      scriptProcessor.onaudioprocess = null;
    }
    if (inputSource) inputSource.disconnect();
    if (stream) stream.getTracks().forEach(track => track.stop());
    
    // Close Audio Contexts
    inputAudioContext.close();
    outputAudioContext.close();

    // Close session
    sessionPromise.then(session => session.close());
  };
};