import { renderScreen, showLoading, showMeal, showError, showWarning } from './ui.js';
import {
  filterSafeIngredients,
  validateMealAgainstProfile,
  canGenerateMeal,
  getUnverifiedWarning,
  loadRuleData,
} from './rulesEngine.js';
import { generateMeal } from './api.js';

const STORAGE_KEY = 'smartplate_profile';

const state = {
  profile: null,
  mealType: null,
  ingredients: [],
  budget: null,
  currentMeal: null,
  screen: 'landing',
};

function loadProfile() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : null;
}

function saveProfile(profile) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  state.profile = profile;
}

async function init() {
  await loadRuleData();
  renderScreen(state);
}

function startOnboarding() {
  const savedProfile = loadProfile();
  if (savedProfile) {
    state.profile = savedProfile;
    state.screen = 'home';
  } else {
    state.screen = 'onboarding';
  }
  renderScreen(state);
}

function submitProfile({ allergies, conditions }) {
  saveProfile({ allergies, conditions });
  state.screen = 'home';
  renderScreen(state);
}

function editProfile() {
  state.screen = 'onboarding';
  renderScreen(state, { editing: true });
}

function selectMealType(mealType) {
  state.mealType = mealType;
  state.screen = 'input';
  renderScreen(state);
}

function submitMealRequest({ ingredients, budget }) {
  state.ingredients = ingredients || [];
  state.budget = budget || null;
  requestMeal();
}

async function requestMeal() {
  state.screen = 'result';

  if (!canGenerateMeal(state.profile)) {
    showWarning(getUnverifiedWarning(state.profile));
    return;
  }

  showLoading();

  try {
    const safeIngredients = filterSafeIngredients(state.ingredients, state.profile);

    const meal = await generateMeal({
      mealType: state.mealType,
      ingredients: safeIngredients,
      budget: state.budget,
      conditions: state.profile?.conditions || [],
    });

    const isSafe = validateMealAgainstProfile(meal, state.profile);
    if (!isSafe) {
      showError('Could not generate a safe meal with these constraints. Try adjusting ingredients or budget.');
      return;
    }

    state.currentMeal = meal;
    showMeal(meal);
  } catch (err) {
    console.error('SmartPlate: meal generation failed', err);
    showError('Something went wrong generating your meal. Please try again.');
  }
}

function requestAnotherMeal() {
  requestMeal();
}

function backToHome() {
  state.screen = 'home';
  state.currentMeal = null;
  renderScreen(state);
}

export const AppController = {
  init,
  startOnboarding,
  submitProfile,
  editProfile,
  selectMealType,
  submitMealRequest,
  requestAnotherMeal,
  backToHome,
  getState: () => state,
};

document.addEventListener('DOMContentLoaded', init);