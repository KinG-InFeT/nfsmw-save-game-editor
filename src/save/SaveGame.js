// Career data of an NFS: Most Wanted (2005) PC save: alias, cash, bounty, Blacklist rank, races, shop unlocks and garage.
// Offsets and rules ported from eatincrispies/MW-Save-Editor (MIT License, see THIRD_PARTY_NOTICES.txt).
import { seal } from './format.js';
import { RACE_BY_HASH, RANK_WIN_RACES } from './races.js';

export const MAX_CASH = 999_999_999;
export const MAX_BOUNTY = 2_000_000_000;
export const MAX_ALIAS_LENGTH = 7;
export const FIRST_RANK = 1;
const LAST_RANK = 15;
export const FINAL_RIVAL_BOUNTY = 10_000_000;

// Rank -> rival, the race wins that rank needs before the rival can be challenged, and the rival's car (its preset record).
export const RIVALS = [
  { rank: 1, name: 'Razor', wins: 9, car: 'BMW M3 GTR', preset: 'E3_DEMO_BMW' },
  { rank: 2, name: 'Ronnie', wins: 8, car: 'Aston Martin DB9', preset: 'BL3' },
  { rank: 3, name: 'Bull', wins: 8, car: 'Mercedes-Benz SLR McLaren', preset: 'BL2' },
  { rank: 4, name: 'Ming', wins: 7, car: 'Lamborghini Gallardo', preset: 'BL6' },
  { rank: 5, name: 'Webster', wins: 7, car: 'Chevrolet Corvette C6', preset: 'BL5' },
  { rank: 6, name: 'JV', wins: 7, car: 'Dodge Viper SRT-10', preset: 'BL4' },
  { rank: 7, name: 'Kaze', wins: 7, car: 'Mercedes-Benz CLK 500', preset: 'BL7' },
  { rank: 8, name: 'Jewels', wins: 5, car: 'Ford Mustang GT', preset: 'BL8' },
  { rank: 9, name: 'Earl', wins: 5, car: 'Mitsubishi Lancer Evolution VIII', preset: 'BL9' },
  { rank: 10, name: 'Baron', wins: 5, car: 'Porsche Cayman S', preset: 'BL10' },
  { rank: 11, name: 'Big Lou', wins: 5, car: 'Mitsubishi Eclipse GT', preset: 'BL11' },
  { rank: 12, name: 'Izzy', wins: 4, car: 'Mazda RX-8', preset: 'BL12' },
  { rank: 13, name: 'Vic', wins: 4, car: 'Toyota Supra', preset: 'BL13' },
  { rank: 14, name: 'Taz', wins: 4, car: 'Lexus IS 300', preset: 'BL14' },
  { rank: 15, name: 'Sonny', wins: 3, car: 'Volkswagen Golf GTI', preset: 'BL15' },
];

// The game's special cars. Every save holds one preset record for each, found by the hash of its name.
export const BONUS_CARS = [
  ...RIVALS.map((r) => ({ preset: r.preset, group: 'rivals', name: `#${r.rank} ${r.name} (${r.car})` })),
  { preset: 'CE_GTRSTREET', group: 'blackEdition', name: 'BMW M3 GTR (Street)' },
  { preset: 'CE_CAMARO', group: 'blackEdition', name: 'Chevrolet Camaro SS' },
  { preset: 'CE_Corvette', group: 'blackEdition', name: 'Chevrolet Corvette C6' },
  { preset: 'CE_C6R', group: 'blackEdition', name: 'Chevrolet Corvette C6.R' },
  { preset: 'CE_Elise', group: 'blackEdition', name: 'Lotus Elise' },
  { preset: 'CE_SL500', group: 'blackEdition', name: 'Mercedes-Benz SL 500' },
  { preset: 'CE_SL65', group: 'blackEdition', name: 'Mercedes-Benz SL 65 AMG' },
  { preset: 'CE_997S', group: 'blackEdition', name: 'Porsche 911 Carrera S' },
  { preset: 'CE_GT2', group: 'blackEdition', name: 'Porsche 911 GT2' },
  { preset: 'CE_Supra', group: 'blackEdition', name: 'Toyota Supra' },
  { preset: 'BONUS_C6R', group: 'bonus', name: 'Chevrolet Corvette C6.R' },
  { preset: 'BONUS_SL65', group: 'bonus', name: 'Mercedes-Benz SL 65 AMG' },
  { preset: 'BONUS_GT2', group: 'bonus', name: 'Porsche 911 GT2' },
  { preset: 'CastrolGT', group: 'special', name: 'Castrol Ford GT' },
  { preset: 'M3GTRCAREERSTART', group: 'special', name: 'BMW M3 GTR (Prologue)' },
];

const CURRENT_CAR = 0x4034;
const RANK = 0x4038;
const CASH = 0x4039;
const FLAGS = 0x403f;
const RACE_COUNT = 0x42ad;
const RACES = 0x42b1;
const RACE_SIZE = 16;
const MAX_RACES = 300;
const UNLOCKS = 0x5571;
const UNLOCK_SIZE = 8;
const UNLOCK_QUICK_RACE = 4;
const PROFILE_NAME = 0x5a31;
const PROFILE_NAME_SIZE = 32;

// Car database: car records, then customizations (parts and upgrades), then career records (bounty, strikes).
const CAR_DB = 0x5bc5;
const CAR_SLOTS = 200;
const CAR_SIZE = 0x14;
const CAR_FE_KEY = 4;
const CAR_VEHICLE_KEY = 8;
const CAR_FILTER = 12;
const CAR_CUSTOM_INDEX = 16;
const CAR_CAREER_INDEX = 17;
const FILTER_CAREER = 2;
const FILTER_NEW_CAREER_CAR = 0xf0002;
const FILTER_PINK_SLIP = 0x40;
const INVALID_HANDLE = 0xffffffff;
const INVALID_INDEX = 0xff;
const CUSTOM_TABLE = 0xfa0;
const CUSTOM_COUNT = 75;
const CUSTOM_SIZE = 0x198;
const CUSTOM_PARTS_SIZE = 139 * 2;
const CUSTOM_UPGRADES = 0x118;
const CUSTOM_UPGRADES_SIZE = 0x20;
const CUSTOM_INDEX = 0x194;
const CAREER_TABLE = CUSTOM_TABLE + CUSTOM_COUNT * CUSTOM_SIZE;
const CAREER_COUNT = 25;
const CAREER_SIZE = 0x38;
const CAREER_STRIKES = 2;
const CAREER_BOUNTY = 0x10;
const DEFAULT_STRIKES = 3;

const carAt = (slot) => CAR_DB + slot * CAR_SIZE;
const customAt = (index) => CAR_DB + CUSTOM_TABLE + index * CUSTOM_SIZE;
const careerAt = (index) => CAR_DB + CAREER_TABLE + index * CAREER_SIZE;
const SOLD_BOUNTY = careerAt(CAREER_COUNT);

const CAREER_STARTED = 1 << 0;
const HAS_RAP_SHEET = 1 << 4;
const GAME_OVER = 1 << 11;
const BEATEN_CAREER = 1 << 14;
const RAP_SHEET_RANK = 13;

const QUICK_RACE_UNLOCKED = 4;
const CAREER_COMPLETED = 2;
const CAREER_UNLOCKED = 8;

// Shop unlock entity -> highest level (parts, decals, numbers...).
const UNLOCK_LEVELS = [
  [4, 3], [5, 4], [6, 3], [7, 4], [8, 4], [9, 3], [10, 3], [11, 4], [12, 5], [13, 6],
  [14, 6], [15, 6], [17, 4], [18, 4], [23, 4], [40, 6], [43, 1], [44, 1], [46, 2], [48, 3],
];

// Gameplay block: a header of counts, then objects, timers, milestones, speed traps and per-rank stats.
const GAMEPLAY = 0x34;
const GAMEPLAY_END = GAMEPLAY + 0x4000;
const GAMEPLAY_MAGIC = 0x656d6147; // "Game"
const GAMEPLAY_MIN_VERSION = 8;
const MILESTONE_SIZE = 20;
const MILESTONE_STATE = 8;
const MILESTONE_BIN = 10;
const MILESTONE_REQUIRED = 12;
const MILESTONE_RECORDED = 16;
const TRAP_SIZE = 20;
const TRAP_FLAGS = 0;
const TRAP_BIN = 2;
const TRAP_REQUIRED = 12;
const TRAP_RECORDED = 16;
const STATE_LOCKED = 1;
const STATE_AVAILABLE = 2;
const STATE_AWARDED = 4;
const TRAP_UNLOCKED = 1;
const TRAP_ACTIVE = 2;
const TRAP_COMPLETED = 4;
const MAX_BINS = 32;

const align = (at) => (((at - GAMEPLAY) + 15) & ~15) + GAMEPLAY;

// Preset records are keyed by this hash of the upper-case preset name.
function presetHash(name) {
  let hash = 0xffffffff;
  for (const ch of name.toUpperCase()) {
    hash = (Math.imul(hash, 33) + ch.charCodeAt(0)) >>> 0;
  }
  return hash;
}

export class SaveGame {
  constructor(bytes) {
    this.bytes = bytes;
    this.data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.races = this.readRaces();
    this.progress = this.readProgress();
  }

  u16(at, value) {
    if (value === undefined) {
      return this.data.getUint16(at, true);
    }
    this.data.setUint16(at, value, true);
  }

  u32(at, value) {
    if (value === undefined) {
      return this.data.getUint32(at, true);
    }
    this.data.setUint32(at, value >>> 0, true);
  }

  f32(at, value) {
    if (value === undefined) {
      return this.data.getFloat32(at, true);
    }
    this.data.setFloat32(at, value, true);
  }

  get alias() {
    const name = this.bytes.subarray(PROFILE_NAME, PROFILE_NAME + PROFILE_NAME_SIZE);
    const end = name.indexOf(0);
    return String.fromCharCode(...(end < 0 ? name : name.subarray(0, end)));
  }

  set alias(value) {
    this.bytes.fill(0, PROFILE_NAME, PROFILE_NAME + PROFILE_NAME_SIZE);
    this.bytes.set(Array.from(value.slice(0, PROFILE_NAME_SIZE - 1), (ch) => ch.charCodeAt(0)), PROFILE_NAME);
  }

  get cash() {
    return this.u32(CASH);
  }

  set cash(value) {
    this.u32(CASH, Math.min(value, MAX_CASH));
  }

  get rank() {
    return this.bytes[RANK];
  }

  get flags() {
    return this.u32(FLAGS);
  }

  set flags(value) {
    this.u32(FLAGS, value);
  }

  get canChangeRank() {
    return this.progress !== null && (this.flags & CAREER_STARTED) !== 0 && this.rank >= FIRST_RANK && this.rank <= LAST_RANK;
  }

  // Bounty is kept per career car, plus what sold cars had.
  careerCars() {
    const cars = [];
    for (let slot = 0; slot < CAR_SLOTS; slot++) {
      const at = carAt(slot);
      const handle = this.u32(at);
      const career = this.bytes[at + CAR_CAREER_INDEX];
      if (handle !== INVALID_HANDLE && (this.u32(at + CAR_FILTER) & FILTER_CAREER) && career < CAREER_COUNT) {
        cars.push({ handle, bounty: careerAt(career) + CAREER_BOUNTY });
      }
    }
    return cars;
  }

  get bounty() {
    return this.careerCars().reduce((sum, car) => sum + this.u32(car.bounty), this.u32(SOLD_BOUNTY));
  }

  // Add to the current car first; take away from the cars, then from the sold cars' history.
  set bounty(value) {
    const wanted = Math.min(Math.max(value, 0), MAX_BOUNTY);
    let delta = wanted - this.bounty;
    const cars = this.careerCars().sort((a, b) => (b.handle === this.u32(CURRENT_CAR)) - (a.handle === this.u32(CURRENT_CAR)));
    if (delta > 0 && cars.length === 0) {
      this.u32(SOLD_BOUNTY, this.u32(SOLD_BOUNTY) + delta);
      return;
    }
    for (const car of cars) {
      const current = this.u32(car.bounty);
      const change = delta > 0 ? Math.min(delta, MAX_BOUNTY - current) : -Math.min(-delta, current);
      this.u32(car.bounty, current + change);
      delta -= change;
      if (delta === 0) {
        return;
      }
    }
    if (delta < 0) {
      this.u32(SOLD_BOUNTY, this.u32(SOLD_BOUNTY) - Math.min(-delta, this.u32(SOLD_BOUNTY)));
    }
  }

  get canAddCars() {
    return (this.flags & CAREER_STARTED) !== 0;
  }

  // A career car takes a free car record, a free customization and a free career record.
  freeRecords() {
    const free = (count, isFree) => Array.from({ length: count }, (_, i) => i).filter(isFree);
    return {
      cars: free(CAR_SLOTS, (slot) => this.u32(carAt(slot)) === INVALID_HANDLE),
      customs: free(CUSTOM_COUNT, (index) => this.bytes[customAt(index) + CUSTOM_INDEX] === INVALID_INDEX),
      careers: free(CAREER_COUNT, (index) => this.bytes[careerAt(index)] === INVALID_INDEX),
    };
  }

  get freeGarageSlots() {
    const { cars, customs, careers } = this.freeRecords();
    return this.canAddCars ? Math.min(cars.length, customs.length, careers.length) : 0;
  }

  presetRecord(preset) {
    const hash = presetHash(preset);
    for (let slot = 0; slot < CAR_SLOTS; slot++) {
      const at = carAt(slot);
      const custom = this.bytes[at + CAR_CUSTOM_INDEX];
      if (this.u32(at) === hash && custom < CUSTOM_COUNT && this.bytes[customAt(custom) + CUSTOM_INDEX] === custom) {
        return at;
      }
    }
    return null;
  }

  bonusCars() {
    return BONUS_CARS.filter((car) => this.presetRecord(car.preset) !== null);
  }

  // Add a copy of a preset car to the career garage, as a new pink slip car with the preset's parts and upgrades.
  addBonusCar(preset) {
    const source = this.presetRecord(preset);
    const { cars: [slot], customs: [custom], careers: [career] } = this.freeRecords();
    if (!this.canAddCars || source === null || slot === undefined || custom === undefined || career === undefined) {
      throw new Error('There is no room in the garage for this car.');
    }
    const from = customAt(this.bytes[source + CAR_CUSTOM_INDEX]);
    const to = customAt(custom);
    this.bytes.copyWithin(to, from, from + CUSTOM_PARTS_SIZE);
    this.bytes.fill(0, to + CUSTOM_UPGRADES, to + CUSTOM_INDEX);
    this.bytes.copyWithin(to + CUSTOM_UPGRADES, from + CUSTOM_UPGRADES, from + CUSTOM_UPGRADES + CUSTOM_UPGRADES_SIZE);
    this.bytes[to + CUSTOM_INDEX] = custom;

    this.bytes.fill(0, careerAt(career), careerAt(career) + CAREER_SIZE);
    this.bytes[careerAt(career)] = career;
    this.bytes[careerAt(career) + CAREER_STRIKES] = DEFAULT_STRIKES;

    const at = carAt(slot);
    this.u32(at, slot);
    this.u32(at + CAR_FE_KEY, this.u32(source + CAR_FE_KEY));
    this.u32(at + CAR_VEHICLE_KEY, this.u32(source + CAR_VEHICLE_KEY));
    this.u32(at + CAR_FILTER, FILTER_NEW_CAREER_CAR | FILTER_PINK_SLIP);
    this.bytes[at + CAR_CUSTOM_INDEX] = custom;
    this.bytes[at + CAR_CAREER_INDEX] = career;
  }

  readRaces() {
    const races = [];
    const count = Math.min(this.u32(RACE_COUNT), MAX_RACES);
    for (let i = 0; i < count; i++) {
      const at = RACES + i * RACE_SIZE;
      const id = RACE_BY_HASH.get(this.u32(at));
      if (id !== undefined) {
        races.push({ id, group: Number(id.split('.')[0]), flags: at + 4 });
      }
    }
    return races;
  }

  get quickRacesUnlocked() {
    return this.races.every((race) => this.u32(race.flags) & QUICK_RACE_UNLOCKED);
  }

  unlockAllQuickRaces() {
    for (const race of this.races) {
      this.u32(race.flags, this.u32(race.flags) | QUICK_RACE_UNLOCKED);
    }
  }

  get partsUnlocked() {
    const level = (at) => (this.bytes[at] << 24) >> 24;
    return UNLOCK_LEVELS.every(([entity, max]) => {
      const at = UNLOCKS + entity * UNLOCK_SIZE;
      return level(at) >= max && level(at + UNLOCK_QUICK_RACE) >= max;
    });
  }

  unlockAllParts() {
    const raise = (at, max) => {
      if ((this.bytes[at] << 24) >> 24 < max) {
        this.bytes[at] = max;
      }
    };
    for (const [entity, max] of UNLOCK_LEVELS) {
      raise(UNLOCKS + entity * UNLOCK_SIZE, max);
      raise(UNLOCKS + entity * UNLOCK_SIZE + UNLOCK_QUICK_RACE, max);
    }
  }

  // Locate milestones, speed traps and the per-rank stats rows in the gameplay block.
  readProgress() {
    if (this.u32(GAMEPLAY + 0x10) !== GAMEPLAY_MAGIC || this.u32(GAMEPLAY + 0x14) < GAMEPLAY_MIN_VERSION) {
      return null;
    }
    let p = GAMEPLAY + 0x80;
    const objects = this.u32(GAMEPLAY + 0x18);
    for (let i = 0; i < objects; i++) {
      if (p + 8 > GAMEPLAY_END) {
        return null;
      }
      p += (this.u32(p + 4) + 0x17) & ~0xf;
    }
    p = align(p);
    p = align(p + this.u32(GAMEPLAY + 0x1c) * 32);
    p = align(p + this.u32(GAMEPLAY + 0x20) * 16);
    const milestones = p;
    const milestoneCount = this.u32(GAMEPLAY + 0x24);
    p = align(p + milestoneCount * MILESTONE_SIZE);
    const traps = p;
    const trapCount = this.u32(GAMEPLAY + 0x28);
    p = align(p + trapCount * TRAP_SIZE);
    p = align(p + Math.ceil(this.u32(GAMEPLAY + 0x30) / 8));
    if (p + 4 > GAMEPLAY_END || this.u32(p) > MAX_BINS) {
      return null;
    }
    const binRows = new Map();
    let q = p + 4;
    for (let i = this.u32(p); i > 0; i--) {
      if (q + 8 > GAMEPLAY_END) {
        return null;
      }
      binRows.set(this.u16(q), q + 4);
      q += 4 + this.u16(q + 2);
    }
    return {
      milestones: Array.from({ length: milestoneCount }, (_, i) => milestones + i * MILESTONE_SIZE),
      traps: Array.from({ length: trapCount }, (_, i) => traps + i * TRAP_SIZE),
      binRows,
    };
  }

  // Jump to a Blacklist rank: everything above it is beaten, the rank itself is open, the ones below are locked.
  // On the current rank it only fills in the ranks above, leaving the current one as it is.
  setRank(target) {
    if (!this.canChangeRank) {
      throw new Error('This profile has not started a career.');
    }
    target = Math.min(Math.max(target, FIRST_RANK), LAST_RANK);
    const sameRank = target === this.rank;
    const movingBack = target > this.rank;
    const { milestones, traps, binRows } = this.progress;
    const inBlacklist = (bin) => bin >= FIRST_RANK && bin <= LAST_RANK;

    for (const at of milestones) {
      const bin = this.u16(at + MILESTONE_BIN);
      if (!inBlacklist(bin)) {
        continue;
      }
      if (bin > target) {
        if (this.bytes[at + MILESTONE_STATE] !== STATE_AWARDED) {
          this.bytes[at + MILESTONE_STATE] = STATE_AWARDED;
          this.f32(at + MILESTONE_RECORDED, this.f32(at + MILESTONE_REQUIRED));
        }
      } else if (!sameRank) {
        this.bytes[at + MILESTONE_STATE] = bin === target ? STATE_AVAILABLE : STATE_LOCKED;
        this.f32(at + MILESTONE_RECORDED, 0);
      }
    }

    for (const at of traps) {
      const bin = this.u16(at + TRAP_BIN);
      if (!inBlacklist(bin)) {
        continue;
      }
      if (bin > target) {
        if (!(this.u16(at + TRAP_FLAGS) & TRAP_COMPLETED)) {
          this.u16(at + TRAP_FLAGS, TRAP_UNLOCKED | TRAP_COMPLETED);
          this.f32(at + TRAP_RECORDED, this.f32(at + TRAP_REQUIRED));
        }
      } else if (!sameRank) {
        this.u16(at + TRAP_FLAGS, bin === target ? TRAP_UNLOCKED | TRAP_ACTIVE : 0);
        this.f32(at + TRAP_RECORDED, 0);
      }
    }

    for (const race of this.races.filter((r) => inBlacklist(r.group))) {
      if (race.group > target) {
        this.u32(race.flags, this.u32(race.flags) | CAREER_COMPLETED | CAREER_UNLOCKED | QUICK_RACE_UNLOCKED);
      } else if (movingBack) {
        this.u32(race.flags, this.u32(race.flags) & ~(CAREER_COMPLETED | CAREER_UNLOCKED));
      }
    }

    for (const rival of RIVALS) {
      const row = binRows.get(rival.rank);
      if (row === undefined) {
        continue;
      }
      this.u16(row, this.challengesDone(rival.rank));
      if (rival.rank > target) {
        this.u16(row + 2, Math.max(this.u16(row + 2), rival.wins));
      } else if (movingBack) {
        this.u16(row + 2, 0);
      }
    }

    if (movingBack) {
      this.flags &= ~(BEATEN_CAREER | GAME_OVER);
      if (target > RAP_SHEET_RANK) {
        this.flags &= ~HAS_RAP_SHEET;
      }
    }
    this.bytes[RANK] = target;
  }

  // Meet the current rank's requirements: its win races, milestones and speed traps. The rival race is left to play.
  completeCurrentRank() {
    if (!this.canChangeRank) {
      throw new Error('This profile has not started a career.');
    }
    const rank = this.rank;
    const winRaces = RANK_WIN_RACES[rank - FIRST_RANK];
    const { milestones, traps, binRows } = this.progress;
    for (const race of this.races.filter((r) => winRaces.includes(r.id))) {
      this.u32(race.flags, this.u32(race.flags) | CAREER_COMPLETED | CAREER_UNLOCKED | QUICK_RACE_UNLOCKED);
    }
    for (const at of milestones.filter((m) => this.u16(m + MILESTONE_BIN) === rank && this.bytes[m + MILESTONE_STATE] !== STATE_AWARDED)) {
      this.bytes[at + MILESTONE_STATE] = STATE_AWARDED;
      this.f32(at + MILESTONE_RECORDED, this.f32(at + MILESTONE_REQUIRED));
    }
    for (const at of traps.filter((t) => this.u16(t + TRAP_BIN) === rank && !(this.u16(t + TRAP_FLAGS) & TRAP_COMPLETED))) {
      this.u16(at + TRAP_FLAGS, TRAP_UNLOCKED | TRAP_COMPLETED);
      this.f32(at + TRAP_RECORDED, this.f32(at + TRAP_REQUIRED));
    }
    const row = binRows.get(rank);
    if (row !== undefined) {
      this.u16(row, this.challengesDone(rank));
      this.u16(row + 2, this.races.filter((r) => winRaces.includes(r.id) && this.u32(r.flags) & CAREER_COMPLETED).length);
    }
  }

  challengesDone(rank) {
    const { milestones, traps } = this.progress;
    const milestonesDone = milestones.filter((at) => this.u16(at + MILESTONE_BIN) === rank && this.bytes[at + MILESTONE_STATE] === STATE_AWARDED);
    const trapsDone = traps.filter((at) => this.u16(at + TRAP_BIN) === rank && (this.u16(at + TRAP_FLAGS) & TRAP_COMPLETED));
    return milestonesDone.length + trapsDone.length;
  }

  // The fix-ups the reference editor applies on every save, then the checksums.
  toBytes() {
    if (this.canChangeRank && this.rank <= RAP_SHEET_RANK) {
      this.flags |= HAS_RAP_SHEET;
    }
    for (const at of this.progress?.traps ?? []) {
      if (this.u16(at + TRAP_FLAGS) === TRAP_UNLOCKED) {
        this.u16(at + TRAP_FLAGS, TRAP_UNLOCKED | TRAP_ACTIVE);
      }
    }
    seal(this.bytes);
    return this.bytes;
  }
}
