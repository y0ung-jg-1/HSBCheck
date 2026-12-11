import test from 'node:test';
import assert from 'node:assert/strict';
import { describeTransaction } from '../src/merchants.js';
import { filterTransactions, spendingDistribution, toCsv } from '../src/transactions.js';

const purchase = (description, amount = '0.10', extra = {}) => describeTransaction({
  description, amount, currency: 'CNY', category: 'spend', direction: 'debit', date: '2026-01-01', ...extra,
});

test('merchant display, category search and CSV preserve statement text', () => {
  const original = 'ALIPAY * TEST KFC CHN CN';
  const record = purchase(original);
  assert.equal(record.merchant, '肯德基');
  assert.equal(record.description, original);
  assert.equal(record.spendingCategory, '餐饮');
  for (const search of ['肯德基', 'kfc', '餐饮']) assert.deepEqual(filterTransactions([record], { search }), [record]);
  assert.deepEqual(filterTransactions([record], { spendingCategory: '餐饮' }), [record]);
  assert.deepEqual(filterTransactions([record], { spendingCategory: '交通出行' }), []);
  assert.ok(toCsv([record]).includes('"肯德基","餐饮"'));
  assert.ok(toCsv([record]).includes(original));
});

test('wallet-only descriptions and unknown names retain uncertainty', () => {
  for (const label of ['Tenpay', 'Tenpay Technology Company', '财付通', '財付通']) {
    assert.equal(purchase(label + ' CHN CN').spendingCategory, '微信');
  }
  assert.equal(purchase('ALIPAY CHN CN').merchant, '支付宝');
  assert.equal(purchase('ALIPAY * TEST SHOP CHN CN').merchant, '支付宝 * TEST SHOP');
  assert.equal(purchase('ALIPAY CHN CN').spendingCategory, '待分类');
  assert.equal(purchase('EXAMPLE CO').merchant, 'EXAMPLE CO');
  assert.equal(purchase('EXAMPLE CO').spendingCategory, '待分类');
  assert.equal(purchase('EXAMPLE CHAIN CO.,LTD').merchant, 'EXAMPLE 连锁公司');
});

test('category and merchant charts aggregate exact purchase amounts by currency', () => {
  const records = [
    purchase('KFC'), purchase('kfc', '0.20'), purchase('STARBUCKS', '0.20'),
    purchase('Alipay', '0.50'), purchase('KFC', '200.00', { currency: 'HKD' }),
    purchase('KFC', '0.10', { category: 'credit', direction: 'credit' }),
    purchase('PAYMENT', '10.00', { category: 'repayment', direction: 'credit' }),
    purchase('FEE', '1.00', { category: 'fee' }),
  ];
  const groups = spendingDistribution(records, 'CNY');
  assert.equal(groups.length, 2);
  assert.ok(groups.every(row => row.percent === 50 && row.amount === '0.50000'));
  const merchants = spendingDistribution(records, 'CNY', true);
  assert.deepEqual(merchants.map(row => [row.label, row.percent]), [['支付宝', 50], ['肯德基', 30], ['星巴克', 20]]);
  assert.deepEqual(spendingDistribution(records, 'USD'), []);
  assert.equal(spendingDistribution([purchase('KFC', '0.00')], 'CNY')[0].percent, 0);
});
