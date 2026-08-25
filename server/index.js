const express = require('express');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const USDA_API_KEY = process.env.USDA_API_KEY;
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent?key=${GEMINI_API_KEY}`;

app.post('/api/generate-meal', async (req, res) => {
  const { mealType, ingredients, budget, conditions } = req.body;

  if (!mealType) {
    return res.status(400).json({ error: 'mealType is required' });
  }

  try {
    // Step 1: ask AI for a meal idea (name, ingredient list, prep note) — no nutrition numbers yet
    const ideaPrompt = buildIdeaPrompt({ mealType, ingredients, budget, conditions });
    const ideaResponse = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: ideaPrompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
      }),
    });

    if (!ideaResponse.ok) {
      const errText = await ideaResponse.text();
      console.error('Gemini API error:', errText);
      return res.status(502).json({ error: 'AI service failed' });
    }

    const ideaData = await ideaResponse.json();
    const rawText = ideaData.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/```json|```/g, '').trim();

    let idea;
    try {
      idea = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error('Failed to parse AI idea response:', rawText);
      return res.status(502).json({ error: 'AI returned malformed data' });
    }

    if (!idea.name || !Array.isArray(idea.ingredients)) {
      return res.status(502).json({ error: 'AI response missing required fields' });
    }

    // Step 2: look up real nutrition data from USDA for each ingredient
    const nutrition = await getNutritionForIngredients(idea.ingredients);

    const meal = {
      name: idea.name,
      estimatedCost: idea.estimatedCost,
      ingredients: idea.ingredients,
      nutrition,
      prepNote: idea.prepNote,
    };

    return res.json(meal);
  } catch (err) {
    console.error('Server error generating meal:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
});

async function getNutritionForIngredients(ingredientNames) {
  const totals = { calories: 0, protein_g: 0, sodium_mg: 0, sugar_g: 0 };
  let foundAny = false;

  for (const name of ingredientNames) {
    try {
      const searchUrl = `https://api.nal.usda.gov/fdc/v1/foods/search?query=${encodeURIComponent(name)}&pageSize=1&api_key=${USDA_API_KEY}`;
      const searchRes = await fetch(searchUrl);
      if (!searchRes.ok) continue;

      const searchData = await searchRes.json();
      const food = searchData.foods?.[0];
      if (!food) continue;

      foundAny = true;
      const nutrients = food.foodNutrients || [];

      totals.calories += getNutrientValue(nutrients, 'Energy');
      totals.protein_g += getNutrientValue(nutrients, 'Protein');
      totals.sodium_mg += getNutrientValue(nutrients, 'Sodium, Na');
      totals.sugar_g += getNutrientValue(nutrients, 'Sugars, total including NLEA');
    } catch (err) {
      console.error(`USDA lookup failed for "${name}":`, err.message);
    }
  }

  if (!foundAny) return null; // no verified data found — don't fabricate numbers

  return {
    calories: Math.round(totals.calories),
    protein_g: Math.round(totals.protein_g),
    sodium_mg: Math.round(totals.sodium_mg),
    sugar_g: Math.round(totals.sugar_g),
  };
}

function getNutrientValue(nutrients, nutrientName) {
  const match = nutrients.find((n) => n.nutrientName === nutrientName);
  return match ? match.value : 0;
}

function buildIdeaPrompt({ mealType, ingredients, budget, conditions }) {
  const ingredientLine = ingredients && ingredients.length
    ? `Available ingredients: ${ingredients.join(', ')}.`
    : 'No specific ingredients provided — suggest common affordable options.';

  const budgetLine = budget
    ? `Budget: approximately ₦${budget}.`
    : 'No strict budget given — keep it low-cost.';

  const conditionLine = conditions && conditions.length
    ? `Health conditions to account for: ${conditions.join(', ')}. Avoid any food unsafe for these conditions.`
    : '';

  return `You are a meal-planning assistant. Suggest ONE ${mealType} idea.
${ingredientLine}
${budgetLine}
${conditionLine}

Respond ONLY with valid JSON, no markdown, no preamble, in this exact shape (do NOT include nutrition — that's calculated separately):
{
  "name": "string",
  "estimatedCost": number,
  "ingredients": ["string"],
  "prepNote": "string (1-2 sentences)"
}`;
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`SmartPlate server running on port ${PORT}`));