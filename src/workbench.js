// The original workbench's directory, reading components and navigation.
// The host supplies the current notebook, references, and plain-text editing.
const Workbench=(()=>{
  const state={view:'card', openCompanies:new Set(),openGroups:new Set(), data:{}}
  const isMob=()=>window.matchMedia('(max-width:760px)').matches
  let appEl, mainWrap, appShell
  const ICO_TRI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const ICO_DOC = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>';
  const ICO_INFO = '<svg class="ico-info" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none"/></svg>';
  function buildNavHTML() {
    return state.data.sidebar_companies.map(co => {
      const coOpen = state.openCompanies.has(co.id);
      const totalCards = co.groups.reduce((n, g) => n + g.cards.length, 0);
      const groupsHTML = co.groups.map(grp => {
        const gOpen = state.openGroups.has(grp.id);
        const renderCardLi = (item, isSub = false) => {
          const active = state.view === 'card' && state.activeCardId === item.id;
          return `<li>
            <button type="button" class="nav-item${isSub ? ' is-sub' : ''}${active ? ' is-active' : ''}${item.muted ? ' is-muted' : ''}" data-card-id="${esc(item.id)}" aria-current="${active ? 'page' : 'false'}">
              <span class="nav-code">${esc(item.code)}</span>
              <span class="nav-txt">${esc(item.short)}</span>
            </button>
          </li>`;
        };
        const segments = [];
        for (const item of grp.cards) {
          const sg = item.subgroup || '';
          const last = segments[segments.length - 1];
          if (sg && last && last.subgroup === sg) {
            last.items.push(item);
          } else {
            segments.push({ subgroup: sg, items: [item] });
          }
        }
        const itemsHTML = segments.map(seg => {
          if (!seg.subgroup) {
            return seg.items.map(it => renderCardLi(it, false)).join('');
          }
          return `<li class="nav-subgroup">
            <div class="nav-subhead">${esc(seg.subgroup)}</div>
            <ul class="nav-sublist">${seg.items.map(it => renderCardLi(it, true)).join('')}</ul>
          </li>`;
        }).join('');
        if (co.groups.length === 1 && grp.title==='其他经历') {
          return `<ul class="grp-list">${itemsHTML}</ul>`;
        }
        return `<div class="grp-block${gOpen ? ' is-open' : ''}${grp.muted ? ' is-muted' : ''}">
          <button type="button" class="grp-head" data-toggle-grp="${esc(grp.id)}" aria-expanded="${gOpen}">
            <span>${esc(grp.title)}</span>
            <span>${grp.cards.length}</span>
          </button>
          <ul class="grp-list">${itemsHTML}</ul>
        </div>`;
      }).join('');

      return `<div class="co-block${coOpen ? ' is-open' : ''}">
        <button type="button" class="co-head" data-toggle-co="${esc(co.id)}" aria-expanded="${coOpen}">
          <span class="co-tri">${ICO_TRI}</span>
          <span class="co-name">${esc(co.name)}（${totalCards}）</span>
          <span class="co-period">${isMob() || !co.period ? '' : '项目 '}${esc(co.period)}</span>
        </button>
        <div class="co-body">${groupsHTML}</div>
      </div>`;
    }).join('');
  }

  function shortSecLabel(label) {
    const s = String(label || '').trim();
    if (!s) return '';
    if (!isMob() && /主要工作/.test(s)) return '主要工作';
    if (/背景|定位/.test(s)) return '背景';
    if (/痛点/.test(s)) return '痛点';
    if (/方案|重构方案/.test(s) && !/取舍|难点/.test(s)) return '方案';
    if (/负责|分工/.test(s)) return '职责';
    if (/取舍|难点|底座/.test(s)) return '取舍';
    if (/成果|落地/.test(s)) return '成果';
    if (/主要工作|核心举措/.test(s)) return '主要工作';
    if (/后续/.test(s)) return '后续';
    return s.replace(/[｜|（(].*$/, '').slice(0, 6);
  }

  function compactCardName(card) {
    const base = String(card?.title || '').split(/[｜|]/)[0].trim();
    const m = String(card?.kicker || '').match(/(\d{2})$/);
    return m ? `${m[1]} · ${base}` : base;
  }

  function getStickyOffset() {
    let offset = 16;

    const stickyNav = document.getElementById('card-sticky-nav');
    if (stickyNav) {
      const h = Math.round(stickyNav.getBoundingClientRect().height || 0);
      offset += Math.max(h, isMob() ? 36 : 44);
    }
    return offset;
  }

  function fitProjectJump(top) {

    const height=Math.ceil(top+mainWrap.clientHeight);
    appEl.style.removeProperty('--review-jump-height');
    if (height>mainWrap.scrollHeight) appEl.style.setProperty('--review-jump-height',height+'px');
  }

  function scrollToSection(anchorId) {
    const sec = appEl.querySelector(`.sec-block[data-sec-anchor="${CSS.escape(anchorId)}"]`);
    if (!sec) return;
    const wrapRect = mainWrap.getBoundingClientRect();
    const secRect = sec.getBoundingClientRect();
    const targetTop = Math.max(0, mainWrap.scrollTop + (secRect.top - wrapRect.top) - getStickyOffset());
    fitProjectJump(targetTop);
    mainWrap.scrollTo({top:targetTop,behavior:'instant'});
    setActiveJumpPill(anchorId);
  }

  function setActiveJumpPill(anchorId) {
    const btns = [...appEl.querySelectorAll('[data-jump-sec]')];
    if (!btns.length) return;
    btns.forEach(btn => {
      const act = btn.dataset.jumpSec === anchorId;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-current', act ? 'location' : 'false');
    });
  }

  function updateScrollSpy() {


    const secs = [...appEl.querySelectorAll('.sec-block[data-sec-anchor]')];
    if (secs.length < 2) return;
    const wrapRect = mainWrap.getBoundingClientRect();
    const threshold = getStickyOffset() + 28;
    const remaining=mainWrap.scrollHeight-mainWrap.scrollTop-mainWrap.clientHeight;
    const atBottom=mainWrap.scrollTop>0 && remaining<=2;
    let activeId = secs[0].dataset.secAnchor;
    if (atBottom && !appEl.style.getPropertyValue('--review-jump-height')) {
      activeId = secs[secs.length - 1].dataset.secAnchor;
    } else {
      for (const sec of secs) {
        const top = sec.getBoundingClientRect().top - wrapRect.top;
        if (top <= threshold) activeId = sec.dataset.secAnchor;
        else break;
      }
    }
    if (appEl.querySelector('[data-jump-sec].is-active')?.dataset.jumpSec!==activeId) setActiveJumpPill(activeId);
  }

  function renderJumpButtonsHtml(secItems) {
    if (!secItems || secItems.length < 2) return '';
    return secItems.map((it, idx) => `
      <button type="button" class="sec-jump-btn${idx === 0 ? ' is-active' : ''}" data-jump-sec="${esc(it.anchor)}" title="跳到「${esc(it.fullLabel)}」" aria-current="${idx === 0 ? 'location' : 'false'}">${esc(it.shortLabel)}</button>
    `).join('');
  }

  function normalizeSearch(text) {
    return String(text||'').normalize('NFKC').toLowerCase()
      .replace(/[‐‑‒–—−~～至到]/g,(x,i,s)=>/[\d%]\s*$/.test(s.slice(Math.max(0,i-4),i)) && /^\s*\d/.test(s.slice(i+1,i+5))?'-':x)
      .replace(/(\d)\s*%(?=\s*-\s*\d)/g,'$1')
      .replace(/(\d),(\d{3})(?!\d)/g,'$1$2')
      .replace(/a\s*\/\s*b/g,'ab').replace(/\s+/g,'').trim();
  }

  function formatInlineCore(text) {
    let s = esc(text);
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    return s;
  }

  function formatInlineMd(text) {
    const raw = String(text || '');
    const rx = /\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/g;
    let last = 0;
    let out = '';
    let m;
    while ((m = rx.exec(raw)) !== null) {
      if (m.index > last) out += formatInlineCore(raw.slice(last, m.index));
      const word = m[1].trim();
      const cleanWord = word.replace(/^\*\*|\*\*$/g, '').trim();
      const hk = (m[2] || cleanWord).replace(/^\*\*|\*\*$/g, '').trim();
      out += hk ? `<span data-hint="${esc(hk)}">${formatInlineCore(word)}</span>` : formatInlineCore(word);
      last = m.index + m[0].length;
    }
    if (last < raw.length) out += formatInlineCore(raw.slice(last));
    return out;
  }

  function buildNestedListHtml(entries) {
    if (!entries.length) return '';
    const indentStack = [entries[0].rawSpaces];
    const normalized = entries.map((entry, idx) => {
      if (idx > 0) {
        while (indentStack.length > 1 && entry.rawSpaces < indentStack[indentStack.length - 1]) {
          indentStack.pop();
        }
        if (entry.rawSpaces > indentStack[indentStack.length - 1] && indentStack.length < 3) {
          indentStack.push(entry.rawSpaces);
        }
      }
      return {
        level: indentStack.length - 1,
        kind: entry.kind,
        html: formatInlineMd(entry.text),
      };
    });

    const buf = [];
    const openLists = [];
    const openList = kind => {
      buf.push(`<${kind}>`);
      openLists.push({ kind, hasOpenLi: false });
    };
    const closeTopList = () => {
      const top = openLists.pop();
      if (top.hasOpenLi) buf.push('</li>');
      buf.push(`</${top.kind}>`);
    };

    for (const item of normalized) {
      if (!openLists.length || item.level > openLists.length - 1) {
        openList(item.kind);
        buf.push(`<li>${item.html}`);
        openLists[openLists.length - 1].hasOpenLi = true;
      } else {
        while (openLists.length - 1 > item.level) {
          closeTopList();
        }
        if (openLists[item.level].kind !== item.kind) {
          closeTopList();
          openList(item.kind);
        } else if (openLists[item.level].hasOpenLi) {
          buf.push('</li>');
        }
        buf.push(`<li>${item.html}`);
        openLists[item.level].hasOpenLi = true;
      }
    }
    while (openLists.length) closeTopList();
    return buf.join('');
  }

  function plainDraftToHtml(text) {
    const raw = String(text || '').replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '');
    if (!raw) return '';
    const lines = raw.split('\n');
    const out = [];
    let listEntries = [];
    let paraLines = [];

    const flushList = () => {
      if (listEntries.length) {
        out.push(buildNestedListHtml(listEntries));
        listEntries = [];
      }
    };
    const flushPara = () => {
      if (paraLines.length) {
        const joined = paraLines.join('<br>');
        out.push(`<p>${joined}</p>`);
        paraLines = [];
      }
    };

    for (const line of lines) {
      const expanded = line.replace(/\t/g, '  ');
      const trimmed = expanded.trim();
      if (!trimmed) {
        flushList();
        flushPara();
        continue;
      }
      const mList = expanded.match(/^( *)(?:([-•*])|(\d+)[.)])\s+(.*)$/);
      if (mList) {
        flushPara();
        listEntries.push({
          rawSpaces: mList[1].length,
          kind: mList[3] ? 'ol' : 'ul',
          text: mList[4].trim(),
        });
      } else if (/^>\s*/.test(trimmed)) {
        flushList();
        flushPara();
        out.push(`<p class="note-line">${formatInlineMd(trimmed.replace(/^>\s*/, ''))}</p>`);
      } else {
        flushList();
        paraLines.push(formatInlineMd(trimmed));
      }
    }
    flushList();
    flushPara();
    return out.join('');
  }

  function decorateBodyHints(bodyHtml, hintsMap, scopeId, inline = false) {
    if (!bodyHtml || !bodyHtml.includes('data-hint')) return bodyHtml || '';
    const box = document.createElement('div');
    box.innerHTML = bodyHtml;
    box.querySelectorAll('[data-hint]').forEach(el => {
      const hk = (el.getAttribute('data-hint') || '').trim();
      const rec = hintsMap && hk ? hintsMap[hk] : null;
      if (!rec || !rec.body_html) return;
      const btn = document.createElement(inline ? 'span' : 'button');
      if (inline) {
        btn.setAttribute('role', 'button');
        btn.tabIndex = 0;
      } else btn.type = 'button';
      btn.className = 'hint-trigger';
      btn.dataset.hintScope = scopeId;
      btn.dataset.hintKey = hk;
      btn.setAttribute('aria-expanded', 'false');
      btn.setAttribute('aria-label', `查看详情：${rec.title || hk}`);
      btn.innerHTML = `<span class="hint-word">${el.innerHTML}</span><span class="hint-q" aria-hidden="true">?</span>`;
      el.replaceWith(btn);
    });
    return box.innerHTML;
  }

  function setAnswerOpen(leaf, open) {
    const body = leaf.querySelector('.leaf-body');
    const btn = leaf.querySelector('.leaf-btn');
    if (!body || !btn) return;
    leaf.classList.toggle('is-open', open);
    body.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  }

  function syncSectionToggleLabel(sec) {
    if (!sec) return;
    const btn = sec.querySelector('[data-expand-sec]');
    if (!btn) return;
    const leaves = sectionLeaves(sec);
    btn.textContent = leaves.length && leaves.every(l => l.classList.contains('is-open')) ? '全部收起' : '全部展开';
  }

  function sectionLeaves(sec) {
    return [...sec.querySelectorAll('.leaf:not(.is-open-static)')].filter(el=>!el.closest('.section-questions'));
  }

  function renderLeaf(item,stacked=false,num=''){
    const dispTitle=item.title,dispCue=item.cue
    const scopeAttr=' data-node="'+esc(item.id)+'"'
    const dispBodyHtml=body(item)
    const editBtn=edit(item)
    const organic=actionsFor(item)
    if(item.mode==='open')return '<div class="leaf is-open-static"'+scopeAttr+'><div class="leaf-row"><b>'+esc(dispTitle)+'</b>'+editBtn+'</div><div class="leaf-body">'+dispBodyHtml+organic+'</div></div>'
    if (stacked) {
      return `<div class="leaf is-stacked"${scopeAttr}>
        <div class="leaf-row">

          <button type="button" class="leaf-btn" aria-expanded="false">
            <span class="pillar-num">${esc(num)}</span>
            <span class="leaf-tri">${ICO_TRI}</span>
            <span class="leaf-main">
              <span class="leaf-name">${esc(dispTitle)}</span>
              <span class="leaf-cue">${esc(dispCue)}</span>
            </span>
          </button>
          ${editBtn}
        </div>

        <div class="leaf-body" hidden>${dispBodyHtml}${organic}</div>
      </div>`;
    }
    return `<div class="leaf"${scopeAttr}>
      <div class="leaf-row">

        <button type="button" class="leaf-btn" aria-expanded="false">
          <span class="leaf-tri">${ICO_TRI}</span>
          <span class="leaf-name">${esc(dispTitle)}</span>
          <span class="leaf-cue">${esc(dispCue)}</span>
        </button>
        ${editBtn}
      </div>

      <div class="leaf-body" hidden>${dispBodyHtml}${organic}</div>
    </div>`;
  }


  let body,edit,actionsFor,followup
  function renderOverview(text) {
    const lines=String(text||'').split(/\n+/).map(s=>s.trim()).filter(Boolean);
    return lines.length?'<div class="overview">'+lines.map(l=>'<p>'+esc(l)+'</p>').join('')+'</div>':''
  }
  function renderPillars(pillars) {
    return pillars.map((p,idx)=>{
      const num=p.num||String(idx+1).padStart(2,'0')
      if(p.children&&p.children.length){
        const headHtml=`<div class="pillar-head"><span class="pillar-num">${esc(num)}</span>
          <span class="pillar-title">${esc(p.title)}</span>${edit(p)}
        </div>${p.goal ? `<p class="pillar-goal">${esc(p.goal)}</p>` : ''}`
        const childrenHtml=p.children.map(ch=>renderLeaf(ch)+followup(ch)).join('')
        return `<div class="pillar" data-node="${esc(p.id)}">${headHtml}<div class="children">${childrenHtml}</div>${actionsFor(p)}</div>`+followup(p)
      }
      return renderLeaf(p,true,num)+followup(p)
    }).join('')
  }
  function renderSectionsList(sections) {
    return (sections||[]).map((sec,sIdx)=>{
      let body=renderOverview(sec.overview)
      const hasCollapsibleLeaves = Boolean(
        (sec.pillars || []).some(p => (p.children && p.children.length ? p.children.some(ch => ch.mode !== 'open') : p.mode !== 'open'))
        || (sec.items || []).some(it => it.mode !== 'open')
      );
      if (sec.pillars && sec.pillars.length) {
        body += renderPillars(sec.pillars);
      } else if (sec.items && sec.items.length) {
        const useStacked = sec.items.some(it => (it.title || '').length > 13) || sec.kind === 'tradeoffs' || sec.kind === 'outcomes';
        body += sec.items.map((it, i) => {
          const num = it.num || (sec.kind === 'tradeoffs' ? `T${i + 1}` : String(i + 1).padStart(2, '0'));
          return renderLeaf(it,useStacked,num)+followup(it)
        }).join('')
      }
      return `<section class="sec-block${sIdx===0?' is-first':''}" data-node="${esc(sec.id)}" data-sec-anchor="sec-${sIdx}" data-sec-label="${esc(sec.label)}">
        <div class="sec-row"><span class="sec-head-left"><span class="sec-lbl">${esc(sec.label)}</span>${edit(sec)}</span>
        <span class="sec-head-right">${hasCollapsibleLeaves?'<button type="button" class="sec-act" data-expand-sec>全部展开</button>':''}</span></div>
        ${body}${actionsFor(sec)}</section>${followup(sec)}`
    }).join('')
  }
  function renderSectionsBody(card, tools, lead='') {
    const secItems = (card.sections || []).map((s, idx) => ({
      anchor: `sec-${idx}`,
      fullLabel: s.label || '',
      shortLabel: shortSecLabel(s.label || ''),
    }));
    const hasJumps = secItems.length >= 2;
    const stickyBarHtml = `
      <div class="sticky-nav-bar${hasJumps ? '' : ' is-empty-top'}" id="card-sticky-nav">
        <button type="button" class="snb-brand" data-scroll-top title="回到顶部：${esc(card.title || '')}">${esc(compactCardName(card))}</button>
        ${hasJumps ? `<nav class="snb-jumps" aria-label="本页章节速跳">${renderJumpButtonsHtml(secItems)}</nav>` : '<div class="snb-spacer"></div>'}
        <div class="snb-acts">${tools}</div>
      </div>
    `;
    return stickyBarHtml+lead+renderSectionsList(card.sections)
  }
  function build(companies, active,card,callbacks){
    state.data.sidebar_companies=companies
    state.activeCardId=active
    for(const co of companies){
      if(co.groups.some(g=>g.cards.some(c=>c.id===active))||companies.length===1||(!active&&co===companies[0]))state.openCompanies.add(co.id)
      for(const g of co.groups)if(!state.closed?.has(g.id)||g.cards.some(c=>c.id===active))state.openGroups.add(g.id)
    }
    ;({body,edit,actionsFor,followup}=callbacks)
    return {tree:buildNavHTML(),text:card?renderSectionsBody(card,callbacks.tools,callbacks.lead):''}
  }
  function bind(){
    appEl=document.getElementById('app')
    appShell=document.getElementById('app-shell')
    mainWrap=document.getElementById('main-wrap')
    mainWrap.onscroll=()=>{appShell.classList.toggle('is-scrolled',mainWrap.scrollTop>72);updateScrollSpy()}
    appShell.querySelectorAll('[data-toggle-co],[data-toggle-grp]').forEach(btn=>{
      btn.onclick=()=>{
        const co=btn.dataset.toggleCo,id=co||btn.dataset.toggleGrp
        const set=co?state.openCompanies:state.openGroups
        const open=btn.parentElement.classList.toggle('is-open')
        btn.setAttribute('aria-expanded',String(open))
        if(open)set.add(id);else set.delete(id)
        if(!co){state.closed||=new Set();if(open)state.closed.delete(id);else state.closed.add(id)}
      }
    })
    appEl.querySelectorAll('[data-scroll-top]').forEach(btn=>btn.onclick=()=>mainWrap.scrollTo({top:0,behavior:'smooth'}))
    appEl.querySelectorAll('[data-jump-sec]').forEach(btn=>btn.onclick=()=>scrollToSection(btn.dataset.jumpSec))
    appEl.querySelectorAll('.leaf-btn').forEach(btn=>{
      btn.onclick=()=>{
        const leaf=btn.closest('.leaf')
        setAnswerOpen(leaf,!leaf.classList.contains('is-open'))
        syncSectionToggleLabel(leaf.closest('.sec-block'))
      }
    })
    appEl.querySelectorAll('[data-expand-sec]').forEach(btn => {
      btn.onclick = () => {
        const sec = btn.closest('.sec-block');
        const leaves = sectionLeaves(sec);
        const anyClosed = leaves.some(l => !l.classList.contains('is-open'));
        leaves.forEach(l => setAnswerOpen(l, anyClosed));
        btn.textContent = anyClosed ? '全部收起' : '全部展开';
      };
    });


    mainWrap.onscroll()
  }
  function reveal(id){
    const el=appEl.querySelector('[data-node="'+CSS.escape(id)+'"]')
    if(!el)return
    if(el.matches('.leaf'))setAnswerOpen(el,true)
    syncSectionToggleLabel(el.closest('.sec-block'))
    const top=Math.max(0,mainWrap.scrollTop+el.getBoundingClientRect().top-mainWrap.getBoundingClientRect().top-getStickyOffset()-22)
    fitProjectJump(top)
    mainWrap.scrollTop=top
    mainWrap.onscroll()
  }
  return {build,bind,reveal,normalizeSearch,plainDraftToHtml,decorateBodyHints,setAnswerOpen,syncSectionToggleLabel,ICO_INFO,ICO_DOC}
})()
