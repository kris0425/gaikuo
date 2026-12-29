// 銀行：自己選金額和期數，利率看城市的信用。四筆專案貸款和救急金的規則在 sim.js 的 takeLoan
import { DAYS_MONTH } from './data.js';
export const BANK = { min: 5000, step: 5000, max: 3e6, slots: 3, terms: [12, 24, 36, 48, 60] };
// 信用等級：分數、名稱、年利率 %、可借額度的倍數
export const GRADES = [[80, '優良', 5, 1.4], [65, '良好', 6.5, 1.15], [45, '普通', 8, 1], [25, '偏低', 12, .5], [0, '不佳', 0, 0]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), bal = (P, r, n, k) => { const q = (1 + r) ** n; return P * (q - (1 + r) ** k) / (q - 1) }; // 還了 k 期以後剩多少本金
export const quote = (P, months, rate) => { const r = rate / 1200, monthly = Math.ceil(P * r / (1 - (1 + r) ** -months)); return { amount: P, months, rate, monthly, interest: monthly * months - P } };
export function mixBank(Sim) {
  const P = {
    // bank：good 準時幾期、late 拖欠幾分（準時會慢慢消）、n 借過幾筆。沒碰過銀行就不寫進存檔
    _bank() { return this.bank ||= { good: 0, late: 0, n: 0 } },
    _bankSave() { return this.bank ? { bank: { ...this.bank } } : {} },
    _bankLoad(j) { if (j && typeof j === 'object') this.bank = { good: +j.good || 0, late: +j.late || 0, n: +j.n || 0 } },
    bankDebt() { return this.loans.reduce((a, l) => a + this.loanDue(l.i), 0) },
    credit() { // 信用分數和原因
      const S = this.stats, B = this.bank || { good: 0, late: 0 }, pay = this.loans.reduce((a, l) => a + l.monthly, 0), why = [], add = (v, up, dn) => { v = Math.round(v); if (v) why.push({ v, text: v > 0 ? up : dn }); return v }; let s = 50;
      s += add(this.milestone * 3, '城市規模'); if (S.income > 300) s += add(clamp(S.net / S.income * 60, -25, 18), '每月有盈餘', '每月虧錢'); s += add(Math.min(16, B.good), '一直準時還款'); s += add(-Math.min(40, B.late * 12), '', '有還款拖欠'); if (pay) s += add(-clamp((pay / Math.max(3000, S.income) - .15) * 60, 0, 30), '', '還款壓力大'); if (S.money < 0) s += add(-20, '', '市庫透支');
      s = clamp(Math.round(s), 0, 100); const g = GRADES.findIndex(q => s >= q[0]), G = GRADES[g], free = S.income - S.expense + pay, debt = this.bankDebt();
      const cap = Math.min(BANK.max, (20000 + this.milestone * 15000 + Math.max(0, free) * 18) * G[3]), room = Math.max(0, Math.floor((cap - debt) / BANK.step) * BANK.step), hard = this.lv.up > 1 ? 1 : this.lv.up < 1 ? -.5 : 0;
      return { score: s, g, name: G[1], rate: G[2] ? G[2] + hard : 0, cap, room, debt, pay, why, slots: BANK.slots - this.loans.filter(l => l.bank).length } },
    bankQuote(amount, months) { // 期數越長利率越高一點
      const c = this.credit(); let reason = ''; if (this.sandbox) reason = '沙盒的錢用不完，不用借'; else if (!c.rate) reason = '信用不佳，銀行不肯借'; else if (c.slots < 1) reason = `最多同時借 ${BANK.slots} 筆`; else if (!(amount >= BANK.min) || amount % BANK.step || !BANK.terms.includes(months)) reason = '金額或期數不對'; else if (amount > c.room) reason = c.room >= BANK.min ? `最多還能借 ${c.room.toLocaleString('en-US')}` : '可借的額度用完了';
      return { ok: !reason, reason, ...quote(amount, months, (c.rate || 12) + (months - 12) / 24) } },
    bankLoan(amount, months) {
      const q = this.bankQuote(amount, months); if (!q.ok) return q; const B = this._bank(); this.loans.push({ i: 'b' + ++B.n, bank: 1, name: '銀行貸款', amount, monthly: q.monthly, rate: q.rate, months, left: months, at: this.day }); this.stats.money += amount; this.emit('money', {}); return q },
    _bankDue(l) { const k = l.months - l.left, r = l.rate / 1200, f = (this.day - l.at) % DAYS_MONTH / DAYS_MONTH, a = bal(l.amount, r, l.months, k); return Math.max(0, Math.round(a - f * (a - bal(l.amount, r, l.months, k + 1)))) }, // 只還剩下的本金，後面的利息不用付
    _loanDay() { // 每筆從借的那天算起，滿一個月算一期；舊存檔的沒記日子，照月底算
      for (let i = this.loans.length - 1; i >= 0; i--) { const l = this.loans[i]; if ((this.day - (l.at || 0)) % DAYS_MONTH || l.at === this.day) continue;
        if (l.bank) { const B = this._bank(); if (this.stats.money < 0) { B.late = Math.min(4, B.late + 1); B.good = 0; this._note('bad', '市庫透支，貸款拖欠了。信用變差，之後利率會變高', undefined, undefined, 'late', 20) } else { B.good++; B.late = Math.max(0, B.late - .15) } }
        if (--l.left <= 0) { this._note('good', `${l.name}還清了`, undefined, undefined, 'loan' + l.i, 1); this.loans.splice(i, 1); this.life.paid++ } } },
    bankHint() { return !this.sandbox && !this.quest && this.credit().room >= BANK.min } }; // 錢不夠的時候，銀行幫不幫得上忙
  for (const k in P) Object.defineProperty(Sim.prototype, k, { value: P[k], writable: true, configurable: true }) }
