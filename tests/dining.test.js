import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateRewards, groupRewardCards, groupRewardHolders, holderRewards, moneyUnits } from '../src/rewards.js';

const settings = { today: '2026-12-12', diningRegistration: '2026-07-15', hkdCnyRate: 0.8 };
const spend = (id, day, amount, patch = {}) => ({
  id, day, transactionDay: day, amount, direction: 'debit', category: 'spend',
  description: 'MEITUAN CHN CN', currency: 'CNY', ...patch,
});
const dining = (records, overrides, patch) => calculateRewards(records, { ...settings, overrides, ...patch }).dining;
const restaurant = { dining: 'restaurant' };
const meal = spend('meal', '2026-07-15', '400', { notes: ['APPLE PAY'] });
const shop = spend('shop', '2026-07-31', '800');

test('registration and restaurant confirmation are independent of Apple Pay and merchant name', () => {
  const records = [meal, shop];
  assert.equal(dining(records, {}).cashback, 0n);
  for (const date of ['', '2026-06-30', '2026-07-16', '2027-01-01']) {
    assert.equal(dining(records, { meal: restaurant }, { diningRegistration: date }).cashback, 0n);
  }
  assert.equal(dining([meal], { meal: restaurant }).cashback, 0n);
  assert.equal(dining([shop, meal], { meal: restaurant }).cashback, moneyUnits('12'));
  assert.equal(dining(records, { meal: restaurant, shop: { dining: 'exclude' } }).cashback, 0n);
});

test('monthly threshold uses eligible mainland RMB spend, excludes wallets, pending records and fees', () => {
  for (const patch of [
    { merchantCountryCode: 'MO' }, { originalCurrency: 'HKD' }, { status: 'pending' }, { category: 'fee' },
    { category: 'repayment' }, { description: 'ALIPAY CHN CN' }, { description: 'TENPAY CHN CN' },
    { day: '2026-12-15' }, { transactionDay: '2026-08-01', day: '2026-08-02' },
  ]) {
    assert.equal(dining([meal, { ...shop, ...patch }], { meal: restaurant }).cashback, 0n, JSON.stringify(patch));
  }
  const hkd = { ...shop, currency: 'HKD', originalCurrency: 'CNY', day: '2026-08-02' };
  assert.equal(dining([meal, hkd], { meal: restaurant }).months.get('2026-07').net, moneyUnits('1200'));
});

test('late posted refunds can correct the original month, threshold, rounding and monthly cap', () => {
  const august = spend('august', '2026-08-12', '3000');
  const refund = spend('refund', '2026-09-02', '0.01', { direction: 'credit', category: 'credit' });
  const overrides = { meal: restaurant, august: restaurant, refund: { ...restaurant, diningOriginalDay: meal.day } };
  const result = dining([shop, meal, august, refund], overrides);
  assert.equal(result.months.get('2026-07').net, moneyUnits('1199.99'));
  assert.equal(result.cashback, moneyUnits('80'));
  assert.equal(dining([{ ...meal, amount: '400.01' }, shop, august], overrides).cashback, moneyUnits('93'));
});

test('Chinese and English wallet markers exclude ordinary spend unless confirmed', () => {
  for (const name of ['财付通', '財付通', 'TENPAY', '支付宝', '支付寶', '微信支付', 'WeChat Pay']) {
    const records = [meal, { ...shop, description: `${name} CHN CN` }];
    assert.equal(dining(records, { meal: restaurant }).cashback, 0n, name);
    assert.equal(dining(records, { meal: restaurant, shop: { dining: 'ordinary' } }).cashback, moneyUnits('12'), name);
  }
});

test('confirmed holder shares one threshold and Pulse cap while World remains per card', () => {
  const records = [
    { ...meal, rewardCardId: 'a' }, { ...shop, rewardCardId: 'b' },
    spend('a2', '2026-08-15', '50000', { rewardCardId: 'a', notes: ['GOOGLE PAY'] }),
    spend('b2', '2026-08-16', '50000', { rewardCardId: 'b', notes: ['SAMSUNG PAY'] }),
  ];
  const cards = groupRewardCards(records);
  assert.equal(groupRewardHolders(cards).length, 2);
  const [holder] = groupRewardHolders(cards, { b: 'a' });
  const result = holderRewards(holder.cards, { ...settings, overrides: { meal: restaurant } });
  assert.equal(result.shared.dining.cashback, moneyUnits('12'));
  assert.equal(result.shared.pulse.used, moneyUnits('80000'));
  assert.equal(result.shared.pulse.cashback, moneyUnits('1280'));
  assert.equal(result.totalCny, moneyUnits('3720.80'));
  const offline = holderRewards(holder.cards, { ...settings, hkdCnyRate: null, overrides: { meal: restaurant } });
  assert.equal(offline.shared.dining.cashback, moneyUnits('12'));
  assert.equal(offline.totalCny, null);
});

test('six calendar months earn up to 480 RC without renewing the dining campaign in January', () => {
  const records = ['07', '08', '09', '10', '11', '12'].map(month => spend(month, `2026-${month}-01`, '5000'));
  const overrides = Object.fromEntries(records.map(({ id }) => [id, restaurant]));
  assert.equal(dining(records, overrides, { diningRegistration: '2026-07-01' }).cashback, moneyUnits('480'));
  assert.equal(dining(records, overrides, { today: '2027-01-01' }).cashback, 0n);
});
