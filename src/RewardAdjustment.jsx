import React from 'react';
import { DINING_START, DINING_END, diningClassification, isPendingTransaction, paymentChannel, rewardExclusionReason, rewardPendingReason, worldEligibility } from './rewards';

export default function RewardAdjustment({ transaction, value = {}, onChange }) {
  const excluded = rewardExclusionReason(transaction);
  const channel = paymentChannel(transaction, value.channel, value);
  const day = transaction.transactionDay || transaction.day;
  const showDining = channel.key !== 'exclude' && channel.world.region === 'mainland' && channel.world.originalCurrency === 'CNY'
    && day >= DINING_START && (day <= DINING_END || transaction.direction === 'credit');
  const automatic = worldEligibility(transaction);
  return <section className="reward-adjustment" aria-labelledby="reward-adjustment-title"><h3 id="reward-adjustment-title">返现识别</h3>{excluded ? <p>{excluded}。</p> : isPendingTransaction(transaction) ? <p>{rewardPendingReason(transaction)}。</p> : <>
    <p>{channel.label}{channel.key !== 'exclude' && ` · 常规返现封顶前 ${channel.nominalRate}`}</p>
    <label htmlFor="reward-channel">支付方式</label><select id="reward-channel" value={value.channel || 'auto'} onChange={event => onChange({ ...value, channel: event.target.value })}><option value="auto">自动识别</option><option value="standard">普通 Tenpay / Alipay / UnionPay</option><option value="applePay">Apple Pay</option><option value="googlePay">Google Pay</option><option value="samsungPay">Samsung Pay</option><option value="unionpayQr">UnionPay QR（仅主卡计 PULSE）</option><option value="exclude">不计返现</option></select>

    <label htmlFor="reward-region">商户国家／地区</label><select id="reward-region" value={value.merchantRegion || ''} onChange={event => onChange({ ...value, merchantRegion: event.target.value })}><option value="">自动识别{automatic.region ? `（${{ hongKong: '香港', mainland: '中国内地', macau: '澳门', overseas: '海外' }[automatic.region]}）` : '（未识别，默认计赏世界）'}</option><option value="hongKong">香港</option><option value="mainland">中国内地</option><option value="macau">澳门</option><option value="overseas">其他海外地区</option></select>
    <label htmlFor="reward-original-currency">原交易币种</label><select id="reward-original-currency" value={value.originalCurrency || ''} onChange={event => onChange({ ...value, originalCurrency: event.target.value })}><option value="">自动识别（{automatic.originalCurrency || '未识别，默认按外币估算'}）</option><option value="CNY">人民币 CNY</option><option value="MOP">澳门元 MOP</option><option value="FOREIGN">外币（非港币）</option><option value="HKD">港币 HKD</option></select>
    {showDining && <>
      <label htmlFor="dining-class">内地餐饮活动</label>
      <select id="dining-class" value={value.dining || 'auto'} onChange={event => onChange({ ...value, dining: event.target.value })}>
        <option value="auto">自动（{diningClassification(transaction, channel) === 'exclude' ? '不计入活动' : '仅计入月门槛'}）</option>
        <option value="restaurant">已确认合资格餐饮</option><option value="ordinary">普通合资格消费（仅计门槛）</option><option value="exclude">不计入此活动</option>
      </select>
      {transaction.direction === 'credit' && <label>餐饮活动原消费日期<input type="date" max={day} value={value.diningOriginalDay || ''} onChange={event => onChange({ ...value, diningOriginalDay: event.target.value })}/></label>}
    </>}
    {transaction.direction === 'credit' && channel.key !== 'exclude' && <label className="refund-option"><input type="checkbox" checked={!!value.refundBaseOnly} onChange={event => onChange({ ...value, refundBaseOnly: event.target.checked })}/><span>赏世界及 PULSE 不扣回（原消费已超额）</span></label>}
    <details className="reward-rules"><summary>识别依据</summary><p>{channel.reason}。{channel.world.reason}。</p></details>
  </>}</section>;
}
