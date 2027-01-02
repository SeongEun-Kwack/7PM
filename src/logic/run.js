// 런(FINAL_DAY일) 상태와 규칙. 렌더링과 분리되어 브라우저/노드(시뮬레이션) 양쪽에서 사용한다.
import { mulberry32, pick, shuffle } from '../core/rng.js';
import { PRINCESSES, PRINCESS_BY_ID, BOSS } from '../data/princesses.js';
import { DECREES, BLESSINGS, eventFor } from '../data/events.js';
import { REGALIA, CROWN_JEWEL, GOLD_TREASURY, vassalRing, mergePassives } from '../data/regalia.js';
import { emptyBoard, buildSide, starsOf } from './stats.js';
import { genEnemyBoard } from './enemy.js';
import { resolveCombat } from './combat.js';

export const FINAL_DAY = 14; // 런 길이: 이 일차가 대관식 무도회(최종전). 시계·HUD·적 스케일·문서가 모두 이 값에서 파생
export const HAND_KEEP = 1; // 전투 전 손패에 남길 장수
export const DRAW_PER_DAY = 3; // 하루 기본 드로우 (칙령/패시브의 drawPerDay 로만 증가)
export const REIGN_YEAR = 7; // 집권 모드의 1년 = 7일. 해의 마지막 날마다 반란이 일어난다
export const USURPER_MIN_LOSS = 2; // 찬탈자에게 지면 최소 이만큼 하트를 잃는다

/** 집권 모드의 날짜: n = 재위 며칠째, year 년 dayInYear 일 */
export function reignDate(day) {
  const n = day - FINAL_DAY;
  return { n, year: Math.floor((n - 1) / REIGN_YEAR) + 1, dayInYear: ((n - 1) % REIGN_YEAR) + 1 };
}

/**
 * 그림자 공주(미러전): 내가 고른 공주의 카드 풀·패시브와 겨루는 스테이지. 등장 시점은 mode 로 바꾼다 [제안]
 *   'rotation' = 도전자 순환의 일곱 번째 (from 일차부터) · 'day' = day 일차 한 번 · 'boss' = 최종일 보스 대체 · 'off' = 없음
 */
export const MIRROR = { mode: 'rotation', from: 2, day: 7 };

/** 패배했을 때 깨지는 하트 수 (최소 1). half = 살아남은 적의 절반(올림), full = 전부 */
export const heartLoss = (survivors, rule = 'half') => Math.max(1, rule === 'full' ? survivors : Math.ceil(survivors / 2));

// 전투에만 의미 있는 패시브 (적 공주에게도 적용)
const combatPassive = (p) => ({ grant: p.grant, atkPct: p.atkPct, loyPct: p.loyPct, hpPct: p.hpPct, speedAdd: p.speedAdd, roundHealPct: p.roundHealPct });

export class Run {
  /** @param {{princessId:string, cards:any[], seed?:number, heartRule?:'half'|'full', mirror?:typeof MIRROR}} o */
  constructor({ princessId, cards, seed = Date.now() % 1e9, heartRule = 'half', mirror = MIRROR }) {
    this.heartRule = heartRule;
    this.mirror = mirror;
    this.mirrorBeaten = false;
    this.seed = seed;
    this.rng = mulberry32(seed);
    this.cards = cards;
    this.defs = Object.fromEntries(cards.map((c) => [c.id, c]));
    this.princess = PRINCESS_BY_ID[princessId];
    this.pool = cards.filter((c) => c.princess === princessId).map((c) => c.id);
    this.hand = [];
    this.board = emptyBoard();
    this.gold = 0;
    this.maxHearts = 7;
    this.hearts = 7;
    this.day = 0;
    this.mods = { atkPct: 0, hpPct: 0, loyPct: 0, speedAdd: 0, goldPerDay: 0, drawPerDay: 0 };
    this.assistant = null;   // 보조 공주 id
    this.defeated = [];
    this.faced = {};         // 공주 id → 지금까지 도전받은 횟수 (도전자 고르기용)
    this.lastRival = null;
    this.shopBuys = 0;
    this.shopRerolls = 0;    // 보석상 다시 뽑기 횟수 (런 내내 유지, 비용 2+2n)
    this.rewardRerolls = 0;  // 카드 선택(운명의 카드/진화의 선물) 다시 뽑기 횟수
    this.history = [];       // 쓰거나 버린 카드 defId (최근이 뒤). 되감기 태엽이 사용
    this.pendingRewind = null;
    this.rival = null;
    this.pendingDiscover = null;
    this.endless = false;
    this.regalia = [];       // 고른 레갈리아 id
    this.absorbed = [];      // 가신의 반지로 얻은 패시브의 주인 (공주 id)
    this.stats = { wins: 0, losses: 0, draws: 0, matches: 0, maxStar: 0, bestHit: 0, discards: 0, stolen: 0, played: 0 };
    this._uid = 1;
  }

  uid() { return this._uid++; }
  newCard(defId) { return { uid: this.uid(), defId }; }
  def(card) { return this.defs[card.defId]; }
  get passive() {
    if (!this.absorbed.length) return this.princess.passive;
    return mergePassives([this.princess.passive, ...this.absorbed.map((id) => PRINCESS_BY_ID[id].passive)]);
  }
  /** 대관식 뒤의 날인가 */
  get reigning() { return this.endless && this.day > FINAL_DAY; }
  get isFinal() { return this.day === FINAL_DAY; }

  income() { return 5 + Math.floor(this.day / 7) + (this.passive.goldPerDay ?? 0) + this.mods.goldPerDay; }
  drawCount() { return DRAW_PER_DAY + (this.passive.drawPerDay ?? 0) + this.mods.drawPerDay; }

  /** 풀에서 복원 추출 */
  draw(n) {
    const out = [];
    for (let k = 0; k < n; k++) out.push(this.newCard(pick(this.rng, this.pool)));
    this.hand.push(...out);
    return out;
  }

  // ---- 하루 진행 ----------------------------------------------------------

  /** 하루 시작: 골드 수입 + 드로우(이월 + 기본 3장 + 칙령) + 도전 공주 결정 */
  startDay() {
    this.day++;
    const income = this.income();
    this.gold += income;
    if (this.day === 1) this.hand.push(this.newCard(this.pool[0])); // 시작 이월 카드 = 기본 유닛
    const drawn = this.draw(this.drawCount());
    this.rival = this.makeRival();
    return { income, drawn, event: eventFor(this.day) };
  }

  makeRival() {
    if (this.reigning && reignDate(this.day).n % REIGN_YEAR === 0) return this.makeUsurper();
    const me = this.princess, { mode, from, day } = this.mirror;
    const boss = this.isFinal;
    const shadowStage = (mode === 'boss' && boss) || (mode === 'day' && this.day === day && !boss);
    let p, pool;
    if (boss && !shadowStage) {
      p = BOSS;
      pool = this.cards.filter((c) => c.princess !== me.id).map((c) => c.id);
    } else {
      if (shadowStage) p = me;
      else {
        const others = PRINCESSES.filter((x) => x.id !== me.id || (mode === 'rotation' && this.day >= from));
        // 직전 도전자는 피하고, 도전 횟수가 가장 적은 공주 중 아직 못 이긴 공주를 우선 → 도전자가 고르게 돌아온다
        const cand = others.filter((x) => x.id !== this.lastRival);
        const least = Math.min(...cand.map((x) => this.faced[x.id] ?? 0));
        const even = cand.filter((x) => (this.faced[x.id] ?? 0) === least);
        const fresh = even.filter((x) => !(x.id === me.id ? this.mirrorBeaten : this.defeated.includes(x.id)));
        p = pick(this.rng, fresh.length ? fresh : even);
      }
      this.faced[p.id] = (this.faced[p.id] ?? 0) + 1;
      this.lastRival = p.id;
      pool = this.cards.filter((c) => c.princess === p.id).map((c) => c.id);
    }
    const board = genEnemyBoard(pool, this.defs, this.day, this.rng, () => this.uid(), boss);
    return { princessId: p.id, pool, board, gold: this.day * 4, boss, mirror: p === me };
  }

  /** 반란: 이긴 적 있는 공주(없으면 아무 공주) 중 가장 적게 만난 쪽이 7장을 이끌고 온다 */
  makeUsurper() {
    const others = PRINCESSES.filter((x) => x.id !== this.princess.id);
    const beaten = others.filter((x) => this.defeated.includes(x.id));
    const cand = beaten.length ? beaten : others;
    const least = Math.min(...cand.map((x) => this.faced[x.id] ?? 0));
    const p = pick(this.rng, cand.filter((x) => (this.faced[x.id] ?? 0) === least));
    this.faced[p.id] = (this.faced[p.id] ?? 0) + 1;
    this.lastRival = p.id;
    const pool = this.cards.filter((c) => c.princess === p.id).map((c) => c.id);
    const board = genEnemyBoard(pool, this.defs, this.day, this.rng, () => this.uid(), true);
    return { princessId: p.id, pool, board, gold: this.day * 4, boss: false, mirror: false, usurper: true };
  }

  // ---- 준비 단계 ----------------------------------------------------------

  get ready() { return this.hand.length === HAND_KEEP; }
  get canSpend() { return this.hand.length > HAND_KEEP; }
  slot(ref) { return ref ? this.board[ref.row][ref.i] : null; }

  /** 카드를 ref 슬롯에 놓으면 무슨 일이 일어나는가: 'match'|'place'|'replace'|'cast'|null */
  dropAction(card, ref) {
    if (!this.canSpend) return null;
    const def = this.def(card);
    const s = this.slot(ref);
    if (def.type === 'spell') {
      if (this.castBlock(card)) return null;
      const tg = def.spell.target;
      if (!tg) return 'cast';
      if (!s) return null;
      if (tg === 'unit' && this.defs[s.defId].type !== 'unit') return null;
      if (def.spell.type === 'sacrificeBuff' && this.unitCount() < 2) return null;
      return 'cast';
    }
    if (!ref) return null;
    if (def.type === 'building' && ref.row === 'F') return null;
    if (!s) return 'place';
    return s.defId === def.id ? 'match' : 'replace';
  }

  /** 주문을 쓸 수 없을 때 이유(한글 토스트), 쓸 수 있으면 null */
  castBlock(card) {
    const def = this.def(card);
    if (def.type !== 'spell') return null;
    switch (def.spell.type) {
      case 'rewind': return this.rewindOptions().length ? null : '되감을 카드가 아직 없어요';
      case 'buffFront': return this.frontUnits().length ? null : '전열에 유닛이 없어요';
      case 'buffSpeed': return this.unitCount() ? null : '보드에 유닛이 없어요';
      case 'swap':
        if (!this.rival) return '적이 없어요';
        if (!this.slots().some((x) => x.s)) return '내 보드에 카드가 없어요';
        if (!this.rival.board.F.concat(this.rival.board.B).some(Boolean)) return '적 보드에 카드가 없어요';
        return this.swapPairs().length ? null : '맞바꿀 수 있는 카드가 없어요';
    }
    return null;
  }

  /** 쓰거나 버린 카드 기록 (되감기 태엽 자신은 제외) */
  record(defId) { if (this.defs[defId].spell?.type !== 'rewind') this.history.push(defId); }

  frontUnits() { return this.board.F.map((s, i) => ({ s, row: 'F', i })).filter((x) => x.s && this.defs[x.s.defId].type === 'unit'); }

  /** 되감기 후보: 기록에서 최근 순으로 서로 다른 카드 최대 3장 */
  rewindOptions() {
    const out = [];
    for (let k = this.history.length - 1; k >= 0 && out.length < 3; k--) if (!out.includes(this.history[k])) out.push(this.history[k]);
    return out;
  }

  chooseRewind(defId) {
    if (!this.pendingRewind?.includes(defId)) return null;
    this.pendingRewind = null;
    const c = this.newCard(defId); // 새 카드(Lv1)
    this.hand.push(c);
    return c;
  }

  // ---- 운명 뒤바꾸기 ------------------------------------------------------

  /**
   * 내 슬롯 own ↔ 적 슬롯 foe 를 맞바꿀 때의 배치 계획. 불가능하면 null.
   * 건물은 후열 전용: 전열 슬롯에 들어가야 하면 같은 쪽의 비어 있는(또는 비워지는) 첫 후열 슬롯으로 간다.
   * @returns {{ownTo:{row,i}, foeTo:{row,i}} | null}  ownTo = 적 카드가 내 보드에서 놓일 곳, foeTo = 내 카드가 적 보드에서 놓일 곳
   */
  swapPlan(own, foe) {
    const mine = this.slot(own), theirs = this.rival?.board[foe.row][foe.i];
    if (!mine || !theirs) return null;
    const place = (board, from, card) => {
      if (this.defs[card.defId].type !== 'building' || from.row === 'B') return from;
      const i = board.B.findIndex((x) => !x);
      return i < 0 ? null : { row: 'B', i };
    };
    const ownTo = place(this.board, own, theirs);
    const foeTo = place(this.rival.board, foe, mine);
    return ownTo && foeTo ? { ownTo, foeTo } : null;
  }

  swapPairs() {
    const out = [];
    const foes = [...this.rival.board.F.map((s, i) => ({ s, row: 'F', i })), ...this.rival.board.B.map((s, i) => ({ s, row: 'B', i }))].filter((x) => x.s);
    for (const o of this.slots().filter((x) => x.s)) for (const f of foes) if (this.swapPlan(o, f)) out.push({ own: { row: o.row, i: o.i }, foe: { row: f.row, i: f.i } });
    return out;
  }

  /**
   * 운명 뒤바꾸기 실행: 적 카드(레벨·별 그대로)는 내 보드의 영구 카드가 되고, 내 카드는 이번 전투의 적 보드로 간다.
   * @returns {null | {action:'swap', card, own, foe, ownTo, foeTo, got, gave}}
   */
  swap(cardUid, own, foe) {
    const card = this.hand.find((c) => c.uid === cardUid);
    if (!card || !this.canSpend || this.def(card).spell?.type !== 'swap' || this.castBlock(card)) return null;
    const plan = this.swapPlan(own, foe);
    if (!plan) return null;
    this.hand.splice(this.hand.indexOf(card), 1);
    this.stats.played++;
    this.record(card.defId);
    const gave = this.board[own.row][own.i], got = this.rival.board[foe.row][foe.i];
    this.board[own.row][own.i] = null;
    this.rival.board[foe.row][foe.i] = null;
    this.board[plan.ownTo.row][plan.ownTo.i] = got;
    this.rival.board[plan.foeTo.row][plan.foeTo.i] = gave;
    const res = { action: 'swap', card, ref: null, own, foe, ...plan, got, gave };
    if (this.passive.spellGold) { this.gold += this.passive.spellGold; res.bonusGold = this.passive.spellGold; }
    return res;
  }

  unitCount() { return [...this.board.F, ...this.board.B].filter((s) => s && this.defs[s.defId].type === 'unit').length; }
  slots() { return [...this.board.F.map((s, i) => ({ s, row: 'F', i })), ...this.board.B.map((s, i) => ({ s, row: 'B', i }))]; }

  /** 레벨 +1. 별이 오르면 Discover 후보 생성 */
  levelUp(s) {
    const before = starsOf(s.level);
    s.level++;
    this.stats.matches++;
    const starUp = starsOf(s.level) > before;
    if (starUp) {
      this.stats.maxStar = Math.max(this.stats.maxStar, starsOf(s.level));
      this.pendingDiscover = shuffle(this.rng, this.cards.map((c) => c.id)).slice(0, 3);
    }
    return starUp;
  }

  /**
   * 카드 사용. 결과 객체로 뷰가 연출을 고른다.
   * @returns {null | {action:string, ref:any, slot:any, starUp?:boolean, drawn?:any[], gold?:number, removed?:any, replaced?:any}}
   */
  play(cardUid, ref) {
    const card = this.hand.find((c) => c.uid === cardUid);
    if (!card) return null;
    const action = this.dropAction(card, ref);
    if (!action || this.def(card).spell?.type === 'swap') return null; // 운명 뒤바꾸기는 swap() 으로
    this.hand.splice(this.hand.indexOf(card), 1);
    this.stats.played++;
    const def = this.def(card);
    this.record(def.id);
    const res = { action, ref, card };
    if (action === 'match') {
      res.slot = this.slot(ref);
      res.starUp = this.levelUp(res.slot);
    } else if (action === 'place' || action === 'replace') {
      res.replaced = this.slot(ref);
      res.slot = this.board[ref.row][ref.i] = { uid: card.uid, defId: def.id, level: 1, buffAtk: 0, buffHp: 0, kw: {} };
    } else {
      Object.assign(res, this.cast(def.spell, this.slot(ref), ref));
      if (this.passive.spellGold) { this.gold += this.passive.spellGold; res.bonusGold = this.passive.spellGold; }
    }
    return res;
  }

  cast(sp, s, ref) {
    switch (sp.type) {
      case 'gold': this.gold += sp.n; return { gold: sp.n, drawn: this.draw(sp.draw ?? 0) };
      case 'invest': {
        const pct = this.gold * sp.pct;
        s.buffAtk += pct; s.buffHp += pct;
        const spent = this.gold;
        this.gold = 0;
        return { slot: s, gold: -spent, pct };
      }
      case 'levelUp': return { slot: s, starUp: this.levelUp(s) };
      case 'grant':
        for (const [k, v] of Object.entries(sp.kw)) s.kw[k] = (s.kw[k] ?? 0) + v;
        return { slot: s };
      case 'copy': {
        const drawn = [this.newCard(s.defId)];
        this.hand.push(...drawn);
        return { slot: s, drawn };
      }
      case 'rewind': {
        this.pendingRewind = this.rewindOptions();
        return { rewind: this.pendingRewind };
      }
      case 'buffFront': { // 전열 유닛 ATK 영구 +n (고정값)
        const targets = this.frontUnits();
        for (const x of targets) x.s.flatAtk = (x.s.flatAtk ?? 0) + sp.atk;
        return { targets: targets.map(({ row, i }) => ({ row, i })), amount: sp.atk };
      }
      case 'buffSpeed': { // 보드 유닛 속도 영구 +n
        const targets = this.slots().filter((x) => x.s && this.defs[x.s.defId].type === 'unit');
        for (const x of targets) x.s.flatSpeed = (x.s.flatSpeed ?? 0) + sp.spd;
        return { targets: targets.map(({ row, i }) => ({ row, i })), amount: sp.spd };
      }
      case 'sacrificeBuff': {
        this.board[ref.row][ref.i] = null;
        for (const { s: o } of this.slots()) {
          if (o && this.defs[o.defId].type === 'unit') { o.buffAtk += sp.pct; o.buffHp += sp.pct; }
        }
        return { removed: s };
      }
    }
    return {};
  }

  chooseDiscover(defId) {
    this.pendingDiscover = null;
    const c = this.newCard(defId);
    this.hand.push(c);
    return c;
  }

  discard(cardUid) {
    if (!this.canSpend) return false;
    const i = this.hand.findIndex((c) => c.uid === cardUid);
    if (i < 0) return false;
    const [gone] = this.hand.splice(i, 1);
    this.record(gone.defId);
    this.gold += 1;
    this.stats.discards++;
    return true;
  }

  // ---- 전투 ---------------------------------------------------------------

  /** 전투용 양측 유닛 (보드 표시용 실효 스탯에도 사용) */
  sides() {
    const rp = PRINCESS_BY_ID[this.rival.princessId].passive;
    const A = buildSide(this.board, this.defs, { passive: this.passive, mods: this.mods, gold: this.gold });
    const B = buildSide(this.rival.board, this.defs, { passive: combatPassive(rp), gold: this.rival.gold });
    return { A, B, healPct: { A: this.passive.roundHealPct, B: rp.roundHealPct } };
  }

  fight() {
    const { A, B, healPct } = this.sides();
    const events = resolveCombat(A, B, mulberry32(this.seed * 31 + this.day * 7919), { healPct });
    for (const e of events) if (e.type === 'attack') this.stats.bestHit = Math.max(this.stats.bestHit, e.dmg);
    return { A, B, events, end: events.at(-1) };
  }

  /** 전투 결과 반영. 반환: {win, heartsLost, stolen, assistant, rewards, regalia: null|'common'|'rebellion', over, victory} */
  applyResult(end) {
    const out = { win: end.winner === 'A', heartsLost: 0, stolen: [], assistant: null, rewards: null, regalia: null, over: false, victory: false };
    const rp = this.rival.princessId;
    if (out.win) {
      this.stats.wins++;
      // 그림자 공주는 나 자신이라 포섭한 공주·보조 공주로 치지 않는다
      const ally = rp !== BOSS.id && !this.rival.mirror;
      if (this.rival.mirror) this.mirrorBeaten = true;
      if (ally && !this.defeated.includes(rp)) this.defeated.push(rp);
      if (!this.assistant && ally) { // 첫 승리 상대 = 보조 공주 (풀 합류)
        this.assistant = rp;
        this.pool.push(...this.rival.pool);
        out.assistant = rp;
      }
      // 영구 포섭: 풀 희석을 막기 위해 풀 대신 손패로 합류 [구현]
      out.stolen = (end.stolen ?? []).map((id) => this.newCard(id));
      this.hand.push(...out.stolen);
      this.stats.stolen += out.stolen.length;
      out.rewards = shuffle(this.rng, this.rival.pool).slice(0, 3);
      if (this.isFinal && !this.endless) out.victory = true;
      if (this.reigning) out.regalia = this.rival.usurper ? 'rebellion' : 'common';
    } else {
      if (end.winner === 'B') {
        out.heartsLost = heartLoss(end.survivors.B, this.heartRule);
        if (this.rival.usurper) out.heartsLost = Math.max(out.heartsLost, USURPER_MIN_LOSS);
        this.hearts = Math.max(0, this.hearts - out.heartsLost);
        this.stats.losses++;
      } else this.stats.draws++;
      if (this.hearts <= 0 || (this.isFinal && !this.endless)) out.over = true;
    }
    return out;
  }

  /** 운명의 카드 보상: 즉시 손패에 1장 + 이후 드로우 풀에도 추가 */
  takeReward(defId) {
    this.pool.push(defId);
    const c = this.newCard(defId);
    this.hand.push(c);
    return c;
  }

  // ---- 레갈리아 (집권 모드) ------------------------------------------------

  /** 지금 고를 수 있는 일반 레갈리아 */
  commonRegalia() { return REGALIA.filter((g) => !g.usable || g.usable(this)); }

  /** 전투 승리 보상: 서로 다른 일반 레갈리아 3개 */
  regaliaChoices() { return shuffle(this.rng, this.commonRegalia()).slice(0, 3); }

  /** 반란 진압 보상 3개. 반지를 줄 수 없으면(내 패시브거나 이미 얻음) 일반 레갈리아로 채운다 */
  rebellionRewards(usurperId = this.rival?.princessId) {
    const ring = usurperId && usurperId !== this.princess.id && !this.absorbed.includes(usurperId);
    return [ring ? vassalRing(usurperId) : pick(this.rng, this.commonRegalia()), CROWN_JEWEL, GOLD_TREASURY];
  }

  takeRegalia(choice) {
    choice.apply(this);
    this.regalia.push(choice.id);
  }

  // ---- 이벤트 -------------------------------------------------------------

  eventChoices(kind) {
    if (kind === 'tea') return shuffle(this.rng, DECREES).slice(0, 3);
    if (kind === 'fairy') return BLESSINGS.slice();
    return [];
  }
  applyChoice(choice) { choice.apply(this); }

  shopPrice() { return 4 + this.shopBuys * 2; }
  /** 보석상 진열: 내 풀 2장 + 다른 공주 2장 */
  shopOffer(avoid = []) {
    const draw = (ids, n) => { // 직전 진열(avoid)은 가능하면 피한다
      const fresh = ids.filter((id) => !avoid.includes(id));
      return shuffle(this.rng, fresh.length >= n ? fresh : ids).slice(0, n);
    };
    const mine = draw([...new Set(this.pool)], 2);
    const others = draw(this.cards.filter((c) => !this.pool.includes(c.id)).map((c) => c.id), 2);
    return [...mine, ...others];
  }

  // ---- 다시 뽑기 (골드, 런 내내 누적되어 점점 비싸짐: 2, 4, 6, …) ----------
  shopRerollCost() { return 2 + 2 * this.shopRerolls; }
  rewardRerollCost() { return 2 + 2 * this.rewardRerolls; }

  /** 보석상 진열 다시 뽑기. 골드가 모자라면 null */
  rerollShop(shown = []) {
    const cost = this.shopRerollCost();
    if (this.gold < cost) return null;
    this.gold -= cost;
    this.shopRerolls++;
    return this.shopOffer(shown);
  }

  /**
   * 카드 선택(운명의 카드/진화의 선물) 다시 뽑기. 같은 풀에서 3장, 직전 3장은 가능하면 제외. 골드가 모자라면 null
   * @param {{pool:string[], shown?:string[]}} source
   */
  rerollReward({ pool, shown = [] }) {
    const cost = this.rewardRerollCost();
    if (this.gold < cost) return null;
    this.gold -= cost;
    this.rewardRerolls++;
    const ids = [...new Set(pool)];
    const fresh = ids.filter((id) => !shown.includes(id));
    return shuffle(this.rng, fresh.length >= 3 ? fresh : ids).slice(0, 3);
  }
  buy(defId) {
    const price = this.shopPrice();
    if (this.gold < price) return null;
    this.gold -= price;
    this.shopBuys++;
    this.pool.push(defId);
    const c = this.newCard(defId);
    this.hand.push(c);
    return c;
  }

  /** 최종일 승리 후 엔들리스 계속 */
  continueEndless() { this.endless = true; }
}
