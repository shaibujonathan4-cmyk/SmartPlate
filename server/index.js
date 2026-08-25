const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${GEMINI_API_KEY}`;

app.post('/api/generate-meal', async (req, res) => {
  const { mealType, ingredients, budget, conditions } = req.body;

  if (!mealType) {
    return res.status(400).json({ error: 'mealType is required' });
  }

  const prompt = buildMealPrompt({ mealType, ingredients, budget, conditions });

  try {
    const response = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error('Gemini API error:', errText);
      return res.status(502).json({ error: 'AI service failed' });
    }

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();

    let meal;
    try {
      meal = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('Failed to parse AI response:', rawText);
      return res.status(502).json({ error: 'AI returned malformed data' });
    }

    if (!meal.name || !Array.isArray(meal.ingredients)) {
      return res.status(502).json({ error: 'AI response missing required fields' });
    }

    return res.json(meal);
  } catch (err) {
    console.error('Server error generating meal:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

function buildMealPrompt({ mealType, ingredients, budget, conditions }) {
  const ingredientLine = ingredients && ingredients.length
    ? `Available ingredients: ${ingredients.join(', ')}.`
    : 'No specific ingredients provided — suggest common affordable options.';

  const budgetLine = budget
    ? `Budget: approximately ₦${budget}.`
    : 'No strict budget given — keep it low-cost.';

  const conditionLine = conditions && conditions.length
    ? `Health conditions to account for: ${conditions.join(', ')}. Avoid any food unsafe for these conditions.`
    : '';

  return `You are a meal-planning assistant. Generate ONE ${mealType} suggestion.
${ingredientLine}
${budgetLine}
${conditionLine}

Respond ONLY with valid JSON, no markdown, no preamble, in this exact shape:
{
  "name": "string",
  "estimatedCost": number,
  "ingredients": ["string"],
  "nutrition": { "calories": number, "protein_g": number, "sodium_mg": number, "sugar_g": number },
  "prepNote": "string (1-2 sentences)"
}`;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`SmartPlate server running on port ${PORT}`));