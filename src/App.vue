<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { hasSaveHeader, isValidSave } from './save/format.js';
import { SAVES_PATH, copyProfileInPage, readProfilesInPage, writeProfileInPage } from './save/page.js';
import {
  FINAL_RIVAL_BOUNTY,
  FIRST_RANK,
  MAX_ALIAS_LENGTH,
  MAX_BOUNTY,
  MAX_CASH,
  RIVALS,
  SaveGame,
} from './save/SaveGame.js';

const GAME_URL = 'https://web.nfsmwo.com/';
const STEPS = ['step1', 'step2', 'step3', 'step4'];
const OPTIONS = ['optionCash', 'optionBounty', 'optionRank', 'optionCompleteRank', 'optionParts', 'optionQuickRaces', 'optionCars', 'optionMax', 'optionCopy'];
const NOTES = ['noteFinal', 'noteCompletion', 'noteRunning', 'noteAccount', 'noteOnline', 'noteBackup', 'noteRestore'];
const RANKS = [...RIVALS].reverse();
const CAR_GROUPS = { rivals: 'carsRivals', blackEdition: 'carsBlackEdition', bonus: 'carsBonus', special: 'carsSpecial' };

const t = (key, ...substitutions) => chrome.i18n.getMessage(key, substitutions.map(String));
const formatNumber = new Intl.NumberFormat(t('locale')).format;
const inRange = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;

const state = ref('loading'); // loading | noTab | error | ready
const gameTabId = ref(null);
const profiles = ref([]);
const selectedName = ref('');
const form = reactive({ cash: '', bounty: '', rank: '', completeRank: false, unlockParts: false, unlockQuickRaces: false, cars: [] });
const newAlias = ref('');
const busy = ref(false);
const message = ref({ text: '', error: false });

const profile = computed(() => profiles.value.find((p) => p.name === selectedName.value));
const carGroups = computed(() => Object.entries(CAR_GROUPS)
  .map(([group, label]) => ({ group, label, cars: (profile.value?.bonusCars ?? []).filter((car) => car.group === group) }))
  .filter((g) => g.cars.length));
const garageFull = computed(() => form.cars.length >= profile.value.freeGarageSlots);
const rankLabel = (rank) => {
  const rival = RIVALS.find((r) => r.rank === rank);
  return rival ? `#${rank} ${rival.name}` : t('prologue');
};

function showMessage(text, error = false) {
  message.value = { text, error };
}

function toProfile(name, bytes) {
  const prefix = name.match(/^!M_/)?.[0] ?? '';
  const entry = { name, prefix, label: name.slice(prefix.length), bytes, valid: isValidSave(bytes) };
  if (entry.valid) {
    const game = new SaveGame(bytes);
    Object.assign(entry, {
      cash: game.cash,
      bounty: game.bounty,
      rank: game.rank,
      canChangeRank: game.canChangeRank,
      partsUnlocked: game.partsUnlocked,
      quickRacesUnlocked: game.quickRacesUnlocked,
      canAddCars: game.canAddCars,
      freeGarageSlots: game.freeGarageSlots,
      bonusCars: game.bonusCars(),
    });
  }
  return entry;
}

function resetForm() {
  const p = profile.value;
  Object.assign(form, {
    cash: p?.cash ?? '',
    bounty: p?.bounty ?? '',
    rank: p?.canChangeRank ? p.rank : '',
    completeRank: false,
    unlockParts: Boolean(p?.partsUnlocked),
    unlockQuickRaces: Boolean(p?.quickRacesUnlocked),
    cars: [],
  });
}

watch(selectedName, resetForm);

async function runInGame(func, args) {
  const [injection] = await chrome.scripting.executeScript({ target: { tabId: gameTabId.value }, func, args });
  if (injection?.result?.error) {
    throw new Error(injection.result.error);
  }
  return injection?.result;
}

async function load() {
  state.value = 'loading';
  showMessage('');
  const [tab] = await chrome.tabs.query({ url: `${GAME_URL}*` });
  if (!tab) {
    state.value = 'noTab';
    return;
  }
  gameTabId.value = tab.id;
  try {
    const list = await runInGame(readProfilesInPage, [SAVES_PATH]);
    profiles.value = list.map((p) => toProfile(p.name, new Uint8Array(p.bytes))).sort((a, b) => a.label.localeCompare(b.label));
    selectedName.value = (profiles.value.find((p) => p.valid) ?? profiles.value[0])?.name ?? '';
    resetForm();
    state.value = 'ready';
  } catch (error) {
    state.value = 'error';
    showMessage(`${t('readError')} ${error.message}`, true);
  }
}

function openGame() {
  chrome.tabs.create({ url: GAME_URL });
}

// Run a write in the game tab, then reload it so the game reads the new files.
async function inGame(work, successKey) {
  busy.value = true;
  try {
    await work();
    resetForm();
    await chrome.tabs.reload(gameTabId.value);
    showMessage(t(successKey));
  } catch (error) {
    const known = { locked: 'gameRunning', exists: 'aliasExists' }[error.message];
    showMessage(known ? t(known) : `${t('writeError')} ${error.message}`, true);
  } finally {
    busy.value = false;
  }
}

function writeProfile(bytes, successKey) {
  const name = profile.value.name;
  return inGame(async () => {
    await runInGame(writeProfileInPage, [SAVES_PATH, name, Array.from(bytes)]);
    Object.assign(profile.value, toProfile(name, bytes));
  }, successKey);
}

function fillMax() {
  form.cash = MAX_CASH;
  form.bounty = Math.max(profile.value.bounty, FINAL_RIVAL_BOUNTY);
  if (profile.value.canChangeRank) {
    form.rank = FIRST_RANK;
    form.completeRank = true;
  }
  form.unlockParts = true;
  form.unlockQuickRaces = true;
}

async function save() {
  if (!inRange(form.cash, MAX_CASH)) {
    showMessage(t('cashRange'), true);
    return;
  }
  if (!inRange(form.bounty, MAX_BOUNTY)) {
    showMessage(t('bountyRange'), true);
    return;
  }
  const game = new SaveGame(profile.value.bytes.slice());
  game.cash = form.cash;
  if (form.bounty !== game.bounty) {
    game.bounty = form.bounty;
  }
  if (game.canChangeRank && (form.rank !== game.rank || form.completeRank)) {
    game.setRank(form.rank);
    if (form.completeRank) {
      game.completeCurrentRank();
    }
  }
  if (form.unlockParts) {
    game.unlockAllParts();
  }
  if (form.unlockQuickRaces) {
    game.unlockAllQuickRaces();
  }
  for (const preset of form.cars) {
    game.addBonusCar(preset);
  }
  await writeProfile(game.toBytes(), 'saved');
}

function downloadBackup() {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([profile.value.bytes]));
  link.download = `${profile.value.label}-${new Date().toISOString().slice(0, 10)}.bin`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function restore(event) {
  const [file] = event.target.files;
  event.target.value = '';
  if (!file) {
    return;
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!hasSaveHeader(bytes)) {
    showMessage(t('invalidFile'), true);
    return;
  }
  if (!confirm(t('confirmRestore'))) {
    return;
  }
  // The save must carry the name of the profile folder it goes into.
  const game = new SaveGame(bytes);
  game.alias = profile.value.name;
  await writeProfile(game.toBytes(), 'restored');
}

async function copyProfile() {
  const source = profile.value;
  const name = newAlias.value.trim();
  const alias = source.prefix + name;
  if (!/^[A-Za-z0-9]+$/.test(name) || alias.length > MAX_ALIAS_LENGTH) {
    showMessage(t('aliasInvalid'), true);
    return;
  }
  if (profiles.value.some((p) => p.name.toLowerCase() === alias.toLowerCase())) {
    showMessage(t('aliasExists'), true);
    return;
  }
  const game = new SaveGame(source.bytes.slice());
  game.alias = alias;
  const bytes = game.toBytes();
  await inGame(async () => {
    await runInGame(copyProfileInPage, [SAVES_PATH, source.name, alias, Array.from(bytes)]);
    profiles.value.push(toProfile(alias, bytes));
    profiles.value.sort((a, b) => a.label.localeCompare(b.label));
    selectedName.value = alias;
    newAlias.value = '';
  }, 'copied');
}

onMounted(() => {
  load();
  // Coming back from the game tab after opening it: read the saves again.
  window.addEventListener('focus', () => state.value === 'noTab' && load());
});
</script>

<template>
  <main>
    <header>
      <h1>{{ t('appName') }}</h1>
      <p class="lead">{{ t('intro') }}</p>
    </header>

    <section class="card">
      <h2>{{ t('editorTitle') }}</h2>

      <p v-if="state === 'loading'" class="muted">{{ t('loading') }}</p>

      <template v-else-if="state === 'noTab'">
        <p>{{ t('gameTabMissing') }}</p>
        <div class="actions">
          <button class="primary" @click="openGame">{{ t('openGame') }}</button>
          <button @click="load">{{ t('retry') }}</button>
        </div>
      </template>

      <div v-else-if="state === 'error'" class="actions">
        <button @click="load">{{ t('retry') }}</button>
      </div>

      <template v-else-if="!profile">
        <p>{{ t('noSaves') }}</p>
        <div class="actions">
          <button @click="load">{{ t('retry') }}</button>
        </div>
      </template>

      <template v-else>
        <label class="field">
          <span>{{ t('profile') }}</span>
          <select v-model="selectedName" :disabled="busy">
            <option v-for="p in profiles" :key="p.name" :value="p.name">{{ p.label }}</option>
          </select>
        </label>

        <p v-if="!profile.valid" class="message error">{{ t('invalidSave') }}</p>
        <template v-else>
          <p class="muted summary">
            {{ t('currentRank') }} <strong>{{ rankLabel(profile.rank) }}</strong> ·
            {{ t('cash') }} <strong>$ {{ formatNumber(profile.cash) }}</strong> ·
            {{ t('bounty') }} <strong>{{ formatNumber(profile.bounty) }}</strong>
          </p>

          <label class="field">
            <span>{{ t('cash') }}</span>
            <input v-model="form.cash" type="number" min="0" :max="MAX_CASH" step="1" :disabled="busy">
          </label>
          <label class="field">
            <span>{{ t('bounty') }}</span>
            <input v-model="form.bounty" type="number" min="0" :max="MAX_BOUNTY" step="1" :disabled="busy">
          </label>
          <label class="field">
            <span>{{ t('rank') }}</span>
            <select v-model="form.rank" :disabled="busy || !profile.canChangeRank">
              <option v-if="!profile.canChangeRank" value="">{{ rankLabel(profile.rank) }}</option>
              <option v-for="r in RANKS" :key="r.rank" :value="r.rank">#{{ r.rank }} {{ r.name }}</option>
            </select>
          </label>
          <p v-if="!profile.canChangeRank" class="hint">{{ t('rankLocked') }}</p>

          <div class="checks">
            <label>
              <input v-model="form.completeRank" type="checkbox" :disabled="busy || !profile.canChangeRank">
              {{ t('completeRank') }}
            </label>
            <label>
              <input v-model="form.unlockParts" type="checkbox" :disabled="busy || profile.partsUnlocked">
              {{ t('unlockParts') }}
            </label>
            <label>
              <input v-model="form.unlockQuickRaces" type="checkbox" :disabled="busy || profile.quickRacesUnlocked">
              {{ t('unlockQuickRaces') }}
            </label>
          </div>

          <details class="cars">
            <summary>
              {{ t('carsTitle') }}
              <span v-if="form.cars.length" class="muted">· {{ t('carsSelected', form.cars.length) }}</span>
            </summary>
            <p v-if="!profile.canAddCars" class="hint">{{ t('carsLocked') }}</p>
            <p v-else-if="!profile.freeGarageSlots" class="hint">{{ t('carsFull') }}</p>
            <template v-else>
              <p class="muted">{{ t('carsIntro', profile.freeGarageSlots) }}</p>
              <div v-for="g in carGroups" :key="g.group">
                <h4>{{ t(g.label) }}</h4>
                <div class="checks car-list">
                  <label v-for="car in g.cars" :key="car.preset">
                    <input
                      v-model="form.cars"
                      type="checkbox"
                      :value="car.preset"
                      :disabled="busy || (garageFull && !form.cars.includes(car.preset))"
                    >
                    {{ car.name }}
                  </label>
                </div>
              </div>
            </template>
          </details>
        </template>

        <div class="actions">
          <button class="primary" :disabled="busy || !profile.valid" @click="save">{{ t('save') }}</button>
          <button :disabled="busy || !profile.valid" @click="fillMax">{{ t('fillMax') }}</button>
          <button :disabled="busy" @click="downloadBackup">{{ t('downloadBackup') }}</button>
          <label class="button" :class="{ disabled: busy }">
            {{ t('restoreBackup') }}
            <input type="file" hidden :disabled="busy" @change="restore">
          </label>
        </div>

        <template v-if="profile.valid">
          <h3>{{ t('copyTitle') }}</h3>
          <p class="muted">{{ t('copyIntro') }}</p>
          <div class="copy">
            <span v-if="profile.prefix" class="prefix">{{ profile.prefix }}</span>
            <input
              v-model="newAlias"
              type="text"
              :maxlength="MAX_ALIAS_LENGTH - profile.prefix.length"
              :placeholder="t('copyName')"
              :aria-label="t('copyName')"
              :disabled="busy"
              @keydown.enter="copyProfile"
            >
            <button :disabled="busy || !newAlias.trim()" @click="copyProfile">{{ t('copyButton') }}</button>
          </div>
        </template>
      </template>

      <p v-if="message.text" class="message" :class="{ error: message.error }" role="status">{{ message.text }}</p>
    </section>

    <section>
      <h2>{{ t('howTitle') }}</h2>
      <ol>
        <li v-for="key in STEPS" :key="key">{{ t(key) }}</li>
      </ol>
    </section>

    <section>
      <h2>{{ t('optionsTitle') }}</h2>
      <ul>
        <li v-for="key in OPTIONS" :key="key">{{ t(key) }}</li>
      </ul>
    </section>

    <section>
      <h2>{{ t('notesTitle') }}</h2>
      <ul>
        <li v-for="key in NOTES" :key="key">{{ t(key) }}</li>
      </ul>
    </section>

    <footer class="muted">
      <p>{{ t('language') }}</p>
      <p>{{ t('credits') }}</p>
    </footer>
  </main>
</template>

<style>
:root {
  color-scheme: light dark;
  --bg: #f4f4f1;
  --surface: #ffffff;
  --text: #1b1b1b;
  --muted: #5f5f5a;
  --border: #d8d8d2;
  --accent: #c2410c;
  --accent-text: #ffffff;
  --success: #166534;
  --error: #b42318;
}

@media (prefers-color-scheme: dark) {
  :root {
    --bg: #121212;
    --surface: #1c1c1c;
    --text: #ececec;
    --muted: #a3a3a0;
    --border: #34342f;
    --accent: #f08a4b;
    --accent-text: #161616;
    --success: #86efac;
    --error: #ff8a80;
  }
}

* {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font: 15px/1.55 system-ui, sans-serif;
}

main {
  max-width: 680px;
  margin: 0 auto;
  padding: 32px 16px 48px;
}

h1 {
  margin: 0 0 8px;
  font-size: 26px;
}

h2 {
  margin: 0 0 12px;
  font-size: 18px;
}

h3 {
  margin: 28px 0 4px;
  padding-top: 20px;
  font-size: 16px;
  border-top: 1px solid var(--border);
}

section {
  margin-top: 28px;
}

.lead {
  margin: 0;
  color: var(--muted);
}

.muted {
  color: var(--muted);
}

.card {
  padding: 20px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 10px;
}

.summary {
  margin: 0 0 16px;
}

.summary strong {
  color: var(--text);
  font-variant-numeric: tabular-nums;
}

.field {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
}

.field select,
.field input,
.copy input {
  width: 220px;
  padding: 7px 10px;
  font: inherit;
  color: var(--text);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
}

.hint {
  margin: -4px 0 12px;
  font-size: 13px;
  color: var(--muted);
}

.checks {
  display: grid;
  gap: 8px;
  margin-top: 16px;
}

.checks label {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.checks input {
  margin-top: 4px;
  accent-color: var(--accent);
}

.cars {
  margin-top: 16px;
  padding: 10px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
}

.cars summary {
  cursor: pointer;
  font-weight: 600;
}

.cars h4 {
  margin: 16px 0 0;
  font-size: 14px;
}

.cars .hint {
  margin: 8px 0 0;
}

.car-list {
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  margin-top: 8px;
}

.actions,
.copy {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 18px;
}

.copy {
  margin-top: 8px;
}

.prefix {
  font-family: ui-monospace, monospace;
  color: var(--muted);
}

button,
.button {
  padding: 8px 16px;
  font: inherit;
  font-weight: 600;
  color: var(--text);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
}

button.primary {
  color: var(--accent-text);
  background: var(--accent);
  border-color: var(--accent);
}

button:disabled,
.button.disabled {
  opacity: 0.5;
  cursor: default;
  pointer-events: none;
}

.message {
  margin: 16px 0 0;
  color: var(--success);
}

.message.error {
  color: var(--error);
}

ol,
ul {
  margin: 0;
  padding-left: 22px;
}

li + li {
  margin-top: 6px;
}

footer {
  margin-top: 32px;
  font-size: 13px;
}

footer p {
  margin: 4px 0;
}

@media (max-width: 480px) {
  .field {
    flex-direction: column;
    align-items: stretch;
    gap: 6px;
  }

  .field select,
  .field input,
  .copy input {
    width: 100%;
  }
}
</style>
