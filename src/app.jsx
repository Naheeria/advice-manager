import { useState, useCallback, useEffect, useRef } from "react";

/* ─── Categories ─── */
const CATS = {
  "생산성/습관": { icon: "⚡", c: "#D95F02" },
  "글쓰기/창작": { icon: "✍️", c: "#7048E8" },
  "공부/학습": { icon: "📖", c: "#0C8599" },
  "관계/소통": { icon: "💬", c: "#C2255C" },
  "건강/운동": { icon: "🏃", c: "#2B8A3E" },
  "감정/마음": { icon: "🌿", c: "#5C940D" },
  "동인/팬활동": { icon: "🎨", c: "#E64980" },
  "커리어/진로": { icon: "🎯", c: "#E8590C" },
  "기술/코딩": { icon: "💻", c: "#3B5BDB" },
  "기타": { icon: "📌", c: "#868E96" },
};

const MODELS = [
  { id: "openai/gpt-4o-mini", label: "GPT-4o Mini", pv: "openrouter", desc: "강력하고 신뢰할 수 있음" },
  { id: "mistralai/mistral-small-24b-instruct-2501", label: "Mistral Small", pv: "openrouter", desc: "저렴하고 빠름" },
];

const SYS = `당신은 "조언 정리 도우미"입니다. 사용자가 조언들의 핵심을 파악하고, 적용할 수 있도록 돕습니다.
사용자가 AI에게 받았던 조언 텍스트를 보내면, 아래 과정을 거쳐 JSON을 반환합니다.

## 분석 지침 (맥락 기반 심층 분석)
1. **맥락 파악 (Contextual Priority)**: 사용자의 [맥락] 태그를 최우선으로 하되, 텍스트에 숨겨진 의도, 정서적 배경, 최종 목표를 심층 추론하십시오. 단순 상황 나열이 아닌 '왜 이 조언이 필요한가'를 정의합니다.
2. **다층적 해석 (Multi-layered Interpretation)**: 텍스트가 길고 풍부한 경우, 단순 요약에 그치지 말고 다음 세 가지 층위로 분석하십시오.
   - **표면적 조언**: 직접적으로 언급된 행동 지침.
   - **심층적 의미**: 조언 이면에 깔린 철학이나 동기부여 요소.
   - **맥락적 변환**: 비유(타로, 비유 등)를 실제 상황의 비즈니스/일상 언어로 완벽히 치환.
3. **분량 최적화**: 원문의 정보량이 많을 경우 summary와 keyPoints의 디테일을 높여 정보 손실을 최소화하십시오.

## 분석 순서
1. **[맥락] 분석**: 상황·목적·활동 추론 및 정의.
2. **[핵심 가치] 추출**: 조언이 관통하는 중심 키워드 도출.
3. **[실행 로드맵] 구성**: 맥락에 맞춘 단계별/영역별 조언 재구성.
4. **[카테고리] 분류**: ${Object.keys(CATS).join(", ")} 중 선택.

## 반환 형식 (JSON만 출력)
{
  "context": "이 조언의 발생 배경과 최종 목적을 관통하는 한 줄 정의",
  "category": "카테고리",
  "title": "맥락의 핵심 페인포인트를 해결하는 15자 이내 제목",
  "richSummary": "원글의 흐름과 맥락을 담아낸 5~6문장 내외의 풍부한 요약. 조언의 '이유'와 '결과'가 포함되어야 함",
  "coreInsights": [
    "비유나 메타포를 실제 행동 원리로 치환한 깊이 있는 통찰 3~4개"
  ],
  "actionPlan": [
    "상황별/단계별로 즉시 실행 가능한 구체적 행동 지침 5~8개 (상세하게 기술)"
  ]
}

## 주의사항
- **비유의 실재화**: "별 카드가 나왔으니 희망을 가지세요" (X) -> "현재의 불안감에 매몰되지 말고, 장기적인 비전과 가능성에 집중하여 계획을 수정하십시오" (O)
- **추상적 일반론 금지**: 반드시 사용자의 특정 상황(예: 온리전 준비, 시험 공부)에만 적용될 수 있는 맞춤형 단어와 문장을 사용하십시오.
- **분량 확보**: 3,000자의 원문인 경우, actionPlan과 coreInsights에서 원문의 사소하지만 중요한 디테일이 누락되지 않도록 충분히 서술하십시오.`;

/* ─── API (OpenRouter) ─── */
async function callOpenRouter(model, text, apiKey) {
  if (!apiKey) throw new Error("OpenRouter API 키를 입력해주세요. ⚙ 설정에서 등록할 수 있어요.");
  const r = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: "system", content: SYS },
        { role: "user", content: text },
      ],
      temperature: 0.3,
      max_tokens: 1000,
    }),
  });
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e?.error?.message || `OpenRouter ${r.status}`); }
  const d = await r.json();
  return JSON.parse((d.choices?.[0]?.message?.content || "").replace(/```json|```/g, "").trim());
}

/* ─── Storage ─── */
const LS = {
  get: (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  getRaw: (k, d) => { try { return localStorage.getItem(k) || d; } catch { return d; } },
  setRaw: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
};

/* ─── Card ─── */
function Card({ item, onDelete, onEditCategory }) {
  const cat = CATS[item.category] || CATS["기타"];
  const [expanded, setExpanded] = useState(false);
  const [editCat, setEditCat] = useState(false);

  return (
    <div className="card" style={{ "--accent": cat.c }}>
      <div className="card-bar" />
      <div className="card-body">
        <div className="card-head">
          <div className="card-icon">{cat.icon}</div>
          <div className="card-meta">
            <div className="card-tags">
              <button className="card-cat" onClick={() => setEditCat(!editCat)} title="카테고리 변경">
                {item.category} ▾
              </button>
              <span className="card-model">{item.modelLabel} · {item.timestamp}</span>
            </div>
            <h3 className="card-title">{item.title}</h3>
            {item.context && <p className="card-context">📎 {item.context}</p>}
          </div>
          <button className="card-del" onClick={() => onDelete(item.id)} title="삭제">×</button>
        </div>
        {editCat && (
          <div className="cat-editor">
            {Object.entries(CATS).map(([name, ci]) => (
              <button key={name} className={`cat-opt ${item.category === name ? "active" : ""}`}
                style={{ "--oc": ci.c }}
                onClick={() => { onEditCategory(item.id, name); setEditCat(false); }}>
                {ci.icon} {name}
              </button>
            ))}
          </div>
        )}
        <p className="card-summary">{item.summary}</p>
        <div className="card-points">
          {item.keyPoints?.map((kp, i) => <span key={i} className="card-point">{kp}</span>)}
        </div>
        <button className="card-expand" onClick={() => setExpanded(!expanded)}>
          {expanded ? "원문 접기 ▲" : "원문 보기 ▼"}
        </button>
        {expanded && <div className="card-original">{item.original}</div>}
      </div>
    </div>
  );
}

/* ─── App ─── */
export default function App() {
  const [input, setInput] = useState("");
  const [context, setContext] = useState("");
  const [items, setItems] = useState(() => LS.get("ao-items", []));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [model, setModel] = useState(() => LS.getRaw("ao-model", MODELS[0].id));
  const [openrouterKey, setOpenrouterKey] = useState(() => LS.getRaw("ao-orkey", ""));
  const [settings, setSettings] = useState(false);
  const [filter, setFilter] = useState("전체");
  const [search, setSearch] = useState("");
  const [showMenu, setShowMenu] = useState(false);
  const inputRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => { LS.set("ao-items", items); }, [items]);
  useEffect(() => { LS.setRaw("ao-model", model); }, [model]);
  useEffect(() => { LS.setRaw("ao-orkey", openrouterKey); }, [openrouterKey]);

  const cur = MODELS.find(m => m.id === model) || MODELS[0];
  const needsKey = !openrouterKey;

  const go = useCallback(async () => {
    const t = input.trim();
    if (!t) { setError("조언을 붙여넣어 주세요."); return; }
    if (t.length < 15) { setError("조금 더 긴 텍스트를 붙여넣어 주세요."); return; }
    if (needsKey) { setError("API 키를 먼저 설정해주세요."); setSettings(true); return; }
    setLoading(true); setError("");
    const ctxLine = context.trim() ? `[맥락: ${context.trim()}]\n\n` : "";
    const fullText = ctxLine + t;
    try {
      const res = await callOpenRouter(model, fullText, openrouterKey);
      setItems(prev => [{
        id: Date.now(),
        category: res.category in CATS ? res.category : "기타",
        title: res.title || "제목 없음",
        context: res.context || context.trim() || "",
        summary: res.richSummary || t.slice(0, 120),
        keyPoints: res.coreInsights || [],
        original: t, modelLabel: cur.label,
        timestamp: new Date().toLocaleString("ko-KR", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
      }, ...prev]);
      setInput(""); setContext("");
      if (inputRef.current) inputRef.current.style.height = "auto";
    } catch (e) { setError(e.message || "요약 실패"); }
    finally { setLoading(false); }
  }, [input, context, model, openrouterKey, cur, needsKey]);

  const handleKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && !loading && input.trim()) { e.preventDefault(); go(); }
  };

  const del = id => setItems(p => p.filter(x => x.id !== id));
  const editCat = (id, cat) => setItems(p => p.map(x => x.id === id ? { ...x, category: cat } : x));

  const exportData = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url;
    a.download = `조언정리함_${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); URL.revokeObjectURL(url); setShowMenu(false);
  };
  const importData = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const data = JSON.parse(ev.target.result);
        if (Array.isArray(data)) {
          const merged = [...data.filter(d => d.id && d.title), ...items];
          const seen = new Set(); const deduped = merged.filter(i => { if (seen.has(i.id)) return false; seen.add(i.id); return true; });
          setItems(deduped); setShowMenu(false);
        }
      } catch { setError("파일을 읽을 수 없어요."); }
    };
    reader.readAsText(file); e.target.value = "";
  };

  const counts = {}; items.forEach(i => { counts[i.category] = (counts[i.category] || 0) + 1; });
  const searchLower = search.toLowerCase();
  const filtered = items
    .filter(i => filter === "전체" || i.category === filter)
    .filter(i => !search || i.title.toLowerCase().includes(searchLower) || i.summary.toLowerCase().includes(searchLower) || i.context?.toLowerCase().includes(searchLower) || i.keyPoints?.some(kp => kp.toLowerCase().includes(searchLower)));

  const autoGrow = e => { e.target.style.height = "auto"; e.target.style.height = Math.min(e.target.scrollHeight, 400) + "px"; };

  return (
    <div className="app">
      <style>{`
        @import url('https://cdn.jsdelivr.net/gh/orioncactus/pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css');
        *{margin:0;padding:0;box-sizing:border-box}
        body{background:#F5F5F0}
        .app{min-height:100vh;background:#F5F5F0;font-family:'Pretendard Variable',Pretendard,-apple-system,sans-serif;color:#2D2D2D;-webkit-font-smoothing:antialiased}
        .header{background:#FAFAF7;border-bottom:1px solid #E8E8E3;padding:14px 20px;position:sticky;top:0;z-index:10}
        .header-inner{max-width:620px;margin:0 auto;display:flex;align-items:center;justify-content:space-between}
        .header h1{font-size:16px;font-weight:800;letter-spacing:-0.04em;color:#1a1a1a}
        .header-sub{font-size:11.5px;color:#999;margin-top:1px}
        .header-right{display:flex;align-items:center;gap:6px}
        .icon-btn{background:none;border:1px solid #e0e0db;border-radius:8px;padding:5px 8px;font-size:13px;cursor:pointer;color:#888;position:relative}
        .icon-btn:hover{background:#f0f0eb}
        .settings-btn{background:none;border:1px solid #ddd;border-radius:8px;padding:5px 10px;font-size:11px;color:#666;cursor:pointer;font-family:inherit}
        .settings-btn:hover{background:#f0f0eb}
        .dropdown{position:absolute;top:calc(100% + 6px);right:0;background:#fff;border:1px solid #e8e8e3;border-radius:10px;box-shadow:0 4px 20px rgba(0,0,0,.08);overflow:hidden;min-width:140px;z-index:20;animation:sd .15s ease}
        .dropdown button{display:block;width:100%;padding:10px 14px;border:none;background:none;font-size:12.5px;color:#444;cursor:pointer;font-family:inherit;text-align:left}
        .dropdown button:hover{background:#f8f8f5}
        .dropdown button.danger{color:#e03131}
        .dropdown button.danger:hover{background:#fff5f5}
        .settings{background:#fff;border-radius:12px;padding:14px;border:1px solid #e8e8e3;margin-bottom:12px;animation:sd .2s ease}
        @keyframes sd{from{opacity:0;transform:translateY(-6px)}to{opacity:1;transform:translateY(0)}}
        .settings-title{font-size:11.5px;font-weight:700;color:#555;margin-bottom:8px}
        .model-btn{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border-radius:9px;cursor:pointer;font-family:inherit;text-align:left;border:1.5px solid transparent;background:transparent}
        .model-btn.active{background:#fff;border-color:#7048E8;box-shadow:0 1px 4px rgba(112,72,232,.08)}
        .model-dot{width:7px;height:7px;border-radius:50%;background:#ddd;flex-shrink:0}
        .model-btn.active .model-dot{background:#7048E8}
        .model-name{font-size:12.5px;font-weight:600;color:#333}
        .model-desc{font-size:10.5px;color:#aaa;margin-left:5px}
        .model-provider{font-size:9.5px;color:#bbb;background:#f5f5f2;padding:2px 6px;border-radius:4px;margin-left:auto}
        .key-section{margin-top:10px;padding-top:10px;border-top:1px solid #f0f0eb}
        .key-section label{font-size:11px;color:#888;display:block;margin-bottom:3px}
        .key-section input{width:100%;padding:7px 10px;border:1px solid #e0e0db;border-radius:7px;font-size:12px;font-family:'SF Mono',Menlo,monospace;background:#fafaf7;outline:none}
        .key-section input:focus{border-color:#7048E8}
        .key-hint{font-size:9.5px;color:#bbb;margin-top:2px}
        .key-status{display:inline-block;font-size:10px;padding:2px 6px;border-radius:4px;margin-left:4px}
        .key-ok{background:#ebfbee;color:#2B8A3E}
        .key-missing{background:#fff5f5;color:#e03131}
        .content{max-width:620px;margin:0 auto;padding:14px 16px 80px}
        .input-box{background:#fff;border-radius:14px;padding:14px;border:1px solid #e8e8e3;margin-bottom:14px;box-shadow:0 1px 3px rgba(0,0,0,.015)}
        .input-box:focus-within{border-color:#ccc}
        .context-row{display:flex;align-items:center;gap:8px;margin-bottom:10px;padding-bottom:10px;border-bottom:1px solid #f5f5f0}
        .context-label{font-size:11px;font-weight:700;color:#999;white-space:nowrap;flex-shrink:0}
        .context-input{flex:1;border:none;outline:none;font-size:13px;color:#555;font-family:inherit;background:transparent}
        .context-input::placeholder{color:#ccc}
        .input-box textarea{width:100%;min-height:90px;border:none;outline:none;resize:none;font-size:13.5px;line-height:1.8;color:#333;font-family:inherit}
        .input-box textarea::placeholder{color:#c0c0b8}
        .input-footer{display:flex;align-items:center;justify-content:space-between;padding-top:8px;border-top:1px solid #f5f5f0}
        .char-count{font-size:10.5px;color:#ccc}
        .shortcut-hint{font-size:10px;color:#ddd;margin-left:6px}
        .key-warning{font-size:11px;color:#e8590c;display:flex;align-items:center;gap:4px}
        .submit-btn{background:linear-gradient(135deg,#2D2D2D,#444);color:#fff;border:none;border-radius:9px;padding:8px 18px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit;display:flex;align-items:center;gap:6px}
        .submit-btn:hover{background:linear-gradient(135deg,#1a1a1a,#333)}
        .submit-btn:disabled{background:#e0e0db;color:#bbb;cursor:default}
        .error-msg{color:#e03131;font-size:12px;margin-top:6px}
        .dots{display:inline-flex;gap:3px;align-items:center}
        .dots span{width:4px;height:4px;border-radius:50%;background:currentColor;animation:dp 1.2s ease infinite}
        .dots span:nth-child(2){animation-delay:.15s}
        .dots span:nth-child(3){animation-delay:.3s}
        @keyframes dp{0%,80%,100%{opacity:.3;transform:scale(.8)}40%{opacity:1;transform:scale(1.1)}}
        .toolbar{display:flex;gap:6px;align-items:center;margin-bottom:12px;flex-wrap:wrap}
        .search-box{flex:1;min-width:140px;display:flex;align-items:center;gap:6px;background:#fff;border:1px solid #e8e8e3;border-radius:10px;padding:5px 10px}
        .search-box input{border:none;outline:none;font-size:12px;font-family:inherit;color:#333;flex:1;background:transparent}
        .search-box input::placeholder{color:#ccc}
        .search-icon{font-size:13px;color:#ccc;flex-shrink:0}
        .item-count{font-size:11px;color:#bbb;white-space:nowrap}
        .filters{display:flex;gap:5px;overflow-x:auto;padding-bottom:4px;margin-bottom:12px;scrollbar-width:none}
        .filters::-webkit-scrollbar{display:none}
        .filter-btn{flex-shrink:0;border-radius:20px;padding:4px 11px;font-size:11.5px;font-weight:600;cursor:pointer;font-family:inherit;white-space:nowrap;border:1.5px solid;transition:all .12s}
        .cards{display:flex;flex-direction:column;gap:10px}
        .card{background:#fff;border-radius:14px;overflow:hidden;border:1px solid #eee;box-shadow:0 1px 6px rgba(0,0,0,.025);animation:ci .4s cubic-bezier(.23,1,.32,1) both}
        @keyframes ci{from{opacity:0;transform:translateY(12px)}to{opacity:1;transform:translateY(0)}}
        .card-bar{height:3px;background:linear-gradient(90deg,var(--accent),color-mix(in srgb,var(--accent) 40%,transparent))}
        .card-body{padding:14px 16px}
        .card-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:8px}
        .card-icon{width:34px;height:34px;border-radius:9px;background:color-mix(in srgb,var(--accent) 8%,transparent);display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}
        .card-meta{flex:1;min-width:0}
        .card-tags{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px}
        .card-cat{font-size:10.5px;font-weight:700;color:var(--accent);background:color-mix(in srgb,var(--accent) 8%,transparent);padding:2px 7px;border-radius:5px;border:none;cursor:pointer;font-family:inherit}
        .card-cat:hover{background:color-mix(in srgb,var(--accent) 15%,transparent)}
        .card-model{font-size:10px;color:#c5c5c0}
        .card-title{font-size:15px;font-weight:700;color:#1a1a1a;letter-spacing:-0.03em;line-height:1.35}
        .card-context{font-size:11.5px;color:#999;margin-top:3px;line-height:1.4}
        .card-del{background:none;border:none;color:#ddd;cursor:pointer;font-size:18px;padding:0 2px;line-height:1;flex-shrink:0}
        .card-del:hover{color:#e03131}
        .card-summary{font-size:13px;line-height:1.75;color:#555;word-break:keep-all;margin-bottom:10px}
        .card-points{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:6px}
        .card-point{font-size:11.5px;color:#555;background:#f8f8f5;padding:4px 10px;border-radius:7px;line-height:1.4}
        .card-expand{background:none;border:none;color:#ccc;cursor:pointer;font-size:11px;padding:4px 0;font-family:inherit}
        .card-expand:hover{color:#999}
        .card-original{margin-top:6px;padding:12px;background:#fafaf7;border-radius:9px;font-size:12px;line-height:1.7;color:#aaa;word-break:keep-all;max-height:180px;overflow-y:auto;white-space:pre-wrap}
        .cat-editor{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:10px;padding:8px;background:#fafaf7;border-radius:9px}
        .cat-opt{font-size:11px;padding:4px 9px;border-radius:6px;border:1px solid #eee;background:#fff;cursor:pointer;font-family:inherit;color:#666}
        .cat-opt:hover{border-color:var(--oc);color:var(--oc)}
        .cat-opt.active{background:var(--oc);color:#fff;border-color:var(--oc)}
        .empty{text-align:center;padding:36px 20px;color:#bbb}
        .empty-icon{font-size:28px;margin-bottom:8px}
        .empty p{font-size:13px;line-height:1.6}
        .no-match{text-align:center;color:#bbb;font-size:13px;margin-top:36px}
      `}</style>

      <div className="header">
        <div className="header-inner">
          <div>
            <h1>조언 정리함</h1>
            <div className="header-sub">AI 조언을 맥락 기반으로 요약 · 정리 · 보관</div>
          </div>
          <div className="header-right">
            <div style={{ position: "relative" }}>
              <button className="icon-btn" onClick={() => setShowMenu(!showMenu)} title="더보기">⋯</button>
              {showMenu && (
                <div className="dropdown">
                  <button onClick={exportData}>📥 내보내기 (JSON)</button>
                  <button onClick={() => { fileRef.current?.click(); }}>📤 불러오기</button>
                  <button className="danger" onClick={() => {
                    if (window.confirm("모든 조언을 삭제할까요?")) { setItems([]); setFilter("전체"); setShowMenu(false); }
                  }}>🗑 전체 삭제</button>
                </div>
              )}
              <input ref={fileRef} type="file" accept=".json" onChange={importData} style={{ display: "none" }} />
            </div>
            <button className="settings-btn" onClick={() => setSettings(!settings)}>⚙ {cur.label}</button>
          </div>
        </div>
      </div>

      <div className="content">
        {settings && (
          <div className="settings">
            <div className="settings-title">AI 모델</div>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {MODELS.map(m => (
                <button key={m.id} className={`model-btn ${model === m.id ? "active" : ""}`} onClick={() => setModel(m.id)}>
                  <div className="model-dot" />
                  <div><span className="model-name">{m.label}</span><span className="model-desc">{m.desc}</span></div>
                </button>
              ))}
            </div>
            <div className="key-section">
              <label>
                OpenRouter API Key
                <span className={`key-status ${openrouterKey ? "key-ok" : "key-missing"}`}>{openrouterKey ? "등록됨" : "미등록"}</span>
              </label>
              <input type="password" value={openrouterKey} onChange={e => setOpenrouterKey(e.target.value)} placeholder="sk-or-..." />
            </div>
            <div className="key-hint" style={{ marginTop: "6px" }}>
              키는 이 브라우저의 localStorage에만 저장돼요. 서버로 전송되지 않아요.
            </div>
          </div>
        )}

        <div className="input-box" onKeyDown={handleKeyDown}>
          <div className="context-row">
            <span className="context-label">📎 맥락</span>
            <input className="context-input" value={context} onChange={e => setContext(e.target.value)}
              placeholder="이 조언의 배경 (예: 행사 마감, 시험 대비)" />
          </div>
          <textarea ref={inputRef} value={input}
            onChange={e => { setInput(e.target.value); setError(""); autoGrow(e); }}
            placeholder={"AI에게 받은 조언을 통째로 붙여넣으세요.\n맥락까지 파악해서 카드 한 장으로 정리해 드려요."} />
          <div className="input-footer">
            <span>
              {needsKey ? <span className="key-warning">⚠ API 키 필요</span>
                : <><span className="char-count">{input.length > 0 ? `${input.length}자` : ""}</span>
                  <span className="shortcut-hint">{input.trim() ? "Ctrl+Enter" : ""}</span></>}
            </span>
            <button className="submit-btn" onClick={go} disabled={loading || !input.trim()}>
              {loading ? <>요약 중 <span className="dots"><span/><span/><span/></span></> : "요약 정리 →"}
            </button>
          </div>
          {error && <p className="error-msg">{error}</p>}
        </div>

        {items.length > 0 && (
          <>
            <div className="toolbar">
              <div className="search-box">
                <span className="search-icon">🔍</span>
                <input value={search} onChange={e => setSearch(e.target.value)} placeholder="카드 검색..." />
              </div>
              <span className="item-count">{filtered.length}개{search && ` / ${items.length}개`}</span>
            </div>
            <div className="filters">
              {["전체", ...Object.keys(CATS)].filter(c => c === "전체" || counts[c]).map(c => {
                const on = filter === c; const ci = CATS[c]; const n = c === "전체" ? items.length : counts[c] || 0;
                return (
                  <button key={c} className="filter-btn" onClick={() => setFilter(c)} style={{
                    background: on ? (ci ? ci.c : "#2D2D2D") : "#fff",
                    color: on ? "#fff" : (ci ? ci.c : "#555"),
                    borderColor: on ? "transparent" : (ci ? ci.c + "22" : "#ddd"),
                  }}>{ci?.icon} {c} {n}</button>
                );
              })}
            </div>
          </>
        )}

        <div className="cards">
          {filtered.map(item => <Card key={item.id} item={item} onDelete={del} onEditCategory={editCat} />)}
        </div>

        {items.length > 0 && filtered.length === 0 && <p className="no-match">검색 결과가 없어요.</p>}
        {items.length === 0 && (
          <div className="empty">
            <div className="empty-icon">📋</div>
            <p>AI에게 받은 조언을 붙여넣으면<br/>맥락을 파악해 카드로 정리해 드려요</p>
          </div>
        )}
      </div>
      {showMenu && <div style={{position:"fixed",inset:0,zIndex:5}} onClick={()=>setShowMenu(false)}/>}
    </div>
  );
}
