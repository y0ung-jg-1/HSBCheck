export function filterTransactions(items, { search = '', direction = 'all', currency = 'all', from = '', to = '', sort = 'newest', sourceId = 'all', account = 'all', category = 'all', spendingCategory = 'all' } = {}) {
  return items.filter(t => {
    const day = t.day;
    return (!search || [t.description, t.merchant, t.spendingCategory, t.reference, ...(t.notes || [])].join(' ').toLowerCase().includes(search.toLowerCase()))
      && (direction === 'all' || t.direction === direction)
      && (currency === 'all' || t.currency === currency)
      && (!from || day >= from) && (!to || day <= to)
      && (sourceId === 'all' || t.sources?.some(source => source.sourceId === sourceId))
      && (account === 'all' || t.account === account) && (category === 'all' || t.category === category)
      && (spendingCategory === 'all' || t.spendingCategory === spendingCategory);
  }).sort((a, b) => sort === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
}

// 使用五位小数的整数单位求和，按币种和收支方向分别累计，避免浮点误差。
function amountUnits(amount) {
  const [whole, fraction = ''] = amount.split('.');
  return BigInt(whole) * 100000n + BigInt(fraction.padEnd(5, '0'));
}
function decimalAmount(units) {
  return `${units / 100000n}.${String(units % 100000n).padStart(5, '0')}`;
}
export function sumAmounts(items, direction, currency) {
  const units = items.filter(t => t.direction === direction && t.currency === currency)
    .reduce((total, t) => total + amountUnits(t.amount), 0n);
  return decimalAmount(units);
}

export function spendingDistribution(items, currency, byMerchant = false) {
  const groups = new Map();
  let total = 0n;
  for (const item of items) {
    if (!item.spendingCategory || item.currency !== currency) continue;
    const key = byMerchant ? item.merchant : item.spendingCategory;
    const amount = amountUnits(item.amount);
    groups.set(key, (groups.get(key) || 0n) + amount);
    total += amount;
  }
  return [...groups].sort(([a, x], [b, y]) => x === y ? a.localeCompare(b, 'zh-CN') : x > y ? -1 : 1)
    .map(([label, units]) => ({
      label, amount: decimalAmount(units),
      percent: total ? Number((units * 1000n + total / 2n) / total) / 10 : 0,
    }));
}

export function formatAmount(value, currency = 'HKD') {
  const fractionDigits = new Intl.NumberFormat('zh-HK', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;
  const [whole, fraction = ''] = String(value).split('.');
  // 至少显示币种标准小数位，同时保留原始金额中额外的有效精度。
  const meaningfulFraction = fraction.replace(/0+$/, '');
  const decimals = Math.max(fractionDigits, meaningfulFraction.length);
  return `${BigInt(whole).toLocaleString('en-HK')}${decimals ? `.${fraction.padEnd(decimals, '0').slice(0, decimals)}` : ''}`;
}

export function toCsv(items) {
  const escape = value => {
    let text = String(value ?? '');
    // 给可能被电子表格解释为公式的文本加单引号，前导空白和控制字符也要检查。
    if (/^[\s\u0000-\u001f]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return '\uFEFF' + [['入账日期', '交易日期', '交易描述', '收支方向', '币种', '金额', '子账户', '结单日期', '交易说明', '来源文件', '来源页码', '参考编号', '商户显示名', '消费分类'], ...items.map(t => [t.day, t.transactionDay || t.day, t.description, t.direction === 'debit' ? '支出' : '入账', t.currency, t.amount, t.account || '', t.statementDate || '', t.notes?.join(' / ') || '', t.sources?.map(s => s.fileName).join(' / ') || '虚构示例', t.sources?.map(s => s.page).join(' / ') || '', t.reference, t.merchant || t.description, t.spendingCategory || ''])].map(row => row.map(escape).join(',')).join('\r\n');
}
