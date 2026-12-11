const rules = [
  [/\bmcdonald'?s\b/i, '麦当劳', '餐饮'],
  [/\bluckin\s*coffee\b/i, '瑞幸咖啡', '餐饮'],
  [/\bstarbucks\b/i, '星巴克', '餐饮'],
  [/\bkfc\b/i, '肯德基', '餐饮'],
  [/\bblue bottle coffee\b/i, '蓝瓶咖啡', '餐饮'],
  [/鼎泰丰/, '鼎泰丰', '餐饮'],
  [/\beleme\b/i, '饿了么', '外卖配送'],
  [/\bmeituan\b/i, '美团', '生活服务'],
  [/\b(?:shenzhenshi\s*shenzhentong|(?:sz\s+)?shenzhe(?:n)?tong)\b/i, '深圳通', '交通出行'],
  [/\bshenzhen metro\b/i, '深圳地铁', '交通出行'],
  [/\bmtr\b/i, '港铁', '交通出行'],
  [/\bstar ferry\b/i, '天星小轮', '交通出行'],
  [/\btaobao\b/i, '淘宝商户', '网购'],
  [/\bpinduoduo\b/i, '拼多多', '网购'],
  [/\bjd (?:platform|merchant)\b/i, '京东商户', '网购'],
  [/\bamazon(?:\.com)?\b/i, '亚马逊', '网购'],
  [/\blawson\b/i, '罗森便利店', '超市便利'],
  [/^SZ GUANGMING 5968 STORE$/i, '驿站便利店', '超市便利'],
  [/\bcitysuper\b/i, 'City’super 超市', '超市便利'],
  [/\buniqlo\b/i, '优衣库', '零售购物'],
  [/\bmuji\b/i, '无印良品', '零售购物'],
  [/\bmannings\b/i, '万宁', '零售购物'],
  [/诚品生活/, '诚品生活', '零售购物'],
  [/\bhuaweiyunjisuan[a-z]*\b|\bhuawei cloud\b/i, '华为云计算', '数字服务'],
  [/\bapple\.com\/bill\b/i, '苹果数字服务', '数字服务'],
  [/\bspotify premium\b/i, 'Spotify 音乐会员', '数字服务'],
  [/^tencent$/i, '腾讯', '待分类'],
  [/^(?:tenpay(?: technology company)?|[财財]付通)$/i, '财付通', '微信'],
  [/^alipay$/i, '支付宝', '待分类'],
  [/^unionpay(?: merchant)?$/i, '银联商户', '待分类'],
];

function merchantInfo(description) {
  const name = description.replace(/\s+(?:CHN CN|HKG HK)$/i, '').trim();
  const match = rules.find(([pattern]) => pattern.test(name));
  if (match) return { merchant: match[1], group: match[2] };

  // 对没有可靠中文品牌名的描述，只翻译门店、地区或业态。
  const store = name.match(/^SZ GUANGMING (\d+) STORE$/i);
  if (store) return { merchant: `深圳光明 ${store[1]} 号门店`, group: '待分类' };
  const snacks = name.match(/^(SZ )?([A-Z ]+) SNACKS$/i);
  if (snacks) return { merchant: `${snacks[1] ? '深圳 ' : ''}${snacks[2]} 零食店`, group: '食品零食' };
  const chain = name.match(/^(.+?) CHAIN CO\.?[,]?\s*LTD\.?$/i);
  if (chain) return { merchant: `${chain[1]} 连锁公司`, group: '待分类' };

  const translated = name.replace(/\balipay\b/ig, '支付宝').replace(/\btenpay\b/ig, '财付通')
    .replace(/\bunionpay qr\b/ig, '银联二维码').replace(/\bapple pay\b/ig, '苹果支付');
  return { merchant: translated || description, group: '待分类' };
}

export function describeTransaction(transaction) {
  const { merchant, group } = merchantInfo(transaction.description);
  return {
    ...transaction,
    merchant,
    spendingCategory: transaction.direction === 'debit' && transaction.category === 'spend' ? group : null,
  };
}
