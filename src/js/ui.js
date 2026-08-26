import { AppController } from './app.js';
import { getAllergenData, getConditionData } from './rulesEngine.js';

const root = document.getElementById('app');

const ALLERGY_EMOJI = { peanuts: '🥜', tree_nuts: '🌰', dairy: '🥛', eggs: '🥚', shellfish: '🦐', fish: '🐟', soy: '🌱', gluten: '🌾' };
const CONDITION_EMOJI = { diabetes: '🩸', hypertension: '❤️', kidney_disease: '🫘', high_cholesterol: '🧈', ulcer: '🔥' };

export function renderScreen(state, opts = {}) {
  root.innerHTML = '';
  switch (state.screen) {
    case 'landing':
      renderLanding(state);
      break;
    case 'onboarding':
      renderOnboarding(state, opts);
      break;
    case 'home':
      renderHome(state);
      break;
    case 'input':
      renderInput(state);
      break;
    case 'result':
      break;
  }
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderLanding(state) {
  const wrap = el('div', 'screen screen-landing');
  wrap.appendChild(el('h1', 'title', '🍽️ SmartPlate'));
  wrap.appendChild(el('p', 'subtitle', 'Tell us what you have and your budget — get a good, balanced meal idea in seconds. Free, and safe for your allergies or health conditions.'));

  const features = el('div', 'landing-features');
  features.appendChild(el('p', 'landing-feature', '💰 Fits your budget'));
  features.appendChild(el('p', 'landing-feature', '🥗 Balanced nutrition, checked with real data'));
  features.appendChild(el('p', 'landing-feature', '🩺 Safe for allergies & health conditions'));
  wrap.appendChild(features);

  const startBtn = el('button', 'btn btn-primary', '🚀 Get Started');
  startBtn.addEventListener('click', () => AppController.startOnboarding());
  wrap.appendChild(startBtn);

  root.appendChild(wrap);
}

function renderOnboarding(state, opts) {
  const wrap = el('div', 'screen screen-onboarding');

  wrap.appendChild(el('h1', 'title', opts.editing ? '✏️ Edit your profile' : '👋 Welcome to SmartPlate'));
  wrap.appendChild(el('p', 'subtitle', 'Tell us about any allergies or conditions so every suggestion is safe for you.'));

  const form = el('form', 'profile-form');

  form.appendChild(el('h2', 'section-label', '🚫 Allergies'));
  const allergyList = el('div', 'chip-list');
  Object.entries(getAllergenData()).forEach(([key, data]) => {
    allergyList.appendChild(buildChipCheckbox('allergy', key, data.label, state.profile?.allergies, ALLERGY_EMOJI[key] || ''));
  });
  form.appendChild(allergyList);
  form.appendChild(buildOtherInput('allergy-other', 'Other allergy (not listed)'));

  form.appendChild(el('h2', 'section-label', '🩺 Health conditions'));
  const conditionList = el('div', 'chip-list');
  Object.entries(getConditionData()).forEach(([key, data]) => {
    conditionList.appendChild(buildChipCheckbox('condition', key, data.label, state.profile?.conditions, CONDITION_EMOJI[key] || ''));
  });
  form.appendChild(conditionList);
  form.appendChild(buildOtherInput('condition-other', 'Other condition (not listed)'));

  const submitBtn = el('button', 'btn btn-primary', '✅ Save profile');
  submitBtn.type = 'submit';
  form.appendChild(submitBtn);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const allergies = collectChecked(form, 'allergy');
    const conditions = collectChecked(form, 'condition');
    const otherAllergy = form.querySelector('[name="allergy-other"]').value.trim();
    const otherCondition = form.querySelector('[name="condition-other"]').value.trim();
    if (otherAllergy) allergies.push(otherAllergy.toLowerCase());
    if (otherCondition) conditions.push(otherCondition.toLowerCase());

    AppController.submitProfile({ allergies, conditions });
  });

  wrap.appendChild(form);
  root.appendChild(wrap);
}

function buildChipCheckbox(group, key, label, selectedList = [], emoji = '') {
  const wrapper = el('label', 'chip');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.name = group;
  input.value = key;
  input.checked = (selectedList || []).includes(key);
  wrapper.appendChild(input);
  wrapper.appendChild(document.createTextNode(`${emoji} ${label}`));
  return wrapper;
}

function buildOtherInput(name, placeholder) {
  const input = document.createElement('input');
  input.type = 'text';
  input.name = name;
  input.placeholder = placeholder;
  input.className = 'text-input';
  return input;
}

function collectChecked(form, group) {
  return Array.from(form.querySelectorAll(`input[name="${group}"]:checked`)).map((i) => i.value);
}

function renderHome(state) {
  const wrap = el('div', 'screen screen-home');
  wrap.appendChild(el('h1', 'title', '🍽️ What are you eating?'));
  wrap.appendChild(el('p', 'subtitle', 'Pick a meal to get a plan that fits your budget.'));

  const grid = el('div', 'meal-type-grid');
  [['breakfast', '🌅 Breakfast'], ['lunch', '☀️ Lunch'], ['dinner', '🌙 Dinner']].forEach(([key, label]) => {
    const card = el('button', 'meal-type-card', label);
    card.addEventListener('click', () => AppController.selectMealType(key));
    grid.appendChild(card);
  });
  wrap.appendChild(grid);

  const editLink = el('button', 'link-btn', '⚙️ Edit allergy/condition profile');
  editLink.addEventListener('click', () => AppController.editProfile());
  wrap.appendChild(editLink);

  root.appendChild(wrap);
}

function renderInput(state) {
  const wrap = el('div', 'screen screen-input');
  const mealEmoji = { breakfast: '🌅', lunch: '☀️', dinner: '🌙' }[state.mealType] || '🍽️';
  wrap.appendChild(el('h1', 'title', `${mealEmoji} Your ${state.mealType}`));
  wrap.appendChild(el('p', 'subtitle', 'What do you have, and what\'s your budget?'));

  const form = el('form', 'input-form');

  const ingLabel = el('label', 'field-label', '🧺 Ingredients on hand (comma separated, optional)');
  const ingInput = document.createElement('textarea');
  ingInput.name = 'ingredients';
  ingInput.placeholder = 'e.g. rice, tomatoes, onions';
  ingInput.className = 'text-area';
  form.appendChild(ingLabel);
  form.appendChild(ingInput);

  const budgetLabel = el('label', 'field-label', '💰 Budget');
  const budgetInput = document.createElement('input');
  budgetInput.type = 'number';
  budgetInput.name = 'budget';
  budgetInput.placeholder = 'e.g. 1500';
  budgetInput.className = 'text-input';
  form.appendChild(budgetLabel);
  form.appendChild(budgetInput);

  const submitBtn = el('button', 'btn btn-primary', '✨ Get my meal');
  submitBtn.type = 'submit';
  form.appendChild(submitBtn);

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const ingredients = ingInput.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const budget = budgetInput.value ? Number(budgetInput.value) : null;
    AppController.submitMealRequest({ ingredients, budget });
  });

  wrap.appendChild(form);

  const backBtn = el('button', 'link-btn', '← Back');
  backBtn.addEventListener('click', () => AppController.backToHome());
  wrap.appendChild(backBtn);

  root.appendChild(wrap);
}

export function showLoading() {
  root.innerHTML = '';
  const wrap = el('div', 'screen screen-result');
  wrap.appendChild(el('div', 'spinner'));
  wrap.appendChild(el('p', 'subtitle', '🍳 Finding your meal...'));
  root.appendChild(wrap);
}

export function showMeal(meal) {
  root.innerHTML = '';
  const wrap = el('div', 'screen screen-result');

  wrap.appendChild(el('h1', 'title', `🎉 ${meal.name}`));
  wrap.appendChild(el('p', 'meal-cost', `💰 Estimated cost: ₦${meal.estimatedCost}`));

  wrap.appendChild(el('h2', 'section-label', '🧺 Ingredients'));
  const ingList = el('ul', 'ingredient-list');
  (meal.ingredients || []).forEach((ing) => ingList.appendChild(el('li', null, ing)));
  wrap.appendChild(ingList);

  if (meal.nutrition) {
    wrap.appendChild(el('h2', 'section-label', '📊 Nutrition'));
    const nutriList = el('ul', 'nutrition-list');
    Object.entries(meal.nutrition).forEach(([k, v]) => {
      nutriList.appendChild(el('li', null, `${k}: ${v}`));
    });
    wrap.appendChild(nutriList);
  }

  if (meal.prepNote) {
    wrap.appendChild(el('h2', 'section-label', '👩‍🍳 Prep note'));
    wrap.appendChild(el('p', 'prep-note', meal.prepNote));
  }

  const actions = el('div', 'action-row');
  const anotherBtn = el('button', 'btn btn-secondary', '🔄 Try another');
  anotherBtn.addEventListener('click', () => AppController.requestAnotherMeal());
  const homeBtn = el('button', 'btn btn-primary', '✅ Done');
  homeBtn.addEventListener('click', () => AppController.backToHome());
  actions.appendChild(anotherBtn);
  actions.appendChild(homeBtn);
  wrap.appendChild(actions);

  root.appendChild(wrap);
}

export function showError(message) {
  root.innerHTML = '';
  const wrap = el('div', 'screen screen-result');
  wrap.appendChild(el('div', 'icon-error', '!'));
  wrap.appendChild(el('p', 'error-message', message));
  const backBtn = el('button', 'btn btn-primary', '← Back');
  backBtn.addEventListener('click', () => AppController.backToHome());
  wrap.appendChild(backBtn);
  root.appendChild(wrap);
}

export function showWarning(message) {
  root.innerHTML = '';
  const wrap = el('div', 'screen screen-result');
  wrap.appendChild(el('div', 'icon-warning', '⚠'));
  wrap.appendChild(el('p', 'warning-message', message));
  const editBtn = el('button', 'btn btn-primary', '⚙️ Edit profile');
  editBtn.addEventListener('click', () => AppController.editProfile());
  wrap.appendChild(editBtn);
  root.appendChild(wrap);
}