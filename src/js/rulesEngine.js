let allergenData = {};
let conditionData = {};

export async function loadRuleData() {
  allergenData = await fetch('/src/data/allergens.json').then((r) => r.json());
  conditionData = await fetch('/src/data/conditions.json').then((r) => r.json());
}

export function getAllergenData() {
  return allergenData;
}

export function getConditionData() {
  return conditionData;
}

export function classifyProfileEntries(profile) {
  const result = { verifiedAllergies: [], unverifiedAllergies: [], verifiedConditions: [], unverifiedConditions: [] };
  if (!profile) return result;

  (profile.allergies || []).forEach((key) => {
    if (allergenData[key]) result.verifiedAllergies.push(key);
    else result.unverifiedAllergies.push(key);
  });

  (profile.conditions || []).forEach((key) => {
    if (conditionData[key]) result.verifiedConditions.push(key);
    else result.unverifiedConditions.push(key);
  });

  return result;
}

export function canGenerateMeal(profile) {
  const { unverifiedAllergies, unverifiedConditions } = classifyProfileEntries(profile);
  return unverifiedAllergies.length === 0 && unverifiedConditions.length === 0;
}

export function getUnverifiedWarning(profile) {
  const { unverifiedAllergies, unverifiedConditions } = classifyProfileEntries(profile);
  const items = [...unverifiedAllergies, ...unverifiedConditions];
  if (items.length === 0) return null;

  return `We don't have a verified safety rule for: ${items.join(', ')}. ` +
    `To avoid giving unsafe suggestions, please consult a healthcare professional for meals involving this. ` +
    `You can still get suggestions for your other conditions/allergies by removing this entry.`;
}

export function filterSafeIngredients(ingredients, profile) {
  if (!profile) return ingredients;

  const bannedIngredients = new Set();

  (profile.allergies || []).forEach((key) => {
    const rule = allergenData[key];
    if (rule) rule.excludes.forEach((item) => bannedIngredients.add(item.toLowerCase()));
  });

  (profile.conditions || []).forEach((key) => {
    const rule = conditionData[key];
    if (rule && rule.excludes) rule.excludes.forEach((item) => bannedIngredients.add(item.toLowerCase()));
  });

  return ingredients.filter((ing) => !bannedIngredients.has(ing.toLowerCase()));
}

export function getConditionConstraints(profile) {
  if (!profile) return {};

  const constraints = {};
  (profile.conditions || []).forEach((key) => {
    const rule = conditionData[key];
    if (rule && rule.limits) Object.assign(constraints, rule.limits);
  });
  return constraints;
}

export function validateMealAgainstProfile(meal, profile) {
  if (!meal || !meal.ingredients) return false;
  if (!profile) return true;

  const bannedIngredients = new Set();
  (profile.allergies || []).forEach((key) => {
    const rule = allergenData[key];
    if (rule) rule.excludes.forEach((item) => bannedIngredients.add(item.toLowerCase()));
  });
  (profile.conditions || []).forEach((key) => {
    const rule = conditionData[key];
    if (rule && rule.excludes) rule.excludes.forEach((item) => bannedIngredients.add(item.toLowerCase()));
  });

  const hasBannedIngredient = meal.ingredients.some((ing) =>
    bannedIngredients.has(ing.toLowerCase())
  );
  if (hasBannedIngredient) return false;

  const limits = getConditionConstraints(profile);
  if (meal.nutrition) {
    for (const [key, maxValue] of Object.entries(limits)) {
      if (meal.nutrition[key] !== undefined && meal.nutrition[key] > maxValue) return false;
    }
  }

  return true;
}