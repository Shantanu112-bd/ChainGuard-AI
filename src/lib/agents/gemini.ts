export async function callGemini(systemPrompt: string, contractCode: string, jsonSchema?: any): Promise<string> {
  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  if (!GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");

  const prompt = `
${systemPrompt}

<CONTRACT_CODE_START>
${contractCode}
<CONTRACT_CODE_END>
  `.trim();

  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-flash-latest:generateContent?key=${GEMINI_API_KEY}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [{
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        responseMimeType: "application/json",
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini API Error: ${response.status} ${errText}`);
  }

  const data = await response.json();
  return data.candidates[0]?.content?.parts[0]?.text || "{}";
}
