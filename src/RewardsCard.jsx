import React, { useEffect, useId, useState } from 'react';
import { CircleHelp, RefreshCw, LoaderCircle, ExternalLink, Gift, AlertCircle } from 'lucide-react';
import { DINING_START, DINING_END, DINING_THRESHOLD, groupRewardHolders, holderRewards, groupRewardCards, hongKongToday, rewardMoney } from './rewards';
import { formatAmount } from './transactions';
import { fetchHkdCnyRate, RATE_SOURCE } from './exchange-rate';

const amount = units => formatAmount(rewardMoney(units), 'CNY');

function Allowance({ title, pool, scope = '年度消费额度', currency = 'CNY' }) {
  return <div className="reward-allowance">
    <div className="allowance-label"><span>{scope}</span><strong>{pool.progress.toFixed(1)}%</strong></div>
    <div className="reward-progress" role="progressbar" aria-label={`${title}${scope}`} aria-valuemin={0} aria-valuemax={Number(pool.cap) / 100000} aria-valuenow={Number(pool.used) / 100000} aria-valuetext={`已占用 ${amount(pool.used)} ${currency}，本期额度 ${amount(pool.cap)} ${currency}`}><span style={{ width: `${pool.progress}%` }}/></div>
    <div className="allowance-amount"><span>{currency} {amount(pool.used)}</span><span>/ {amount(pool.cap)}</span></div>
    {pool.overCap > 0n && <p>超出额度 {currency} {amount(pool.overCap)}</p>}
  </div>;
}

export default function RewardsCard({ records, cards = [], overrides, hasData, settings = {}, onSettingsChange }) {
  const [exchange, setExchange] = useState({ value: null, loading: true, error: '' });
  const [reload, setReload] = useState(0);
  const today = hongKongToday();
  useEffect(() => {
    const controller = new AbortController(); let active = true; let timedOut = false;
    setExchange(current => ({ ...current, loading: true, error: '' }));
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 12000);
    fetchHkdCnyRate({ signal: controller.signal }).then(value => {
      if (active) setExchange({ value, loading: false, error: '' });
    }).catch(() => {
      if (active) setExchange(current => ({ ...current, loading: false, error: timedOut ? '汇率请求超时' : '汇率暂不可用' }));
    }).finally(() => clearTimeout(timer));
    // 卸载或刷新时取消旧请求，避免过期响应覆盖新汇率。
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [reload]);
  const { assignments = {}, registrations = {} } = settings;
  const groups = groupRewardCards(records, cards);
  const holders = groupRewardHolders(groups, assignments);
  return <>
    {groups.length > 1 && <details className="reward-rules holder-settings"><summary>持卡人归属</summary>
      <p>同一证件名下的卡请选同一持卡人。</p>
      {groups.map(card => <label key={card.id}>{cardLabel(card)} <select value={assignments[card.id] || card.id} onChange={event => onSettingsChange({ assignments: { ...assignments, [card.id]: event.target.value } })}>
        {groups.map(other => <option key={other.id} value={other.id}>{cardLabel(other)}持卡人</option>)}
        {assignments[card.id] && !groups.some(other => other.id === assignments[card.id]) && <option value={assignments[card.id]}>先前指定的持卡人</option>}
      </select></label>)}
    </details>}
    {holders.map((holder, index) => <CardRewards key={holder.id} cards={holder.cards} overrides={overrides} hasData={hasData} today={today} exchange={exchange}
      registration={registrations[holder.id] || ''} setRegistration={date => onSettingsChange({ registrations: { ...registrations, [holder.id]: date } })}
      refresh={() => setReload(current => current + 1)} showRate={index === 0}/>)}
  </>;
}

function cardLabel(card) {
  return (card.type === 'supplementary' ? '副卡' : '主卡') + (card.last4 ? ' ···· ' + card.last4 : '');
}

function CardRewards({ cards, overrides, hasData, today, exchange, refresh, showRate, registration, setRegistration }) {
  const headingId = useId();
  const { shared: rewards, perCard, totalCny } = holderRewards(cards, { today, hkdCnyRate: exchange.value?.rate, overrides, diningRegistration: registration });
  const registered = registration >= DINING_START && registration <= today && registration <= DINING_END;
  const month = rewards.dining.months.get(today.slice(0, 7));
  const display = units => !hasData || units === null ? '—' : amount(units);
  const stale = exchange.value && new Date(`${today}T00:00:00Z`) - new Date(`${exchange.value.date}T00:00:00Z`) > 7 * 86400000;
  return <section className="rewards-card" aria-labelledby={headingId} data-card-type={cards[0].type}>
    <div className="rewards-heading"><div><h2 id={headingId}><Gift size={18}/>{cards.length === 1 ? cardLabel(cards[0]) : '持卡人'}年度返现估算</h2></div><div className="rewards-total"><span>合计</span><strong><small>CNY</small>{display(totalCny)}</strong></div></div>
    <div className="reward-columns">
      {perCard.map((result, index) => <React.Fragment key={cards[index].id}>
      <div className="reward-cell base-reward"><div className="reward-name"><h3>{cards.length > 1 && cardLabel(cards[index]) + ' · '}基础返现</h3><span>0.4%</span></div><div className="reward-value"><small>CNY</small><strong data-testid="base-cashback">{display(result.base.totalCny)}</strong></div><div className="base-breakdown"><div><span>人民币消费</span><strong>CNY {display(result.base.cny)}</strong></div><div><span>港币消费折合</span><strong>CNY {display(result.base.hkdConvertedCny)}</strong></div></div></div>
      <div className="reward-cell"><div className="reward-name"><h3>{cards.length > 1 && cardLabel(cards[index]) + ' · '}赏世界 5x</h3><span>+2%</span></div><div className="reward-value"><small>CNY</small><strong data-testid="world-cashback">{display(result.world.cashback)}</strong></div>{result.world.conversionPending ? <p className="reward-description">汇率不可用，赏世界金额及额度待折算。</p> : <Allowance title="赏世界5x" pool={result.world}/>}{result.world.clawback > 0n && <p className="refund-clawback">已扣回退款返现 CNY {amount(result.world.clawback)}</p>}</div>
      </React.Fragment>)}
      <div className="reward-cell"><div className="reward-name"><h3>PULSE 内地奖赏</h3><span>+2%</span></div><div className="reward-value"><small>CNY</small><strong data-testid="pulse-cashback">{display(rewards.pulse.cashback)}</strong></div>{rewards.pulse.conversionPending ? <p className="reward-description">额度待汇率折算</p> : <Allowance currency="HKD" title="PULSE专属内地奖赏" pool={rewards.pulse} scope={`${rewards.pulse.label}消费额度`}/>}{rewards.pulse.clawback > 0n && <p className="refund-clawback">已扣回退款返现 HKD {amount(rewards.pulse.clawback)}</p>}</div>
      {today >= DINING_START && today <= DINING_END && <div className="reward-cell dining-reward">
        <div className="reward-name"><h3>内地餐饮奖赏</h3><span>+3%</span></div>
        <div className="reward-value"><small>RC</small><strong>{registered ? display(rewards.dining.cashback) : '—'}</strong></div>
        {hasData && <label>Reward+ 登记日期<input type="date" min={DINING_START} max={today} value={registration} onChange={event => setRegistration(event.target.value)} aria-invalid={Boolean(registration && !registered)}/></label>}
        {registration && !registered && <p className="reward-review">请输入 2026 年 7 月 1 日至今天的登记日期。</p>}
        {registered && <div className="allowance-amount"><span>本月合资格净消费</span><strong>HKD {amount(month?.net || 0n)} / {amount(DINING_THRESHOLD)}</strong></div>}
      </div>}
    </div>
    {showRate && <div className="reward-rate-row"><div>{exchange.loading ? <><LoaderCircle size={13} className="spin"/><span>正在获取港币汇率</span></> : exchange.value ? <><span>1 HKD = <strong>{exchange.value.rate}</strong> CNY</span><span className="rate-date">{exchange.value.date} 参考汇率{exchange.error ? '（沿用上次汇率）' : stale ? '（较旧）' : ''}</span><a href={RATE_SOURCE} target="_blank" rel="noreferrer">Frankfurter<ExternalLink size={10}/></a></> : <><AlertCircle size={13}/><span>{exchange.error}，港币待折算</span></>}</div><button onClick={refresh} disabled={exchange.loading} aria-label="刷新汇率"><RefreshCw size={13}/><span>刷新汇率</span></button></div>}
    {(rewards.pending > 0 || rewards.uncertainRefunds > 0) && <p className="reward-review"><AlertCircle size={13}/><span>{rewards.pending > 0 ? `${rewards.pending} 笔交易待入账。` : ''}{rewards.uncertainRefunds > 0 ? `${rewards.uncertainRefunds} 笔退款需核对原支付方式。` : ''}</span></p>}
    {rewards.unknownChannels > 0 && <p className="rewards-scope">{rewards.unknownChannels} 笔支付方式待确认，可在交易详情修正。</p>}
    {rewards.world.pending > 0 && <p className="reward-review">{rewards.world.pending} 笔赏世界交易待确认地区或币种。</p>}
    {rewards.otherCurrency > 0 && <p className="rewards-scope">另有 {rewards.otherCurrency} 笔其他币种交易未纳入本规则。</p>}
    {showRate && <details className="reward-rules"><summary><CircleHelp size={13}/>返现规则</summary><div><p>基础返现和赏世界按卡分别估算。赏世界默认已分配满 5 倍，每卡每年按 CNY 100,000 估算额度。香港商户或原交易港币不计，地区或原币种未知时默认计入，可在交易详情修正。退款按入账顺序扣回赏世界奖赏并释放已用额度。</p>
      <p>PULSE 专属按交易日归入半年，每位持卡人首 HKD 80,000 内的合资格内地或澳门人民币、澳门元消费可获额外 2%。缺交易日时使用入账日。人民币按页面参考汇率估算港币额度，澳门元使用结单已折算的港币金额。指定手机支付或主卡银联 QR 可计入，退款扣回奖赏，保留已用额度。</p>
      <p>2026 年 7–12 月内地餐饮活动须在 Reward+ 登记。请填实际登记日期，若当天有登记前的交易，可在交易详情排除。当月内地合资格净消费满 HKD 1,200（人民币子账户按 1:1），当月已确认餐饮可获 3%，向上取整至整 RC，每月最多 80 RC。总额按每 RC 面值 1 元人民币估算。美团及餐厅名称只供核对，请按实际收单商户在详情确认；跨月退款可指定原消费日期。</p>
      <p>同一证件名下的卡在「持卡人归属」中合并，PULSE 和餐饮共享额度。登记与交易修正只在本次页面生效。仅持附属卡且未持任何个人基本卡的人士不符合餐饮活动资格。估算仅覆盖已导入交易。</p></div></details>}
  </section>;
}
