/* =========================================================================
 *  核心考点迷你互动教具（纯 SVG + HTML，零外部依赖，离线可用）
 *  控件壳常驻 DOM、仅刷新画布与读数区，保证滑块拖拽 60fps 不断手。
 * ========================================================================= */

const SKILL_WIDGET = {
  s3: 'interval', i2: 'interval', i4: 'interval',
  f5: 'parabola', f6: 'parabola', i3: 'parabola', f8: 'parabola',
  t1: 'unitcircle', t2: 'unitcircle', t3: 'unitcircle', t5: 'unitcircle', t6: 'unitcircle',
  g5: 'linecircle', g6: 'linecircle', g8: 'linecircle'
};

const widgetState = {
  interval: { a1: -1, a2: 3, aL: true, aR: true, b1: 1, b2: 5, bL: false, bR: true, op: 'cap' },
  parabola: { a: 1, h: 1, k: -2 },
  unitcircle: { deg: 120 },
  linecircle: { r: 5, d: 3 }
};

function fmtSigned(n){
  return n < 0 ? '−' + Math.abs(n) : String(n);
}

/* ---------- 1. 数轴端点与区间运算器 ---------- */
function intervalParts(){
  const st = widgetState.interval;
  const hasA = x => (x > st.a1 && x < st.a2) || (x === st.a1 && st.aL) || (x === st.a2 && st.aR);
  const hasB = x => (x > st.b1 && x < st.b2) || (x === st.b1 && st.bL) || (x === st.b2 && st.bR);
  const fmtSeg = (l, r, cL, cR) => `${cL ? '[' : '('}${fmtSigned(l)}, ${fmtSigned(r)}${cR ? ']' : ')'}`;
  const strA = fmtSeg(st.a1, st.a2, st.aL, st.aR);
  const strB = fmtSeg(st.b1, st.b2, st.bL, st.bR);

  let resText = '', resSegs = [], tip = '';
  if (st.op === 'cap'){
    const L = Math.max(st.a1, st.b1), R = Math.min(st.a2, st.b2);
    if (L > R){
      resText = '∅（空集）';
      tip = '两段在数轴上没有重叠部分，交集为空。';
    } else if (L === R){
      if (hasA(L) && hasB(L)){
        resText = `{${fmtSigned(L)}}`;
        resSegs = [{ l: L, r: L, cL: true, cR: true }];
        tip = `只在端点 ${fmtSigned(L)} 处两边都是实心点，所以交集只有一个数。`;
      } else {
        resText = '∅（空集）';
        tip = `虽然在 ${fmtSigned(L)} 相接，但至少一边是空心（取不到），所以交集为空。`;
      }
    } else {
      const cL = hasA(L) && hasB(L), cR = hasA(R) && hasB(R);
      resText = fmtSeg(L, R, cL, cR);
      resSegs = [{ l: L, r: R, cL, cR }];
      tip = '交集看重叠段：端点必须两边都实心才能取闭括号。';
    }
  } else {
    const first = st.a1 <= st.b1
      ? { l: st.a1, r: st.a2, cL: st.aL, cR: st.aR }
      : { l: st.b1, r: st.b2, cL: st.bL, cR: st.bR };
    const second = st.a1 <= st.b1
      ? { l: st.b1, r: st.b2, cL: st.bL, cR: st.bR }
      : { l: st.a1, r: st.a2, cL: st.aL, cR: st.aR };
    const overlap = first.r > second.l || (first.r === second.l && (first.cR || second.cL));
    if (overlap){
      const L = Math.min(st.a1, st.b1), R = Math.max(st.a2, st.b2);
      const cL = hasA(L) || hasB(L), cR = hasA(R) || hasB(R);
      resText = fmtSeg(L, R, cL, cR);
      resSegs = [{ l: L, r: R, cL, cR }];
      tip = '并集把两段合起来：只要有一边是实心，这个端点就能取到。';
    } else {
      resSegs = [first, second];
      resText = `${fmtSeg(first.l, first.r, first.cL, first.cR)} ∪ ${fmtSeg(second.l, second.r, second.cL, second.cR)}`;
      tip = first.r === second.l
        ? `在 ${fmtSigned(first.r)} 处两边都是空心，合并时缺了这一个点，不能连成一段。`
        : '两段断开没有接上，结果用 ∪ 连写。';
    }
  }

  const minX = -3, maxX = 7;
  const sx = x => 26 + ((x - minX) / (maxX - minX)) * 288;
  const ticks = Array.from({ length: maxX - minX + 1 }, (_, i) => minX + i);
  const dotSvg = (x, y, filled, col) =>
    `<circle cx="${sx(x)}" cy="${y}" r="4.5" fill="${filled ? col : 'var(--grid-bg)'}" stroke="${col}" stroke-width="2"/>`;
  const resSvg = resSegs.map(seg => {
    if (seg.l === seg.r) return `<circle cx="${sx(seg.l)}" cy="82" r="5" fill="var(--gold)"/>`;
    return `<line x1="${sx(seg.l)}" y1="82" x2="${sx(seg.r)}" y2="82" stroke="var(--gold)" stroke-width="5" stroke-linecap="round"/>
      ${dotSvg(seg.l, 82, seg.cL, 'var(--gold)')}${dotSvg(seg.r, 82, seg.cR, 'var(--gold)')}`;
  }).join('');

  const svg = `<svg class="mw-svg" viewBox="0 0 340 108" role="img" aria-label="区间数轴示意">
    <line x1="14" y1="82" x2="326" y2="82" stroke="var(--line-strong)" stroke-width="1.5"/>
    <polygon points="326,78.5 333,82 326,85.5" fill="var(--line-strong)"/>
    ${ticks.map(t => `<line x1="${sx(t)}" y1="78" x2="${sx(t)}" y2="86" stroke="var(--line-strong)" stroke-width="1.2"/>
      <text x="${sx(t)}" y="101" text-anchor="middle" font-size="10.5" fill="var(--txt3)">${fmtSigned(t)}</text>`).join('')}
    <text x="12" y="29" font-size="11" font-weight="700" fill="var(--accent)">A</text>
    <line x1="${sx(st.a1)}" y1="25" x2="${sx(st.a2)}" y2="25" stroke="var(--accent)" stroke-width="3.2"/>
    ${dotSvg(st.a1, 25, st.aL, 'var(--accent)')}${dotSvg(st.a2, 25, st.aR, 'var(--accent)')}
    <text x="12" y="57" font-size="11" font-weight="700" fill="var(--mint)">B</text>
    <line x1="${sx(st.b1)}" y1="53" x2="${sx(st.b2)}" y2="53" stroke="var(--mint)" stroke-width="3.2"/>
    ${dotSvg(st.b1, 53, st.bL, 'var(--mint)')}${dotSvg(st.b2, 53, st.bR, 'var(--mint)')}
    ${resSvg}
  </svg>`;
  const readout = `<div class="mw-eq"><span>A=${strA}，B=${strB}</span><strong>A ${st.op === 'cap' ? '∩' : '∪'} B = ${resText}</strong></div>
    <div class="mw-tip">${tip}</div>`;
  return { svg, readout, st };
}

function renderIntervalWidget(){
  const { svg, readout, st } = intervalParts();
  return `<div class="mwidget" data-widget="interval">
    <div class="mw-head">
      <span class="mw-badge">互动 · 数轴端点</span>
      <div class="mw-seg">
        <button type="button" class="mw-pill ${st.op === 'cap' ? 'on' : ''}" data-mw="interval:op:cap">交集 ∩</button>
        <button type="button" class="mw-pill ${st.op === 'cup' ? 'on' : ''}" data-mw="interval:op:cup">并集 ∪</button>
      </div>
    </div>
    <div class="mw-stage">${svg}</div>
    <div class="mw-controls">
      <button type="button" class="mw-chip" data-mw="interval:toggle:aR">A右端 ${fmtSigned(st.a2)}：${st.aR ? '● 实心' : '○ 空心'}</button>
      <button type="button" class="mw-chip" data-mw="interval:toggle:bL">B左端 ${fmtSigned(st.b1)}：${st.bL ? '● 实心' : '○ 空心'}</button>
      <button type="button" class="mw-chip" data-mw="interval:shiftB:-1" ${st.b1 <= -2 ? 'disabled' : ''}>B ← 左移</button>
      <button type="button" class="mw-chip" data-mw="interval:shiftB:1" ${st.b2 >= 6 ? 'disabled' : ''}>B → 右移</button>
    </div>
    <div class="mw-readout">${readout}</div>
  </div>`;
}

/* ---------- 2. 抛物线滑块互动器 ---------- */
function parabolaParts(){
  const { a, h, k } = widgetState.parabola;
  const aStr = a === 1 ? '' : a === -1 ? '−' : (a < 0 ? '−' + Math.abs(a) : String(a));
  const hPart = h === 0 ? 'x²' : h > 0 ? `(x − ${h})²` : `(x + ${Math.abs(h)})²`;
  const kPart = k === 0 ? '' : k > 0 ? ` + ${k}` : ` − ${Math.abs(k)}`;
  const expr = `y = ${aStr}${hPart}${kPart}`;

  const W = 320, H = 172, cx = W / 2, cy = H / 2, ux = 26, uy = 14.5;
  const px = x => cx + x * ux;
  const py = y => cy - y * uy;
  const pts = [];
  for (let x = -5.6; x <= 5.61; x += 0.2){
    const y = a * (x - h) * (x - h) + k;
    if (y >= -7 && y <= 7) pts.push(`${px(x).toFixed(1)},${py(y).toFixed(1)}`);
  }
  const axisX = px(h), vx = px(h), vy = py(k);
  const labelY = a > 0 ? Math.min(H - 12, vy + 18) : Math.max(16, vy - 10);

  const svg = `<svg class="mw-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="抛物线图像">
    ${[-4,-2,2,4].map(g => `<line x1="${px(g)}" y1="6" x2="${px(g)}" y2="${H-6}" stroke="var(--grid-dot)" stroke-width="1"/>`).join('')}
    ${[-4,-2,2,4].map(g => `<line x1="8" y1="${py(g)}" x2="${W-8}" y2="${py(g)}" stroke="var(--grid-dot)" stroke-width="1"/>`).join('')}
    <line x1="10" y1="${cy}" x2="${W-10}" y2="${cy}" stroke="var(--line-strong)" stroke-width="1.3"/>
    <line x1="${cx}" y1="10" x2="${cx}" y2="${H-10}" stroke="var(--line-strong)" stroke-width="1.3"/>
    <text x="${W-16}" y="${cy-5}" font-size="10.5" fill="var(--txt3)">x</text>
    <text x="${cx+6}" y="17" font-size="10.5" fill="var(--txt3)">y</text>
    <line x1="${axisX.toFixed(1)}" y1="8" x2="${axisX.toFixed(1)}" y2="${H-8}" stroke="var(--warn)" stroke-width="1.4" stroke-dasharray="4 4"/>
    <polyline points="${pts.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${vx.toFixed(1)}" cy="${vy.toFixed(1)}" r="4.8" fill="var(--gold)" stroke="var(--grid-bg)" stroke-width="1.8"/>
    <text x="${Math.min(W-52, Math.max(12, vx + 8)).toFixed(1)}" y="${labelY.toFixed(1)}" font-size="11" font-weight="700" fill="var(--gold)">(${fmtSigned(h)}, ${fmtSigned(k)})</text>
  </svg>`;
  const readout = `<div class="mw-eq">
      <span>开口${a > 0 ? '向上' : '向下'} · 对称轴 x = ${fmtSigned(h)}</span>
      <strong>${a > 0 ? '最小值' : '最大值'} = ${fmtSigned(k)}</strong>
    </div>
    <div class="mw-tip">括号里是减号：(x − ${fmtSigned(h)})² 对应顶点横坐标 ${fmtSigned(h)}，别把正负号看反。</div>`;
  return { expr, svg, readout, a, h, k };
}

function renderParabolaWidget(){
  const { expr, svg, readout, a, h, k } = parabolaParts();
  const aChoices = [-2, -1, -0.5, 0.5, 1, 2];
  return `<div class="mwidget" data-widget="parabola">
    <div class="mw-head">
      <span class="mw-badge">互动 · 抛物线顶点式</span>
      <span class="mw-formula" data-mw-expr>${expr}</span>
    </div>
    <div class="mw-stage">${svg}</div>
    <div class="mw-sliders">
      <div class="mw-row">
        <span>开口 a</span>
        <div class="mw-seg">${aChoices.map(v => `<button type="button" class="mw-pill ${a === v ? 'on' : ''}" data-mw="parabola:a:${v}">${fmtSigned(v)}</button>`).join('')}</div>
      </div>
      <div class="mw-row">
        <span data-mw-lbl="h">左右 h = ${fmtSigned(h)}</span>
        <input type="range" min="-3" max="3" step="1" value="${h}" aria-label="对称轴位置 h" data-mw-range="parabola:h">
        <span data-mw-lbl="k">上下 k = ${fmtSigned(k)}</span>
        <input type="range" min="-3" max="3" step="1" value="${k}" aria-label="顶点纵坐标 k" data-mw-range="parabola:k">
      </div>
    </div>
    <div class="mw-readout">${readout}</div>
  </div>`;
}

/* ---------- 3. 单位圆转角器 ---------- */
const EXACT_TRIG = {
  0:   { rad: '0',     sin: '0',     cos: '1',      tan: '0' },
  30:  { rad: 'π/6',   sin: '1/2',   cos: '√3/2',   tan: '√3/3' },
  45:  { rad: 'π/4',   sin: '√2/2',  cos: '√2/2',   tan: '1' },
  60:  { rad: 'π/3',   sin: '√3/2',  cos: '1/2',    tan: '√3' },
  90:  { rad: 'π/2',   sin: '1',     cos: '0',      tan: '不存在' },
  120: { rad: '2π/3',  sin: '√3/2',  cos: '−1/2',   tan: '−√3' },
  135: { rad: '3π/4',  sin: '√2/2',  cos: '−√2/2',  tan: '−1' },
  150: { rad: '5π/6',  sin: '1/2',   cos: '−√3/2',  tan: '−√3/3' },
  180: { rad: 'π',     sin: '0',     cos: '−1',     tan: '0' },
  210: { rad: '7π/6',  sin: '−1/2',  cos: '−√3/2',  tan: '√3/3' },
  225: { rad: '5π/4',  sin: '−√2/2', cos: '−√2/2',  tan: '1' },
  240: { rad: '4π/3',  sin: '−√3/2', cos: '−1/2',   tan: '√3' },
  270: { rad: '3π/2',  sin: '−1',    cos: '0',      tan: '不存在' },
  300: { rad: '5π/3',  sin: '−√3/2', cos: '1/2',    tan: '−√3' },
  315: { rad: '7π/4',  sin: '−√2/2', cos: '√2/2',   tan: '−1' },
  330: { rad: '11π/6', sin: '−1/2',  cos: '√3/2',   tan: '−√3/3' }
};

function unitCircleParts(){
  const deg = widgetState.unitcircle.deg;
  const norm = ((deg % 360) + 360) % 360;
  const rad = deg * Math.PI / 180;
  const ex = EXACT_TRIG[norm];
  const sVal = ex ? ex.sin : fmtSigned(Number(Math.sin(rad).toFixed(2)));
  const cVal = ex ? ex.cos : fmtSigned(Number(Math.cos(rad).toFixed(2)));
  const tVal = ex ? ex.tan : (Math.abs(Math.cos(rad)) < 1e-6 ? '不存在' : fmtSigned(Number(Math.tan(rad).toFixed(2))));

  const quad = norm % 90 === 0
    ? '坐标轴上（不属于象限）'
    : norm < 90 ? '第一象限 · 全正'
    : norm < 180 ? '第二象限 · sin 正'
    : norm < 270 ? '第三象限 · tan 正'
    : '第四象限 · cos 正';

  const cx = 86, cy = 86, R = 62;
  const px = cx + R * Math.cos(rad);
  const py = cy - R * Math.sin(rad);
  const coterm = deg !== norm ? `（与 ${norm}° 终边相同，相差 ${deg - norm}°）` : '';

  const expr = `${fmtSigned(deg)}°${ex && deg === norm ? ` = ${ex.rad}` : ''}`;
  const svg = `<svg class="mw-svg mw-svg-sq" viewBox="0 0 172 172" role="img" aria-label="单位圆示意">
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="var(--line-strong)" stroke-width="1.4"/>
    <line x1="12" y1="${cy}" x2="160" y2="${cy}" stroke="var(--line-strong)" stroke-width="1.2"/>
    <line x1="${cx}" y1="12" x2="${cx}" y2="160" stroke="var(--line-strong)" stroke-width="1.2"/>
    <text x="122" y="42" font-size="10" fill="var(--txt3)">一 全正</text>
    <text x="20" y="42" font-size="10" fill="var(--txt3)">二 sin+</text>
    <text x="20" y="138" font-size="10" fill="var(--txt3)">三 tan+</text>
    <text x="116" y="138" font-size="10" fill="var(--txt3)">四 cos+</text>
    <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${cy}" stroke="var(--accent)" stroke-width="2.5"/>
    <line x1="${px.toFixed(1)}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--mint)" stroke-width="2.5"/>
    <line x1="${cx}" y1="${cy}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="var(--gold)" stroke-width="2.4"/>
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8" fill="var(--gold)" stroke="var(--grid-bg)" stroke-width="1.6"/>
  </svg>`;
  const vals = `<div class="mw-quad">${quad}</div>
    <div class="mw-vals">
      <div><span>sin</span><b style="color:var(--mint)">${sVal}</b></div>
      <div><span>cos</span><b style="color:var(--accent)">${cVal}</b></div>
      <div><span>tan</span><b>${tVal}</b></div>
    </div>`;
  const tip = `蓝线是 cos（横坐标 x），绿线是 sin（纵坐标 y）${coterm}。`;
  return { deg, expr, svg, vals, tip };
}

function renderUnitCircleWidget(){
  const { deg, expr, svg, vals, tip } = unitCircleParts();
  const presets = [30, 45, 60, 120, 150, 210, 300, 390];
  return `<div class="mwidget" data-widget="unitcircle">
    <div class="mw-head">
      <span class="mw-badge">互动 · 单位圆与象限符号</span>
      <span class="mw-formula" data-mw-expr>${expr}</span>
    </div>
    <div class="mw-uc-grid">
      <div class="mw-stage">${svg}</div>
      <div class="mw-uc-info">
        <div class="mw-uc-vals">${vals}</div>
        <div class="mw-presets">${presets.map(p => `<button type="button" class="mw-pill ${deg === p ? 'on' : ''}" data-mw="unitcircle:deg:${p}">${p}°</button>`).join('')}</div>
      </div>
    </div>
    <div class="mw-row" style="margin-top:8px">
      <span>拖动转角</span>
      <input type="range" min="-180" max="540" step="15" value="${deg}" aria-label="角度大小" data-mw-range="unitcircle:deg">
    </div>
    <div class="mw-readout"><div class="mw-tip">${tip}</div></div>
  </div>`;
}

/* ---------- 4. 直线与圆位置关系演示器 ---------- */
function lineCircleParts(){
  const { r, d } = widgetState.linecircle;
  const cx = 112, cy = 82, scale = 11.5, R = r * scale;
  const lx = cx + d * scale;
  const rel = d < r ? '相交（2 个交点）' : d === r ? '相切（1 个切点）' : '相离（0 个交点）';
  const relCol = d < r ? 'var(--ok-text)' : d === r ? 'var(--gold)' : 'var(--bad-text)';
  const diff = Number((r * r - d * d).toFixed(2));
  let chord = '无弦（不相交）';
  if (d < r){
    const root = Math.sqrt(diff);
    const exact = Math.abs(root - Math.round(root)) < 1e-6;
    chord = exact
      ? `弦长 = 2√(${diff}) = ${2 * Math.round(root)}`
      : `弦长 = 2√(${diff}) ≈ ${(2 * root).toFixed(2)}`;
  } else if (d === r){
    chord = '切点到圆心距离恰好等于半径 r';
  }
  const halfH = d < r ? Math.sqrt(r * r - d * d) * scale : 0;

  const svg = `<svg class="mw-svg" viewBox="0 0 310 164" role="img" aria-label="直线与圆位置关系">
    <circle cx="${cx}" cy="${cy}" r="${R}" fill="color-mix(in srgb, var(--accent) 9%, transparent)" stroke="var(--accent)" stroke-width="2.2"/>
    <circle cx="${cx}" cy="${cy}" r="3.4" fill="var(--txt)"/>
    <text x="${cx-14}" y="${cy-6}" font-size="11" font-weight="700" fill="var(--txt2)">O</text>
    <line x1="${cx}" y1="${cy}" x2="${lx.toFixed(1)}" y2="${cy}" stroke="var(--warn)" stroke-width="2" stroke-dasharray="4 3"/>
    <text x="${((cx + lx) / 2).toFixed(1)}" y="${cy - 6}" text-anchor="middle" font-size="11" font-weight="700" fill="var(--warn)">d=${d}</text>
    <line x1="${lx.toFixed(1)}" y1="10" x2="${lx.toFixed(1)}" y2="154" stroke="var(--mint)" stroke-width="2.4"/>
    ${d > 0 ? `<rect x="${(lx - 7).toFixed(1)}" y="${cy - 7}" width="7" height="7" fill="none" stroke="var(--warn)" stroke-width="1.2"/>` : ''}
    ${d < r ? `
      <line x1="${lx.toFixed(1)}" y1="${(cy - halfH).toFixed(1)}" x2="${lx.toFixed(1)}" y2="${(cy + halfH).toFixed(1)}" stroke="var(--gold)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="${lx.toFixed(1)}" cy="${(cy - halfH).toFixed(1)}" r="4.2" fill="var(--gold)"/>
      <circle cx="${lx.toFixed(1)}" cy="${(cy + halfH).toFixed(1)}" r="4.2" fill="var(--gold)"/>
    ` : d === r ? `<circle cx="${lx.toFixed(1)}" cy="${cy}" r="4.5" fill="var(--gold)"/>` : ''}
    <text x="${Math.min(288, lx + 8).toFixed(1)}" y="24" font-size="11" font-weight="700" fill="var(--mint)">直线 l</text>
  </svg>`;
  const readout = `<div class="mw-eq"><span>d = ${d} ${d < r ? '<' : d === r ? '=' : '>'} r = ${r}</span><strong>${chord}</strong></div>
    <div class="mw-tip">先用点到直线公式算圆心距 d，再和半径 r 比较：小于相交、等于相切、大于相离。</div>`;
  return { r, d, rel, relCol, svg, readout };
}

function renderLineCircleWidget(){
  const { r, d, rel, relCol, svg, readout } = lineCircleParts();
  const dPresets = [0, 3, 4, 5, 6];
  return `<div class="mwidget" data-widget="linecircle">
    <div class="mw-head">
      <span class="mw-badge">互动 · 直线与圆（r = ${r}）</span>
      <strong data-mw-expr style="color:${relCol};font-size:13.5px">${rel}</strong>
    </div>
    <div class="mw-stage">${svg}</div>
    <div class="mw-row">
      <span data-mw-lbl="d">圆心距 d = ${d}</span>
      <input type="range" min="0" max="7" step="0.5" value="${d}" aria-label="圆心到直线的距离 d" data-mw-range="linecircle:d">
      <div class="mw-seg">${dPresets.map(v => `<button type="button" class="mw-pill ${d === v ? 'on' : ''}" data-mw="linecircle:d:${v}">${v}</button>`).join('')}</div>
    </div>
    <div class="mw-readout">${readout}</div>
  </div>`;
}

function renderSkillWidget(sid){
  const kind = SKILL_WIDGET[sid];
  if (!kind) return '';
  if (kind === 'interval') return renderIntervalWidget();
  if (kind === 'parabola') return renderParabolaWidget();
  if (kind === 'unitcircle') return renderUnitCircleWidget();
  if (kind === 'linecircle') return renderLineCircleWidget();
  return '';
}

function handleWidgetAction(spec){
  const [kind, prop, val] = spec.split(':');
  const st = widgetState[kind];
  if (!st) return null;
  if (kind === 'interval'){
    if (prop === 'op') st.op = val;
    else if (prop === 'toggle') st[val] = !st[val];
    else if (prop === 'shiftB'){
      const delta = Number(val);
      if (st.b1 + delta >= -2 && st.b2 + delta <= 6){ st.b1 += delta; st.b2 += delta; }
    }
  } else if (kind === 'parabola'){
    st[prop] = Number(val);
  } else if (kind === 'unitcircle'){
    st.deg = Number(val);
  } else if (kind === 'linecircle'){
    st.d = Number(val);
  }
  return kind;
}

/* 仅原地更新画布与读数，绝不销毁正在拖拽的 range 控件 */
function syncWidgetDom(host, kind){
  if (!host) return;
  if (kind === 'interval'){
    const { svg, readout, st } = intervalParts();
    const stage = host.querySelector('.mw-stage');
    const ro = host.querySelector('.mw-readout');
    if (stage) stage.innerHTML = svg;
    if (ro) ro.innerHTML = readout;
    host.querySelectorAll('[data-mw^="interval:op:"]').forEach(b => b.classList.toggle('on', b.dataset.mw === 'interval:op:' + st.op));
    const aBtn = host.querySelector('[data-mw="interval:toggle:aR"]');
    if (aBtn) aBtn.textContent = `A右端 ${fmtSigned(st.a2)}：${st.aR ? '● 实心' : '○ 空心'}`;
    const bBtn = host.querySelector('[data-mw="interval:toggle:bL"]');
    if (bBtn) bBtn.textContent = `B左端 ${fmtSigned(st.b1)}：${st.bL ? '● 实心' : '○ 空心'}`;
    const leftBtn = host.querySelector('[data-mw="interval:shiftB:-1"]');
    if (leftBtn) leftBtn.disabled = st.b1 <= -2;
    const rightBtn = host.querySelector('[data-mw="interval:shiftB:1"]');
    if (rightBtn) rightBtn.disabled = st.b2 >= 6;
  } else if (kind === 'parabola'){
    const { expr, svg, readout, a, h, k } = parabolaParts();
    const eEl = host.querySelector('[data-mw-expr]');
    if (eEl) eEl.textContent = expr;
    const stage = host.querySelector('.mw-stage');
    if (stage) stage.innerHTML = svg;
    const ro = host.querySelector('.mw-readout');
    if (ro) ro.innerHTML = readout;
    const lh = host.querySelector('[data-mw-lbl="h"]');
    if (lh) lh.textContent = `左右 h = ${fmtSigned(h)}`;
    const lk = host.querySelector('[data-mw-lbl="k"]');
    if (lk) lk.textContent = `上下 k = ${fmtSigned(k)}`;
    host.querySelectorAll('[data-mw^="parabola:a:"]').forEach(b => b.classList.toggle('on', b.dataset.mw === 'parabola:a:' + a));
  } else if (kind === 'unitcircle'){
    const { deg, expr, svg, vals, tip } = unitCircleParts();
    const eEl = host.querySelector('[data-mw-expr]');
    if (eEl) eEl.textContent = expr;
    const stage = host.querySelector('.mw-stage');
    if (stage) stage.innerHTML = svg;
    const vEl = host.querySelector('.mw-uc-vals');
    if (vEl) vEl.innerHTML = vals;
    const ro = host.querySelector('.mw-readout');
    if (ro) ro.innerHTML = `<div class="mw-tip">${tip}</div>`;
    const rng = host.querySelector('[data-mw-range="unitcircle:deg"]');
    if (rng && Number(rng.value) !== deg) rng.value = String(deg);
    host.querySelectorAll('[data-mw^="unitcircle:deg:"]').forEach(b => b.classList.toggle('on', b.dataset.mw === 'unitcircle:deg:' + deg));
  } else if (kind === 'linecircle'){
    const { d, rel, relCol, svg, readout } = lineCircleParts();
    const eEl = host.querySelector('[data-mw-expr]');
    if (eEl){ eEl.textContent = rel; eEl.style.color = relCol; }
    const stage = host.querySelector('.mw-stage');
    if (stage) stage.innerHTML = svg;
    const ro = host.querySelector('.mw-readout');
    if (ro) ro.innerHTML = readout;
    const ld = host.querySelector('[data-mw-lbl="d"]');
    if (ld) ld.textContent = `圆心距 d = ${d}`;
    const rng = host.querySelector('[data-mw-range="linecircle:d"]');
    if (rng && Number(rng.value) !== d) rng.value = String(d);
    host.querySelectorAll('[data-mw^="linecircle:d:"]').forEach(b => b.classList.toggle('on', b.dataset.mw === 'linecircle:d:' + d));
  }
}
