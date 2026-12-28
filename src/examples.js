const wrap = (
  title,
  css,
  html,
) => `<!doctype html><html lang="zh-CN"><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>${title}</title><style>
*{box-sizing:border-box}body{margin:0;font:16px/1.5 Arial,system-ui;color:#191b26}main{max-width:1260px;margin:auto;padding:30px 5%}nav,section{display:flex;align-items:center;justify-content:space-between;gap:18px}nav strong{font-size:26px}button{background:#20201e;color:white;font:600 16px Arial;padding:14px 24px;border:0;border-radius:28px}h1{line-height:1.06;letter-spacing:-.05em}article{flex:1;padding:24px}p{line-height:1.7}table{width:100%;border-collapse:collapse;text-align:left}td,th{padding:14px;border-bottom:1px solid #eee}input{padding:14px;border-radius:8px;border:1px solid #ccc;max-width:100%}${css}
@media(max-width:760px){main{padding:20px}nav span{display:none}section{display:grid;grid-template-columns:100%;gap:10px}body main h1{font-size:48px}article{padding:18px}td,th{padding:6px}body main .picture{width:100%;height:260px}button{padding:10px 15px}}
</style></head><body><main>${html}</main></body></html>`;
export const examples = [
  [
    "数据看板",
    wrap(
      "Orbit",
      "body{background:#f2f2fa}nav strong{color:#5141dc}button{background:#5748ed;border-radius:10px}article{border-radius:17px;background:white}section article:first-child{background:#6956e9;color:white}h1{font-size:38px;margin:30px 0 20px}h2{font-size:36px;margin:8px 0}.badge{background:#dff9ed;color:#127157;padding:3px 9px;border-radius:10px;font-size:13px}.bars{height:156px;display:flex;gap:2%;align-items:end}.bars i{width:6%;border-radius:6px 6px 0 0;background:#9886ff}.bars i:nth-child(3n){background:#5440d5}",
      `<nav><strong>◒ Orbit</strong><span>概览　　 交易记录　　 账户</span><button>＋ 添加记录</button></nav><h1>财务概览</h1><section>${["总余额", "本月收入", "本月支出"].map((t, i) => "<article>" + t + "<h2>¥ " + ["86,420", "28,652", "12,380"][i] + '</h2><span class="badge">↑ ' + [18, 12, 7][i] + ".2%</span></article>").join("")}</section><br><article>收支趋势<div class="bars">${[24, 36, 26, 65, 51, 38, 60, 85, 42, 65, 70, 53, 93, 64, 80, 100].map((n) => '<i style="height:' + n + '%"></i>').join("")}</div></article><h3>近期交易</h3><article><table><tr><th>项目</th><th>日期</th><th>金额</th></tr><tr><td>设计服务</td><td>12/06</td><td>+ ¥ 6,500</td></tr><tr><td>工作室租金</td><td>12/01</td><td>− ¥ 2,400</td></tr></table></article>`,
    ),
  ],
  [
    "个人作品集",
    wrap(
      "Forma Studio",
      "body{background:#fff3df;color:#271e17}h1{font-size:104px;margin:24px 0;font-weight:600;letter-spacing:-.08em}nav{border-bottom:2px solid;padding-bottom:20px}section{padding:24px 0}article{border-top:2px solid;padding:14px 0}button{background:#281b17}.picture{width:43%;height:390px;position:relative;display:grid;place-items:center}.picture i{position:absolute;width:24%;height:94%;border-radius:100%;background:#ff5126}.picture b{z-index:1;border-radius:100%;background:#271e17;width:19%;aspect-ratio:1}",
      `<nav><strong>✳ Forma®</strong><span>Work　　 About　　 Journal</span><button>联系我 ↗</button></nav><section><div><h1>Design<br>with soul.</h1><p>我是林一，一名专注品牌与数字体验的设计师。</p><button>浏览作品 ↓</button></div><div class="picture">${Array.from({ length: 9 }, (_, i) => '<i style="transform:rotate(' + i * 20 + 'deg)"></i>').join("")}<b></b></div></section><h2>Selected work</h2><section><article>01　山野唱片<p>视觉识别 · 2026</p></article><article>02　木禾咖啡<p>品牌包装 · 2025</p></article><article>03　拾光日历<p>数字产品 · 2025</p></article></section>`,
    ),
  ],
  [
    "产品介绍页",
    wrap(
      "Field Notes",
      "body{background:#edf3df;color:#143e31}nav{padding-bottom:16px}button{background:#194736}h1{font:normal 86px/.98 Georgia;margin:22px 0}section{padding:22px 0}.picture{position:relative;overflow:hidden;width:45%;height:390px;border-radius:110px 20px;background:radial-gradient(circle at 65% 28%,#ffdf81 0 12%,transparent 12.3%),linear-gradient(#a8d6c2,#f7f1bf)}.picture i{position:absolute;left:-20%;top:46%;height:90%;width:140%;border-radius:49%;background:#729f6c;transform:rotate(22deg)}.picture i+i{background:#39795a;top:58%;transform:rotate(-22deg)}.picture i:last-child{background:#174f42;top:76%;transform:rotate(12deg)}article{border-radius:20px;background:#ffffffa8}.tag{color:#285240;background:#d5e5bd;padding:8px 15px;border-radius:30px}",
      `<nav><strong>◓ Fieldnotes</strong><span>探索　　 旅行手记　　 关于</span><button>开始记录</button></nav><section><div><span class="tag">自然探索指南</span><h1>Into the<br>great wild.</h1><p>发现周末的好去处，记录每一步风景。</p><button>探索路线 ↗</button></div><div class="picture"><i></i><i></i><i></i></div></section><section><article>01 / 轻徒步<p>林间漫游</p></article><article>02 / 露营<p>星空下的营地</p></article><article>03 / 骑行<p>沿着湖畔出发</p></article></section><h2>订阅旅行来信</h2><input placeholder="你的邮箱"> <button>订阅</button>`,
    ),
  ],
];
