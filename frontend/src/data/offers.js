/**
 * Mock 商品报价数据
 * ------------------------------------------------------------------
 * 结构严格对齐参考文档 §4.3 /api/v1/offers 的响应形态：
 *   - 商品(product) / 方案(plan) / 报价(payment_options) 三层分离
 *   - 金额一律用整数分（price_minor: 19900 = ¥199.00）
 *   - specs 为二维数组，前端零逻辑直接渲染表格
 *   - offer_version 报价版本号，下单时校验，防「看到旧价下单」
 *   - orderable + unavailable_reason 优雅降级
 *   - delivery_mode 四种：stock / voucher / activation / manual
 *
 * 商品内容选用「自有软件授权 / 自制数字内容 / 人工服务」等合规品类，
 * 不照搬参考站转售第三方订阅的业务（见分析文档 §11 合规与风险）。
 * 后端选型完成后，只需把 src/api/client.js 换成真实请求即可。
 */

export const categories = [
  { id: 'license', name: '软件授权', desc: '自有软件的授权与订阅' },
  { id: 'content', name: '数字内容', desc: '可直接下载使用的数字资料' },
  { id: 'service', name: '人工服务', desc: '需要人工处理的定制服务' },
  { id: 'partner', name: '合作伙伴', desc: '渠道与合作计划' },
]

export const items = [
  {
    id: 'off_nova-pro-1y',
    product: { id: 'nova-pro', name: 'Nova 图像工具 Pro', sku: 'LIC-NOVA-PRO-1Y', slug: 'nova-pro' },
    plan: {
      id: 'pln_nova-pro-1y',
      name: 'Nova 图像工具 Pro · 年卡',
      slug: 'nova-pro-1y',
      region: '全球',
      duration_value: 1,
      duration_unit: 'year',
    },
    category: { id: 'license', name: '软件授权', desc: '自有软件的授权与订阅' },

    kind: 'license',
    flow: 'standard',
    delivery_method: 'redeem_code',
    delivery_mode: 'stock',

    list_price_minor: 29900,
    price_minor: 19900,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: true,
    unavailable_reason: null,
    offer_version: 3,

    sold_count: 1286,
    badge: '最常买',
    featured: true,
    term: '1 年',
    spec_text: '一年授权 · 1 台设备 · 卡密自动发放',
    specs: [
      ['授权方式', '付款后自动发放一张激活码，在客户端内兑换'],
      ['授权时长', '自激活起 12 个月'],
      ['设备数', '1 台设备，可在设置中免费转移 2 次'],
      ['功能范围', '批量处理、无损导出、API 调用、去水印'],
      ['更新', '授权期内所有小版本免费更新'],
    ],
    includes: ['全功能解锁', '批量处理不限量', 'API 调用额度 10 万次/月', '工单优先响应'],
    buyer_requirements: '本商品为自有软件授权，付款后自动发放激活码。请在客户端「设置 → 兑换激活码」中自助开通。',
    buyer_requirements_en: 'Self-owned software license. An activation code is delivered automatically after payment.',
    after_sales_days: 30,
    after_sales_terms: '激活后 30 天内，如因软件自身问题无法使用，可申请全额退款。已兑换且使用超过 7 天的激活码不支持无理由退款。',
    after_sales_terms_en: 'Full refund within 30 days if the software fails to work due to our own issues.',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00，下单前随时可问' }],

    payment_options: [
      { method: 'alipay', price_minor: 19900, list_price_minor: 29900, offer_version: 3, orderable: true },
      { method: 'wechat', price_minor: 19900, list_price_minor: 29900, offer_version: 3, orderable: true },
      { method: 'usdt_trc20', price_minor: 2780, list_price_minor: 4180, usdt_minor: 2780, offer_version: 3, orderable: true, activation_region: 'PH' },
      { method: 'usdt_bep20', price_minor: 2780, list_price_minor: 4180, usdt_minor: 2780, offer_version: 3, orderable: true, activation_region: 'PH' },
    ],
  },
  {
    id: 'off_nova-pro-1m',
    product: { id: 'nova-pro', name: 'Nova 图像工具 Pro', sku: 'LIC-NOVA-PRO-1M', slug: 'nova-pro' },
    plan: {
      id: 'pln_nova-pro-1m',
      name: 'Nova 图像工具 Pro · 月卡',
      slug: 'nova-pro-1m',
      region: '全球',
      duration_value: 1,
      duration_unit: 'month',
    },
    category: { id: 'license', name: '软件授权', desc: '自有软件的授权与订阅' },

    kind: 'license',
    flow: 'standard',
    delivery_method: 'redeem_code',
    delivery_mode: 'stock',

    list_price_minor: 3900,
    price_minor: 2900,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: true,
    unavailable_reason: null,
    offer_version: 2,

    sold_count: 3421,
    badge: '入门首选',
    featured: true,
    term: '1 个月',
    spec_text: '一个月授权 · 自动发卡',
    specs: [
      ['授权方式', '付款后自动发放激活码，在客户端内兑换'],
      ['授权时长', '自激活起 30 天'],
      ['设备数', '1 台设备'],
      ['功能范围', '批量处理、无损导出、去水印'],
      ['更新', '授权期内所有小版本免费更新'],
    ],
    includes: ['全功能解锁', '批量处理不限量', '工单响应'],
    buyer_requirements: '本商品为自有软件授权，付款后自动发放激活码，请自助兑换。',
    after_sales_days: 7,
    after_sales_terms: '激活后 7 天内，因软件自身问题无法使用可申请退款。',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00' }],

    payment_options: [
      { method: 'alipay', price_minor: 2900, list_price_minor: 3900, offer_version: 2, orderable: true },
      { method: 'wechat', price_minor: 2900, list_price_minor: 3900, offer_version: 2, orderable: true },
      { method: 'usdt_trc20', price_minor: 410, list_price_minor: 550, usdt_minor: 410, offer_version: 2, orderable: true },
    ],
  },
  {
    id: 'off_prompt-bundle',
    product: { id: 'prompt-bundle', name: 'AI 绘画提示词精选合集', sku: 'DIG-PROMPT-2026', slug: 'prompt-bundle' },
    plan: {
      id: 'pln_prompt-bundle',
      name: 'AI 绘画提示词精选合集 · 永久版',
      slug: 'prompt-bundle',
      region: '全球',
      duration_value: 0,
      duration_unit: 'lifetime',
    },
    category: { id: 'content', name: '数字内容', desc: '可直接下载使用的数字资料' },

    kind: 'content',
    flow: 'standard',
    delivery_method: 'download_link',
    delivery_mode: 'voucher',

    list_price_minor: 5900,
    price_minor: 3900,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: true,
    unavailable_reason: null,
    offer_version: 1,

    sold_count: 876,
    badge: '',
    featured: false,
    term: '永久',
    spec_text: '永久下载 · 链接 7 天内有效',
    specs: [
      ['交付方式', '付款后自动生成下载链接，订单页可随时重新生成'],
      ['内容格式', 'PDF + Markdown + JSON，共 1200+ 条提示词'],
      ['链接有效期', '每次生成的下载链接 7 天有效，可无限次重新生成'],
      ['授权范围', '个人与商业项目均可使用，禁止二次分发原文件'],
    ],
    includes: ['1200+ 精选提示词', '分类索引与搜索表', '持续更新 12 个月'],
    buyer_requirements: '本商品为数字内容，付款后生成下载链接。因内容可复制，一经下载不支持无理由退款。',
    after_sales_days: 7,
    after_sales_terms: '文件损坏或下载异常可联系客服重新生成链接，7 天内有效。',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00' }],

    payment_options: [
      { method: 'alipay', price_minor: 3900, list_price_minor: 5900, offer_version: 1, orderable: true },
      { method: 'wechat', price_minor: 3900, list_price_minor: 5900, offer_version: 1, orderable: true },
    ],
  },
  {
    id: 'off_cloud-member-1y',
    product: { id: 'cloud-member', name: 'Nova 云端会员', sku: 'SRV-CLOUD-1Y', slug: 'cloud-member' },
    plan: {
      id: 'pln_cloud-member-1y',
      name: 'Nova 云端会员 · 年卡',
      slug: 'cloud-member-1y',
      region: '全球',
      duration_value: 1,
      duration_unit: 'year',
    },
    category: { id: 'license', name: '软件授权', desc: '自有软件的授权与订阅' },

    kind: 'subscription',
    flow: 'activation',
    delivery_method: 'own_account',
    delivery_mode: 'voucher',

    list_price_minor: 19900,
    price_minor: 12900,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: true,
    unavailable_reason: null,
    offer_version: 2,

    sold_count: 542,
    badge: '',
    featured: true,
    term: '1 年',
    spec_text: '账号直充 · 只需提供注册邮箱',
    specs: [
      ['开通方式', '付款后填写你的 Nova 账号注册邮箱，系统自助开通'],
      ['需要的信息', '仅需注册邮箱，不需要密码或任何登录凭证'],
      ['账号', '不变，历史文件与设置保留'],
      ['共享', '不与他人共用'],
      ['有效期', '自开通起 12 个月'],
    ],
    includes: ['云端同步空间 100GB', '在线协作', '历史版本保留', 'API 调用额度 30 万次/月'],
    buyer_requirements: '付款后需填写你的 Nova 账号注册邮箱（不需要密码）。系统校验账号存在后自动开通。',
    after_sales_days: 30,
    after_sales_terms: '开通后 30 天内可申请退款。账号检测通过不等于开通完成，开通结果以订单页状态为准。',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00' }],

    payment_options: [
      { method: 'alipay', price_minor: 12900, list_price_minor: 19900, offer_version: 2, orderable: true },
      { method: 'wechat', price_minor: 12900, list_price_minor: 19900, offer_version: 2, orderable: true },
      { method: 'usdt_trc20', price_minor: 1800, list_price_minor: 2780, usdt_minor: 1800, offer_version: 2, orderable: true },
    ],
  },
  {
    id: 'off_custom-service',
    product: { id: 'custom-service', name: '定制化配置服务', sku: 'SRV-CUSTOM-1', slug: 'custom-service' },
    plan: {
      id: 'pln_custom-service',
      name: '定制化配置服务 · 单次',
      slug: 'custom-service',
      region: '全球',
      duration_value: 1,
      duration_unit: 'time',
    },
    category: { id: 'service', name: '人工服务', desc: '需要人工处理的定制服务' },

    kind: 'service',
    flow: 'standard',
    delivery_method: 'manual',
    delivery_mode: 'manual',

    list_price_minor: 39900,
    price_minor: 29900,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: true,
    unavailable_reason: null,
    offer_version: 1,

    sold_count: 96,
    badge: '人工确认 · 通常 30 分钟内',
    featured: false,
    term: '单次',
    spec_text: '人工处理 · 通常 30 分钟内响应',
    specs: [
      ['服务方式', '付款后创建工单，客服在 30 分钟内联系你确认需求'],
      ['服务内容', '工作流配置、批量任务脚本、API 对接调试'],
      ['响应时效', '工作日 30 分钟内；非工作日次日 10:00 前'],
      ['交付物', '按需求提供配置文件 / 脚本 / 文档'],
    ],
    includes: ['一对一需求沟通', '交付配置文件与说明文档', '7 天内免费调整 2 次'],
    buyer_requirements: '本商品需人工处理。付款后请在订单页补充联系方式与需求描述，客服会主动联系。',
    after_sales_days: 7,
    after_sales_terms: '服务交付后 7 天内，可免费调整 2 次；超出按新工单计费。',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00，可先在下单前咨询' }],

    payment_options: [
      { method: 'alipay', price_minor: 29900, list_price_minor: 39900, offer_version: 1, orderable: true },
      { method: 'wechat', price_minor: 29900, list_price_minor: 39900, offer_version: 1, orderable: true },
    ],
  },
  {
    id: 'off_partner',
    product: { id: 'partner', name: '合作伙伴计划', sku: 'AFF-PARTNER-1', slug: 'partner' },
    plan: {
      id: 'pln_partner',
      name: '合作伙伴计划 · 加入',
      slug: 'partner',
      region: '全球',
      duration_value: 0,
      duration_unit: 'lifetime',
    },
    category: { id: 'partner', name: '合作伙伴', desc: '渠道与合作计划' },

    kind: 'service',
    flow: 'standard',
    delivery_method: 'manual',
    delivery_mode: 'manual',

    list_price_minor: 100,
    price_minor: 100,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: true,
    unavailable_reason: null,
    offer_version: 1,

    sold_count: 214,
    badge: '',
    featured: false,
    term: '永久',
    spec_text: '一次性开通 · 永久有效',
    specs: [
      ['加入方式', '支付一次性开通费用，人工审核后开通推广后台'],
      ['佣金', '直推订单 20%，二级 5%'],
      ['结算', '订单完成且过售后期后结算，可提现到支付宝'],
    ],
    includes: ['专属推广链接', '推广数据看板', '佣金结算'],
    buyer_requirements: '需人工审核，付款后请填写真实联系方式。',
    after_sales_days: 0,
    after_sales_terms: '开通费用一经支付不支持退款，请确认需求后再下单。',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00' }],

    payment_options: [
      { method: 'alipay', price_minor: 100, list_price_minor: 100, offer_version: 1, orderable: true },
      { method: 'wechat', price_minor: 100, list_price_minor: 100, offer_version: 1, orderable: true },
      { method: 'usdt_trc20', price_minor: 15, list_price_minor: 15, usdt_minor: 15, offer_version: 1, orderable: true },
    ],
  },
  {
    id: 'off_prompt-advanced',
    product: { id: 'prompt-advanced', name: '高级提示词进阶包', sku: 'DIG-PROMPT-ADV', slug: 'prompt-advanced' },
    plan: {
      id: 'pln_prompt-advanced',
      name: '高级提示词进阶包 · 永久版',
      slug: 'prompt-advanced',
      region: '全球',
      duration_value: 0,
      duration_unit: 'lifetime',
    },
    category: { id: 'content', name: '数字内容', desc: '可直接下载使用的数字资料' },

    kind: 'content',
    flow: 'standard',
    delivery_method: 'download_link',
    delivery_mode: 'voucher',

    list_price_minor: 9900,
    price_minor: 6900,
    currency: 'CNY',
    pay_currency: 'CNY',
    price_tier: 'standard',
    max_quantity: 1,
    orderable: false,
    unavailable_reason: '内容整理中，预计 3 天后重新上架',
    offer_version: 1,

    sold_count: 132,
    badge: '',
    featured: false,
    term: '永久',
    spec_text: '暂时售罄',
    specs: [
      ['交付方式', '付款后自动生成下载链接'],
      ['内容格式', 'PDF + 视频教程'],
    ],
    includes: ['进阶技巧视频', '案例源文件'],
    buyer_requirements: '内容整理中，暂不可下单。',
    after_sales_days: 7,
    after_sales_terms: '文件损坏可联系客服重新生成链接。',
    service_notes: [{ title: '联系客服', body: '工作日 9:00–21:00' }],

    payment_options: [
      { method: 'alipay', price_minor: 6900, list_price_minor: 9900, offer_version: 1, orderable: false },
    ],
  },
]

export const nextCursor = null
export const requestId = 'req_29bd7b1067dc7e6f2c67'

/** 常见 FAQ（首页 SEO 主体，对齐参考文档 §6.1 的 8 组长文本策略） */
export const faqs = [
  {
    q: 'Nova 图像工具 Pro 的价格怎么确认？',
    a: '首页与商品页展示的价格就是当前报价，金额以「分」为单位存储，展示时换算成元。每个商品的报价带一个版本号（offer_version），你看到价格后下单，后端会校验版本是否一致；如果期间我们改了价，会提示你刷新后再下单，不会出现「看到 ¥199、下单变 ¥299」的情况。',
  },
  {
    q: '会给我一个新账号吗？和共享账号有什么不同？',
    a: '软件授权类商品发放的是激活码，你在自己的设备上兑换，不涉及账号交接。云端会员是开通到你自己的注册邮箱，只需要邮箱地址，不需要提供密码或任何登录凭证。我们不出售共享账号，所有商品均为一人一码或一人一账号。',
  },
  {
    q: '需要注册或登录吗？',
    a: '不需要。选好商品直接下单，填一个联系邮箱就行：订单链接会发到这个邮箱，换设备、找回订单和售后都靠它。替别人买也填你自己的邮箱。',
  },
  {
    q: '如何完成支付宝或微信支付？',
    a: '在结账页选择支付宝或微信支付，按订单页提示扫码付款即可。扫码地址或二维码只用于识别订单，不能证明已付款；付款成功后回到订单页查看状态，实际到账以渠道异步回调为准。',
  },
  {
    q: '激活码 / 下载链接什么时候能拿到？',
    a: '卡密库存类商品在支付成功后自动从卡密池取一条并展示在订单页；数字内容类商品支付成功后自动生成下载链接，链接 7 天有效且可无限次重新生成。人工服务类商品会在 30 分钟内由客服跟进。',
  },
  {
    q: '订单链接怎样保管？',
    a: '订单链接包含访问凭据，拿到链接的人都能查看和操作这张订单，请不要转发给别人。同一个浏览器里，首页顶部也会列出你未完成的订单，方便找回。',
  },
  {
    q: '支付或开通失败怎么办？',
    a: '付款成功不代表交付已完成，这是两个独立状态：订单状态表示钱有没有收到，交付状态表示货有没有送到。订单页会分别显示。若支付成功但交付失败，系统会自动重试；仍失败请凭订单号联系客服，我们会人工处理或安排退款。',
  },
  {
    q: '页面关了、换了设备，怎么找回订单？',
    a: '订单链接已经发到你下单时填的邮箱，用邮箱里的链接打开即可。同一浏览器首页顶部也会列出未完成的订单。找不到请凭下单邮箱联系客服。',
  },
  {
    q: '怎样申请退款或处理售后？',
    a: '在订单页点击「申请售后」并说明原因，或凭订单号联系客服。各商品的售后天数在详情页「售后条款」中写明：软件授权类通常 7–30 天，数字内容类因可复制，下载后不支持无理由退款。',
  },
  {
    q: '优惠码 / 代理价是怎么回事？',
    a: '部分商品区分标准价与代理价（price_tier），合作伙伴计划开通后可在下单时看到代理价。优惠码在结账页输入，金额计算以整数分为单位，不会出现四舍五入误差。',
  },
]
