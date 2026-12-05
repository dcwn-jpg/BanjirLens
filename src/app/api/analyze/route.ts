import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI, Type, Schema } from '@google/genai';
import { FloodAnalysisResult } from '@/lib/types';

export const maxDuration = 60;

const PRIMARY_MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';

const analysisSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    estimatedDepthCm: {
      type: Type.INTEGER,
      description: 'Estimated floodwater depth in centimeters (0 if dry).',
    },
    depthMinCm: {
      type: Type.INTEGER,
      description: 'Minimum plausible floodwater depth in centimeters.',
    },
    depthMaxCm: {
      type: Type.INTEGER,
      description: 'Maximum plausible floodwater depth in centimeters.',
    },
    estimable: {
      type: Type.BOOLEAN,
      description: 'Whether floodwater depth can be reasonably estimated from the image.',
    },
    imageIssues: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'List of image quality or framing issues (may be empty).',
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
    'depthMinCm',
    'depthMaxCm',
    'estimable',
    'imageIssues',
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

    const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      return NextResponse.json(
        { error: 'Unsupported image type.' },
        { status: 400 }
      );
    }

    if (typeof imageBase64 !== 'string' || imageBase64.length > 5_500_000) {
      return NextResponse.json(
        { error: 'Image is too large. Try a smaller photo.' },
        { status: 413 }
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
5. Provide concise bilingual summaries (summaryBm and summaryEn).
6. If the image is a split-screen, collage, screenshot of multiple frames, or video grid, add "composite image" to imageIssues and lower confidencePercent below 60.
7. If rain is very heavy, water is visibly moving or cascading, or there are no scale references (no vehicle, kerb, pole, or person), widen the range and bias estimatedDepthCm and depthMaxCm upward, and add the reason to imageIssues.
8. If depth cannot be reasonably estimated, set estimable to false, confidencePercent below 40, and explain in limitationNote.
9. Ensure depthMinCm <= estimatedDepthCm <= depthMaxCm. When confidence is HIGH, keep the range within about 5 cm of the estimate.`;

    const fallbackModel = process.env.GEMINI_FALLBACK_MODEL ?? 'gemini-3.8-flash';
    const modelsToTry =
      fallbackModel && fallbackModel !== PRIMARY_MODEL
        ? [PRIMARY_MODEL, fallbackModel]
        : [PRIMARY_MODEL];
    const retryDelaysMs = [1500, 3000];
    const maxAttempts = 3;
    let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
    let lastError: unknown = null;
    let modelIndex = 0;
    let saw429Count = 0;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const model = modelsToTry[Math.min(modelIndex, modelsToTry.length - 1)];

      try {
        response = await ai.models.generateContent({
          model,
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
        break;
      } catch (err) {
        lastError = err;
        console.error(`Gemini API attempt ${attempt} (${model}) failed:`, err);

        const errStatus =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : undefined;
        const errMessage = err instanceof Error ? err.message : String(err);

        if (errStatus === 429) {
          saw429Count += 1;
        }

        // Immediately try the other model on 429 or 404 without waiting
        if ((errStatus === 429 || errStatus === 404) && modelIndex + 1 < modelsToTry.length) {
          modelIndex += 1;
          continue;
        }

        if (errStatus === 429 && saw429Count >= modelsToTry.length) {
          return NextResponse.json(
            {
              error: 'Live analysis has reached its daily limit. The example photos still work.',
              quota: true,
            },
            { status: 429 }
          );
        }

        const isBusy =
          errStatus === 503 ||
          errMessage.includes('UNAVAILABLE') ||
          errMessage.toLowerCase().includes('high demand');

        if (attempt < maxAttempts && isBusy) {
          if (modelIndex + 1 < modelsToTry.length) {
            modelIndex += 1;
          }
          await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt - 1]));
          continue;
        }

        if (isBusy) {
          return NextResponse.json(
            {
              error: 'The AI service is busy right now. Please try again in a moment.',
              retryable: true,
            },
            { status: 503 }
          );
        }

        return NextResponse.json(
          { error: 'Failed to analyze flood image. Please try again.' },
          { status: 500 }
        );
      }
    }

    if (!response) {
      console.error('Gemini API exhausted retries:', lastError);
      return NextResponse.json(
        {
          error: 'The AI service is busy right now. Please try again in a moment.',
          retryable: true,
        },
        { status: 503 }
      );
    }

    const text = response.text;
    if (!text) {
      return NextResponse.json(
        { error: 'Empty response from Gemini Vision API.' },
        { status: 502 }
      );
    }

    const parsed: FloodAnalysisResult = JSON.parse(text);

    // Server-side validation & clamping
    let minCm = typeof parsed.depthMinCm === 'number' ? parsed.depthMinCm : parsed.estimatedDepthCm;
    let maxCm = typeof parsed.depthMaxCm === 'number' ? parsed.depthMaxCm : parsed.estimatedDepthCm;
    if (minCm > maxCm) {
      const tmp = minCm;
      minCm = maxCm;
      maxCm = tmp;
    }
    parsed.depthMinCm = Math.max(0, Math.round(minCm));
    parsed.depthMaxCm = Math.max(parsed.depthMinCm, Math.round(maxCm));
    parsed.estimatedDepthCm = Math.min(
      parsed.depthMaxCm,
      Math.max(parsed.depthMinCm, Math.round(parsed.estimatedDepthCm))
    );

    if (parsed.confidencePercent < 60) {
      parsed.confidenceLevel = 'LOW';
    }
    if (parsed.confidencePercent < 40) {
      parsed.estimable = false;
    } else if (typeof parsed.estimable !== 'boolean') {
      parsed.estimable = true;
    }

    if (!Array.isArray(parsed.imageIssues)) {
      parsed.imageIssues = [];
    }

    return NextResponse.json(parsed);
  } catch (error) {
    console.error('Analyze API error:', error);
    return NextResponse.json(
      { error: 'Failed to analyze flood image. Please try again.' },
      { status: 500 }
    );
  }
}
