import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import { FloodAnalysisResult } from '@/lib/types';

const analysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    estimatedDepthCm: {
      type: Type.INTEGER,
      description: 'Estimated floodwater depth in centimeters (0 if dry).',
    },
    confidencePercent: {
      type: Type.INTEGER,
      description: 'Confidence score from 0 to 100.',
    },
    confidenceLevel: {
      type: Type.STRING,
      enum: ['HIGH', 'MEDIUM', 'LOW'],
      description: 'Categorical confidence level.',
    },
    anchors: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          label: { type: Type.STRING },
          observation: { type: Type.STRING },
        },
        required: ['label', 'observation'],
      },
      description:
        'Visual street anchors used for depth estimation (e.g., 15cm JKR road kerb, wheel hubs, sign poles).',
    },
    floodTier: {
      type: Type.STRING,
      enum: ['LOW', 'MID', 'HIGH'],
      description: 'LOW (<15cm), MID (15-44cm), or HIGH (>=45cm).',
    },
    limitationNote: {
      type: Type.STRING,
      description:
        'Honest note on optical limitations (e.g., night glare, murky water, hidden drains, or motion blur).',
    },
    summaryBm: {
      type: Type.STRING,
      description: 'Concise Bahasa Malaysia flood status warning.',
    },
    summaryEn: {
      type: Type.STRING,
      description: 'Concise English flood status warning.',
    },
  },
  required: [
    'estimatedDepthCm',
    'confidencePercent',
    'confidenceLevel',
    'anchors',
    'floodTier',
    'limitationNote',
    'summaryBm',
    'summaryEn',
  ],
};

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured in .env.local.' },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { imageBase64, mimeType } = body as {
      imageBase64?: string;
      mimeType?: string;
    };

    if (!imageBase64 || !mimeType) {
      return NextResponse.json(
        { error: 'Missing imageBase64 or mimeType in request body.' },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const prompt = `You are BanjirLens MY, a Malaysian flash-flood optical depth estimator.
Analyze this street photo and estimate the floodwater depth in centimeters (cm).
Use Malaysian street engineering references:
- Standard JKR concrete road kerb height is ~15 cm.
- Standard passenger car wheel rim / lower bumper air intake is ~20–25 cm.
- Commercial lorry / 4x4 tire sidewall & wheel hub is ~35–45 cm.
- Pedestrian ankle (~10cm), mid-shin (~25cm), knee (~45cm).

Rules:
1. If the road is dry, return estimatedDepthCm: 0 and floodTier: "LOW".
2. Set floodTier to "LOW" if <15cm, "MID" if 15–44cm, and "HIGH" if >=45cm.
3. If the image is blurry, dark, has heavy night glare, or lacks clear anchors, lower confidencePercent (<60), set confidenceLevel to "LOW", and explain why in limitationNote.
4. Provide 2–3 concise visual anchors observed in the photo.
5. Provide concise bilingual summaries (summaryBm and summaryEn).`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: [
        {
          role: 'user',
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: imageBase64,
                mimeType,
              },
            },
          ],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: analysisSchema,
        temperature: 0.2,
      },
    });

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: 'Empty response from Gemini Vision API.' },
        { status: 502 }
      );
    }

    const parsed: FloodAnalysisResult = JSON.parse(text);
    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Analyze API error:', error);
    const message =
      error instanceof Error ? error.message : 'Failed to analyze flood image.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
