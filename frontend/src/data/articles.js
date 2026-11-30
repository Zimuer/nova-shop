/**
 * 帮助中心文章（mock）
 * 对齐参考文档 §3.2：内容是数据驱动的，33 篇长尾 SEO 文档。
 * 正文用结构化 block 描述，前端零依赖渲染（无需引入 Markdown 库）。
 * block.type: p | h2 | list | steps | note | table
 */

export const articleCategories = [
  { id: 'all', name: '全部文档' },
  { id: 'start', name: '入门指南' },
  { id: 'pay', name: '支付与退款' },
  { id: 'delivery', name: '交付与开通' },
  { id: 'account', name: '账号与安全' },
  { id: 'terms', name: '条款与隐私' },
]

const updatedAt = '2026-11-14'

export const articles = [
  {
    slug: 'how',
    category: 'start',
    title: '如何下单：三步完成购买',
    summary: '选商品、填邮箱、付款，订单链接自动发到邮箱。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: 'Nova 数字商城不需要注册登录。选好商品直接下单，填一个联系邮箱即可。订单链接会发到这个邮箱，换设备、找回订单和售后都靠它。' },
      { type: 'h2', text: '购买步骤' },
      { type: 'steps', items: ['在首页或商品列表选好商品，进入详情页确认规格与售后条款。', '点击「立即购买」，选择支付方式并填写联系邮箱。', '在订单页完成支付，等待系统自动交付。', '回到订单页查看交付结果。'] },
      { type: 'note', text: '替别人购买也请填你自己的邮箱，方便你保管订单链接。' },
      { type: 'h2', text: '下单前请确认' },
      { type: 'list', items: ['商品价格与版本号（下单时会再次校验）。', '交付方式与你需要提供的信息。', '售后天数与退款规则。'] },
    ],
  },
  {
    slug: 'methods',
    category: 'pay',
    title: '支持的支付方式',
    summary: '支付宝与微信支付两种渠道。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '我们支持支付宝与微信支付。同一商品在不同支付方式下可能有不同价格，以结账页展示为准。' },
      { type: 'h2', text: '支付宝 / 微信支付' },
      { type: 'p', text: '按订单页提示扫码付款，付款后回到订单页查看状态。订单页每 5 秒自动刷新一次支付状态。' },
      { type: 'h2', text: '到账确认' },
      { type: 'p', text: '支付成功以渠道异步回调为准。扫码地址或二维码只用于识别订单，不能证明已付款，请完成支付后回到订单页查看状态。' },
      { type: 'note', text: '若订单页显示已支付但迟迟未交付，请凭订单号联系客服，不要重复支付。' },
    ],
  },
  {
    slug: 'pay',
    category: 'pay',
    title: '支付流程与到账确认',
    summary: '扫码支付与链上到账的确认机制。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '付款成功后，订单状态会从「待支付」变为「已支付」。支付成功不代表交付已完成，这是两个独立状态。' },
      { type: 'h2', text: '支付宝 / 微信' },
      { type: 'p', text: '后端收到支付渠道的异步回调后，会依次执行：验签、幂等检查、金额核对、状态流转。回调可能重复投递，幂等机制保证不会重复发卡。' },
      { type: 'note', text: '如果在订单页显示已支付但迟迟未交付，请凭订单号联系客服，不要重复支付。' },
    ],
  },
  {
    slug: 'find-order',
    category: 'account',
    title: '如何找回订单',
    summary: '邮箱链接、本地记录与客服找回三种方式。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '订单链接已发到你下单时填写的邮箱。打开邮件里的链接即可查看订单，无需登录。' },
      { type: 'h2', text: '三种找回方式' },
      { type: 'list', items: ['邮箱：搜索订单号或「Nova」，找到订单链接邮件。', '本地：在同一个浏览器回到首页，顶部会列出你未完成的订单。', '客服：提供下单邮箱和订单号，我们帮你重发链接。'] },
      { type: 'note', text: '订单链接包含访问凭据，拿到链接的人都能操作这张订单，请不要转发给别人。' },
    ],
  },
  {
    slug: 'account',
    category: 'account',
    title: '账号与免登录机制',
    summary: '为什么不需要注册，订单链接如何代替账号。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '我们刻意采用免登录设计——注册环节每多一步就会流失一批用户。用「邮箱 + 订单链接」替代账号体系，转换成本更低。' },
      { type: 'h2', text: '订单链接是什么' },
      { type: 'p', text: '订单链接形如 /orders/{order_no}?t={access_token}。access_token 是随机生成的访问凭据，数据库只存哈希值。链接本身就是完整操作凭据（capability URL），没有二次验证。' },
      { type: 'list', items: ['不要转发订单链接。', '不要在公开场合截图包含链接的页面。', '敏感操作（改邮箱、退款）会要求二次验证。'] },
    ],
  },
  {
    slug: 'activation',
    category: 'delivery',
    title: '软件激活码如何兑换',
    summary: '卡密类商品的兑换步骤与常见问题。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '软件授权类商品在支付成功后会自动发放一张激活码，显示在订单页。' },
      { type: 'steps', items: ['复制订单页的激活码。', '打开 Nova 图像工具，进入「设置 → 兑换激活码」。', '粘贴激活码并确认，授权立即生效。'] },
      { type: 'h2', text: '兑换失败怎么办' },
      { type: 'list', items: ['确认激活码没有多余空格。', '确认兑换的是对应商品的客户端版本。', '仍失败请联系客服，提供订单号。'] },
    ],
  },
  {
    slug: 'session',
    category: 'delivery',
    title: '账号开通需要提交什么信息',
    summary: '云端会员开通只需注册邮箱，不收集密码。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '云端会员类商品是开通到你自己的账号。付款后，在订单页填写你的 Nova 账号注册邮箱即可。' },
      { type: 'note', text: '我们不需要、也不要你的密码、验证码或任何登录凭证。任何索要这些信息的行为都不是我们官方操作。' },
      { type: 'h2', text: '为什么要邮箱' },
      { type: 'p', text: '邮箱是账号的唯一标识，系统据此定位账号并执行开通。账号检测通过不等于开通完成，最终结果以订单页的交付状态为准。' },
    ],
  },
  {
    slug: 'stock',
    category: 'delivery',
    title: '卡密库存与售罄说明',
    summary: '卡密如何发放，为什么会售罄。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '卡密类商品维护一个卡密池，每行一条激活码，状态为「可用 / 已锁定 / 已使用」。支付成功后系统原子取出一条并展示给你，库存相应减一。' },
      { type: 'h2', text: '售罄怎么办' },
      { type: 'p', text: '库存为 0 时商品会显示「暂时售罄」并标注补货时间，此时无法下单。你可以先收藏商品页，或联系客服登记到货通知。' },
      { type: 'note', text: '库存扣减采用原子操作，不会出现并发下单超卖的情况。' },
    ],
  },
  {
    slug: 'manual',
    category: 'delivery',
    title: '人工服务如何处理',
    summary: '工单创建、响应时效与交付流程。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '定制化配置服务需要人工处理。付款后请在订单页补充联系方式与需求描述，系统会自动创建工单。' },
      { type: 'steps', items: ['付款后打开订单页，填写联系方式与需求。', '客服在工作日 30 分钟内联系你确认细节。', '服务完成后，交付物会记录在订单页。', '交付后 7 天内可免费调整 2 次。'] },
      { type: 'note', text: '订单页的交付状态显示「处理中」表示工单已创建，不代表服务已完成。' },
    ],
  },
  {
    slug: 'refund',
    category: 'pay',
    title: '退款规则与流程',
    summary: '哪些情况可退款，如何申请。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '各商品的售后天数在详情页「售后条款」中写明。在售后期内，如因商品自身问题无法使用，可申请全额退款。' },
      { type: 'h2', text: '不可退款的情况' },
      { type: 'list', items: ['数字内容类商品一经下载，不支持无理由退款。', '激活码已兑换且使用超过详情页约定期限。', '因违反使用条款被封禁的账号。'] },
      { type: 'h2', text: '如何申请' },
      { type: 'p', text: '在订单页点击「申请售后」并说明原因，或凭订单号联系客服。审核通过后原路退回。' },
    ],
  },
  {
    slug: 'after-sales',
    category: 'pay',
    title: '售后服务范围',
    summary: '质保期限与不包含的情形。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '软件授权类商品质保 7–30 天（以商品详情页为准）。质保期内因软件自身缺陷无法正常使用，我们负责修复或退款。' },
      { type: 'list', items: ['包含：安装问题、激活失败、功能异常。', '不包含：违反使用条款导致的封禁、自行修改软件导致的故障、设备兼容性问题。'] },
    ],
  },
  {
    slug: 'invoice',
    category: 'pay',
    title: '发票开具说明',
    summary: '电子发票的申请与开具时效。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '如需发票，请在下单后 7 天内凭订单号联系客服，提供抬头、税号与接收邮箱。电子发票在 3 个工作日内开具。' },
      { type: 'note', text: '请在售后期内提出申请，逾期可能无法办理。' },
    ],
  },
  {
    slug: 'price',
    category: 'start',
    title: '价格是如何确定的',
    summary: '整数分定价、渠道差价与报价版本号。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '所有金额以整数「分」存储，展示时换算成元，避免浮点误差。同一商品在不同支付渠道可能有不同价格，结账页会明确展示。' },
      { type: 'h2', text: '报价版本号' },
      { type: 'p', text: '每个商品的报价带一个版本号（offer_version）。改价时版本号 +1，下单时校验你看到的版本与当前版本是否一致，不一致会提示刷新，避免出现「看到旧价下单」的纠纷。' },
    ],
  },
  {
    slug: 'badge',
    category: 'start',
    title: '商品标签的含义',
    summary: '「最常买」「人工确认」等标签是什么意思。',
    updated_at: updatedAt,
    blocks: [
      { type: 'table', head: ['标签', '含义'], rows: [['最常买', '该商品销量最高'], ['入门首选', '适合首次购买的低门槛商品'], ['人工确认 · 通常 30 分钟内', '人工服务类商品，客服响应时间'], ['暂时售罄', '库存为 0，暂不可下单']] },
    ],
  },
  {
    slug: 'compare',
    category: 'start',
    title: '月卡、年卡与永久版怎么选',
    summary: '不同期限方案的性价比对比。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '如果你只是试用，建议先买月卡；确定长期使用，年卡平均成本更低；数字内容类商品为永久版，一次购买长期使用。' },
      { type: 'table', head: ['方案', '适合', '特点'], rows: [['月卡', '试用 / 短期需求', '门槛低，30 天有效'], ['年卡', '长期使用', '平均单价更低，含更多权益'], ['永久版', '数字内容', '一次购买，持续更新']] },
    ],
  },
  {
    slug: 'safety',
    category: 'account',
    title: '账号安全建议',
    summary: '保护好你的订单链接与账号信息。',
    updated_at: updatedAt,
    blocks: [
      { type: 'list', items: ['订单链接等同于账号凭据，不要转发或公开分享。', '我们不会索要你的密码、验证码或登录凭证。', '使用独立的联系邮箱接收订单链接。', '发现异常订单请立即联系客服。'] },
    ],
  },
  {
    slug: 'privacy',
    category: 'terms',
    title: '隐私政策',
    summary: '我们收集哪些信息，如何使用。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '我们只收集完成交易必需的信息：联系邮箱、订单内容、支付记录。我们不会出售或出租你的个人信息。' },
      { type: 'h2', text: '数据保留' },
      { type: 'p', text: '订单记录保留 3 年用于售后与对账。超过保留期的数据会匿名化处理。' },
      { type: 'h2', text: '第三方' },
      { type: 'p', text: '支付环节由支付渠道处理，我们不存储你的银行卡或支付密码信息。' },
    ],
  },
  {
    slug: 'terms',
    category: 'terms',
    title: '服务条款',
    summary: '使用本商城服务的基本约定。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '使用本商城服务即表示你同意本条款。请仅将购买的商品用于合法用途，不得二次分发或用于违反法律法规的活动。' },
      { type: 'list', items: ['商品为数字产品，交付后请自行保管。', '不得利用本商城从事欺诈、洗钱等违法活动。', '我们保留对违规订单取消并退款的权利。'] },
    ],
  },
  {
    slug: 'cancel',
    category: 'pay',
    title: '订单取消与关闭',
    summary: '未支付订单的自动关闭规则。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '未支付订单会在支付时限到期后自动关闭（支付宝/微信 15 分钟）。关闭后的订单无法继续支付，请重新下单。' },
      { type: 'p', text: '已支付订单不支持取消，如需退款请在售后期内申请。' },
    ],
  },
  {
    slug: 'expired',
    category: 'delivery',
    title: '下载链接过期怎么办',
    summary: '链接有效期与重新生成方式。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '数字内容商品的下载链接每次生成后 7 天有效。打开订单页，点击「重新生成链接」即可获得新的下载链接，次数不限。' },
    ],
  },
  {
    slug: 'renew',
    category: 'delivery',
    title: '授权到期与续费',
    summary: '到期提醒与续费流程。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '授权到期前 7 天，我们会向你的联系邮箱发送续费提醒。续费流程与首次购买相同，到期后数据与设置会保留。' },
      { type: 'note', text: '过期后请在 30 天内续费，超过期限数据可能被清理。' },
    ],
  },
  {
    slug: 'upgrade',
    category: 'delivery',
    title: '月卡升级年卡',
    summary: '升级时已使用天数如何处理。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '月卡用户升级年卡时，剩余天数会折算抵扣。请在订单页联系客服说明订单号，我们会计算差价并发放升级链接。' },
    ],
  },
  {
    slug: 'region',
    category: 'start',
    title: '地区与网络要求',
    summary: '不同地区的可用性说明。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: '软件授权类商品全球可用。云端会员需要能正常访问 Nova 服务。支付宝与微信支付均支持，按订单页提示操作即可。' },
    ],
  },
  {
    slug: 'captcha',
    category: 'account',
    title: '收不到订单邮件怎么办',
    summary: '邮件被拦截的排查方法。',
    updated_at: updatedAt,
    blocks: [
      { type: 'list', items: ['检查垃圾邮件文件夹。', '确认下单时填写的邮箱拼写正确。', '将 noreply@nova.digital 加入白名单。', '仍收不到请凭订单号联系客服重发。'] },
      { type: 'note', text: '同一浏览器首页顶部也会列出未完成的订单，可先在那里查看。' },
    ],
  },
  {
    slug: 'about',
    category: 'terms',
    title: '关于 Nova 数字商城',
    summary: '我们是谁，做什么。',
    updated_at: updatedAt,
    blocks: [
      { type: 'p', text: 'Nova 数字商城提供自有软件授权、自制数字内容与人工服务。我们坚持免登录下单、自动化交付、透明售后规则。' },
      { type: 'p', text: '本站为技术演示项目，所有商品与订单数据均为模拟数据。' },
    ],
  },
]

export default articles
