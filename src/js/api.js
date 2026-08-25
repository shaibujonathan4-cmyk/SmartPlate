// src/js/api.js
// SmartPlate — calls the backend that talks to the AI meal-generation service

const API_BASE = 'https://smartplate-hhuf.onrender.com/api';

export async function generateMeal({ mealType, ingredients, budget, conditions }) {
  const response = await fetch(`${API_BASE}/generate-meal`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ mealType, ingredients, budget, conditions }),
  });

  if (!response.ok) {
    throw new Error(`Meal generation failed with status ${response.status}`);
  }

  const data = await response.json();

  // Expected shape from backend:
  // { name, estimatedCost, ingredients: [], nutrition: {}, prepNote }
  if (!data || !data.name || !Array.isArray(data.ingredients)) {
    throw new Error('Malformed meal response from server');
  }

  return data;
}