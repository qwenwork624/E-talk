// E聊 2.0 官网落地页共享契约：品牌、导航、区块数据与样式约定
// 视觉方向：浅底冷灰 + 品牌蓝 #2563eb，编辑式大标题（超粗黑体 + 紧行高），细发丝边框，圆角胶囊
// 页面锚点 id 必须与 NAV_ITEMS 一一对应，避免悬空锚点

export const BRAND = {
  name: "E聊",
  version: "2.0",
  slogan: "让沟通，快人一步",
  claim: "E聊 2.0 正式发布 · 全新 2.0：更快、更稳、更安全的信息体验",
  intro:
    "极速消息、群组畅聊、好友互联。E聊 把「说清楚」这件事做到极致——发出去就是送达，翻回来就是现场。",
};

// 顶部导航：href 对应下方区块 id
export const NAV_ITEMS: { label: string; href: string }[] = [
  { label: "功能", href: "#features" },
  { label: "新特性", href: "#whatsnew" },
  { label: "多端", href: "#platforms" },
  { label: "安全", href: "#security" },
  { label: "价格", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
];

export type Feature = { title: string; desc: string; kpi: string; kpiLabel: string };

export const FEATURES: Feature[] = [
  { title: "极速消息", desc: "长连接直推，消息发出即达；断线自动续传，不丢一条。", kpi: "120ms", kpiLabel: "平均送达" },
  { title: "群组畅聊", desc: "千人群分线程讨论，@提醒、群公告、群文件一站搞定。", kpi: "1000+", kpiLabel: "单群人数" },
  { title: "好友互联", desc: "好友动态、状态在线一目了然，聊天与关系链打通。", kpi: "4 态", kpiLabel: "在线状态" },
  { title: "消息管理", desc: "置顶、免打扰、已读回执、全文搜索，重要信息不再被刷走。", kpi: "全文", kpiLabel: "检索能力" },
  { title: "端到端加密", desc: "会话密钥本地派生，服务端只搬运密文，看不到内容。", kpi: "E2EE", kpiLabel: "默认开启" },
  { title: "多端同步", desc: "手机、桌面、网页三端同时在线，漫游记录秒级对齐。", kpi: "3 端", kpiLabel: "同时在线" },
];

export type ReleaseNote = { tag: string; title: string; desc: string };

export const RELEASE_NOTES: ReleaseNote[] = [
  { tag: "更快", title: "发送链路重写", desc: "消息写入与推送解耦，首屏会话列表加载提速约 40%。" },
  { tag: "更稳", title: "弱网自动续传", desc: "断网期间本地排队，恢复后按序补发，重复包自动去重。" },
  { tag: "更安全", title: "会话密钥轮换", desc: "每 24 小时自动轮换加密密钥，历史消息不受影响。" },
  { tag: "更好用", title: "已读回执可视化", desc: "双勾状态直接标在气泡右下角，谁看了没看一目了然。" },
];

export type Platform = { name: string; meta: string; note: string };

export const PLATFORMS: Platform[] = [
  { name: "iOS / Android", meta: "移动端", note: "系统级推送，锁屏直达；支持指纹与面容解锁。" },
  { name: "Windows / macOS", meta: "桌面端", note: "全局快捷键唤起，拖拽发文件，多窗口并行。" },
  { name: "网页工作台", meta: "浏览器", note: "免安装即用，与客户端实时同步同一份会话。" },
];

export type SecurityItem = { title: string; desc: string };

export const SECURITY_ITEMS: SecurityItem[] = [
  { title: "端到端加密", desc: "消息在发送端加密，只有会话双方持有解密钥匙。" },
  { title: "本地密钥库", desc: "私钥仅存设备安全区，导出需二次验证。" },
  { title: "最小化留痕", desc: "服务端不落明文，审计日志仅保留元数据。" },
  { title: "设备可信管理", desc: "新设备登录需确认，可一键踢出陌生会话。" },
];

export type Plan = {
  name: string;
  price: string;
  unit: string;
  highlight: boolean;
  cta: string;
  items: string[];
};

export const PLANS: Plan[] = [
  {
    name: "个人版",
    price: "免费",
    unit: "永久",
    highlight: false,
    cta: "立即使用",
    items: ["不限时长单聊", "200 人群组", "90 天消息漫游", "端到端加密"],
  },
  {
    name: "专业版",
    price: "¥18",
    unit: "/ 月",
    highlight: true,
    cta: "升级专业版",
    items: ["1000 人大群", "全周期消息漫游", "群文件 100GB", "优先客服通道"],
  },
  {
    name: "团队版",
    price: "¥68",
    unit: "/ 人 / 月",
    highlight: false,
    cta: "联系销售",
    items: ["组织架构导入", "审计与合规报表", "私有化部署选项", "专属客户成功经理"],
  },
];

export type Faq = { q: string; a: string };

export const FAQS: Faq[] = [
  { q: "聊天记录会存在服务器上吗？", a: "不会。消息正文以密文形式短暂中转，服务端不保存明文内容，漫游记录同样在设备端解密。" },
  { q: "换设备后还能找回历史消息吗？", a: "可以。在同一账号下开启消息漫游后，新设备登录会自动按会话拉取密文并在本地解密还原。" },
  { q: "免费版和付费版的区别是什么？", a: "核心通讯能力完全一致，付费版主要提升群组人数上限、漫游时长与群文件空间，并提供优先客服。" },
  { q: "支持自建服务器部署吗？", a: "团队版支持私有化部署，可对接企业内网身份源，具体方案由客户成功经理协助评估。" },
  { q: "弱网环境下消息会不会丢？", a: "不会。断网时消息进入本地待发队列，网络恢复后按原顺序自动续传，并对重复包做去重。" },
];

// Hero 右侧演示卡内容（静态展示，不代表真实账号）
export const DEMO_CHAT = {
  partner: "林可",
  status: "正在输入",
  badge: "端到端加密",
  messages: [
    { from: "them" as const, text: "上午的设计稿改完第三版了，看下间距。", time: "09:41" },
    { from: "me" as const, text: "收到，首屏留白再大一点更透气。", time: "09:41", read: true },
    { from: "them" as const, text: "好，标题压到 44，行高 1.7。", time: "09:42" },
  ],
  inputPlaceholder: "接着刚才的话继续写…",
  speedStat: { value: "120ms", label: "送达", sub: "弱网自动续传" },
};
