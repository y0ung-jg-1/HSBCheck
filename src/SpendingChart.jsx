import React, { useMemo, useState } from 'react';
import { formatAmount, spendingDistribution } from './transactions';

export default function SpendingChart({ records, currency }) {
  const [byMerchant, setByMerchant] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const rows = useMemo(() => spendingDistribution(records, currency, byMerchant), [records, currency, byMerchant]);
  const visible = expanded ? rows : rows.slice(0, 6);

  function changeView(merchant) {
    setByMerchant(merchant);
    setExpanded(false);
  }

  return <section className="spending-chart" aria-labelledby="spending-title">
    <div className="chart-heading">
      <h3 id="spending-title">消费分布 <span>{currency}</span></h3>
      <div className="chart-switch" role="group" aria-label="消费分布维度">
        <button aria-pressed={!byMerchant} onClick={() => changeView(false)}>按分类</button>
        <button aria-pressed={byMerchant} onClick={() => changeView(true)}>按商户</button>
      </div>
    </div>
    {rows.length ? <ol className="chart-rows">
      {visible.map(row => <li key={row.label}>
        <span className="chart-label">{row.label}</span>
        <span className="chart-track" aria-hidden="true"><i style={{ width: `${row.percent}%` }}/></span>
        <strong>{formatAmount(row.amount, currency)}</strong>
        <span className="chart-share">{row.percent.toFixed(1)}%</span>
      </li>)}
    </ol> : <p className="chart-empty">当前没有 {currency} 消费</p>}
    {rows.length > 6 && <button className="text-button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      {expanded ? '收起' : `查看全部 ${rows.length} 项`}
    </button>}
  </section>;
}
