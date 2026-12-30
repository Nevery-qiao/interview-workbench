/* Interview Notes · Project library, preparation sessions and original-text reader. */
(() => {
  'use strict';

  const ICO_TRI = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>';
  const ICO_DOC = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>';
  const ICO_PHONE = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M11 18h2"/></svg>';
  const ICO_INFO = '<svg class="ico-info" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none"/></svg>';
  const ICO_EDIT = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  const ICO_FAQ = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.4 9.2a2.6 2.6 0 1 1 3.7 2.3c-.9.5-1.1 1-1.1 2"/><circle cx="12" cy="16.8" r="0.9" fill="currentColor" stroke="none"/></svg>';

  const state = {
    data: null,
    cardMap: new Map(),
    flatCardIds: [],
    view: 'card',
    activeCardId: '',
    activeTabByCard: {},
    activeFaqGroup: 'all',
    faqReader: null,
    faqFilterCardId: '',
    faqScrollTop: 0,
    cameFromResume: false,
    cameFromFaq: null,
    returnCardCtx: null,
    returnCardToFaqCtx: null,
    resumeScrollTop: 0,
    openCompanies: new Set(),
    openGroups: new Set(),
    groupsSeeded: false,
    drawerListIds: [],
    drawerReqSeq: 0,
    searchTimer: null,
    searchAbort: null,
    draftSearchPending: false,
    draftSearchError: '',
    draftSearchHits: [],
    searchSelectedIdx: -1,
    lastFocused: null,
    freshCheckAt: 0,
    freshChecking: false,
    // Inline Draft Mode (D23: uncommitted drafts isolated in data/draft_edits.json)
    editMode: false,
    draftEdits: {},
    activeEditKey: null,
    editTargets: new Map(),
    editSaving: false,
    // L2.5 Inline Question-Mark Hints (D34: Desktop Hover/Pin Popover + Mobile Sheet)
    hintRegistry: new Map(),
    hintSeq: 0,
    hintActiveTrigger: null,
    hintPinned: false,
    hintShowTimer: null,
    hintHideTimer: null,
  };

  // DOM refs
  const appShell = document.getElementById('app-shell');
  const mainWrap = document.getElementById('main-wrap');
  const appEl = document.getElementById('app');
  const sbNav = document.getElementById('sb-nav');
  const mobNav = document.getElementById('mob-nav');
  const modeCardsBtn = document.getElementById('mode-cards');
  const modeFaqBtn = document.getElementById('mode-faq');
  const dirSheetKicker = document.getElementById('dir-sheet-kicker');
  const dirSheetTitle = document.getElementById('dir-sheet-title');
  const mobHead = document.getElementById('mob-head');
  const mobHeadKicker = document.getElementById('mob-head-kicker');
  const mobHeadTitle = document.getElementById('mob-head-title');
  // Upgrade #mob-head into a 2-column bar (clickable title-to-top + compact sticky edit/diff actions)
  const mobHeadInfo = document.createElement('button');
  mobHeadInfo.type = 'button';
  mobHeadInfo.className = 'mob-head-info';
  mobHeadInfo.title = '回到顶部';
  mobHeadInfo.appendChild(mobHeadKicker);
  mobHeadInfo.appendChild(mobHeadTitle);
  const mobHeadActs = document.createElement('div');
  mobHeadActs.className = 'mob-head-acts';
  mobHead.innerHTML = '';
  mobHead.appendChild(mobHeadInfo);
  mobHead.appendChild(mobHeadActs);
  mobHeadInfo.onclick = () => mainWrap.scrollTo({ top: 0, behavior: readingMotion() });
  const mobBtnDir = document.getElementById('mob-btn-dir');
  const mobBtnFaq = document.getElementById('mob-btn-faq');
  const mobBtnFaqTxt = document.getElementById('mob-btn-faq-txt');
  const mobBtnView = document.getElementById('mob-btn-view');
  const mobBtnViewTxt = document.getElementById('mob-btn-view-txt');
  const mobBtnSearch = document.getElementById('mob-btn-search');

  const dirBg = document.getElementById('dir-bg');
  const dirSheet = document.getElementById('dir-sheet');
  const dBg = document.getElementById('d-bg');
  const drawer = document.getElementById('drawer');
  const dKicker = document.getElementById('d-kicker');
  const dTitle = document.getElementById('d-title');
  const dMeta = document.getElementById('d-meta');
  const dDocTabs = document.getElementById('d-doc-tabs');
  const dToc = document.getElementById('d-toc');
  const dBody = document.getElementById('d-body');
  const dFoot = document.getElementById('d-foot');
  const dPrev = document.getElementById('d-prev');
  const dNext = document.getElementById('d-next');
  const dPrevTxt = document.getElementById('d-prev-txt');
  const dNextTxt = document.getElementById('d-next-txt');
  const dCounter = document.getElementById('d-counter');

  const sBg = document.getElementById('s-bg');
  const sModal = document.getElementById('s-modal');
  const sInput = document.getElementById('s-input');
  const sClear = document.getElementById('s-clear');
  const sBody = document.getElementById('s-body');

  const lightbox = document.getElementById('lightbox');
  const lbImgSlot = document.getElementById('lb-img-slot');
  const lbCap = document.getElementById('lb-cap');

  // Dynamically mount L2.5 Inline Hint Desktop Popover & Mobile Bottom Sheet inside #app-shell (zero index.html edits)
  const hintPop = document.createElement('div');
  hintPop.className = 'hint-pop';
  hintPop.id = 'hint-pop';
  hintPop.setAttribute('role', 'dialog');
  hintPop.setAttribute('aria-label', '词条详情');
  hintPop.hidden = true;
  hintPop.innerHTML = `
    <div class="hp-head">
      <span class="hp-title" id="hp-title"></span>
      <span class="hp-pin-tag" id="hp-pin-tag" hidden>已固定</span>
      <button type="button" class="hp-close" id="hp-close" aria-label="关闭详情">×</button>
    </div>
    <div class="hp-body" id="hp-body"></div>
  `;
  const hintBg = document.createElement('div');
  hintBg.className = 'overlay-bg hint-bg';
  hintBg.id = 'hint-bg';
  hintBg.hidden = true;
  const hintSheet = document.createElement('div');
  hintSheet.className = 'hint-sheet';
  hintSheet.id = 'hint-sheet';
  hintSheet.setAttribute('role', 'dialog');
  hintSheet.setAttribute('aria-modal', 'true');
  hintSheet.setAttribute('aria-labelledby', 'hs-title');
  hintSheet.hidden = true;
  hintSheet.innerHTML = `
    <div class="sheet-drag-zone" id="hs-drag-zone">
      <div class="sheet-handle" aria-hidden="true"></div>
      <header class="hs-head">
        <div>
          <div class="hs-kicker">补充说明</div>
          <h2 class="hs-title" id="hs-title"></h2>
        </div>
        <button type="button" class="icon-close" id="hs-close" aria-label="关闭详情">× 关闭</button>
      </header>
    </div>
    <div class="hs-body" id="hs-body"></div>
    <footer class="hs-foot">
      <button type="button" class="sheet-primary-btn" id="hs-foot-close">返回正文</button>
    </footer>
  `;
  appShell.appendChild(hintPop);
  appShell.appendChild(hintBg);
  appShell.appendChild(hintSheet);
  const hpTitle = hintPop.querySelector('#hp-title');
  const hpPinTag = hintPop.querySelector('#hp-pin-tag');
  const hpBody = hintPop.querySelector('#hp-body');
  const hsTitle = hintSheet.querySelector('#hs-title');
  const hsBody = hintSheet.querySelector('#hs-body');

  function readingMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
  }

  function isMob() {
    return window.innerWidth <= 900 || document.body.classList.contains('is-mobile-sim');
  }

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function rememberFocus() {
    if (document.activeElement && document.activeElement !== document.body) {
      state.lastFocused = document.activeElement;
    }
  }
  function restoreFocus() {
    const el = state.lastFocused;
    state.lastFocused = null;
    if (el && typeof el.focus === 'function' && document.contains(el)) {
      try { el.focus({ preventScroll: true }); } catch (_) {}
    }
  }

  /* ===================================================================
     CENTRALIZED OVERLAY LIFECYCLE (P0-3: Zero overlay stacking bugs!)
     =================================================================== */
  function closeLightbox(restore = false) {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lbImgSlot.innerHTML = '';
    if (restore) restoreFocus();
  }

  function closeDrawer(restore = false) {
    state.drawerReqSeq += 1;
    if (drawer.hidden) return;
    if (citationReader) {
      citationReader = null;
      drawer.classList.remove('citation-drawer');
      dBg.classList.remove('citation-backdrop');
      dBody.removeAttribute('tabindex');
      dBody.replaceChildren();
      dMeta.replaceChildren();
    }
    if (refPanel) {
      refPanel = null;
      drawer.classList.remove('wb-ref-drawer');
      dNext.hidden = dPrev.hidden = dCounter.hidden = false;
      dBody.replaceChildren();
    }
    dBg.hidden = true;
    drawer.hidden = true;
    dBody.classList.remove('prose');
    dToc.hidden = true;
    dDocTabs.hidden = true;
    dMeta.hidden = true;
    if (restore) restoreFocus();
  }

  function closeDirSheet(restore = false) {
    if (dirSheet.hidden) return;
    dirBg.hidden = true;
    dirSheet.hidden = true;
    if (restore) restoreFocus();
  }

  // Session-local search UI only. Never write queries into browser history,
  // persistent preferences or the workbench data.
  const lastSearches=new Map();
  function searchArea() {
    return sessionGroup() || state.view==='resume' && book.current && desk.lastVisit.has(desk.group) ? studyUrl(book.current) : 'library';
  }
  function closeSearch(restore = false) {
    if (state.searchAbort) { state.searchAbort.abort(); state.searchAbort = null; }
    clearTimeout(state.searchTimer);
    if (sModal.hidden) return;
    if (desk.searchArea) {
      lastSearches.set(desk.searchArea,{query:sInput.value,scope:desk.scope,chip:desk.chip,
        limit:desk.limit,expanded:desk.mobileCounts,index:state.searchSelectedIdx,scroll:sBody.scrollTop});
    }
    // WebKit may keep a hidden search input focused until the next render.
    // Release it immediately so the next / reaches the reading page.
    if (sModal.contains(document.activeElement)) document.activeElement.blur();
    sBg.hidden = true;
    sModal.hidden = true;
    if (restore) restoreFocus();
  }

  function clearHintTimers() {
    if (state.hintShowTimer) { clearTimeout(state.hintShowTimer); state.hintShowTimer = null; }
    if (state.hintHideTimer) { clearTimeout(state.hintHideTimer); state.hintHideTimer = null; }
  }

  function closeHintOverlay(restore = false) {
    clearHintTimers();
    if (hintPop.classList.contains('citation-peek')) hideCitationPeek();
    if (state.hintActiveTrigger) {
      state.hintActiveTrigger.classList.remove('is-active');
      state.hintActiveTrigger.setAttribute('aria-expanded', 'false');
      state.hintActiveTrigger = null;
    }
    state.hintPinned = false;
    hpPinTag.hidden = true;
    const wasSheetOpen = !hintSheet.hidden;
    hintPop.hidden = true;
    hintBg.hidden = true;
    hintSheet.hidden = true;
    if (restore && wasSheetOpen) restoreFocus();
  }

  function positionHintPopover(triggerEl) {
    if (!triggerEl || hintPop.hidden || !document.contains(triggerEl)) return;
    const rect = triggerEl.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight) {
      closeHintOverlay(false);
      return;
    }
    hintPop.style.left = '14px';
    hintPop.style.top = '14px';
    const popW = hintPop.offsetWidth || 340;
    const popH = hintPop.offsetHeight || 160;
    const margin = 14;
    let left = rect.left;
    if (left + popW > window.innerWidth - margin) left = window.innerWidth - popW - margin;
    if (left < margin) left = margin;

    let top = rect.bottom + 8;
    if (top + popH > window.innerHeight - margin && rect.top > window.innerHeight - rect.bottom) {
      top = Math.max(margin, rect.top - popH - 8);
    }
    hintPop.style.left = `${Math.round(left)}px`;
    hintPop.style.top = `${Math.round(Math.max(margin, Math.min(top, window.innerHeight - popH - margin)))}px`;
  }

  function showHintForTrigger(triggerEl, { pin = false } = {}) {
    if (!triggerEl) return;
    const scope = triggerEl.dataset.hintScope || '';
    const hKey = triggerEl.dataset.hintKey || '';
    const rec = state.hintRegistry.get(scope)?.[hKey];
    if (!rec || !rec.body_html) return;

    clearHintTimers();
    if (isMob()) {
      closeAllOverlays();
      rememberFocus();
      state.hintActiveTrigger = triggerEl;
      triggerEl.classList.add('is-active');
      triggerEl.setAttribute('aria-expanded', 'true');
      hsTitle.textContent = rec.title || hKey;
      hsBody.innerHTML = rec.body_html;
      hsBody.scrollTop = 0;
      hintBg.hidden = false;
      hintSheet.hidden = false;
      requestAnimationFrame(() => document.getElementById('hs-foot-close')?.focus({ preventScroll: true }));
      return;
    }

    if (hintPop.classList.contains('citation-peek')) hideCitationPeek();
    if (state.hintActiveTrigger && state.hintActiveTrigger !== triggerEl) {
      state.hintActiveTrigger.classList.remove('is-active');
      state.hintActiveTrigger.setAttribute('aria-expanded', 'false');
    }
    state.hintActiveTrigger = triggerEl;
    state.hintPinned = Boolean(pin);
    triggerEl.classList.add('is-active');
    triggerEl.setAttribute('aria-expanded', 'true');
    hpTitle.textContent = rec.title || hKey;
    hpPinTag.hidden = !state.hintPinned;
    hpBody.innerHTML = rec.body_html;
    hpBody.scrollTop = 0;
    hintPop.hidden = false;
    positionHintPopover(triggerEl);
  }

  function scheduleHideHint(delayMs = 170) {
    if (state.hintPinned || isMob()) return;
    clearHintTimers();
    state.hintHideTimer = setTimeout(() => {
      if (!state.hintPinned) closeHintOverlay(false);
    }, delayMs);
  }

  function bindHintTriggers() {
    appEl.querySelectorAll('.hint-trigger').forEach(trig => {
      if (trig.dataset.hintBound) return;
      trig.dataset.hintBound = '1';
      if (trig.matches('span[role="button"]')) {
        trig.onkeydown = event => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          if (!event.repeat) trig.click();
        };
      }
      trig.addEventListener('mouseenter', () => {
        if (isMob()) return;
        if (state.hintPinned && state.hintActiveTrigger && state.hintActiveTrigger !== trig) return;
        clearHintTimers();
        state.hintShowTimer = setTimeout(() => {
          if (!state.hintPinned) showHintForTrigger(trig, { pin: false });
        }, 110);
      });
      trig.addEventListener('mouseleave', () => {
        if (!isMob()) scheduleHideHint(180);
      });
      trig.addEventListener('focus', () => {
        if (!isMob() && !state.hintPinned) showHintForTrigger(trig, { pin: false });
      });
      trig.addEventListener('blur', () => {
        if (!isMob()) scheduleHideHint(150);
      });
      trig.addEventListener('click', e => {
        e.stopPropagation();
        if (isMob()) {
          showHintForTrigger(trig, { pin: true });
          return;
        }
        if (state.hintPinned && state.hintActiveTrigger === trig && !hintPop.hidden) {
          closeHintOverlay(false);
        } else {
          showHintForTrigger(trig, { pin: true });
        }
      });
    });
  }

  function closeAllOverlays() {
    closeProjectPanel();
    closeHintOverlay(false);
    closeLightbox(false);
    closeSearch(false);
    closeDrawer(false);
    closeDirSheet(false);
  }

  window.WorkbenchDeepDive = {
    isOpen: () => !drawer.hidden,
    close: () => closeDrawer(true),
  };

  /* ===================================================================
     HASH ROUTING & NAVIGATION (P1-2 unified order + P1-6 pushState)
     =================================================================== */
  function resolveCardTarget(cardId, explicitTabId = '') {
    const aliases = state.data?.card_aliases || {};
    const hit = aliases[cardId];
    if (hit) {
      return { cardId: hit.card_id, tabId: explicitTabId || hit.tab_id || '' };
    }
    return { cardId, tabId: explicitTabId || '' };
  }

  // Keep cross-view returns in this tab. Only study reading positions persist locally.
  const desk = {
    group: '', resumeChoices: new Map(), places: new Map(), lastVisit: new Map(),
    resumeId: '', displayed: '', historyId:0, nextHistoryId:0, historyPlaces:new Map(),
  };
  const libraryLinks=JSON.parse(document.getElementById('workbench-study').textContent);
  let studyLinks=libraryLinks;

  // The archive, question library and resume are views over the published
  // material. Article IDs (including existing shared #faq links) stay stable.
  const book = {
    sessions:[], byGroup:new Map(), current:null, route:'', archived:new Set(),
    storage:workspacePrefix+'study.v2.', timer:0,
  };
  function readPreference(key) {
    try { return JSON.parse(localStorage.getItem(book.storage+key)); }
    catch { return null; }
  }
  function writePreference(key,value) {
    try { localStorage.setItem(book.storage+key,JSON.stringify(value));return true; }
    catch { return false; }
  }

  function buildSessionCatalog(payload) {
    const groups=payload.faq?.groups || [];
    book.sessions=[];
    book.byGroup.clear();
    const add=meta=>{
      const owned=meta.groups.map(key=>groups.find(g=>g.id===key))
        .filter(g=>g?.items.length && !book.byGroup.has(g.id));
      if (!owned.length) return;
      const entries=owned.flatMap(group=>group.items.map(item=>({group,item})));
      const session={...meta,groups:owned,entries};
      book.sessions.push(session);
      for (const g of owned) book.byGroup.set(g.id,session);
    };
    for (const session of studyLinks.sessions) add(session);
    const stored=readPreference('archived');
    book.archived=new Set(Array.isArray(stored)?stored.filter(id=>book.sessions.some(s=>s.id===id)):[]);
    const last=readPreference('last');
    book.current=book.sessions.find(s=>s.id===book.current?.id)
      || book.sessions.find(s=>s.id===last && !book.archived.has(s.id))
      || book.sessions.find(s=>!book.archived.has(s.id)) || null;
    for (const session of book.sessions) {
      const rec=readPreference('case.'+session.id);
      const primary=session.groups[0].id;
      if (validStudyHash(session,rec?.origin) && !desk.lastVisit.has('source-origin/'+session.id)) {
        desk.lastVisit.set('source-origin/'+session.id,rec.origin);
        if (validPlace(rec.originPlace)) desk.places.set(rec.origin,rec.originPlace);
      }
      if (rec?.resume && payload.resumes?.some(doc=>doc.id===rec.resume)) desk.resumeChoices.set(primary,rec.resume);
      if (validStudyHash(session,rec?.hash) && !desk.lastVisit.has(primary)) {
        desk.lastVisit.set(primary,rec.hash);
        if (validPlace(rec.place)) desk.places.set(rec.hash,rec.place);
      }
    }
    desk.group=book.current?.groups[0]?.id || '';
  }

  function validPlace(place) {
    return place && place.version===state.data.built_at && Number.isFinite(place.top)
      && ['leaves','details','meta'].every(k=>Array.isArray(place[k]) && place[k].every(Number.isInteger))
      && (!place.reader || typeof place.reader==='object' && (!place.reader.key || typeof place.reader.key==='string')
          && (!place.reader.expanded || Array.isArray(place.reader.expanded)));
  }
  function validStudyHash(session,hash) {
    if (typeof hash!=='string' || !session || hash.length>900) return false;
    const route=currentReviewAddress(hash).split('?')[0];
    if ([studyUrl(session),studyUrl(session)+'/career'].includes(route)) return true;
    if (parseCaseProject(session,route) || caseQuestionAt(session,route)) return true;
    if (route.includes('%')) return false;
    return session.entries.some(({group,item})=>{
      const start='#faq/group/'+group.id;
      const entry=start+'/item/'+item.id;
      if (route===start || route===entry) return true;
      if (route.startsWith(entry+'/tab/')) return reviewPages(item,state.data.cards).some(t=>entry+'/tab/'+t.id===route);
      return item.children?.some(q=>entry+'/question/'+q.id===route);
    });
  }

  function studyUrl(session) { return '#prep/'+session.id; }
  // A shared FAQ remains owned by the library. Only its reading address
  // carries the current interview, never a separate copy of the answer.
  function caseQuestionAt(session,route) {
    const prefix=studyUrl(session)+'/faq/group/';
    if (!route.startsWith(prefix)) return null;
    const [gid,step,id,part,qid,...rest]=route.slice(prefix.length).split('/');
    if (step!=='item' || rest.length || book.byGroup.has(gid)) return null;
    const group=state.data.faq.groups.find(g=>g.id===gid);
    const item=group?.items.find(i=>i.id===id);
    if (!item || item.review_card || item.review_home) return null;
    if (part===undefined) return {group,item,question:item};
    const child=part==='question' && item.children?.find(q=>q.id===qid);
    return child ? {group,item,question:child} : null;
  }
  function caseQuestionOpen() {
    return state.view==='faq' && !state.faqFilterCardId && !!book.materialGroup &&
      state.activeFaqGroup===book.materialGroup && !book.byGroup.has(state.activeFaqGroup);
  }
  function sessionGroup() {
    if (caseQuestionOpen() || state.view==='study' && book.route!=='all') return book.current?.groups[0];
    if (state.view!=='faq' || state.faqFilterCardId) return null;
    return book.byGroup.get(state.activeFaqGroup)?.groups[0] || null;
  }
  function area() {
    if (state.view==='study' || sessionGroup() || state.activeFaqGroup==='all-prep' && state.view==='faq') return 'prep';
    if (state.view==='start' || state.view==='catalog' || state.view==='card' || (state.view==='faq' && state.faqFilterCardId)) return 'cards';
    if (state.view==='resume') return 'resume';
    return 'faq';
  }
  function lastStudyPage(session=book.current) {
    if (!session) return state.flatCardIds[0]?'#'+state.flatCardIds[0]:'#library';
    const hash=desk.lastVisit.get(session.groups[0].id);
    return validStudyHash(session,hash)?hash:studyUrl(session);
  }
  function sessionTitle(session) {
    return session ? [session.name,session.round || session.role].filter(Boolean).join(' · ') : '';
  }
  function chooseSession(session) {
    book.current=session;
    desk.group=session?.groups[0]?.id || '';
  }
  function rememberArea(hash,place) {
    if (!place) return;
    if (state.view==='start') return;
    if (sessionGroup() && validStudyHash(book.current,hash)) {
      const key='case.'+book.current.id;
      // Save only reading UI state, never answers, editor input or queries.
      const from=desk.lastVisit.get('source-origin/'+book.current.id);
      const origin=caseProjectOpen() && validStudyHash(book.current,from)?from:undefined;
      const position=p=>p && ({
        version:p.version,view:p.view,top:p.top,side:p.side,
        leaves:p.leaves,details:p.details,meta:p.meta,points:p.points,
        reader:p.reader && {key:p.reader.key,projectId:p.reader.projectId,tabId:p.reader.tabId,
          outline:p.reader.outline,expanded:p.reader.expanded}
      });
      const record={hash,resume:desk.resumeChoices.get(desk.group),place:position(place),
        origin,originPlace:position(desk.places.get(origin))};
      if (writePreference(key,record) && !book.archived.has(book.current.id)) writePreference('last',book.current.id);
    } else if (area()==='faq') desk.lastVisit.set('questions',hash);
    else if (state.view==='card') {
      desk.lastVisit.set('cards',hash);
      const company=state.cardMap.get(state.activeCardId)?.company_id;
      if (company) desk.lastVisit.set('company/'+company,hash);
    }
  }
  function trackStudy() {
    if (isMob() || !state.data || (!sessionGroup() && state.view!=='resume') || state.editMode || !desk.displayed) return;
    clearTimeout(book.timer);
    const key=desk.displayed;
    book.timer=setTimeout(()=>{
      if (!document.hidden && key===location.hash && desk.displayed===key) rememberReading(key);
    },230);
  }
  function finishReading() {
    clearTimeout(book.timer);
    if (desk.displayed && desk.displayed===location.hash && (sessionGroup() || state.view==='resume')) rememberReading();
  }
  mainWrap.addEventListener('scroll',trackStudy,{passive:true});
  appEl.addEventListener('toggle',trackStudy,true);
  appEl.addEventListener('click',trackStudy);
  window.addEventListener('pagehide',finishReading);
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) finishReading(); });

  function parseWorkspace(raw) {
    book.materialGroup='';
    if (demo && raw==='start') {
      state.view='start';
      state.activeFaqGroup='all';
      state.faqFilterCardId='';
      state.activeCardId='book';
      return true;
    }
    if (isMob() && !raw && state.flatCardIds.length) return false;
    if (!raw) {
      const landing=lastStudyPage();
      history.replaceState(null,'',landing);
      parseHash();
      return true;
    }
    if (raw==='library' && !state.flatCardIds.length) {
      state.view='catalog';
      state.activeFaqGroup='all';
      state.faqFilterCardId='';
      return true;
    }
    if (raw==='questions') {
      state.view='library';
      state.activeFaqGroup='all';
      state.faqFilterCardId='';
      return true;
    }
    if (raw!=='prep' && !raw.startsWith('prep/')) return false;
    const [,id,section]=raw.split('/');
    const session=book.sessions.find(s=>s.id===id);
    if (session) chooseSession(session);
    state.view='study';
    state.activeFaqGroup=desk.group;
    state.faqFilterCardId='';
    const shared=session && caseQuestionAt(session,'#'+raw);
    if (shared) {
      const {group,item,question}=shared;
      book.project=null;
      book.materialGroup=group.id;
      state.view='faq';
      state.activeFaqGroup=group.id;
      state.faqReader={projectId:item.id,key:questionKey(group,item,question)};
      return true;
    }
    book.project=session && parseCaseProject(session,'#'+raw);
    if (book.project) {
      const existing=preparedPage(session,book.project.id,book.project.tab);
      if (existing) {
        history.replaceState(null,'',existing.hash+location.hash.slice(raw.length+1));
        book.project=null;
        parseHash();
        return true;
      }
      const previous=desk.lastVisit.get(desk.group);
      if (validStudyHash(session,previous) && !parseCaseProject(session,previous.split('?')[0])) {
        desk.lastVisit.set('source-origin/'+session.id,previous);
      }
      book.route='project';
      return true;
    }
    book.route=!session?'all':section==='career'?'career':'overview';
    return true;
  }
  function visit(hash,restore=true) {
    if (!hash || state.activeEditKey || state.editSaving) return;
    rememberReading();
    if (location.hash!==hash) history.pushState(null,'',hash);
    displayRoute(restore);
  }
  function resumeStudy() { visit(book.current ? lastStudyPage() : '#prep'); }

  function entriesFor(session) {
    // Keep original section numbers, but make paging follow the grouped study list.
    return session.entries.filter(({item})=>!item.review_home)
      .sort((a,b)=>Number(Boolean(b.item.review_card))-Number(Boolean(a.item.review_card)));
  }
  function entryName(group,item) {
    return item.project_label || (isPrepFaqGroup(group) ? (group.short || group.title).replace(/^\d+\s*/,'') : item.short || item.title);
  }
  function entryUrl(group,item) {
    return '#faq/group/'+group.id+'/item/'+item.id;
  }
  function sourceLabel(gid) {
    const session=book.byGroup.get(gid);
    if (session) return sessionTitle(session);
    const group=state.data.faq.groups.find(g=>g.id===gid);
    return isTopicFaqGroup(group)?'通用方法':'常见问题';
  }
  function selectScene(id) {
    const session=book.sessions.find(s=>s.id===id);
    if (session) visit(lastStudyPage(session));
  }
  function studyLink(hash,label,cls='',title='') {
    return '<a class="'+cls+'" href="'+esc(hash)+'" data-workspace-link'+(title?' title="'+esc(title)+'"':'')+'>'+esc(label)+'</a>';
  }
  function resumeControl(label='查看简历') {
    return '<button type="button" class="show-resume" data-study-resume>'+ICO_DOC+'<span>'+esc(label)+'</span></button>';
  }
  function currentProject() {
    if (state.view!=='faq' || !sessionGroup()) return null;
    const group=state.data.faq.groups.find(g=>g.id===state.activeFaqGroup);
    return group && interviewItemFor(group,state.faqReader || {});
  }
  function isOrdinaryClick(e) {
    return e.button===0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
  }
  appShell.addEventListener('click',e=>{
    if (!isOrdinaryClick(e)) return;
    if (isMob()) {
      if (e.target.closest('[data-study-resume]')) selectResume();
      return;
    }
    const link=e.target.closest('[data-workspace-link]');
    if (link) {
      e.preventDefault();
      const fromLookup=link.hasAttribute('data-case-project') || link.hasAttribute('data-reading-link');
      if (fromLookup) {
        if (!leaveEditor()) return;
        if (state.editMode) state.editMode=false;
        if (sBody.contains(link)) state.searchSelectedIdx=[...sBody.querySelectorAll('.res-item')].indexOf(link);
        closeAllOverlays();
      }
      if ((projectPanel.contains(link) || fromLookup) && sessionGroup() &&
          (link.getAttribute('aria-current')==='page' || link.hash===location.hash)) {
        closeProjectPanel(true);
        if (fromLookup && link.hash===location.hash) revealLinkedReference();
        return;
      }
      // Moving from the citation drawer to the same chapter must not
      // collapse the question the reader is comparing with the paragraph.
      const compare=link.dataset.compare && link.hash.split('?')[0]===location.hash.split('?')[0];
      const opened=compare ? [...appEl.querySelectorAll('.leaf.is-open[data-faq-id]')]
        .map(el=>el.dataset.faqId) : [];
      visit(link.hash,link.hasAttribute('data-continue'));
      for (const id of opened) {
        const leaf=appEl.querySelector('.leaf[data-faq-id="'+CSS.escape(id)+'"]');
        if (leaf) setAnswerOpen(leaf,true);
      }
    } else if (e.target.closest('[data-study-resume]')) {
      if (!state.activeEditKey) selectResume({restoreScroll:true});
    }
  });

  function selectedResume(id) {
    const docs = state.data?.resumes || [];
    const preferred = id || desk.resumeChoices.get(desk.group) || studyLinks.references[desk.group];
    return docs.find(doc => doc.id === preferred)
      || docs.find(doc => doc.id === state.data?.default_resume_id) || docs[0];
  }

  // The URL identifies the content. A history entry identifies this visit's
  // scroll position and expansions. Keep the latter in memory in this tab.
  function markReadingEntry(hash=location.hash) {
    desk.displayed=hash;
    if (isMob()) {desk.historyId=0;return;}
    const id=history.state?.readingId;
    desk.historyId=id || ++desk.nextHistoryId;
    if (id) desk.nextHistoryId=Math.max(desk.nextHistoryId,id);
    else history.replaceState({...history.state,readingId:desk.historyId},'');
  }

  function readingSnapshot() {
    const open = selector => [...appEl.querySelectorAll(selector)].flatMap((el,i) =>
      el.matches('.is-open,details[open],[aria-expanded="true"]') ? [i] : []);
    return {
      version:state.data.built_at, top:mainWrap.scrollTop, side:sbNav.scrollTop,
      showInstall:state.view==='start' && !document.getElementById('install-copy')?.hidden,
      leaves:open('.leaf'), details:open('details'), meta:open('[data-toggle-meta]'),
      reader:state.view==='faq' ? {...state.faqReader} : null,
      points:[...appEl.querySelectorAll('.leaf[data-faq-id]')].map(leaf=>[
        leaf.dataset.faqId,[...leaf.querySelectorAll('.faq-point')].flatMap((el,i)=>el.open?[i]:[])
      ]).filter(([,opened])=>opened.length),
      resume:desk.resumeId, group:desk.group, view:state.view,
    };
  }

  function rememberReading(hash = location.hash) {
    if (!hash || state.editMode || !state.data) return;
    if (isMob() && state.view!=='start') {
      // A résumé opened from an interview should keep that interview's context
      // even when the desktop sidebar is absent.
      if (sessionGroup() && book.current && validStudyHash(book.current,hash))
        desk.lastVisit.set(desk.group,hash);
      return;
    }
    desk.places.delete(hash);
    desk.places.set(hash,readingSnapshot());
    if (desk.historyId && desk.displayed===hash) {
      desk.historyPlaces.delete(desk.historyId);
      desk.historyPlaces.set(desk.historyId,{hash,place:desk.places.get(hash)});
      if (desk.historyPlaces.size>80) desk.historyPlaces.delete(desk.historyPlaces.keys().next().value);
    }
    if (desk.places.size > 80) desk.places.delete(desk.places.keys().next().value);
    if (sessionGroup()) desk.lastVisit.set(desk.group,hash);
    const chapter=currentProject();
    if (chapter?.review_card && !state.faqReader?.outline) {
      desk.lastVisit.set('project/'+state.activeFaqGroup+'/'+chapter.id,hash);
    }
    rememberArea(hash,desk.places.get(hash));
    if (state.view === 'resume') {
      desk.lastVisit.set('resume/'+desk.resumeId,hash);
      writePreference('resume.'+desk.group+'.'+desk.resumeId,{top:mainWrap.scrollTop,version:state.data.built_at});
    }
    desk.displayed = hash;
  }

  function restoreReading(place) {
    if (!place || place.version !== state.data.built_at || place.view !== state.view) return false;
    if (place.showInstall && document.getElementById('install-copy')?.hidden)
      appEl.querySelector('[data-reveal="install-copy"]')?.click();
    appShell.classList.toggle('is-scrolled',place.top>72);
    appEl.querySelectorAll('.leaf').forEach((leaf,i)=>{
      if (leaf.querySelector(':scope > .leaf-row .leaf-btn')) setAnswerOpen(leaf,place.leaves.includes(i));
    });
    appEl.querySelectorAll('details').forEach((el,i)=>{
      if (el.matches('.utility-menu,.cv-more')) el.open=false;
      else if (el.classList.contains('faq-point') && Array.isArray(place.points)) {
        const leaf=el.closest('.leaf[data-faq-id]');
        const open=place.points.find(item=>Array.isArray(item) && item[0]===leaf?.dataset.faqId)?.[1];
        el.open=Boolean(leaf && Array.isArray(open) && open.includes([...leaf.querySelectorAll('.faq-point')].indexOf(el)));
      } else el.open=place.details.includes(i);
    });
    appEl.querySelectorAll('[data-toggle-meta]').forEach((el,i)=>{
      if (place.meta.includes(i) !== (el.getAttribute('aria-expanded') === 'true')) el.click();
    });
    appEl.querySelectorAll('.sec-block').forEach(sec=>syncSectionToggleLabel(sec));
    fitProjectJump(place.top);
    mainWrap.scrollTop = place.top;
    sbNav.scrollTop = place.side;
    updateScrolledHeader();
    return true;
  }

  function canSwitchReading() {
    return !state.activeEditKey && !state.editSaving;
  }

  function resumeLabel(doc) {
    return demo ? doc.label.replace(/^\d+ · /,'') : doc.label;
  }

  function resumeCaption(doc,scene=book.current) {
    if (!scene) return demo?'同一份经历可以有不同的写法。切换版本，点项目名查看当时的决定和依据。':'点项目链接查看工作总表里的原文。';
    if (doc.submitted_for?.includes(scene.id)) return '这是本场实际投递的简历。';
    if (demo) return '切换版本只影响本场复习。';
    return '这份简历仅供本场复习。切换版本不会改变投递记录。';
  }

  // A title is the source of truth. Short questions are desktop navigation
  // labels only; the complete wording stays in the title and in the answer.
  function questionName(question) {
    return question.nav_label || studyLinks.questionLabels?.[question.id] || question.title;
  }
  // The short label is a way to find the original question, never an
  // excerpt or a separate answer. Keep numeric punctuation significant.
  function searchTitle(value) {
    return normalizeSearch(value).replace(/[、,。?!]/g,'');
  }
  function matchesTitle(row,query) {
    return Boolean(query && (row.alias===query || row.evidenceLabels?.includes(query) || searchTitle(row.title)===query));
  }
  function questionAddress(group,item,question) {
    if (item.review_card && question!==item && question.review_tab!==undefined) {
      return questionUrl(group,item,{tab:{id:question.review_tab},question});
    }
    return entryUrl(group,item)+(question===item?'':'/question/'+question.id);
  }
  function questionKey(group,item,question) {
    return faqItemKey(group,item)+(question===item?'':':c:'+question.id);
  }
  function directQuestion(group,item,question,compact=false) {
    const key=questionKey(group,item,question);
    const active=state.view==='faq' && state.faqReader?.key===key;
    const label=compact ? faqNavLabel(question) : questionName(question);
    return `<a class="${compact?'topic-shortcut':'dir-action question-link'}" data-workspace-link
      href="${esc(questionAddress(group,item,question))}" data-interview-prefix="${esc(key)}"
      data-question-id="${esc(question.id)}" aria-current="${active?'page':'false'}"
      title="${esc(question.title)}">${esc(label)}</a>`;
  }

  // A question's role is a fallback, not its topic. The primary group
  // names the interview. Extra groups and library groups name the subject.
  function questionHeading(group,item) {
    const session=book.byGroup.get(group.id);
    const groupName=group.short || group.title;
    if (!session) return groupName || '常见问题';
    const separate=group!==session.groups[0] || isPrepFaqGroup(group);
    const parent=separate ? groupName.replace(/^\d+\s+/,'') : '';
    const topic=item.children?.length ? (item.short || (!parent && item.title) || '')
      .replace(/^[一二三四五六七八九十]+、\s*/,'').trim() : '';
    const name=parent && topic && parent!==topic ? parent+' · '+topic : parent || topic;
    const role=studyLinks.applications?.[item.id];
    if (role && name && !name.includes('推演')) return role+' · '+name;
    return name || role || '高频问题';
  }

  function questionSections(entries) {
    const sections=[];
    for (const {group,item} of entries) {
      const heading=questionHeading(group,item);
      const prev=sections.at(-1);
      if (prev?.group!==group || prev.heading!==heading) sections.push({group,heading,links:[]});
      for (const q of item.children?.length ? item.children : [item]) {
        sections.at(-1).links.push(directQuestion(group,item,q));
      }
    }
    return sections.map(({heading,links})=>
      '<section class="question-group" aria-label="'+esc(heading)+'"><h2 class="dir-heading">'+esc(heading)+
      '</h2><div class="question-list">'+links.join('')+'</div></section>').join('');
  }

  function projectEntry(group,item,row=null) {
    const active=state.view==='faq' && state.activeFaqGroup===group.id && currentProject()===item;
    const label=row?.label || entryName(group,item);
    const linked=sectionQuestions(item,reviewPages(item,state.data.cards));
    const count=linked.length;
    const unit=linked.some(e=>e.question.review_source_only)?' 项':' 问';
    const button=count ? '<button type="button" data-project-questions="'+esc(item.id)+
      '" aria-label="'+esc(label)+'的追问速查，共 '+count+' 项">'+count+unit+'</button>' : '';
    const issues=discussionLinks(row,'dir-discussion');
    return `<div class="dir-project">
      <button type="button" class="dir-action" data-interview-group="${esc(group.id)}"
        data-interview-item="${esc(item.id)}" data-interview-prefix="${esc(faqItemKey(group,item))}"
        aria-current="${active?'page':'false'}">${esc(label)}</button>
      ${button}</div>${issues}`;
  }

  function openProjectQuestions(id) {
    const entry=book.current?.entries.find(e=>e.item.id===id);
    if (!entry) return;
    const {group,item}=entry;
    const rows=sectionQuestions(item,reviewPages(item,state.data.cards));
    if (rows.length) showProjectQuestions(group,{item,entries:rows});
  }

  function companyLabel(co) {
    return co.name.replace(/科技有限公司|\.app$/,'');
  }

  function projectIssues(session,item) {
    return (session?.pending || []).filter(note=>note.project===item.id);
  }
  function discussionLinks(row,cls) {
    if (!row?.issues.length) return '';
    const {group,item}=row.entry;
    return row.issues.map(note=>{
      const href=note.question ? questionUrl(group,item,{tab:{id:note.tab},question:{id:note.question}}) :
        entryUrl(group,item)+(note.tab?'/tab/'+note.tab:'');
      return '<a class="'+cls+'" data-workspace-link href="'+esc(href)+'">'+pendingBadge()+esc(note.label)+'</a>';
    }).join('');
  }
  function pendingBadge() {
    return '<span class="discussion-pending">待讨论</span>';
  }
  function discussionNote(note,withLabel=false) {
    return '<div class="discussion-note">'+pendingBadge()+'<div>'+
      (withLabel ? '<b>'+esc(note.label)+'</b> ' : '')+esc(note.reason)+'</div></div>';
  }
  function projectPlan(session) {
    return entriesFor(session).filter(e=>e.item.review_card).map(entry=>({
      entry, topic:entry.item.id, label:entryName(entry.group,entry.item),
      issues:projectIssues(session,entry.item)
    }));
  }
  function projectFamily(id) {
    const family=studyLinks.projectFamilies?.find(set=>set.some(([key])=>key===id));
    return family?.filter(([key])=>state.cardMap.has(key)) || [[id,projectLabel(id)]];
  }
  function caseProjectUrl(session,id,tab='') {
    const existing=preparedPage(session,id,tab);
    if (existing) return existing.hash;
    return studyUrl(session)+'/project/'+id+(tab?'/tab/'+tab:'');
  }
  function parseCaseProject(session,route) {
    const prefix=studyUrl(session)+'/project/';
    if (!route.startsWith(prefix)) return null;
    const [id,step,part,...extra]=route.slice(prefix.length).split('/');
    const card=state.cardMap.get(id);
    if (!card || extra.length || (step!==undefined && (step!=='tab' || !card.tabs?.some(t=>t.id===part)))) return null;
    return {id,tab:part || ''};
  }
  function caseProjectOpen() {
    return state.view==='study' && book.route==='project' && book.project;
  }
  function projectLabel(id) {
    const card=state.cardMap.get(id);
    return studyLinks.projectLabels?.[id] || card?.title.split('｜')[0] || '';
  }
  function groupDirectory(co) {
    return co.groups.flatMap(g=>g.cards).filter(item=>state.cardMap.has(item.id));
  }
  function studySide(session) {
    if (book.route==='all' || !session) {
      if (!book.sessions.length) return '<div class="rail-empty">'+notesIcon('interview')+'还没有面试记录</div>';
      return '<div class="study-directory session-index">'+[false,true].map(archived=>{
        const sessions=book.sessions.filter(s=>book.archived.has(s.id)===archived);
        if (!sessions.length) return '';
        return '<h2 class="dir-heading">'+(archived?'历史面试':'当前面试')+'</h2>'+sessions.map(s=>
          '<button type="button" data-switch-to="'+esc(s.id)+'"><strong>'+esc(sessionTitle(s))+
          '</strong>'+(s.round?'<span>'+esc(s.role)+'</span>':'')+'</button>').join('');
      }).join('')+'</div>';
    }
    const entries=entriesFor(session);
    const plan=projectPlan(session);
    const priority=plan.map(row=>projectEntry(row.entry.group,row.entry.item,row)).join('');
    return '<div class="study-directory scene-directory">'+
      '<div class="project-heading"><h2>'+(priority?'重点复习':'项目复习')+'</h2><button type="button" data-all-projects aria-controls="project-flyout" aria-expanded="false">全部资料 <span aria-hidden="true">›</span></button></div>'+
      priority+
      questionSections(entries.filter(e=>!e.item.review_card))+
      '<a class="dir-action career-jump" data-workspace-link href="'+studyUrl(session)+'/career" aria-current="'+
      (book.route==='career'?'page':'false')+'">履历与职业选择</a></div>';
  }


  // Both the interview flyout and the library tree follow the same company
  // order, groups, subgroups and card numbers from sidebar_companies.
  function cardSegments(group) {
    const segments=[];
    for (const item of group.cards) {
      const subgroup=item.subgroup || '';
      if (segments.at(-1)?.subgroup!==subgroup) segments.push({subgroup,items:[]});
      segments.at(-1).items.push(item);
    }
    return segments;
  }

  function selectedProjectPage() {
    const pages=studyLinks.projects[currentProject()?.id] || [];
    return pages.find(p=>p.id===state.faqReader?.tabId) || pages[0];
  }

  // Small groups stay directly visible. A longer roster would push the
  // project tree out of view, so put the same buttons in a bounded disclosure.
  function groupCompanies(bar) {
    const options=[...bar.querySelectorAll('button')];
    bar.classList.remove('long-roster');
    if (!options.length || (options.length<=3 &&
        options.every(b=>b.textContent.length<=8) &&
        options.map(b=>b.textContent).join('').length<=15)) return;
    const selector=document.createElement('details');
    selector.className='company-picker';
    selector.innerHTML='<summary aria-label="切换公司或组织"><span></span>'+notesIcon('down')+
      '</summary><div class="company-options"></div>';
    const trigger=selector.querySelector('summary');
    const list=selector.querySelector('.company-options');
    const selected=()=>options.find(b=>b.getAttribute('aria-pressed')==='true') || options[0];
    const updateTitle=()=>{
      const title=selected().textContent;
      trigger.querySelector('span').textContent=title;
      trigger.setAttribute('aria-label','切换公司或组织，当前为'+title);
    };
    list.append(...options);
    bar.classList.add('long-roster');
    bar.replaceChildren(selector);
    updateTitle();
    selector.ontoggle=()=>{
      if (!selector.open) return;
      const room=window.innerHeight-trigger.getBoundingClientRect().bottom-18;
      list.style.maxHeight=Math.max(80,Math.min(340,room))+'px';
      const current=selected();
      list.scrollTop=current.offsetTop-Math.max(0,(list.clientHeight-current.offsetHeight)/2);
    };
    selector.onkeydown=e=>{
      if (e.key==='Escape' && selector.open) {
        selector.open=false;
        trigger.focus({preventScroll:true});
      } else if (['ArrowDown','ArrowUp','Home','End','ArrowRight','ArrowLeft'].includes(e.key)) {
        const i=options.indexOf(e.target);
        const direction=['ArrowUp','ArrowLeft'].includes(e.key)?-1:1;
        const index=e.key==='Home'?0:e.key==='End'?options.length-1:
          i<0 ? options.indexOf(selected()) : (i+direction+options.length)%options.length;
        selector.open=true;
        options[index].focus({preventScroll:true});
        options[index].scrollIntoView({block:'nearest'});
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    list.addEventListener('click',event=>{
      if (!event.target.closest('button') || !selector.isConnected) return;
      updateTitle();
      selector.open=false;
      trigger.focus({preventScroll:true});
    });
    selector.onfocusout=event=>{
      if (event.relatedTarget && !selector.contains(event.relatedTarget)) selector.open=false;
    };
  }
  document.addEventListener('pointerdown',event=>{
    for (const list of document.querySelectorAll('.company-picker[open]')) {
      if (!list.contains(event.target)) list.open=false;
    }
  });


  function projectSheet(company,session,activeId) {
    const row=card=>{
      const href=caseProjectUrl(session,card.id);
      const number=/^\d+$/.test(card.code) ? '<span class="nav-code">'+esc(card.code)+'</span>' : '';
      return '<li><a class="all-project-link" data-workspace-link data-continue href="'+esc(href)+'"'+
        (activeId===card.id?' aria-current="page"':'')+'>'+number+
        '<span>'+esc(card.short)+'</span></a></li>';
    };
    return company.groups.map(group=>{
      const rows=cardSegments(group).map(({subgroup,items})=>{
        const links=items.filter(card=>state.cardMap.has(card.id)).map(row).join('');
        return subgroup && links ? '<li class="nav-subgroup"><div class="nav-subhead">'+esc(subgroup)+
          '</div><ul class="nav-sublist">'+links+'</ul></li>' : links;
      }).join('');
      return rows ? '<section><h3>'+esc(group.title)+'</h3><ul class="grp-list">'+rows+'</ul></section>' : '';
    }).join('');
  }

  // Opening the directory must not replace the scene sidebar, navigate, or
  // change the saved reading position. Leave time to cross the sidebar gutter.
  const projectPanel=document.getElementById('project-flyout');
  const materialTabs=[...projectPanel.querySelectorAll('[role=tab]')];
  const companiesBar=projectPanel.querySelector('.flyout-companies');
  const projectList=projectPanel.querySelector('.flyout-projects');
  const questionListPanel=projectPanel.querySelector('#materials-questions');
  function selectMaterialTab(selected) {
    for (const tab of materialTabs) {
      const active=tab===selected;
      tab.setAttribute('aria-selected',String(active));
      tab.tabIndex=active ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden=!active;
    }
    const target=projectPanel.querySelector('[role=tabpanel]:not([hidden]) [aria-current=page]');
    if (target) target.scrollIntoView({block:'nearest'});
  }
  for (const tab of materialTabs) tab.onclick=()=>selectMaterialTab(tab);

  function fillMaterialQuestions(session) {
    questionListPanel.innerHTML=questionDirectory(true);
    questionListPanel.scrollTop=0;
    // Use the actual library links, with the interview as their reading context.
    for (const link of questionListPanel.querySelectorAll('a[data-workspace-link]')) {
      link.setAttribute('href',studyUrl(session)+'/'+link.hash.slice(1));
      link.setAttribute('data-continue','');
      // A whole-method link and its first section can show the same
      // answer. Only mark the actual destination as current.
      link.setAttribute('aria-current',link.hash===location.hash ? 'page' : 'false');
    }
  }

  let projectTimer=0, projectPinned=false, projectOrigin=null;
  function closeProjectPanel(restoreFocus=false) {
    clearTimeout(projectTimer);
    if (projectPanel.hidden) return;
    document.removeEventListener('pointermove',trackProjectCrossing,true);
    projectPinned=false;
    projectOrigin=null;
    const trigger=sbNav.querySelector('[data-all-projects]');
    projectPanel.hidden=true;
    companiesBar.replaceChildren();
    projectList.replaceChildren();
    questionListPanel.replaceChildren();
    trigger?.setAttribute('aria-expanded','false');
    trigger?.removeAttribute('data-pinned');
    if (restoreFocus) trigger?.focus({preventScroll:true});
  }
  function openProjectPanel(trigger,keyboard=false,pin=false) {
    clearTimeout(projectTimer);
    if (!trigger.isConnected || isMob() || !sessionGroup() || !sModal.hidden || !drawer.hidden) return;
    if (projectPanel.hidden) {
      dismissPicker();
      const companies=state.data.sidebar_companies.filter(c=>groupDirectory(c).length);
      const activeId=caseProjectOpen()?.id || selectedProjectPage()?.card;
      const selected=companies.find(c=>groupDirectory(c).some(card=>card.id===activeId)) || companies[0];
      companiesBar.innerHTML=companies.map(c=>'<button type="button" data-project-company="'+esc(c.id)+'">'+
        esc(companyLabel(c))+'</button>').join('');
      const buttons=[...companiesBar.querySelectorAll('button')];
      const list=projectList;
      fillMaterialQuestions(book.current);
      const select=company=>{
        buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.projectCompany===company.id)));
        list.innerHTML=projectSheet(company,book.current,activeId);
        list.scrollTop=0;
        list.querySelector('[aria-current="page"]')?.scrollIntoView({block:'nearest'});
      };
      buttons.forEach((b,i)=>{b.onclick=()=>select(companies[i]);});
      const bounds=trigger.getBoundingClientRect();
      projectPanel.style.setProperty('--project-anchor', Math.max(10,bounds.top-6)+'px');
      trigger.setAttribute('aria-expanded','true');
      if (selected) select(selected);
      else list.innerHTML='<p class="wb-note">尚未收录项目。可以先找常见问题。</p>';
      if (!questionListPanel.querySelector('a')) questionListPanel.innerHTML='<p class="wb-note">还没有收录通用问题或方法。</p>';
      groupCompanies(companiesBar);
      projectPanel.hidden=false;
      selectMaterialTab(materialTabs[caseQuestionOpen()?1:0]);
      document.addEventListener('pointermove',trackProjectCrossing,true);
    }
    if (pin || keyboard) {
      projectPinned=true;
      trigger.setAttribute('data-pinned','');
    }
    if (keyboard) projectPanel.querySelector('[role=tab][aria-selected=true]')?.focus({preventScroll:true});
  }
  function delayProjectClose(wait=280) {
    clearTimeout(projectTimer);
    if (projectPanel.hidden || projectPinned) return;
    projectTimer=setTimeout(()=>{
      // A delayed leave from the button must never close a menu under the cursor.
      if (!projectPinned && !projectPanel.matches(':hover') && !sbNav.querySelector('[data-all-projects]:hover')) {
        closeProjectPanel();
      }
    },wait);
  }
  function trackProjectCrossing(e) {
    if (projectPinned || e.pointerType!=='mouse') return;
    if (projectPanel.contains(e.target)) {
      projectOrigin=null;
      clearTimeout(projectTimer);
      return;
    }
    if (e.target.closest('[data-all-projects]')) {
      projectOrigin={x:e.clientX,y:e.clientY};
      clearTimeout(projectTimer);
      return;
    }
    if (!projectOrigin) return;
    // Protect the triangle from the button to the full near edge of the
    // flyout. Do not cover the sidebar with a transparent click target.
    const box=projectPanel.getBoundingClientRect();
    const {x,y}=projectOrigin;
    const ratio=Math.min(1,(e.clientX-x+12)/Math.max(1,box.left-x));
    if (ratio>=0 && e.clientX<=box.left && e.clientY>=y+(box.top-y)*ratio-14 &&
        e.clientY<=y+(box.bottom-y)*ratio+14) {
      delayProjectClose(1000);
    } else {
      projectOrigin=null;
      delayProjectClose();
    }
  }
  function bindProjectTrigger() {
    const trigger=sbNav.querySelector('[data-all-projects]');
    sbNav.onscroll=null;
    if (!trigger) return;
    // On a short desktop the fixed row can cover a question heading while
    // its questions are still visible. Use that name beside All Projects.
    const bar=trigger.parentElement;
    const caption=bar.querySelector('h2');
    const original=caption.textContent;
    const groups=[...sbNav.querySelectorAll('.question-group')];
    let pinnedGroup;
    const updateCaption=()=>{
      const edge=bar.getBoundingClientRect().bottom;
      const group=groups.find(section=>{
        const box=section.getBoundingClientRect();
        return box.top<edge && box.bottom>edge;
      });
      if (pinnedGroup===group) return;
      pinnedGroup?.classList.remove('heading-in-bar');
      pinnedGroup=group;
      group?.classList.add('heading-in-bar');
      caption.textContent=group?.getAttribute('aria-label') || original;
    };
    sbNav.onscroll=updateCaption;
    requestAnimationFrame(()=>{ if (bar.isConnected) updateCaption(); });
    trigger.onpointerenter=e=>{
      if (e.pointerType!=='mouse') return;
      clearTimeout(projectTimer);
      if (projectPanel.hidden) projectTimer=setTimeout(()=>{
        projectOrigin={x:e.clientX,y:e.clientY};
        openProjectPanel(trigger);
      },100);
    };
    trigger.onpointerleave=()=>delayProjectClose();
    trigger.onclick=e=>{
      if (projectPinned) closeProjectPanel(true);
      else openProjectPanel(trigger,e.detail===0,true);
    };
    trigger.onkeydown=e=>{
      if (e.key==='ArrowDown' || e.key==='ArrowRight' || (e.key==='Tab' && !e.shiftKey && !projectPanel.hidden)) {
        e.preventDefault();
        openProjectPanel(trigger,true);
      }
    };
  }
  projectPanel.onpointerenter=()=>clearTimeout(projectTimer);
  projectPanel.onpointerleave=()=>delayProjectClose();
  projectPanel.onkeydown=e=>{
    const button=e.target.closest('[data-project-company],[role=tab]');
    const tab=projectPanel.querySelector('[role=tab][aria-selected=true]');
    const pane=projectPanel.querySelector('[role=tabpanel]:not([hidden])');
    if (button && (e.key==='ArrowLeft' || e.key==='ArrowRight')) {
      e.preventDefault();
      const next=e.key==='ArrowRight' ? button.nextElementSibling || button.parentNode.firstElementChild :
        button.previousElementSibling || button.parentNode.lastElementChild;
      next.focus({preventScroll:true});
      next.click();
    } else if (e.key==='ArrowDown' || e.key==='ArrowUp') {
      e.preventDefault();
      const selected=pane.querySelector('.company-picker summary') || pane.querySelector('button[aria-pressed=true]');
      const links=[...pane.querySelectorAll('a[data-workspace-link]')];
      const index=links.indexOf(e.target);
      const down=e.key==='ArrowDown';
      const target=down ? (e.target===tab && selected || links[index+1]) :
        (index===0 ? selected : links[index-1]);
      (target || tab).focus();
    } else if (e.key==='Tab' && e.shiftKey && e.target===tab) {
      e.preventDefault();
      closeProjectPanel(true);
    }
  };
  function closeOutsideProjects(e) {
    if (!e.target.closest('#project-flyout,[data-all-projects]')) closeProjectPanel();
  }
  document.addEventListener('pointerdown',closeOutsideProjects,true);
  document.addEventListener('focusin',closeOutsideProjects);
  // Capturing a region can momentarily resize a desktop webview. Hide the
  // sheet via CSS immediately, but only discard it if that change lasts.
  let projectResizeTimer=0;
  window.addEventListener('resize',()=>{
    clearTimeout(projectResizeTimer);
    if (projectPanel.hidden) return;
    const trigger=sbNav.querySelector('[data-all-projects]');
    if (!trigger) return closeProjectPanel();
    if (isMob()) {
      projectResizeTimer=setTimeout(()=>{ if (isMob()) closeProjectPanel(); },350);
      return;
    }
    projectPanel.style.setProperty('--project-anchor',Math.max(10,trigger.getBoundingClientRect().top-6)+'px');
  });
  window.addEventListener('blur',()=>{ if (!projectPinned) closeProjectPanel(); });

  function sessionMenu(session) {
    const other=book.sessions.filter(s=>s!==session && !book.archived.has(s.id));
    return '<details class="scene-picker"><summary><span><strong>'+
      (book.archived.has(session.id)?'历史 · ':'')+esc(session.name)+'</strong>'+
      '<small>'+esc([session.role,session.round].filter(Boolean).join(' · '))+'</small></span>'+ICO_TRI+'</summary>'+
      '<div class="scene-options">'+studyLink(studyUrl(session),'面试背景')+
      (other.length?'<span>切换场次</span>'+other.map(s=>'<button type="button" data-switch-to="'+esc(s.id)+'">'+
        esc(sessionTitle(s))+'</button>').join(''):'')+
      studyLink('#prep','全部面试与历史记录','archive-link')+'</div></details>';
  }
  function dismissPicker(focus=false) {
    const picker=document.querySelector('.scene-picker[open]');
    if (!picker) return false;
    picker.open=false;
    if (focus) picker.querySelector('summary').focus({preventScroll:true});
    return true;
  }
  document.addEventListener('pointerdown',e=>{if (!e.target.closest('.scene-picker')) dismissPicker();});
  document.addEventListener('focusin',e=>{if (!e.target.closest('.scene-picker')) dismissPicker();});
  appShell.addEventListener('click',e=>{
    if (!isOrdinaryClick(e) || isMob()) return;
    const target=e.target.closest('button');
    if (!target) return;
    if (target.hasAttribute('data-resumes') && state.data.resumes?.length) {
      e.stopPropagation();
      visit('#resume/'+selectedResume().id);
    }
    if (target.dataset.switchTo) selectScene(target.dataset.switchTo);
  });

  // Only use titles from the record the person is actually reading. The
  // prompt remains visible and editable in their own assistant after copying.
  function currentConversation() {
    const doc=state.view==='resume' ? selectedResume(desk.resumeId) : null;
    const inScene=sessionGroup() || (doc && book.current && desk.lastVisit.has(desk.group));
    const session=inScene ? book.current : null;
    const scene=session ? [session.name,session.role,session.round].filter(Boolean).join(' · ') : '';
    const card=state.view==='card' ? state.cardMap.get(state.activeCardId) :
      caseProjectOpen() ? state.cardMap.get(book.project.id) : null;
    const project=card?.title || currentProject()?.title || '';
    const section=card?.tabs?.find(t=>t.id===state.activeTabByCard[card.card_id])?.short;
    const ask=new URLSearchParams(location.hash.split('?')[1]).get('ask');
    const current=state.view==='faq'?refIndex.byEdit.get(state.faqReader?.key):null;
    const match=ask ? currentProject()?.children?.find(q=>q.id===ask || q.id+'-more'===ask) : null;
    const question=match ? (ask===match.id?match.title:match.review_part?.title) :
      !current?.item?.review_card ? current?.title : '';
    const part=[...appEl.querySelectorAll('.leaf.is-open')].find(leaf=>{
      const rect=leaf.getBoundingClientRect();
      return rect.top<mainWrap.clientHeight && rect.bottom>90 && !leaf.closest('.section-questions');
    });
    const paragraph=part?.querySelector('.leaf-name')?.textContent?.trim();
    const title=question || paragraph || section || '';
    return {
      scene,
      resume:doc?.label || '',
      project,
      subject:title===project?'':title,
      question:Boolean(question),
      candidate:Boolean(preview),
      editing:!!state.activeEditKey,
    };
  }

  if (connected && !demo) {
    appShell.addEventListener('click',event=>{
      const trigger=event.target.closest('[data-conversation],[data-progress]');
      if (!trigger) return;
      if (isMob()) closeDirSheet(false);
      if (trigger.hasAttribute('data-progress')) {
        const inScene=sessionGroup() || (state.view==='resume' && book.current && desk.lastVisit.has(desk.group));
        progress(inScene ? book.current?.id : '');
      } else conversationPanel(currentConversation());
    });
  }

  // One walkthrough in the real reader. Its outline and the mobile directory
  // refer to the same sections. Only the published demo contains this example.
  const guideChapters=[
    ['install',connected?'打开工作台':'让助手安装'],
    ['project','整理项目经历'],
    ['job','按岗位选项目'],
    ['rounds','准备一面和复试'],
    ['review','试讲与复盘'],
  ];

  function guideOutline() {
    const parts=guideChapters.map(([id,label],i)=>
      '<button type="button" data-guide-step="'+id+'"><span>0'+(i+1)+'</span>'+label+'</button>').join('');
    return '<div class="guide-outline"><h2>'+notesIcon('guide')+'使用指南</h2>'+parts+'</div>';
  }

  function syncGuideOutline() {
    if (state.view!=='start') return;
    const edge=mainWrap.getBoundingClientRect().top+(isMob()?110:88);
    const chapters=[...appEl.querySelectorAll('[data-chapter]')];
    if (!chapters.length) return;
    const end=mainWrap.scrollTop+mainWrap.clientHeight>=mainWrap.scrollHeight-3;
    const last=chapters.filter(n=>n.getBoundingClientRect().top<=edge).at(-1);
    const pinned=appEl.querySelector('[data-guide-position]');
    const same=pinned && Math.abs(mainWrap.scrollTop-Number(pinned.dataset.guidePosition))<2;
    if (pinned && !same) delete pinned.dataset.guidePosition;
    const id=(same?pinned:end?chapters.at(-1):last || chapters[0]).dataset.chapter;
    for (const b of appShell.querySelectorAll('[data-guide-step]')) {
      if (b.dataset.guideStep===id) b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    }
  }
  function jumpGuide(id) {
    const part=[...appEl.querySelectorAll('[data-chapter]')].find(el=>el.dataset.chapter===id);
    if (!part) return;
    closeDirSheet(false);
    const title=part.querySelector('h2');
    const top=part.getBoundingClientRect().top-mainWrap.getBoundingClientRect().top+mainWrap.scrollTop;
    mainWrap.scrollTop=id==='install'?0:Math.max(0,top-(isMob()?56:18));
    appEl.querySelector('[data-guide-position]')?.removeAttribute('data-guide-position');
    part.dataset.guidePosition=String(mainWrap.scrollTop);
    title.focus({preventScroll:true});
    updateScrolledHeader();
    syncGuideOutline();
  }
  appShell.addEventListener('click',event=>{
    const step=event.target.closest('[data-guide-step],[data-guide-skip]');
    if (step) jumpGuide(step.dataset.guideStep || step.dataset.guideSkip);
    const search=event.target.closest('[data-example-search]');
    if (search) {
      openSearch();
      sInput.value=search.dataset.exampleSearch;
      triggerSearch();
    }
  });
  mainWrap.addEventListener('scroll',syncGuideOutline,{passive:true});

  function renderExampleStart() {
    const card=state.cardMap.get('book');
    const part=refIndex.nodes.get('card/book/root/work/stage3/child/w32').item;
    const repo='https://github.com/Nevery-qiao/interview-workbench';
    const questions=[['case-first','first-item-0','first-item-0-q-0'],['case-second','second-book','proof-again']];
    const rounds=questions.map(([gid,itemId,qid])=>{
      const group=state.data.faq.groups.find(g=>g.id===gid);
      const row=group.items.find(item=>item.id===itemId);
      const q=row.children.find(q=>q.id===qid);
      const session=book.byGroup.get(gid);
      const href=entryUrl(group,row)+'/tab/root?ask='+qid;
      return '<div class="guide-round"><a class="example-question" href="'+href+'"><strong>'+
        esc(session.round)+'</strong><span>'+esc(q.title)+'</span>'+notesIcon('go')+'</a>'+
        studyLink(studyUrl(session),'面试背景','guide-case')+'</div>';
    }).join('');
    const section=(i,heading)=>'<section data-chapter="'+guideChapters[i][0]+'"><h2 tabindex="-1"><span>0'+(i+1)+'</span>'+heading+'</h2>';
    const installer='<div class="guide-actions">'+
      '<button type="button" class="reader-primary" data-copy="install-copy" data-install aria-live="polite">'+notesIcon('copy')+'<span>复制安装指令</span></button>'+
      '<button type="button" data-reveal="install-copy" aria-controls="install-copy" aria-expanded="false">查看指令 '+notesIcon('down')+'</button>'+
      '</div><pre id="install-copy" hidden>'+esc(install)+'</pre>';
    const setup=connected ?
      section(0,'回到你自己的工作台')+
      '<p>安装已经完成。这里是单独打开的书屋示例，你可以放心试读。要记自己的经历，回到助手发来的本机链接，接着和它聊。</p>'+
      '<details class="guide-extra"><summary>想在另一台电脑上安装？</summary>'+installer+'</details>' :
      section(0,'让助手安装两份技能和工作台')+
      '<p>把安装指令发给能在这台电脑上运行命令的助手，例如 Codex 或 Claude Code。需要 <span class="keep-unit">Python 3.9</span> 或更高版本。</p>'+
      installer+
      '<p>助手会发来本机链接和对话文件夹的位置。第一次打开，工作总表还是空的。回到刚才的对话，讲一件做过的事，或直接发简历和岗位截图。</p>'+
      '<details class="guide-extra"><summary>换一个新对话，还能接着聊吗？</summary>'+
      '<p>在助手里打开安装时给你的 chat 文件夹，新建对话，直接聊做过的项目或发一份岗位描述。助手会查已经保存的项目和面试进度。没有保存的聊天不会自动带过来。</p>'+
      '<p>在其他文件夹里，助手可能不会主动选用技能。在本机工作台点「AI 开场白 → 查看本机助手」，可以找回对话文件夹。在线示例不会检查你的电脑。</p></details>';
    const sourceUrl='#book?ref=work%2Fstage3%2Fchild%2Fw32';
    const position=book.byGroup.get('case-first');
    viewMarkup(`<article class="example-story">
      <header class="example-top">
        <div class="guide-meta"><span>面试手记　/　使用指南</span><a href="`+repo+`">GitHub `+notesIcon('open')+`</a></div>
        <h1>和 AI 助手聊项目，用工作台准备面试</h1>
        <p><span class="keep-unit">「项目整理」</span>帮你把做过的事记下来。<span class="keep-unit">「面试备战」</span>根据岗位挑选经历，陪你练习追问。下面用一次书屋改版，演示从第一次讨论到复试的过程。</p>
        <button class="guide-skip" type="button" data-guide-skip="job">已经收到面试邀请？先看怎么选项目 `+notesIcon('down')+`</button>
      </header>
      `+setup+`</section>
      `+section(1,'把一次讨论整理成项目经历')+`
        <p>还没有面试，也可以发一份文档或照片，让助手整理你刚聊过的项目。比如，你负责改进书屋的预约流程。</p>
        <dl class="guide-chat">
          <dt>我</dt><dd>我让读者先选好取书时间，再填资料。两家店的首次借阅率从 <span class="example-rate">32% 涨到了 41%</span>。</dd>
          <dt>助手</dt><dd>除了改版，两家店当时还做了什么？</dd>
          <dt>我</dt><dd>都在办开学季活动，分不清有多少是改版的效果。我建议保留两店试点，暂缓向其他门店推广。请把这个决定记下来。</dd>
        </dl>
        <p>你说可以收录后，助手会安排两次独立审阅，分别核对事实和表达。都通过后，助手就把这段经历写进工作总表。展开下面的记录，看看借阅率怎么算、为什么暂缓推广。</p>
        <div class="guide-path">工作总表<span aria-hidden="true">/</span>晴谷书屋<span aria-hidden="true">/</span>`+esc(card.title)+`</div>
        <div class="example-original"></div>
        <div class="example-line"><a href="`+sourceUrl+`">查看完整项目 `+notesIcon('go')+`</a>
        <details class="guide-extra"><summary>复制整理项目的开场白</summary>`+opener(startProject)+`</details></div>
        <details class="guide-extra guide-how"><summary>谁来审阅，什么时候能看到？</summary>
          <p>只和一个助手聊就够了。它能开独立子会话时，会安排一位读者对照材料核实事实，另一位只看成稿，判断能不能读懂你为什么暂缓推广。</p>
          <p>只有你能新开聊天时，去本机「备战总账 → 草稿与审阅」，找到这段经历，展开「自己新建会话审阅」。把两份任务分别发给两个新会话，带回各自的回复。暂时没有独立读者，可以先看候选稿，接着试讲。</p>
          `+opener(startReview,'复制审阅请求')+`
          <p>正式收录后，助手会发来原文链接。工作台开着时，项目也会自动出现。</p>
        </details>
      </section>
      `+section(2,'对照岗位和简历，选出主讲项目')+`
        <p>如果你明天就面试，直接把招聘截图和投递的简历发给助手就好。即使工作总表还是空的，也能先聊岗位、挑一段最值得准备的经历。</p>
        <details class="guide-extra"><summary>复制准备面试的开场白</summary>`+opener(startInterview)+`</details>
        <p>假设你要去<strong>`+esc(position.name)+`</strong>面试<strong>`+esc(position.role)+`</strong>。这个岗位希望更多新读者完成第一次借阅。同一份简历上的两个项目，可以这样选。</p>
        <dl class="guide-selection">
          <dt>主讲</dt><dd><strong>预约改版</strong>　能说明你怎样找到读者放弃的原因，又怎样判断改版值不值得推广。</dd>
          <dt>备查</dt><dd><strong>读书会候补</strong>　问到名额分配时，再讲你怎么决定先通知谁、等多久。</dd>
        </dl>
        <a class="guide-source" href="#resume/cv-first">`+notesIcon('resume')+`查看增长产品版简历 `+notesIcon('go')+`</a>
      </section>
      `+section(3,'同一个项目，准备两轮面试')+`
        <p>请助手把这轮的进度记在<strong>备战总账</strong>里。下次说“继续准备初禾阅读的一面”，它就能从还没聊完的问题接着问。</p>
        <div class="guide-ledger">
          <h3>备战总账节选 <small>初禾阅读 · 一面</small></h3>
          <dl><dt>主讲项目</dt><dd>新读者首次借阅优化</dd>
          <dt>已经确认</dt><dd>两家店的首次借阅率上升了 9 个百分点。</dd>
          <dt>待讨论</dt><dd>开学季活动和改版各自带来了多少变化？</dd></dl>
        </div>
        <p>两轮面试引用同一份项目记录。一面要解释当时的决定，复试还要判断换一家店能不能照搬。点开问题就能查看对应原文。</p>
        <div class="guide-rounds">`+rounds+`</div>
        `+('<a href="#prep" class="guide-source">'+notesIcon('interview')+'查看全部面试'+notesIcon('go')+'</a>')+`
      </section>
      `+section(4,'先试讲，再按实际问法复盘')+`
        <p>告诉助手“现在你当面试官，一次问一题”。等你答完，它再顺着你的回答追问。</p>
        <p>只记得 41%，忘了具体人数？搜这个数字，点「试点复盘」，就能看到两家门店改版前后的取书人数。</p>
        <button type="button" class="guide-source" data-example-search="41%">`+notesIcon('search')+`在工作台搜 41% `+notesIcon('go')+`</button>
        <p>面试结束后，把对方的问法和你当时的回答发给助手。对其他岗位也有用的判断，可以放进「常见问题」。只跟这一轮有关的内容，就留在本场。</p>
        <a href="#faq/group/common/item/faq-proof" class="guide-source">查看常见问题 · 如何判断一次改版值不值得推广？ `+notesIcon('go')+`</a>
        <details class="guide-extra"><summary>怎样改稿、核对和继续阅读？</summary>
          <p>在电脑上点「更多 → 改稿」，点段落旁的「改」，改完点「暂存草稿」。回到对话，告诉助手要收录哪一句。示例改动刷新后会清空。</p>
          <p>在面试里悬停「全部资料」，可以查其他项目和方法，查完还在原来那场面试。浏览器后退可回到上一处。</p>
          <p>个人资料保存在你自己的电脑上。附件由助手按你的授权读取，它是否把内容发给远端模型，取决于你的设置。</p>
        </details>
      </section>
      <footer><a href="`+repo+`/blob/main/docs/journey.md">查看第一次收录的实际截图 `+notesIcon('open')+`</a>
        <a href="`+repo+`/blob/main/README.en.md" lang="en">English guide</a></footer>
    </article>`, 'start');
    appEl.querySelector('.example-original').innerHTML=renderLeaf({...part,title:part.title.replace(/^\d+\.\d+\s+/, '')},false,'',null,refIndex.byItem.get(part));
    bindCardInteractions(card);
    mobHeadKicker.textContent='面试手记';
    mobHeadTitle.textContent='使用指南';
    mobHeadActs.innerHTML='';
    document.title='面试手记 · 使用指南';
    syncGuideOutline();
  }


  function renderEmptyLibrary() {
    const pending=state.data.agenda?.length || 0;
    const ledgers=Object.keys(state.data.ledgers || {}).length;
    const waiting=[pending?pending+' 份候选稿':'',ledgers?ledgers+' 场面试的讨论记录':''].filter(Boolean);
    const note=waiting.length?'<aside class="resume-progress"><div><strong>接着上次的讨论</strong>'+
      '<p>这里有'+waiting.join('和')+'。项目正式收录后会出现在工作总表。</p></div>'+
      '<button type="button" data-progress>'+(pending?'查看审阅进度':'查看备战总账')+notesIcon('go')+'</button></aside>':'';
    viewMarkup('<div class="local-start"><div class="reader-overline">面试手记　/　我的工作台</div>'+
      '<h1>'+(waiting.length?'继续整理':'从一段经历开始')+'</h1>'+note+'<p>'+(waiting.length?'还想整理别的经历，或开始下一场面试？把下面一句话发给助手。':'工作台已经装好了。回到刚才的 AI 对话，接着聊你的项目。也可以复制下面一句话，换成自己的情况再发给助手。')+'</p>'+
      '<h2>先聊项目</h2>'+opener(startProject)+
      '<h2>已有面试邀请</h2>'+opener(startInterview)+
      '<section class="local-next"><h2>在哪儿看整理好的项目？</h2>'+
      '<p>告诉助手想收录哪一段。它能开独立会话时，会分别安排事实和表达审阅。进度在「备战总账」里。收录后，项目会出现在「工作总表」里。</p>'+
      '<div><button type="button" class="notes-btn" data-agents>'+notesIcon('interview')+'查看本机助手</button>'+
      '<button type="button" class="notes-btn" data-materials>'+notesIcon('files')+'打开材料箱</button>'+
      '<button type="button" class="notes-btn" data-sample>'+notesIcon('guide')+'去示例里看全过程</button></div></section></div>','library')
  }
  function questionDirectory(inScene=false) {
    const groups=state.data.faq.groups.filter(g=>g.items.length && !book.byGroup.has(g.id));
    const questions=questionSections(groups.filter(g=>!isTopicFaqGroup(g))
      .flatMap(group=>group.items.map(item=>({group,item}))));
    const topics=groups.filter(isTopicFaqGroup).flatMap(g=>g.items.map(item=>{
      const links=(item.children || []).map(q=>directQuestion(g,item,q,true)).join('');
      return '<section class="method-group">'+studyLink(entryUrl(g,item),g.short || g.title,'method-title',item.title)+
        (links?'<div class="method-links">'+links+'</div>':'')+'</section>';
    })).join('');
    const home=inScene || state.view==='library' ? '' :
      studyLink('#questions','问答与方法目录','dir-action');
    return '<div class="study-directory knowledge-directory">'+home+questions+
      (topics?'<h2 class="dir-heading">通用方法</h2>'+topics:'')+'</div>';
  }

  function evidencePath(node,path) {
    if (!node?.group) return path || '工作总表 · 原文';
    const base=node.group.short || node.group.title;
    const session=book.byGroup.get(node.group.id);
    const use=studyLinks.applications?.[node.topic?.id];
    const owner=session?.name || sourceLabel(node.group.id);
    const part=session && !isPrepFaqGroup(node.group) && path?.startsWith(base) ? path.slice(base.length).replace(/^\s*·\s*/,'') : path;
    return [owner,use || (session?.round || ''),part].filter(Boolean).join(' · ');
  }

  function periodCheck(node){
    return node?.item?.boundary ? esc(node.item.boundary) : '';
  }

  function placePeriodChecks() {
    if (isMob() || state.editMode) return;
    for (const id of studyLinks.comparePeriod || []) {
      const node=refIndex.nodes.get(id),note=periodCheck(node);
      if (!note) continue;
      const block=appEl.querySelector('[data-review-source="'+CSS.escape(id)+'"],[data-edit-key="'+CSS.escape(node.editKey)+'"]');
      if (!block || block.querySelector('.period-note')) continue;
      const short=block.querySelector('.leaf-cue');
      if (short && node.id===studyLinks.comparePeriod[0]) {
        const caption='核对统计范围';
        short.insertAdjacentHTML('beforeend','<strong class="historic-note">'+caption+'</strong>');
      }
      block.querySelector(':scope > .leaf-body,:scope > .leaf-open-body')?.insertAdjacentHTML('beforeend','<div class="source-status period-note">'+note+'</div>');
    }
  }

  function addReadingSteps() {
    if (!sessionGroup() || caseQuestionOpen() || state.editMode || state.view!=='faq') return;
    const active=currentProject();
    if (active?.review_home) return;
    const session=book.current;
    const entries=entriesFor(session);
    const steps=[];
    const addEntry=({group,item})=>{
      if (!item.review_card) {
        for (const q of item.children?.length?item.children:[item]) {
          steps.push({label:questionName(q),path:questionAddress(group,item,q),key:questionKey(group,item,q),item});
        }
      } else {
        for (const tab of reviewPages(item,state.data.cards).filter(t=>!t.alternate)) {
          steps.push({label:entryName(group,item)+(tab.id?' · '+tab.short.split('：')[0]:''),
            path:entryUrl(group,item)+(tab.id?'/tab/'+tab.id:''),item,tab:tab.id});
        }
      }
    };
    for (const entry of entries) addEntry(entry);
    const key=state.faqReader?.key;
    const tabId=appEl.querySelector('[data-review-tab][aria-current="location"]')?.dataset.reviewTab
      || refIndex.byEdit.get(key)?.item?.review_tab;
    const index=steps.findIndex(step=>active && step.item===active && (step.key ? key===step.key : !tabId || step.tab===tabId));
    if (index===-1) return;

    const next=steps[index+1],prev=steps[index-1];
    const nav=document.createElement('nav');
    nav.className='reading-steps';
    nav.setAttribute('aria-label','按复习顺序翻页');
    nav.innerHTML=(prev ? studyLink(prev.path,'← '+prev.label):studyLink(studyUrl(book.current),'← 面试背景'))+
      (next ? studyLink(next.path,next.label+' →'):studyLink(studyUrl(book.current)+'/career','履历与职业选择 →'));
    appEl.append(nav);
  }

  // No autosave into draft_edits. A dirty form is the only time a normal
  // navigation can discard user input. Search and reference readers stay usable.
  function editorChanged() {
    if (!state.activeEditKey) return false;
    const form=appEl.querySelector('.draft-editor');
    return form && [...form.querySelectorAll('input[name],textarea[name]')].some(field=>field.value!==field.defaultValue);
  }
  function leaveEditor() {
    if (state.editSaving) return false;
    if (editorChanged() && !window.confirm('这段修改还没暂存。放弃本次输入并离开吗？')) return false;
    state.activeEditKey=null;
    return true;
  }
  appShell.addEventListener('click',e=>{
    if (!state.activeEditKey || !isOrdinaryClick(e)) return;
    if (e.target.closest('.draft-editor') && !e.target.closest('[data-de-cancel]')) return;
    const target=e.target.closest('[data-go],[data-resumes],[data-workspace-link],[data-company],[data-area],[data-switch-to],button[data-card-id],[data-interview-item],'+
      '[data-faq-group],[data-faq-question],[data-study-resume],[data-review-tab],[data-review-subtab],[data-jump-card],'+
      '[data-open-card-faq],[data-action="toggle-edit"],#btn-toggle-edit,[data-start-edit],[data-de-cancel],'+
      '[data-tab],[data-topic-group],[data-answer-key],[data-faq-toggle],.current-scene,.pager-btn,'+
      '[data-mob-switch-view],#mob-btn-view,#mob-btn-faq,[data-action^="back-"],#btn-back-resume');
    if (!target || target.closest('#drawer,#s-modal') || target.matches('[data-area][aria-selected=true],[data-mob-switch-view][aria-pressed=true],#mob-btn-faq.is-active')) return;
    if (!leaveEditor()) {e.preventDefault();e.stopImmediatePropagation();}
  },true);
  window.addEventListener('beforeunload',e=>{
    if (!editorChanged()) return;
    e.preventDefault();
    e.returnValue='';
  });

  function renderStudyNav() {
    appShell.classList.toggle('showing-guide',state.view==='start');
    const nav=document.getElementById('study-nav');
    nav.replaceChildren();
    nav.hidden=isMob();
    if (isMob()) return;
    const session=book.current;
    const current=area();
    const reviewing=current==='prep' && book.route!=='all' && session;
    const catalog=current==='cards' || current==='faq';
    const head=document.getElementById('scene-head');
    const library=document.getElementById('open-catalog');
    const tabBar=document.querySelector('.sb-mode');
    tabBar.hidden=!catalog;
    const guiding=state.view==='start';
    const tools=document.querySelector('.local-tools');
    tools.querySelector('[data-guide]').hidden=guiding;
    library.hidden=catalog;
    if (guiding) {
      head.innerHTML='<div class="guide-brand"><span>'+notesIcon('guide')+'</span>面试手记</div>';
    } else if (reviewing) {
      head.innerHTML=sessionMenu(session);
    } else if (current==='prep') {
      head.innerHTML='<strong class="space-title">面试备战</strong>';
    } else if (session && desk.lastVisit.has(desk.group)) {
      head.innerHTML='<button type="button" class="current-scene">'+notesIcon('back')+
        '<span>返回'+esc(session.name)+'面试</span></button>';
      head.querySelector('.current-scene').onclick=resumeStudy;
    } else {
      head.innerHTML='<button type="button" data-go="prep" class="current-scene">'+
        notesIcon('interview')+'<span>全部面试</span></button>';
    }
    if (!guiding && current!=='resume' && !reviewing) {
      head.insertAdjacentHTML('beforeend','<button type="button" data-resumes class="rail-resume">'+
        notesIcon('resume')+'简历</button>');
    }
    if (reviewing) {
      const menu=head.querySelector('.scene-options');
      menu.insertAdjacentHTML('afterbegin','<button type="button" data-resumes>查看本场简历</button>');
    }
    if (!demo) document.querySelector('.local-actions [data-progress]').hidden=current==='prep' && !reviewing;
    const shelfVisible=!guiding && current==='cards' && state.data.sidebar_companies.length>1;
    nav.hidden=!shelfVisible;
    if (shelfVisible) {
      const shelf=document.createElement('div');
      shelf.className='company-switch';
      shelf.setAttribute('role','group');
      shelf.setAttribute('aria-label','快速切换公司');
      const shown=state.faqFilterCardId || state.activeCardId;
      for (const company of state.data.sidebar_companies) {
        const cards=groupDirectory(company);
        if (!cards.length) continue;
        const button=document.createElement('button');
        button.type='button';
        button.dataset.company=company.id;
        button.textContent=companyLabel(company);
        const selected=cards.some(c=>c.id===shown);
        button.setAttribute('aria-pressed',String(selected));
        button.onclick=()=>{
          if (!canSwitchReading()) return;
          const restorePicker=shelf.classList.contains('long-roster');
          if (selected && state.view==='card') {
            ensureCardVisibleInSidebar(state.activeCardId);
            renderSidebars();
          } else {
            const recent=desk.lastVisit.get('company/'+company.id);
            visit(recent || '#'+cards[0].id);
          }
          alignCompanyDirectory();
          if (restorePicker) nav.querySelector('.company-picker summary')?.focus({preventScroll:true});
        };
        shelf.append(button);
      }
      groupCompanies(shelf);
      nav.append(shelf);
    }
    for (const button of tabBar.querySelectorAll('[data-area]')) {
      const active=button.dataset.area===current;
      button.setAttribute('aria-selected',String(active));
      button.tabIndex=active?0:-1;
    }
  }

  function streamlineReading(header,tools,session) {
    if (state.editMode || state.view!=='faq') return;
    const item=currentProject();
    const page=refIndex.byEdit.get(state.faqReader?.key);
    const nav=appEl.querySelector('#card-sticky-nav');
    if (!page || item?.review_card || item?.review_home || !nav?.querySelector('[data-faq-toggle]')) return;
    // These answers are already listed in the directory. Keep the existing
    // answer controller for links, editing, outlines and legacy URLs.
    if (!caseQuestionOpen()) nav.classList.add('side-indexed');
    const title=header.querySelector('h1.faq-context');
    const trail=header.querySelector('.scene-trail');
    // The project-level introduction and its links are still available
    // from the outline. The single question opens on its actual answer.
    const overview=header.querySelector(':scope > .faq-topic-heading');
    const context=header.querySelectorAll(':scope > .faq-topic-goal,:scope > .faq-related');
    if (overview) overview.hidden=!state.faqReader?.outline;
    for (const el of context) el.hidden=!state.faqReader?.outline;
    if (title && trail && session) {
      title.classList.add('context-only');
      title.replaceChildren(...trail.childNodes);
      trail.remove();
    }
    document.title=page.title+' · '+(session?sessionTitle(session):'常见问题');
  }

  function decorateDesktop() {
    if (isMob()) {
      const session=sessionGroup() && book.current;
      const title=state.view==='start'?'使用指南':state.view==='resume'?
        (appEl.querySelector('#resume-choice [aria-pressed=true],.cv-single')?.textContent || '简历') :
        state.view==='faq' && !state.faqFilterCardId ? currentProject()?.title || refIndex?.byEdit.get(state.faqReader?.key)?.title :
        book.route==='overview'?'面试背景':appEl.querySelector('h1')?.textContent?.trim();
      document.title=[title,session && sessionTitle(session),'面试手记'].filter(Boolean).join(' · ');
      return;
    }
    scopeReadingLinks(appEl);
    placePeriodChecks();
    if (!appEl.querySelector('.reading-steps')) addReadingSteps();
    const heading=appEl.querySelector('h1');
    const pageName=heading?.innerText.trim().split('\n')[0];
    const sceneName=sessionGroup() ? sessionTitle(book.current) : '面试工作台';
    document.title=pageName && pageName!==book.current?.name && pageName!==sceneName ? pageName+' · '+sceneName : sceneName;
    const header=appEl.querySelector(':scope > header');
    if (!header) return;
    const session=sessionGroup() && book.current;
    const title=header.querySelector('h1.faq-context');
    if (title && session) {
      const trail=document.createElement('div');
      trail.className='scene-trail';
      const item=currentProject();
      const group=state.data.faq.groups.find(g=>g.id===state.activeFaqGroup);
      const heading=caseQuestionOpen() ? (isTopicFaqGroup(group)?'通用方法':'常见问题')+' · '+(group.short || group.title) :
        item?.review_home?'备战笔记':item?.review_card?'项目复习':
        group && item ? questionHeading(group,item) : '本场问答';
      trail.innerHTML=studyLink(studyUrl(session),sessionTitle(session))+'<span> / </span>'+esc(heading);
      header.prepend(trail);
      header.querySelector('.interview-home-link')?.remove();
    }
    const tools=header.querySelector('.top-actions');
    if (!tools) return;
    streamlineReading(header,tools,session);
    const controls=[...tools.querySelectorAll('.wb-ref-button,#btn-toggle-edit:not([aria-pressed="true"]),.btn-sim-open')];
    if (!controls.length || state.editMode) return;
    const menu=document.createElement('details');
    menu.className='utility-menu';
    menu.innerHTML='<summary>更多'+notesIcon('down')+'</summary><div></div>';
    for (const control of controls) menu.lastElementChild.append(control);
    tools.append(menu);
    const outline=appEl.querySelector('.side-indexed [data-faq-toggle]');
    if (outline) menu.lastElementChild.prepend(outline);
    menu.addEventListener('click',e=>{
      if (e.target.closest('button')) {
        menu.open=false;
        menu.firstElementChild.focus({preventScroll:true});
      }
    },true);
    menu.addEventListener('keydown',e=>{
      if (e.key==='Escape') {menu.open=false;menu.firstElementChild.focus({preventScroll:true});e.stopPropagation();}
    });
    menu.addEventListener('focusout',e=>{
      if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open=false;
    });
  }

  document.addEventListener('pointerdown',e=>{
    const open=appEl.querySelector('.utility-menu[open]');
    if (open && !open.contains(e.target)) open.open=false;
  });
  const tabBar=document.querySelector('.sb-mode');
  tabBar.addEventListener('keydown',e=>{
    const buttons=[...tabBar.querySelectorAll('[data-area]')];
    const index=buttons.indexOf(e.target);
    if (index<0 || !['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowLeft'?-1:1)+buttons.length)%buttons.length;
    buttons[next].focus();buttons[next].click();e.preventDefault();
  });
  sbNav.addEventListener('click',e=>{
    const button=e.target.closest('[data-project-questions]');
    if (button) openProjectQuestions(button.dataset.projectQuestions);
  });

  function viewMarkup(html,kind) {
    state.editTargets.clear();
    state.hintRegistry.clear();
    state.hintSeq=0;
    appEl.classList.remove('is-edit-mode');
    appEl.dataset.cardId=kind;
    appEl.innerHTML=html;
  }

  function whereStopped(session) {
    const hash=lastStudyPage(session);
    if (hash.endsWith('/career')) return '履历与职业选择';
    const project=parseCaseProject(session,hash.split('?')[0]);
    if (project) return projectLabel(project.id);
    const shared=caseQuestionAt(session,hash.split('?')[0]);
    if (shared) return shared.question===shared.item ?
      (shared.item.children?.length ? shared.group.short : questionName(shared.item)) : faqNavLabel(shared.question);
    const current=session.entries.find(e=>hash.startsWith(entryUrl(e.group,e.item)));
    if (!current) return '';
    const ask=new URLSearchParams(hash.split('?')[1]).get('ask');
    const q=current.item.children?.find(it=>it.id===ask || hash.endsWith('/question/'+it.id));
    const tab=reviewPages(current.item,state.data.cards).find(t=>hash.split('?')[0].endsWith('/tab/'+t.id));
    return [entryName(current.group,current.item),q?.short || tab?.short].filter(Boolean).join(' · ');
  }
  function renderAllSessions() {
    if (!book.sessions.length) {
      viewMarkup('<section class="local-start"><h1>还没有收录面试</h1><p>先把岗位描述或截图发给 AI 助手。你可以先聊业务，也可以让助手把讨论到哪一步记在备战总账里。</p>'+
        opener('我有一场新面试。先和我聊这份岗位描述，再把我们讨论过的内容记在备战总账里。我同意收录后再写进工作台。')+
        '<button class="notes-btn" data-progress>查看备战总账</button>　<button class="notes-btn" data-go="library">回到工作总表</button></section>','sessions')
      return
    }
    const entries=archived=>book.sessions.filter(s=>book.archived.has(s.id)===archived);
    const rows=archived=>entries(archived).map(s=>{
      const label=sessionTitle(s);
      const count=projectPlan(s).length;
      const resume=lastStudyPage(s)!==studyUrl(s);
      const place=resume && whereStopped(s);
      const scope=[s.role,count?count+' 个重点项目':'按问题复习'].filter(Boolean).join(' · ');
      const info=studyLinks.briefs?.[s.id];
      const subtitle=resume && place ? place : info?.context || '';
      return `<article class="case-row">
        <button type="button" data-open-session="`+esc(s.id)+`">
          <span class="case-name"><strong>`+esc(s.name)+`</strong>`+(s.round?'<small>'+esc(s.round)+'</small>':'')+`</span>
          <span class="case-meta">`+esc(scope)+`</span>
          `+(subtitle?'<span class="case-summary">'+esc(subtitle)+'</span>':'')+`
          <span class="reading-place">`+(resume?'继续上次阅读':'查看面试背景')+notesIcon('go')+`</span>
        </button>
        <div class="case-actions">
          `+(resume?studyLink(studyUrl(s),'面试背景','text-action'):'')+`
          <button type="button" class="text-action quiet" data-shelve="`+esc(s.id)+`" aria-label="`+esc((archived?'恢复 ':'归入历史 ')+label)+`">
            `+notesIcon(archived?'back':'archive')+(archived?'恢复':'归入历史')+`
          </button>
        </div>
      </article>`;
    }).join('');
    const archive=rows(true);
    const active=rows(false);
    viewMarkup('<header class="study-header"><div><div class="eyebrow">面试备战</div><h1>全部面试</h1></div>'+
      (!demo?'<button type="button" class="notes-btn" data-progress>'+notesIcon('progress')+'备战总账</button>':'')+'</header>'+
      '<section class="reading-list case-list"><h2>当前面试 <small>'+entries(false).length+'</small></h2>'+
      (active || '<p>面试都已归入历史。需要继续准备时，点对应场次的「恢复」。</p>')+'</section>'+
      (archive?'<section class="reading-list case-list"><h2>历史面试 <small>'+entries(true).length+'</small></h2>'+archive+'</section>':'')+
      '<p class="local-choice" role="status">归入历史只影响这个浏览器里的列表。项目和面试记录都会保留。</p>','sessions');

    appEl.querySelectorAll('[data-open-session]').forEach(btn=>btn.onclick=()=>selectScene(btn.dataset.openSession));
    appEl.querySelectorAll('[data-shelve]').forEach(btn=>btn.onclick=()=>{
      const id=btn.dataset.shelve;
      const archived=new Set(book.archived);
      const undo=archived.delete(id);
      if (!undo) archived.add(id);
      if (!writePreference('archived',[...archived])) {
        appEl.querySelector('[role="status"]').textContent='浏览器无法保存，列表未更改。';
        return;
      }
      book.archived=archived;
      if (archived.has(book.current?.id) || !book.current) {
        chooseSession(book.sessions.find(s=>!archived.has(s.id)));
        writePreference('last',book.current?.id || '');
      }
      renderAll();
      appEl.querySelector('[data-shelve="'+CSS.escape(id)+'"]')?.focus();
      appEl.querySelector('[role="status"]').textContent=(undo?'已恢复。':'已归入历史。')+'只影响本浏览器的场次列表。';
    });
  }

  function sceneHeader(session,title) {
    const doc=selectedResume();
    const caption=doc?.submitted_for?.includes(session.id)?'实际投递版':'参考简历';
    const trail=title ? studyLink(studyUrl(session),sessionTitle(session)):
        studyLink('#prep',book.archived.has(session.id)?'历史面试':'全部面试')+
        '<span aria-hidden="true"> / </span>'+ (session.round?esc(session.round)+' · ':'')+'面试背景';
    const heading=title?esc(title):esc(session.name)+(session.role?'<span>'+esc(session.role)+'</span>':'');
    return '<header class="study-header"><div><div class="eyebrow">'+trail+'</div><h1>'+heading+'</h1></div>'+
      (doc?'<div class="case-resume">'+resumeControl(caption+' · '+resumeLabel(doc))+'</div>':'')+'</header>';
  }
  function renderCareer(session) {
    const rows=state.data.sidebar_companies.map(co=>{
      const cards=groupDirectory(co);
      const projects=cards.map(c=>{
        const card=state.cardMap.get(c.id);
        const desc=card?.lead || '';
        return '<a class="career-project" data-workspace-link href="'+esc(caseProjectUrl(session,c.id))+'">'+
          '<span class="career-name">'+esc(projectLabel(c.id))+'</span>'+
          (desc?'<span class="career-summary">'+esc(desc)+'</span>':'')+notesIcon('go')+'</a>';
      }).join('');
      const periods=[...new Set(cards.map(c=>state.cardMap.get(c.id)?.period).filter(Boolean))];
      const period=co.period || (periods.length===1?periods[0]:'');
      return '<section class="career-chapter"><h2>'+esc(co.name)+
        (period?'<span class="career-period">'+esc(period)+'</span>':'')+'</h2>'+projects+'</section>';
    }).join('');
    viewMarkup(sceneHeader(session,'履历与职业选择')+
      '<p class="career-lead">准备“为什么想做这份工作”时，可以从下面找一件你愿意继续做的事。点开项目看当时的分工和决定。</p>'+
      (rows || '<p>暂时没有收录项目。可以先在对话里准备这轮问题。</p>'),'career');
  }


  function interviewBrief(session) {
    const brief=studyLinks.briefs?.[session.id];
    const entries=entriesFor(session);
    const rows=[];
    for (const [id,cue] of brief?.focus || []) {
      const entry=entries.find(e=>e.item.id===id || e.item.children?.some(q=>q.id===id));
      if (!entry) continue;
      const {group,item}=entry;
      const q=item.children?.find(q=>q.id===id);
      rows.push({title:q?questionName(q):entryName(group,item),url:q?questionAddress(group,item,q):entryUrl(group,item),cue});
    }
    if (!rows.length) {
      for (const {group,item} of entries.filter(e=>e.item.review_card)) {
        rows.push({title:entryName(group,item),url:entryUrl(group,item),cue:item.goal || item.cue || ''});
      }
    }
    const plan=projectPlan(session);
    for (const row of rows) {
      row.plan=plan.find(project=>project.entry && entryUrl(project.entry.group,project.entry.item)===row.url);
    }
    const context=brief?.context?'<h2>'+esc(brief.heading || '这轮要讲清什么')+'</h2><p>'+esc(brief.context)+'</p>':'';
    const main=rows.map(row=>'<a data-workspace-link class="brief-row" href="'+esc(row.url)+'"><strong>'+
      esc(row.title)+'</strong><span>'+esc(row.cue)+'</span>'+notesIcon('go')+'</a>'+discussionLinks(row.plan,'brief-issue')).join('');
    const also=(brief?.also || []).filter(([id])=>state.cardMap.has(id))
      .map(([id,label])=>'<a class="text-action" data-workspace-link href="'+esc(caseProjectUrl(session,id))+'">'+
        esc(label)+'</a>').join('');
    return '<section class="interview-brief">'+context+(main?'<h2>要准备的项目和问题</h2>'+main:'')+
      (also?'<div class="brief-also"><span>补充案例</span>'+also+'</div>':'')+'</section>';
  }

  // Ordinary resume shortcuts stay in the scene. A card already covered
  // by a selected project is opened at its existing tab, never a second view.
  function preparedPage(session,id,tab='') {
    for (const entry of session?.entries || []) {
      const pages=studyLinks.projects[entry.item.id] || [];
      const page=pages.find(p=>p.card===id && (tab?p.tab===tab:!p.alternate));
      if (page) return {entry,page,hash:entryUrl(entry.group,entry.item)+'/tab/'+page.id};
    }
    return null;
  }

  function renderCaseProject(session) {
    const {id,tab:part}=book.project;
    const family=projectFamily(id);
    const item={review_card:id};
    const tabs=family.length===1?reviewPages(item,state.data.cards):family.flatMap(([key,short])=>
      reviewPages({review_card:key},state.data.cards).map(p=>({...p,id:key,short})));
    const tab=tabs.find(p=>p.id===(family.length===1?part:id)) || tabs[0];
    if (!tab) return renderCareer(session);
    const title=projectLabel(family.length>1?family[0][0]:id);
    appEl.style.removeProperty('--review-jump-height');
    viewMarkup('','faq');
    const review=projectReader(item,tabs,tab,session);
    appEl.innerHTML='<header data-interview-title="'+esc(title)+'"><div class="scene-trail">'+
      studyLink(studyUrl(session),sessionTitle(session))+'<span> / </span>项目复习</div>'+
      '<div class="top-meta"><h1 class="case-project-name">'+esc(title)+'</h1><div class="top-actions"></div></div></header>'+
      review.bar+review.body;
    projectControls(review);
    bindCardInteractions(tab.card);
    bindProjectReader(review,key=>visit(caseProjectUrl(session,family.length>1?key:id,family.length>1?'':key)));
  }

  function renderStudyPage() {
    const session=book.current;
    if (isMob()) {
      mobHeadKicker.textContent='面试备战';
      mobHeadTitle.textContent=book.route==='all'?'全部面试':sessionTitle(session);
      mobHeadActs.innerHTML='';
    }
    if (!session || book.route==='all') return renderAllSessions();
    if (book.route==='project') return renderCaseProject(session);
    if (book.route==='career') return renderCareer(session);
    const home=session.entries.find(e=>e.item.review_home);
    const main=interviewBrief(session);
    const info=studyLinks.briefs[session.id] || {};
    const checks=info.checks?.length ? '<section class="study-evidence" aria-label="核对数字">'+
      info.checks.map(check=>'<div><strong>'+esc(check.label)+(check.related?' · '+sourceLink(...check.related):'')+
        '</strong>'+sourceLink(check.source,metricLabel(check))+'</div>').join('')+'</section>' : '';
    const link=home ? studyLink(entryUrl(home.group,home.item)+'?notes=1','完整备战笔记','text-action'):'';
    viewMarkup(sceneHeader(session)+main+checks+
      '<section class="study-more"><div class="list-title"><h2>相关经历</h2>'+studyLink(studyUrl(session)+'/career','履历与职业选择 →','text-action')+'</div>'+
      '<div class="evidence-links"></div></section>'+(link?'<footer class="study-end">'+link+'</footer>':''),'study');
    const more=appEl.querySelector('.study-more');
    more.querySelector('.evidence-links').innerHTML=careerEvidence()+evidenceLinks(info.evidence || []);
    if (!more.querySelector('.evidence-links a')) {
      more.querySelector('h2').remove();
      more.classList.add('only-link');
    }
    if (info.debrief) more.insertAdjacentHTML('afterend','<div class="case-debrief"><h2>面后回看</h2><span>'+
      retrospectiveEvidence(info.debrief)+'</span></div>');
  }

  // All entry points share the same addresses, including split questions and
  // those that resolve directly to an existing paragraph in the source card.
  function questionList(session,topic=null) {
    const rows=[];
    for (const {group,item} of entriesFor(session)) {
      if (topic && topic!==item) continue;
      const label=item.review_card ? entryName(group,item) : questionHeading(group,item);
      const linked=sectionQuestions(item,reviewPages(item,state.data.cards));
      for (const entry of linked) {
        const note=projectIssues(session,item).find(n=>n.question===entry.question.id);
        rows.push({label,href:questionUrl(group,item,entry),title:entry.question.title,note});
      }
      for (const q of item.children?.length?item.children:item.review_card?[]:[item]) {
        if (linked.some(entry=>entry.question.id===q.id)) continue;
        rows.push({label,href:questionAddress(group,item,q),title:q.title});
      }
    }
    return rows;
  }

  function showSessionIndex(session) {
    const rows=questionList(session);
    let last='';
    const links=rows.map(row=>{
      const title=row.label===last?'':'<h3>'+esc(row.label)+'</h3>';
      last=row.label;
      return title+'<a class="res-item quick-question" data-workspace-link data-reading-link href="'+esc(row.href)+'">'+esc(row.title)+
        (row.note ? discussionNote(row.note) : '')+'</a>';
    });
    sBody.innerHTML='<div class="lookup-controls"><strong>'+esc(sessionTitle(session))+' · 本场问题</strong>'+
      '<span>'+rows.length+' 题</span></div><nav class="search-index" aria-label="本场问题">'+links.join('')+'</nav>';
  }

  function sessionSources(session) {
    const cards=new Set();
    for (const {item} of entriesFor(session)) {
      if (item.review_card) cards.add(item.review_card);
      for (const page of item.review_pages || []) cards.add(page.card);
      for (const q of item.children || []) {
        for (const source of originalAnswerSources(q)) cards.add(source.cid);
      }
    }
    // An external passage can be a local source for this interview without
    // making the rest of its card or a different interview part of this one.
    for (const edge of refIndex.edges) {
      const owner=refIndex.nodes.get(edge.target);
      if (session===book.byGroup.get(owner?.group?.id) || cards.has(owner?.cid)) cards.add(edge.source);
    }
    return cards;
  }

  // Prefer direct evidence for this interview. Related mentions in other
  // scenes and indirect matches stay available, never above exact titles.
  function organizeResults(hits,query) {
    const session=sessionGroup() && book.current;
    const cards=session && sessionSources(session);
    const exact=hits.some(hit=>hit.titleHit);
    const label=searchTitle(query);
    const named=new Set();
    if (!exact && label) {
      for (const co of state.data.sidebar_companies) {
        for (const item of groupDirectory(co)) {
          const names=[item.short,projectLabel(item.id),studyLinks.mentionedProjects?.[item.id]];
          if (names.some(name=>name && searchTitle(name)===label)) named.add(item.id);
        }
      }
    }
    const {terms,comparative,seekingEvidence}=lookupTerms(query);
    const sameProject=hit=>named.has(hit.node?.cid);
    const matchesQuestion=hit=>hit.full && terms.length>1 &&
      terms.every(t=>!t.numeric && termAt(hit.heading,t.word)>=0);
    // An exact title or directory short name wins over a label used for
    // supporting evidence. Keep the supporting paragraph in the same search.
    const directName=hit=>hit.kind==='faq' && !hit.node?.hint &&
      (hit.alias===label || searchTitle(hit.title)===label);
    const direct=label && hits.some(directName) ? directName :
      exact ? hit=>hit.titleHit : named.size ? sameProject : matchesQuestion;
    // Keep a literal project or question ahead of incidental mentions in the
    // current interview. Partial matches are never promoted into this group.
    const literal=hits.some(direct);
    const local=[],other=[];
    for (const hit of hits) {
      const {node,groupId}=hit;
      const here=session && (book.byGroup.get(groupId || node?.group?.id)===session || cards.has(node?.cid) || cards.has(node?.id));
      const proposal=studyLinks.applications?.[node?.topic?.id];
      const focus=here && hit.full && (!literal || direct(hit)) &&
        !(seekingEvidence && proposal && !hit.titleHit);
      (focus?local:other).push({...hit,local:!!focus});
    }
    // A question can name the wrong comparator. Within a matched project
    // show the measured baseline first, marked for verification when partial.
    const leader=local[0] || other[0];
    if (!literal && comparative && leader?.node?.topic?.review_card) {
      const sample=hits.find(row=>row.node?.topic===leader.node.topic && row.comparisonEvidence);
      if (sample && sample.node!==leader.node) {
        const list=local.length ? local : other;
        list.unshift({...sample,local:!!local.length,checkComparison:!sample.full});
      }
    }
    if (!literal && seekingEvidence && !local.length && studyLinks.applications?.[other[0]?.node?.topic?.id]) {
      const primary=other.findIndex(row=>row.kind==='faq' && !studyLinks.applications?.[row.node?.topic?.id] &&
        row.highlights.length>=other[0].highlights.length-1 && row.score>=other[0].score*0.7);
      if (primary>0) other.unshift(...other.splice(primary,1));
    }
    if (literal) other.sort((a,b)=>Number(direct(b))-Number(direct(a)));
    const seen=new Set();
    return local.concat(other).filter(row=>{
      const node=row.node;
      if (!node) return true;
      const originals=node.item?.review_source_only?originalAnswerSources(node.item):[];
      const ref=originals.length===1?originals[0]:node.answerSource || node;
      const key=row.route || ref.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  function readingIndexCard(group,item,related) {
    const single=item.single_article && item.children?.[0];
    const title=single ? single.title : related && !item.review_card && book.byGroup.has(group.id) ?
      questionHeading(group,item) :
      related ? entryName(group,item) : item.title;
    const label=book.byGroup.has(group.id)?sourceLabel(group.id):isTopicFaqGroup(group)?
      (item.children?.length?item.children.length+' 节':'') : group.short || group.title;
    const target=entryUrl(group,item);
    const children=item.children || [];
    const links=children.filter(ch=>!related || !ch.card_ids?.length || ch.card_ids.includes(state.faqFilterCardId));
    const session=related && book.byGroup.get(group.id);
    const questions=item.review_card && session ? questionList(session,item) : [];
    const menu=item.single_article?'':item.review_card?
      questions.map(q=>studyLink(q.href,q.title,'text-action')).join(''):
      links.map(ch=>studyLink(questionAddress(group,item,ch),session?questionName(ch):faqNavLabel(ch),'text-action',ch.title)).join('');
    const direct=menu && session && !item.review_card ? '<strong>'+esc(title)+'</strong>' : studyLink(target,title,'guide-title');
    return '<article class="guide-row"><div>'+direct+
      '<span>'+esc(label)+'</span></div>'+
      (item.goal && menu && !item.review_card?'<p class="topic-purpose">'+esc(item.goal)+'</p>':'')+
      (menu ? '<div class="guide-links'+(questions.length?' related-questions':'')+'">'+menu+'</div>':'')+'</article>';
  }
  function renderLibrary(related=null) {
    const groups=state.data.faq.groups;
    const buckets=new Map();
    for (const group of groups) {
      const session=book.byGroup.get(group.id);
      if (session && !related) continue;
      const name=session ? '面试备战' : isTopicFaqGroup(group)?'通用方法':'常见问题';
      for (const item of group.items) {
        if (related && !item.card_ids?.includes(related.card_id)) continue;
        if (!buckets.has(name)) buckets.set(name,[]);
        buckets.get(name).push(readingIndexCard(group,item,related));
      }
    }
    const total=[...buckets.values()].reduce((n,list)=>n+list.length,0);
    const rows=['常见问题','通用方法','面试备战'].map(name=>{
      const items=buckets.get(name);
      return items ? '<section class="reading-list"><h2>'+name+' <small>'+items.length+'</small></h2>'+items.join('')+'</section>' : '';
    }).join('');
    viewMarkup('<header class="study-header"><div><div class="eyebrow">'+(related?esc(compactCardName(related)):'个人资料库')+
      '</div><h1>'+(related?'相关问答与方法 <small>'+total+' 项</small>':'常见问题与通用方法')+'</h1></div></header>'+
      (rows || (related?'<p>这个项目还没有相关问答。</p>':'<p>还没有收录跨项目的问答或方法。</p>'+opener('我想把刚才聊到的判断整理成以后也能用的答法。先看看现有原文能不能直接回答，再决定是否需要新建。'))),'library');
  }

  function renderResumeDirectory(doc,rail=sbNav) {
    const heading = (entry) => entry.title.replace(/^[一二三四五]、|^项目 \d+：|科技有限公司|【|】/g,'')
      .replace(/（.*?）| · .+| ｜ .+/g,'');
    const labels=doc.sections.map(heading);
    const directory = document.createElement('nav');
    directory.innerHTML=rail===sbNav?'<div class="rail-label">简历目录</div>':'';
    directory.className = 'resume-directory';
    directory.setAttribute('aria-label','按简历顺序复习');
    for (const section of doc.sections) {
      const button = document.createElement('button');
      button.type='button';
      const name=heading(section);
      // Abbreviate only when the result identifies a single chapter.
      button.textContent=name && labels.indexOf(name)===labels.lastIndexOf(name) ? name : section.title;
      button.title=section.title;
      if (document.getElementById(section.id)?.tagName==='H2') button.className='resume-chapter';
      button.dataset.sectionId=section.id;
      button.onclick=()=>{
        const h = document.getElementById(section.id);
        if (h) {
          if (rail===mobNav) closeDirSheet(false);
          const top=(appEl.querySelector('.resume-tools')?.offsetHeight || 58)+12;
          mainWrap.scrollTop+=h.getBoundingClientRect().top-mainWrap.getBoundingClientRect().top-top;
          directory.dataset.at=String(mainWrap.scrollTop);
          directory.dataset.pinned=section.id;
          updateResumeSection(rail);
          h.tabIndex=-1;
          h.focus({preventScroll:true});
        }
      };
      directory.append(button);
    }
    if (rail===mobNav) rail.querySelector('.phone-resume')?.append(directory);
    else rail.replaceChildren(directory);
    rail.scrollTop=0;
    updateResumeSection(rail);
  }

  function updateResumeSection(rail=sbNav) {
    const buttons = [...rail.querySelectorAll('[data-section-id]')];
    if (!buttons.length) return;
    const dir=buttons[0].closest('.resume-directory');
    const pinned=dir && Math.abs(Number(dir.dataset.at)-mainWrap.scrollTop)<2 &&
      buttons.find(b=>b.dataset.sectionId===dir.dataset.pinned);
    if (dir && !pinned) delete dir.dataset.pinned;
    const top=(appEl.querySelector('.resume-tools')?.offsetHeight || 58)+mainWrap.getBoundingClientRect().top+18;
    const atEnd=mainWrap.scrollTop>0 && mainWrap.scrollTop+mainWrap.clientHeight>=mainWrap.scrollHeight-2;
    const active=pinned || (atEnd?buttons.at(-1):buttons.filter(b=>
      document.getElementById(b.dataset.sectionId)?.getBoundingClientRect().top<=top).at(-1)) || buttons[0];
    if (!active || active.classList.contains('is-current')) return;
    for (const b of buttons) {
      b.classList.toggle('is-current',b===active);
      if (b===active) b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    }
    const box=rail.getBoundingClientRect(), current=active.getBoundingClientRect();
    if (current.bottom>box.bottom || current.top<box.top) active.scrollIntoView({block:'nearest'});
  }

  // A desktop citation already has a preview. Keep its description available
  // to assistive technology without asking the browser to show a second tooltip.
  function citationDescriptionAttr() {
    return isMob() ? 'title' : 'aria-description';
  }

  function sourceLink(id, label) {
    const node = refIndex.nodes.get(id);
    if (!node) return '';
    return '<a class="study-source wb-inline" href="'+esc(referenceHref(node))+'" data-ref-go="'+esc(id)+'" '+citationDescriptionAttr()+'="'+esc(node.title)+'">'+esc(label)+'</a>';
  }

  function resumeSwitcher(doc) {
    const docs=state.data.resumes;
    if (docs.length===1) return '<strong class="cv-single" id="resume-choice">'+esc(resumeLabel(doc))+'</strong>';
    const many=docs.length>4 || docs.some(d=>resumeLabel(d).length>14) ||
      docs.reduce((n,d)=>n+resumeLabel(d).length,0)>34;
    const options=docs.map(d=>'<button type="button" data-version="'+esc(d.id)+'" aria-pressed="'+
      (doc.id===d.id)+'">'+(many?notesIcon('yes'):'')+'<span>'+esc(resumeLabel(d))+'</span></button>').join('');
    const group='<div class="cv-options" role="group" aria-label="切换简历版本">'+options+'</div>';
    return many?'<details id="resume-choice" class="cv-more"><summary aria-label="切换简历版本，当前为'+esc(resumeLabel(doc))+
      '"><span>'+esc(resumeLabel(doc))+'</span>'+notesIcon('down')+'</summary>'+group+'</details>':
      '<div id="resume-choice" class="cv-versions">'+group+'</div>';
  }

  function bindResumeSwitcher() {
    const picker=appEl.querySelector('#resume-choice');
    const buttons=[...picker.querySelectorAll('[data-version]')];
    if (!buttons.length) return;
    const trigger=picker.querySelector('summary');
    if (trigger) {
      picker.onkeydown=e=>{
        if (e.key==='Escape' && picker.open) {
          e.preventDefault();
          e.stopPropagation();
          picker.open=false;
          trigger.focus({preventScroll:true});
        } else if (e.target===trigger && e.key==='ArrowDown') {
          e.preventDefault();
          picker.open=true;
          buttons.find(b=>b.getAttribute('aria-pressed')==='true').focus();
        }
      };
      picker.onfocusout=e=>{if (e.relatedTarget && !picker.contains(e.relatedTarget)) picker.open=false;};
    }
    buttons.forEach((button,i)=>{
      button.onkeydown=e=>{
        const key=e.key;
        if (!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(key)) return;
        const n=buttons.length;
        const next=key==='Home'?0:key==='End'?n-1:(i+(['ArrowLeft','ArrowUp'].includes(key)?-1:1)+n)%n;
        e.preventDefault();
        if (trigger) buttons[next].focus();
        else buttons[next].click();
      };
      button.onclick=()=>{
        const id=button.dataset.version;
        if (desk.resumeId!==id) {
          desk.resumeChoices.set(desk.group,id);
          if (book.current) {
            const key='case.'+book.current.id;
            writePreference(key,{...(readPreference(key) || {}),resume:id});
          }
          selectResume({id});
        } else if (trigger) picker.open=false;
        appEl.querySelector('#resume-choice summary,#resume-choice [aria-pressed=true]')?.focus({preventScroll:true});
      };
    });
  }
  document.addEventListener('pointerdown',e=>{
    const picker=appEl.querySelector('.cv-more[open]');
    if (picker && !picker.contains(e.target)) picker.open=false;
  });

  function renderResumeStudy(doc) {
    const scene=book.current && desk.lastVisit.has(desk.group) ? book.current : null;
    const scope=scene?sessionTitle(scene):demo?'工作台示例':'个人资料库';
    const caption=resumeCaption(doc,scene);
    viewMarkup('<div class="cv-page">'+
      '<div class="reader-overline">'+(scene?studyLink(studyUrl(scene),scope,'cv-scene'):esc(scope))+'</div>'+
      '<header class="cv-heading resume-tools"><h1>'+(scene?'本场简历':demo?'简历示例':'我的简历')+
      '</h1>'+resumeSwitcher(doc)+'</header>'+
      (caption?'<p class="cv-caption">'+esc(caption)+'</p>':'')+
      '<article class="resume-view">'+doc.html+'</article></div>','resume');
    const article=appEl.querySelector('.resume-view');
    // Group the supplied headings, paragraphs and links without rewriting the text.
    let section;
    for (const node of [...article.children]) {
      if (node.matches('h2,h3') && node.id) {
        section=document.createElement('section');
        section.className=node.tagName==='H2'?'cv-chapter':'cv-entry';
        section.setAttribute('aria-labelledby',node.id);
        article.append(section);
      }
      if (section) section.append(node);
    }
    bindResumeSwitcher();
    if (!isMob()) renderResumeDirectory(doc);
    else {
      mobHeadKicker.textContent=scope;
      mobHeadTitle.textContent=resumeLabel(doc);
      mobHeadActs.innerHTML='';
    }
    article.querySelectorAll('.resume-jump-row').forEach(row=>{
      const seen=new Set();
      const section=row.closest('.cv-entry,.cv-chapter');
      const heading=section?.querySelector('h2,h3')?.textContent.trim();
      for (const button of row.querySelectorAll('[data-jump-card]')) {
        const {cardId,tabId}=resolveCardTarget(button.dataset.jumpCard,button.dataset.jumpTab || '');
        const tab=tabId || state.cardMap.get(cardId)?.tabs?.[0]?.id || '';
        const inScene=Boolean(scene);
        const href=inScene ? caseProjectUrl(scene,cardId,tab) : '#'+cardId+(tab?'/tab/'+tab:'');
        if (seen.has(href)) { button.remove(); continue; }
        seen.add(href);
        const link=document.createElement('a');
        link.className=button.className;
        link.setAttribute('href',href);
        link.setAttribute('data-workspace-link','');
        link.setAttribute('data-continue','');
        const title=button.textContent.trim().replace(/\s*↗$/, '');
        const text=title===heading ? (inScene?'在本场复习':'查看项目') : title;
        link.setAttribute('aria-label',(inScene?'在本场复习':'查看项目')+'，'+title);
        link.innerHTML=notesIcon('project')+'<span>'+esc(text)+'</span>'+notesIcon('go');
        if (inScene && preparedPage(scene,cardId,tab)) link.classList.add('resume-project');
        if (isMob() && !inScene) link.onclick=e=>{
          if (!isOrdinaryClick(e)) return;
          e.preventDefault();
          selectCard(cardId,{tabId,fromResume:true});
        };
        button.replaceWith(link);
      }
      if (section) section.append(row);
    });
    // Do not make the reader infer how many entries actually have project notes.
    const links=article.querySelectorAll('.resume-jump-row a');
    if (!links.length && !scene && !demo) {
      appEl.querySelector('.cv-caption').textContent='还没有关联的项目。可以请助手对照这份简历，帮你找到或整理对应的经历。';
    }
    addResumeNotes(article);
    if (!isMob()) updateResumeSection();
  }


  // Reading aids are calculated from the current source. Never put a warning,
  // search term or inferred value back into an editable field.
  function lookupBoundary(node,text) {
    const period=periodCheck(node);
    if(period)return period;

    for (const [key,value] of Object.entries(node?.item?.hints || {})) {
      if (!/数据验证边界/.test(key)) continue;
      const detail=refIndex.byItem.get(value);
      const limit=detail?.published?.match(/暂无独立统计[^。；]+/);
      if (limit) return sourceLink(detail.id,'数据范围')+'　'+esc(limit[0])+'。';
    }
    return '';
  }

  function addResumeNotes(root) {
    for(const el of root.querySelectorAll('[data-evidence]')){
      const ref=el.dataset.evidence;
      if(refIndex.nodes.has(ref))el.insertAdjacentHTML('beforeend',sourceLink(ref,'查看项目依据'));
    }
  }

  // Resolve old bookmarks and saved inline links the same way as a fresh visit.
  // A retired chapter is never added back to the project just to keep a URL alive.
  function currentReviewAddress(hash) {
    if (isMob() || !hash?.startsWith('#faq/group/')) return hash;
    const [path, query]=hash.split('?');
    const ask=new URLSearchParams(query).get('ask');
    const oldQuestion=ask && path.split('/tab/')[0]+'/question/'+ask;
    return studyLinks.redirects?.[oldQuestion] || studyLinks.redirects?.[path] || hash;
  }
  function parseHash() {
    const address=currentReviewAddress(location.hash);
    if (address!==location.hash) history.replaceState(null,'',address);
    const raw = (window.location.hash || '').replace(/^#/, '').split('?')[0].trim();
    if (parseWorkspace(raw)) return;
    if (!raw) return;
    if (raw === 'resume' || raw.startsWith('resume/')) {
      desk.resumeId = selectedResume(raw.split('/')[1])?.id || '';
      if (raw.startsWith('resume/') && raw.split('/')[1]===desk.resumeId) {
        if (!book.current) desk.resumeChoices.set('',desk.resumeId);
      }
      state.view = 'resume';
      return;
    }
    if (raw === 'faq') {
      state.view = 'faq';
      state.activeFaqGroup = 'all';
      state.faqFilterCardId = '';
      return;
    }
    if (raw.startsWith('faq/group/')) {
      const [groupPath, itemPath] = raw.slice('faq/group/'.length).split('/item/');
      const gid = decodeURIComponent(groupPath).trim();
      state.view = 'faq';
      state.activeFaqGroup = gid || 'all';
      state.faqFilterCardId = '';
      if (itemPath) {
        const [itemId, kind, id] = itemPath.split('/').map(decodeURIComponent);
        const group = state.data.faq.groups.find(g => g.id === gid);
        const item = group?.items.find(it => it.id === itemId);
        if (!isMob() && item?.review_home && !kind && !location.hash.includes('?') && book.byGroup.has(gid)) {
          const url=studyUrl(book.byGroup.get(gid));
          history.replaceState(null,'',url);
          parseWorkspace(url.slice(1));
          return;
        }
        if (item) {
          state.faqReader = { projectId: item.id, tabId: kind === 'tab' ? id : '' };
          if (kind === 'tab' && item.review_card) {
            const ask = new URLSearchParams(location.hash.split('?')[1]).get('ask');
            const tab = resolveQuestionTab(item, id, ask);
            if (tab !== id) {
              state.faqReader.tabId = tab;
              history.replaceState(null, '', location.hash.replace('/tab/'+encodeURIComponent(id)+'?', '/tab/'+encodeURIComponent(tab)+'?'));
            }
          }
          if (!item.children?.length && !item.review_card) state.faqReader.key = faqItemKey(group,item);
          const entry = kind === 'question' && item.children?.find(ch => ch.id === id);
          if (entry && item.review_card && !isMob() && !location.hash.includes('?ref=')) {
            const where=questionUrl(group,item,{tab:{id:entry.review_tab},question:entry});
            state.faqReader.tabId=entry.review_tab;
            history.replaceState(null,'',where);
            return;
          }
          if (entry?.review_source_only) {
            state.faqReader.tabId = entry.review_tab;
            state.faqReader.locate = id;
          } else if (entry) {
            state.faqReader.key = faqItemKey(group, item) + ':c:' + id;
          }
        }
      }
      return;
    }
    if (raw.startsWith('faq/card/')) {
      const cidRaw = decodeURIComponent(raw.slice('faq/card/'.length)).trim();
      const resolvedFaqCard = resolveCardTarget(cidRaw);
      state.view = 'faq';
      state.activeFaqGroup = 'all';
      state.faqFilterCardId = state.cardMap.has(resolvedFaqCard.cardId) ? resolvedFaqCard.cardId : '';
      return;
    }
    const [rawCid, tabPart] = raw.split('/tab/');
    const resolved = resolveCardTarget(rawCid, tabPart || '');
    if (state.cardMap.has(resolved.cardId)) {
      state.view = 'card';
      state.activeCardId = resolved.cardId;
      if (resolved.tabId) state.activeTabByCard[resolved.cardId] = resolved.tabId;
    }
  }

  function syncHash(push = true) {
    let target = '#' + state.activeCardId;
    if (state.view==='start') target='#start';
    else if (caseProjectOpen()) target=caseProjectUrl(book.current,book.project.id,book.project.tab);
    else if (state.view === 'library') target='#questions';
    else if (state.view === 'resume') {
      target = '#resume'+(desk.resumeId ? '/'+desk.resumeId : '');
    } else if (state.view === 'faq') {
      if (state.faqFilterCardId) target = '#faq/card/' + encodeURIComponent(state.faqFilterCardId);
      else if (state.activeFaqGroup && state.activeFaqGroup !== 'all') {
        target = '#faq/group/' + encodeURIComponent(state.activeFaqGroup);
        const group = state.data.faq.groups.find(g => g.id === state.activeFaqGroup);
        const reader = state.faqReader;
        const item = group && reader && (hasProjectReview(group) ? interviewItemFor(group, reader)
          : group.items.find(it => reader.key === faqItemKey(group,it) || reader.key?.startsWith(faqItemKey(group,it) + ':c:')));
        if (item && (reader.projectId || reader.key || reader.focusId)) {
          target += '/item/' + encodeURIComponent(item.id);
          const question = item.children?.find(ch => reader.key === faqItemKey(group, item) + ':c:' + ch.id);
          if (question) target += '/question/' + encodeURIComponent(question.id);
          else if (reader.tabId) target += '/tab/' + encodeURIComponent(reader.tabId);
        }
      }
      else target = '#faq';
    } else if (state.view === 'card') {
      const card = state.cardMap.get(state.activeCardId);
      if (card?.layout === 'tabbed' && state.activeTabByCard[card.card_id]) {
        target += '/tab/' + state.activeTabByCard[card.card_id];
      }
    }
    if (caseQuestionOpen()) target=studyUrl(book.current)+'/'+target.slice(1);
    if (window.location.hash !== target) {
      if (push) history.pushState(null, '', target);
      else history.replaceState(null, '', target);
    }
    markReadingEntry(target);
  }

  function ensureCardVisibleInSidebar(cardId) {
    for (const co of state.data.sidebar_companies) {
      for (const grp of co.groups) {
        if (grp.cards.some(c => c.id === cardId)) {
          state.openCompanies.add(co.id);
          state.openGroups.add(grp.id);
          return;
        }
      }
    }
  }

  // Keep the company heading and its project list together. For a long
  // company, keep the resumed card in view without scrolling the article.
  function alignCompanyDirectory() {
    const active = sbNav.querySelector('.nav-item.is-active');
    const company = active?.closest('.co-block');
    if (!company || !active.getClientRects().length) return;
    const inset = parseFloat(getComputedStyle(sbNav).paddingTop) || 0;
    const bottom = active.getBoundingClientRect().bottom;
    const target = [company, active.closest('.grp-block'), active].find(el =>
      el && bottom - el.getBoundingClientRect().top <= sbNav.clientHeight - 2 * inset
    ) || active;
    sbNav.scrollTop += target.getBoundingClientRect().top - sbNav.getBoundingClientRect().top - inset;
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
    if (isMob()) offset += 48;
    const tabsWrap = document.getElementById('card-tabs-wrap');
    const stickyNav = document.getElementById('card-sticky-nav');
    if (tabsWrap) {
      offset += Math.round(tabsWrap.getBoundingClientRect().height || 44);
    } else if (stickyNav) {
      const h = Math.round(stickyNav.getBoundingClientRect().height || 0);
      offset += Math.max(h, isMob() ? 36 : 44);
    }
    return offset;
  }

  // Only extend the bottom after an explicit jump. Short final sections
  // can otherwise share the same scroll limit and select the wrong heading.
  function fitProjectJump(top) {
    if (!appEl.querySelector('.with-study-tools')) return;
    const height=Math.ceil(top+mainWrap.clientHeight);
    appEl.style.removeProperty('--review-jump-height');
    if (height>mainWrap.scrollHeight) appEl.style.setProperty('--review-jump-height',height+'px');
  }

  function syncProjectLayout() {
    if (!appEl.querySelector('.with-study-tools')) return;
    if (appEl.style.getPropertyValue('--review-jump-height')) {
      const top=mainWrap.scrollTop;
      fitProjectJump(top);
      mainWrap.scrollTop=top;
    }
    updateScrollSpy();
  }

  function scrollToSection(anchorId) {
    const sec = appEl.querySelector(`.sec-block[data-sec-anchor="${CSS.escape(anchorId)}"]`);
    if (!sec) return;
    const wrapRect = mainWrap.getBoundingClientRect();
    const secRect = sec.getBoundingClientRect();
    const targetTop = Math.max(0, mainWrap.scrollTop + (secRect.top - wrapRect.top) - getStickyOffset());
    fitProjectJump(targetTop);
    mainWrap.scrollTo({top:targetTop,behavior:appEl.querySelector('.with-study-tools')?'instant':readingMotion()});
    setActiveJumpPill(anchorId);
  }

  function setActiveJumpPill(anchorId) {
    const btns = [...appEl.querySelectorAll('[data-jump-sec]')];
    if (!btns.length) return;
    btns.forEach(btn => {
      const act = btn.dataset.jumpSec === anchorId;
      btn.classList.toggle('is-active', act);
      btn.setAttribute('aria-current', act ? 'location' : 'false');
      const box=btn.parentElement;
      if (!act || !box.matches('.snb-jumps,.sec-jump-subrow') || box.scrollWidth<=box.clientWidth) return;
      const link=btn.getBoundingClientRect(), nav=box.getBoundingClientRect();
      if (link.left<nav.left || link.right>nav.right)
        box.scrollLeft+=link.left-nav.left-(nav.width-link.width)/2;
    });
  }

  function updateScrollSpy() {
    const inProject=(state.view==='faq' || caseProjectOpen()) && appEl.querySelector('.with-study-tools');
    if (state.view!=='card' && !inProject) return;
    const secs = [...appEl.querySelectorAll('.sec-block[data-sec-anchor]')];
    if (secs.length < 2) return;
    const wrapRect = mainWrap.getBoundingClientRect();
    const threshold = getStickyOffset() + 28;
    const remaining=mainWrap.scrollHeight-mainWrap.scrollTop-mainWrap.clientHeight;
    const atBottom=inProject ? mainWrap.scrollTop>0 && remaining<=2 : remaining<=24;
    let activeId = secs[0].dataset.secAnchor;
    if (atBottom && (!inProject || !appEl.style.getPropertyValue('--review-jump-height'))) {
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

  function updateScrolledHeader() {
    const scrolled = mainWrap.scrollTop > 72;
    appShell.classList.toggle('is-scrolled', scrolled);
    mobHead.setAttribute('aria-hidden', String(!scrolled));
    mobHead.inert=!scrolled;
    updateScrollSpy();
  }

  function expandMatchingLeaf(query, rootEl = appEl) {
    const ql = (query || '').trim().toLowerCase();
    if (!ql || !rootEl) return false;
    const leaves = rootEl.classList?.contains('leaf') ? [rootEl] : [...rootEl.querySelectorAll('.leaf')];
    for (const leaf of leaves) {
      const txt = (leaf.textContent || '').toLowerCase();
      const scope = leaf.dataset.hintScope || '';
      const hintsMap = scope ? state.hintRegistry.get(scope) : null;
      let matchedHintKey = '';
      if (hintsMap) {
        for (const [hk, hv] of Object.entries(hintsMap)) {
          const hPlain = `${hk} ${hv.title || ''} ${htmlToPlainDraft(hv.body_html || '')}`.toLowerCase();
          if (hPlain.includes(ql)) {
            matchedHintKey = hk;
            break;
          }
        }
      }
      if (txt.includes(ql) || matchedHintKey) {
        const pendingWrap = leaf.closest('.sec-pending-body');
        if (pendingWrap && pendingWrap.hidden) {
          pendingWrap.hidden = false;
          const pSec = pendingWrap.closest('.sec-block');
          const pBtn = pSec?.querySelector('[data-toggle-pending-sec]');
          const expBtn = pSec?.querySelector('[data-expand-sec]');
          if (pBtn) {
            pBtn.textContent = '收起旧稿';
            pBtn.setAttribute('aria-expanded', 'true');
          }
          if (expBtn) expBtn.hidden = false;
        }
        if (state.view === 'faq') jumpToFaqAnswer(leaf);
        else {
          setAnswerOpen(leaf, true);
          syncSectionToggleLabel(leaf.closest('.sec-block'));
        }
        requestAnimationFrame(() => {
          if (!leaf.isConnected || leaf.hidden) return;
          if (state.view !== 'faq') leaf.scrollIntoView({ behavior: readingMotion(), block: 'center' });
          if (state.view === 'faq' && !matchedHintKey) revealFaqMatch(leaf, ql);
          if (matchedHintKey) {
            const sel = `[data-hint-key="${CSS.escape(matchedHintKey)}"]`;
            const trig = leaf.querySelector('.faq-example' + sel) || leaf.querySelector('.hint-trigger' + sel);
            if (trig) {
              const heading = leaf.querySelector('.faq-question')?.textContent.toLowerCase() || '';
              if (trig.classList.contains('faq-example') && !heading.includes(ql)) {
                const rect = trig.getBoundingClientRect();
                if (rect.bottom > mainWrap.getBoundingClientRect().bottom - 70) {
                  trig.scrollIntoView({ block: 'center' });
                  updateScrolledHeader();
                }
                showHintForTrigger(trig, { pin: true });
              }
              trig.classList.add('is-hit-flash');
              setTimeout(() => trig.classList.remove('is-hit-flash'), 2200);
            }
          }
        });
        return true;
      }
    }
    return false;
  }

  function selectCard(cardId, opts = {}) {
    rememberReading();
    const resolved = resolveCardTarget(cardId, opts.tabId || '');
    const targetId = resolved.cardId;
    const targetTab = resolved.tabId;
    if (!state.cardMap.has(targetId)) return;
    const sameCard = state.view === 'card' && state.activeCardId === targetId;
    if (state.view === 'resume') {
      state.resumeScrollTop = mainWrap.scrollTop;
    } else if (state.view === 'faq') {
      state.faqScrollTop = mainWrap.scrollTop;
    }
    if (isMob() && opts.fromFaqJump && state.view === 'faq') {
      state.cameFromFaq = {
        groupId: state.activeFaqGroup,
        filterCardId: state.faqFilterCardId,
        scrollTop: mainWrap.scrollTop,
        reader: state.faqReader,
      };
    } else if (!opts.preserveFaqCtx) {
      state.cameFromFaq = null;
    }
    const prevCardObj = state.cardMap.get(state.activeCardId);
    if (isMob() && opts.fromCardJump && state.view === 'card' && prevCardObj && prevCardObj.card_id !== targetId) {
      const numMatch = String(prevCardObj.kicker || '').match(/(\d{2})$/);
      state.returnCardCtx = {
        cardId: prevCardObj.card_id,
        tabId: state.activeTabByCard[prevCardObj.card_id] || '',
        scrollTop: mainWrap.scrollTop,
        openKeys: [...appEl.querySelectorAll('.leaf.is-open[data-edit-key]')].map(el => el.dataset.editKey),
        label: compactCardName(prevCardObj),
        shortCode: numMatch ? numMatch[1] : '',
      };
    } else if (!opts.preserveReturnCtx) {
      state.returnCardCtx = null;
    }
    closeAllOverlays();
    state.view = 'card';
    state.activeCardId = targetId;
    state.cameFromResume = isMob() && Boolean(opts.fromResume);
    if (targetTab) state.activeTabByCard[targetId] = targetTab;
    ensureCardVisibleInSidebar(targetId);
    syncHash(opts.push !== false);
    renderAll();
    if (sameCard && targetTab) {
      const tabsEl = document.getElementById('card-tabs-wrap');
      const tabTop = tabsEl ? tabsEl.offsetTop - (isMob() ? 52 : 8) : 0;
      if (mainWrap.scrollTop > tabTop) mainWrap.scrollTop = Math.max(0, tabTop);
    } else {
      mainWrap.scrollTop = 0;
    }
    updateScrolledHeader();
    if (opts.highlightQuery) {
      expandMatchingLeaf(opts.highlightQuery);
    }
    // Only reveal in sidebar when jumping from outside the sidebar AND item is clipped outside viewport
    if (!opts.fromSidebar) {
      requestAnimationFrame(() => {
        const act = sbNav.querySelector('.nav-item.is-active');
        if (!act) return;
        const navRect = sbNav.getBoundingClientRect();
        const actRect = act.getBoundingClientRect();
        if (actRect.top < navRect.top + 8 || actRect.bottom > navRect.bottom - 8) {
          act.scrollIntoView({ block: 'nearest' });
        }
      });
    }
    checkFreshness();
  }

  function restoreReturnCard() {
    const ctx = state.returnCardCtx;
    if (!ctx || !state.cardMap.has(ctx.cardId)) return;
    state.returnCardCtx = null;
    selectCard(ctx.cardId, { tabId: ctx.tabId });
    if (ctx.openKeys && ctx.openKeys.length) {
      const openSet = new Set(ctx.openKeys);
      appEl.querySelectorAll('.leaf[data-edit-key]').forEach(leaf => {
        if (openSet.has(leaf.dataset.editKey)) {
          leaf.classList.add('is-open');
          const body = leaf.querySelector('.leaf-body');
          const btn = leaf.querySelector('.leaf-btn');
          if (body) body.hidden = false;
          if (btn) btn.setAttribute('aria-expanded', 'true');
          syncSectionToggleLabel(leaf.closest('.sec-block'));
        }
      });
    }
    requestAnimationFrame(() => {
      mainWrap.scrollTop = ctx.scrollTop || 0;
      updateScrolledHeader();
    });
  }

  function selectFaq(opts = {}) {
    rememberReading();
    if (state.view === 'resume') {
      state.resumeScrollTop = mainWrap.scrollTop;
    }
    const prevCardObj = state.cardMap.get(state.activeCardId);
    if (isMob() && opts.fromCard && state.view === 'card' && prevCardObj) {
      const numMatch = String(prevCardObj.kicker || '').match(/(\d{2})$/);
      state.returnCardToFaqCtx = {
        cardId: prevCardObj.card_id,
        tabId: state.activeTabByCard[prevCardObj.card_id] || '',
        scrollTop: mainWrap.scrollTop,
        openKeys: [...appEl.querySelectorAll('.leaf.is-open[data-edit-key]')].map(el => el.dataset.editKey),
        label: compactCardName(prevCardObj),
        shortCode: numMatch ? numMatch[1] : '',
      };
    } else if (!opts.preserveReturnCard) {
      state.returnCardToFaqCtx = null;
    }
    closeAllOverlays();
    state.view = 'faq';
    state.cameFromResume = false;
    state.cameFromFaq = null;
    state.returnCardCtx = null;
    if (opts.filterCardId !== undefined) {
      state.faqFilterCardId = opts.filterCardId || '';
      if (state.faqFilterCardId) state.activeFaqGroup = 'all';
    } else if (opts.groupId !== undefined) {
      state.activeFaqGroup = opts.groupId || 'all';
      state.faqFilterCardId = '';
    }
    if (opts.editKey) {
      state.editMode = true;
      state.activeEditKey = opts.editKey;
    }
    state.faqReader = opts.reader || { key: opts.answerKey || opts.editKey, outline: false };
    if (opts.focusFaqId || opts.highlightQuery) {
      state.faqReader.searching = true;
      state.faqReader.focusId = opts.focusFaqId;
    }
    syncHash(opts.push !== false);
    renderAll();
    mainWrap.scrollTop = opts.restoreScroll ? (opts.scrollTop ?? state.faqScrollTop ?? 0) : 0;
    updateScrolledHeader();
    if (opts.focusFaqId) {
      const targetLeaf = appEl.querySelector(`.leaf[data-faq-id="${CSS.escape(opts.focusFaqId)}"]`);
      const targetTopic = !targetLeaf ? appEl.querySelector(`.faq-topic[data-faq-id="${CSS.escape(opts.focusFaqId)}"]`) : null;
      if (targetLeaf) {
        if (!(opts.highlightQuery && expandMatchingLeaf(opts.highlightQuery, targetLeaf))) jumpToFaqAnswer(targetLeaf);
      } else if (targetTopic) {
        const hitChild = opts.highlightQuery ? expandMatchingLeaf(opts.highlightQuery, targetTopic) : false;
        if (!hitChild) {
          jumpToFaqAnswer(targetTopic.querySelector('.leaf'));
        }
      } else if (opts.highlightQuery) {
        expandMatchingLeaf(opts.highlightQuery);
      }
    } else if (opts.editKey) {
      requestAnimationFrame(() => {
        const form = appEl.querySelector(`.draft-editor[data-draft-form="${CSS.escape(opts.editKey)}"]`);
        if (form) {
          form.scrollIntoView({ behavior: readingMotion(), block: 'center' });
          const firstField = form.querySelector('input[type="text"], textarea');
          if (firstField) firstField.focus({ preventScroll: true });
        }
      });
    } else if (opts.highlightQuery) {
      expandMatchingLeaf(opts.highlightQuery);
    }
    checkFreshness();
  }

  function restoreCardFromFaq() {
    const ctx = state.returnCardToFaqCtx;
    if (!ctx || !state.cardMap.has(ctx.cardId)) {
      selectCard(state.activeCardId);
      return;
    }
    state.returnCardToFaqCtx = null;
    selectCard(ctx.cardId, { tabId: ctx.tabId });
    if (ctx.openKeys && ctx.openKeys.length) {
      const openSet = new Set(ctx.openKeys);
      appEl.querySelectorAll('.leaf[data-edit-key]').forEach(leaf => {
        if (openSet.has(leaf.dataset.editKey)) {
          leaf.classList.add('is-open');
          const body = leaf.querySelector('.leaf-body');
          const btn = leaf.querySelector('.leaf-btn');
          if (body) body.hidden = false;
          if (btn) btn.setAttribute('aria-expanded', 'true');
          syncSectionToggleLabel(leaf.closest('.sec-block'));
        }
      });
    }
    requestAnimationFrame(() => {
      mainWrap.scrollTop = ctx.scrollTop || 0;
      updateScrolledHeader();
    });
  }

  function restoreFaqFromCard() {
    const ctx = state.cameFromFaq;
    state.cameFromFaq = null;
    if (!ctx) {
      selectFaq({ groupId: 'all' });
      return;
    }
    selectFaq({
      groupId: ctx.groupId || 'all',
      filterCardId: ctx.filterCardId || undefined,
      restoreScroll: true,
      scrollTop: ctx.scrollTop || 0,
      reader: ctx.reader,
    });
  }

  function selectResume(opts = {}) {
    rememberReading();
    const doc = selectedResume(opts.id || (state.cameFromResume && opts.restoreScroll ? desk.resumeId : ''));
    if (doc) desk.resumeId = doc.id;
    closeAllOverlays();
    const restorePos = Boolean(opts.restoreScroll);
    state.view = 'resume';
    state.cameFromResume = false;
    state.cameFromFaq = null;
    state.returnCardCtx = null;
    state.returnCardToFaqCtx = null;
    syncHash(opts.push !== false);
    renderAll();
    if (restorePos && !opts.anchor && !isMob()) {
      const saved=desk.places.get(desk.lastVisit.get('resume/'+desk.resumeId));
      const bookmark=readPreference('resume.'+desk.group+'.'+desk.resumeId);
      if (saved?.group===desk.group && restoreReading(saved)) return;
      if (bookmark?.version===state.data.built_at && Number.isFinite(bookmark.top)) {
        mainWrap.scrollTop=bookmark.top; updateResumeSection();updateScrolledHeader();return;
      }
    }
    if (opts.anchor) {
      requestAnimationFrame(() => {
        const target = appEl.querySelector('#' + CSS.escape(opts.anchor));
        if (target) target.scrollIntoView({ behavior: readingMotion(), block: 'start' });
        updateScrolledHeader();
      });
    } else {
      mainWrap.scrollTop = restorePos && isMob() ? state.resumeScrollTop : 0;
      updateScrolledHeader();
    }
    checkFreshness();
  }

  /* ===================================================================
     SIDEBAR & MOBILE DIRECTORY RENDERER
     =================================================================== */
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
        const segments=cardSegments(grp);
        const itemsHTML = segments.map(seg => {
          if (!seg.subgroup) {
            return seg.items.map(it => renderCardLi(it, false)).join('');
          }
          return `<li class="nav-subgroup">
            <div class="nav-subhead">${esc(seg.subgroup)}</div>
            <ul class="nav-sublist">${seg.items.map(it => renderCardLi(it, true)).join('')}</ul>
          </li>`;
        }).join('');
        if (co.groups.length === 1) {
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
          <span class="co-period">${isMob() ? '' : '项目 '}${esc(co.period)}</span>
        </button>
        <div class="co-body">${groupsHTML}</div>
      </div>`;
    }).join('');
  }

  function buildMobDirModesHTML() {
    const current=state.view==='start'?null:area();
    const button=(name,value,label)=>'<button type="button" class="mob-dir-mode-btn'+(name===current?' is-active':'')+
      '" aria-pressed="'+(name===current)+'" data-mob-switch-view="'+value+'">'+label+'</button>';
    return '<div class="mob-dir-modes" role="group" aria-label="视图切换">'+
      button('cards','card','工作总表')+button('faq','faq','常见问题')+button('resume','resume','简历')+'</div>';
  }

  function mobileArea(view) {
    if (view==='card') {
      if (state.view==='card' || state.view==='catalog') return;
      if (state.cardMap.has(state.activeCardId)) selectCard(state.activeCardId);
      else visit('#library');
    } else if (view==='resume') {
      if (state.view!=='resume') selectResume();
    } else if (view==='faq' && area()!=='faq') visit('#questions');
  }

  function isTopicFaqGroup(grp) {
    return Boolean(grp && grp.kind === 'topic');
  }

  // A job with linked project cards has its own directory, separate from the
  // common methods and the older multi-topic collection.
  function hasProjectReview(grp) {
    return isTopicFaqGroup(grp) && grp.items?.some(item => item.review_card);
  }

  function isPrepFaqGroup(grp) {
    return isTopicFaqGroup(grp) && !hasProjectReview(grp) && String(grp.id || '').startsWith('prep-');
  }

  function resolveFaqNavGroupForId(grpId) {
    if (!grpId) return 'all';
    const allGroups = state.data?.faq?.groups || [];
    const hit = allGroups.find(g => g.id === grpId);
    return isTopicFaqGroup(hit) ? hit.id : 'all';
  }

  // Short navigation labels only. New questions remain reachable without a label.
  const faqNavLabels = new Map();

  function faqNavLabel(item) {
    return item.short || faqNavLabels.get(item.id) || item.title.split('（')[0] || item.title;
  }

  function faqItemKey(group, item) {
    return `faq::${group.id}::faq::q:${item.id}`;
  }

  function isInterviewArticle(item) {
    return item?.single_article && !item.review_card && item.children?.length === 1;
  }

  // A job is a directory. Its active entry owns the article and question tabs.
  function interviewItemFor(group, reader = {}) {
    return group.items.find(item => {
      const key = faqItemKey(group, item);
      return reader.key === key || reader.key?.startsWith(key + ':c:')
        || item.id === reader.projectId || item.id === reader.focusId
        || (reader.focusId && item.children?.some(q => q.id === reader.focusId));
    }) || group.items[0];
  }

  function buildFaqNavHTML() {
    const groups = state.data?.faq?.groups || [];
    const regular = groups.filter(g => !isTopicFaqGroup(g));
    const interviews = groups.filter(hasProjectReview);
    const topics = groups.filter(g => isTopicFaqGroup(g) && !book.byGroup.has(g.id) && g.items.length);
    const preps = groups.filter(g => isPrepFaqGroup(g) && g.items.length);
    const empty = groups.filter(g => !g.items.length);
    const total = list => list.reduce((n, g) => n + g.items.length, 0);
    const currentCard = state.view==='faq' && state.cardMap.get(state.faqFilterCardId);
    function row(id, label, count, kind = '', description = '') {
      const active = state.view==='faq' && !currentCard && state.activeFaqGroup === id;
      return `<li><button type="button" class="faq-nav-item ${kind}${active ? ' is-active' : ''}"
        data-faq-group="${esc(id)}" aria-current="${active ? 'page' : 'false'}" title="${esc(description || label)}">
        <span class="faq-nav-lbl">${esc(label)}</span><span class="faq-nav-cnt">${esc(String(count))}</span>
      </button></li>`;
    }
    const regularRows = regular.filter(g => g.items.length).map(g =>
      row(g.id, g.short || g.title, g.items.length, 'faq-nav-category', g.description)
      + g.items.map(q => `<li><button type="button" class="faq-nav-question" data-faq-question="${esc(q.id)}"
        title="${esc(q.title)}"><span>${esc(q.num)}</span>${esc(faqNavLabel(q))}</button></li>`).join('')
    ).join('');
    const topicRows = topics.map(g => {
      const sections = g.items.length === 1 && g.items[0].children?.length;
      return row(g.id, g.short || g.title, sections ? sections + ' 节' : g.items.length, '', g.description);
    }).join('');
    const interviewRows = interviews.map(g => {
      const items = g.items.map(item => {
        const key = faqItemKey(g, item);
        const pages = item.review_pages?.length || state.cardMap.get(item.review_card)?.tabs?.length;
        const count = pages || item.children?.length || (item.review_card?0:1);
        const size = count ? count+' '+(pages?'页':isInterviewArticle(item)?'篇':'题') : '';
        const label = item.short || item.title;
        return `<li><button type="button" class="faq-nav-item" data-interview-group="${esc(g.id)}"
            data-interview-item="${esc(item.id)}" data-interview-prefix="${esc(key)}"
            title="${esc(item.title)}"><span class="faq-nav-lbl">${esc(item.num)}　${esc(label)}</span>
            <span class="faq-nav-cnt">${size}</span></button></li>`;
      }).join('');
      return `<div class="faq-nav-sec is-topic-sec"><ul class="faq-nav-list">
        ${row(g.id, g.short || g.title, g.items.length, 'faq-nav-index', g.title)}${items}
      </ul></div>`;
    }).join('');
    const prepRows = preps.map(g => {
      const sections = g.items.length === 1 && g.items[0].children?.length;
      return row(g.id, g.short || g.title, sections ? sections + ' 节' : g.items.length, '', g.description);
    }).join('');
    return `<div class="faq-nav-wrap">
      ${currentCard ? `<div class="faq-nav-sec"><div class="faq-nav-item is-active">关联 · ${esc(compactCardName(currentCard))}</div></div>` : ''}
      <div class="faq-nav-sec"><ul class="faq-nav-list">
        ${row('all', '全部常见问题', total(regular), 'faq-nav-index')}
        ${regularRows}
      </ul></div>
      ${topicRows ? `<div class="faq-nav-sec is-topic-sec"><ul class="faq-nav-list">
        ${row('all-topics', '全部方法论专题', total(topics), 'faq-nav-index')}
        ${topicRows}
      </ul></div>` : ''}
      ${interviewRows}
      ${prepRows ? `<div class="faq-nav-sec is-topic-sec"><ul class="faq-nav-list">
        ${row('all-prep', '初面备战 · 通用专题', total(preps), 'faq-nav-index')}
        ${prepRows}
      </ul></div>` : ''}
      ${empty.length ? `<details class="faq-nav-empty"${empty.some(g => g.id === state.activeFaqGroup) ? ' open' : ''}>
        <summary>暂无问答的分类（${empty.length}）</summary>
        <ul class="faq-nav-list">${empty.map(g => row(g.id, g.short || g.title, 0)).join('')}</ul>
      </details>` : ''}
    </div>`;
  }

  function renderSidebars() {
    closeProjectPanel();
    const prevSbScroll = sbNav.scrollTop;
    const prevMobScroll = mobNav.scrollTop;
    const isFaq = state.view==='faq' || state.view==='library';
    const wasFaq = Boolean(sbNav.querySelector('.faq-nav-wrap'));
    const navCoreHtml = isFaq ? buildFaqNavHTML() : buildNavHTML();
    const before=sbNav.dataset.navKey;
    const key=state.view==='start'?'guide':area()+(area()==='prep'?'/'+book.current?.id+'/'+(book.route==='all'?'list':'scene'):'');
    sbNav.dataset.navKey=key;
    sbNav.innerHTML=area()==='prep'?studySide(book.current):area()==='faq'?questionDirectory():buildNavHTML();
    if (!isMob() && state.view==='catalog') {
      sbNav.innerHTML='<div class="rail-empty">'+notesIcon('project')+'这里会列出收录的项目</div>';
    }
    if (state.view==='start' && !isMob()) {
      sbNav.insertAdjacentHTML('afterbegin',guideOutline()+'<div class="rail-label sample-tree">示例项目</div>');
    }
    bindProjectTrigger();
    if (state.view === 'card' && !isMob()) {
      // The last few companies together may be shorter than the viewport.
      // Reserve only the missing space below them, never between companies.
      const start = sbNav.querySelector('.nav-item.is-active')?.closest('.co-block');
      if (start?.previousElementSibling) {
        const tail = document.createElement('div');
        tail.className = 'co-scroll-tail';
        start.before(tail);
        while (tail.nextElementSibling) tail.append(tail.nextElementSibling);
      }
    }
    sbNav.setAttribute('aria-label',({prep:'面试备战目录',faq:'常见问题与通用方法',resume:'简历目录',cards:'公司与业务导航'})[area()]);
    const localCommands=demo?'':'<div class="phone-tools">'+
      '<button type="button" data-conversation>AI 开场白</button><button type="button" data-materials>材料箱</button>'+
      '<button type="button" data-progress>备战总账</button></div>';
    const guideButton=demo ? '<button type="button" class="mobile-guide-link" data-guide data-go="start">'+notesIcon('guide')+'使用指南</button>' :
      '<button type="button" class="mobile-guide-link" data-guide data-sample>'+notesIcon('guide')+'使用指南</button>';
    const hasScene=sessionGroup() || (state.view==='resume' && book.current && desk.lastVisit.has(desk.group));
    const session=hasScene ? book.current : null;
    const resume=state.view==='resume' ? selectedResume(desk.resumeId) : null;
    const activeScene=session && book.route!=='overview' ? '<button type="button" class="mobile-guide-link phone-context" data-go="'+
      esc(studyUrl(session).slice(1))+'">'+notesIcon('back')+'返回本场面试背景</button>' : '';
    const faqGroups=state.data.faq.groups.filter(g=>!book.byGroup.has(g.id) && g.items.length);
    const common=faqGroups.filter(g=>!isTopicFaqGroup(g)).reduce((n,g)=>n+g.items.length,0);
    const topics=faqGroups.filter(isTopicFaqGroup).length;
    let content=navCoreHtml;
    if (resume) content='<div class="phone-resume"></div>';
    else if (isFaq && !faqGroups.length && !book.sessions.length)
      content='<p class="phone-empty">还没有收录问答。可以先和助手讨论一个项目。</p>';
    else if (!isFaq && !state.cardMap.size)
      content='<p class="phone-empty">和助手聊过的项目收录后，会列在这里。</p>';
    mobNav.innerHTML=buildMobDirModesHTML()+localCommands+activeScene+(state.view==='start'?guideOutline():guideButton)+
      '<button type="button" class="mobile-guide-link" data-go="prep">'+notesIcon('interview')+'全部面试</button>'+content;
    mobNav.querySelectorAll('.phone-tools button,[data-go],[data-guide]').forEach(b=>b.addEventListener('click',()=>closeDirSheet(false)));
    if (session && isFaq) {
      const list=mobNav.querySelector('.faq-nav-wrap');
      const group=list?.querySelector('[data-faq-group="'+CSS.escape(state.activeFaqGroup)+'"]')?.closest('.faq-nav-sec');
      if (group) list.prepend(group);
    }
    sbNav.scrollTop = key!==before ? 0 : prevSbScroll;
    mobNav.scrollTop = isFaq && !wasFaq ? 0 : prevMobScroll;

    if (dirSheetKicker && dirSheetTitle) {
      if (resume) {
        dirSheetKicker.textContent=session ? sessionTitle(session) : '简历目录';
        dirSheetTitle.textContent=resumeLabel(resume);
      } else if (session) {
        dirSheetKicker.textContent=sessionTitle(session);
        dirSheetTitle.textContent=isFaq?'本场与相关问答':'查看项目和面试';
      } else if (isFaq) {
        dirSheetKicker.textContent=common+' 道常见问题 · '+topics+' 个通用方法专题';
        dirSheetTitle.textContent='选择问题或专题';
      } else {
        dirSheetKicker.textContent=state.view==='start'?'面试手记':'工作总表';
        dirSheetTitle.textContent=state.view==='start'?'使用指南与示例项目':state.cardMap.size?'选择项目':'我的工作台';
      }
    }
    renderStudyNav();
    if (mobBtnFaq) mobBtnFaq.classList.toggle('is-active',area()==='faq');
    if (mobBtnFaqTxt) mobBtnFaqTxt.textContent = '常见问题';
    mobBtnView.setAttribute('aria-label',state.view==='resume'?'返回工作总表':'查看简历');
    mobBtnViewTxt.textContent=state.view==='resume'?'工作总表':'简历';
    mobBtnView.querySelector('svg').outerHTML=notesIcon(state.view==='resume'?'project':'resume');

    mobNav.querySelectorAll('[data-mob-switch-view]').forEach(btn => {
      btn.onclick = () => {
        closeDirSheet(false);
        if (btn.getAttribute('aria-pressed')!=='true') mobileArea(btn.dataset.mobSwitchView);
      };
    });

    for (const container of [sbNav, mobNav]) {
      const isDeskSidebar = container === sbNav;
      container.querySelectorAll('[data-toggle-co]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.toggleCo;
          if (state.openCompanies.has(id)) state.openCompanies.delete(id);
          else state.openCompanies.add(id);
          renderSidebars();
        };
      });
      container.querySelectorAll('[data-toggle-grp]').forEach(btn => {
        btn.onclick = () => {
          const id = btn.dataset.toggleGrp;
          if (state.openGroups.has(id)) state.openGroups.delete(id);
          else state.openGroups.add(id);
          renderSidebars();
        };
      });
      container.querySelectorAll('[data-card-id]').forEach(btn => {
        btn.onclick = () => selectCard(btn.dataset.cardId, { fromSidebar: isDeskSidebar });
      });
      container.querySelectorAll('[data-faq-question]').forEach(btn => {
        btn.onclick = () => {
          if (isDeskSidebar) {
            const group=state.data.faq.groups.find(g=>g.items.some(it=>it.id===btn.dataset.faqQuestion));
            if (group) visit(entryUrl(group,{id:btn.dataset.faqQuestion}),false);
            return;
          }
          const id = btn.dataset.faqQuestion;
          const leaf = appEl.querySelector(`.faq-sec > .leaf[data-faq-id="${CSS.escape(id)}"]`);
          if (leaf) {
            closeAllOverlays();
            jumpToFaqAnswer(leaf);
          } else {
            selectFaq({ groupId: 'all', focusFaqId: id, preserveReturnCard: Boolean(state.returnCardToFaqCtx) });
          }
        };
      });
      container.querySelectorAll('[data-interview-item]').forEach(btn => {
        btn.onclick = () => {
          const {interviewGroup:gid,interviewItem:id}=btn.dataset;
          const last=desk.lastVisit.get('project/'+gid+'/'+id);
          if (isDeskSidebar && last && currentProject()?.id!==id && desk.places.has(last)) visit(last);
          else openInterviewItem(gid,id);
        };
      });
      container.querySelectorAll('[data-faq-group]').forEach(btn => {
        btn.onclick = () => selectFaq({ groupId: btn.dataset.faqGroup, preserveReturnCard: Boolean(state.returnCardToFaqCtx) });
      });
    }
  }

  /* ===================================================================
     INLINE DRAFT HELPERS (D23: HTML <-> Plain/Light-Markdown, Zero HTML Exposure)
     =================================================================== */
  function visualLen(str) {
    let score = 0;
    for (const ch of String(str || '')) {
      score += ch.charCodeAt(0) < 128 ? 0.5 : 1;
    }
    return Math.ceil(score);
  }

  function bodyVisualLen(mdStr) {
    const cleaned = String(mdStr || '')
      .replace(/^[ \t]*(?:[-•*]|\d+[.)])\s+/gm, '')
      .replace(/^[ \t]*>\s*/gm, '')
      .replace(/\[\[([^\]|\n]+?)(?:\|[^\]\n]+?)?\]\]/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1');
    return visualLen(cleaned);
  }

  function extractHintKeysFromMd(mdStr) {
    const out = [];
    const seen = new Set();
    const rx = /\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]/g;
    let m;
    while ((m = rx.exec(String(mdStr || ''))) !== null) {
      const word = m[1].replace(/^\*\*|\*\*$/g, '').trim();
      const hk = (m[2] || word).replace(/^\*\*|\*\*$/g, '').trim();
      if (hk && !seen.has(hk)) {
        seen.add(hk);
        out.push(hk);
      }
    }
    return out;
  }

  function inlineNodesToMd(node) {
    let out = '';
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        out += child.nodeValue || '';
      } else if (child.nodeType === 1) {
        const tag = child.tagName.toLowerCase();
        const inner = inlineNodesToMd(child);
        if (child.hasAttribute && child.hasAttribute('data-hint')) {
          const hk = (child.getAttribute('data-hint') || '').trim();
          const plainInner = inner.replace(/^\*\*|\*\*$/g, '').trim();
          out += (hk && hk !== plainInner) ? `[[${inner}|${hk}]]` : `[[${inner}]]`;
        } else if (tag === 'strong' || tag === 'b') out += `**${inner}**`;
        else if (tag === 'code') out += `\`${inner}\``;
        else if (tag === 'br') out += '\n';
        else out += inner;
      }
    }
    return out;
  }

  function listNodeToMdLines(listEl, depth, outLines) {
    const isOrdered = listEl.tagName.toLowerCase() === 'ol';
    const indent = '  '.repeat(depth);
    let itemIdx = 0;
    for (const li of listEl.children) {
      if (li.tagName.toLowerCase() !== 'li') continue;
      itemIdx += 1;
      const marker = isOrdered ? `${itemIdx}.` : '-';
      const ownParts = [];
      const subLists = [];
      for (const n of li.childNodes) {
        if (n.nodeType === 1) {
          const nTag = n.tagName.toLowerCase();
          if (nTag === 'ul' || nTag === 'ol') {
            subLists.push(n);
            continue;
          }
          ownParts.push(inlineNodesToMd(n));
        } else if (n.nodeType === 3) {
          ownParts.push(n.nodeValue || '');
        }
      }
      const ownTxt = ownParts.join('').replace(/\s+\n/g, '\n').trim();
      if (ownTxt || subLists.length) {
        outLines.push(ownTxt ? `${indent}${marker} ${ownTxt}` : `${indent}${marker}`);
      }
      for (const sub of subLists) {
        listNodeToMdLines(sub, Math.min(depth + 1, 2), outLines);
      }
    }
  }

  function htmlToPlainDraft(htmlStr) {
    if (!htmlStr) return '';
    const box = document.createElement('div');
    box.innerHTML = htmlStr;
    const blocks = [];
    for (const child of box.childNodes) {
      if (child.nodeType === 3) {
        const t = (child.nodeValue || '').trim();
        if (t) blocks.push(t);
        continue;
      }
      if (child.nodeType !== 1) continue;
      const tag = child.tagName.toLowerCase();
      if (tag === 'ul' || tag === 'ol') {
        const lines = [];
        listNodeToMdLines(child, 0, lines);
        if (lines.length) blocks.push(lines.join('\n'));
      } else if (tag === 'p') {
        const txt = inlineNodesToMd(child).trim();
        if (txt) {
          if (child.classList.contains('note-line')) blocks.push(`> ${txt}`);
          else blocks.push(txt);
        }
      } else if (tag === 'table') {
        const rows = [];
        for (const tr of child.querySelectorAll('tr')) {
          const cells = [...tr.children].map(td => inlineNodesToMd(td).trim());
          if (cells.length) rows.push(cells.join(' | '));
        }
        if (rows.length) blocks.push(rows.join('\n'));
      } else {
        const txt = inlineNodesToMd(child).trim();
        if (txt) blocks.push(txt);
      }
    }
    return blocks.join('\n\n');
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

  function formatFaqIntroHtml(raw) {
    const normalized = String(raw || '')
      .replace(/<(?:strong|b)>(.*?)<\/(?:strong|b)>/gi, '**$1**')
      .replace(/<code>(.*?)<\/code>/gi, '`$1`');
    return normalized.split(/\n+/).map(line => formatInlineCore(line.trim())).filter(Boolean).join('<br>');
  }

  // Read the existing list structure. A preview is a verbatim clause or a set
  // of source headings, never an authored replacement for the answer.
  function faqPointPreview(item) {
    const copy = item.cloneNode(true);
    copy.querySelectorAll('.hint-q').forEach(el => el.remove());
    const children = row => [...row.querySelectorAll(':scope > :is(ul,ol) > li')];
    const label = row => row.querySelector(':scope > strong')?.textContent.trim() || '';
    const subheads = rows => rows.map(row => label(row).replace(/（[^（）]*）$/, '')).filter(Boolean);
    const direct = row => {
      const line = row.cloneNode(true);
      line.querySelectorAll('ul,ol,:scope > strong:first-child').forEach(el => el.remove());
      return line.textContent.trim().replace(/^[：:]\s*/, '').replace(/[：；。]+$/, '');
    };
    const rows = children(copy);
    const text = direct(copy);
    if (text) {
      const rule = copy.querySelector(':scope > strong:not(:first-child)')?.textContent;
      if (rule && rule.length > 15) return [rule];
      // For a statement followed by an example or a purpose clause, quote the
      // independent statement. Keep conditions attached to their conclusion.
      const first = text.split(/[；。]|——/)[0].replace(/（[^（）]*）$/, '');
      const action = first.match(/，((?:到点|把)[^，]+)$/)?.[1];
      if (action) return [action];
      if (rows.length && first.includes('，核心包含')) return [first.split('，核心包含')[0], ...subheads(rows)];
      const lead = first.split(/，(?=支持|免去|让|保证|企业只需|查清)/)[0];
      if (lead.length >= 12 && !/^(当|在|如果|针对|为|围绕|根据)/.test(lead)) return [lead];
      return [first];
    }
    const method = rows.find(row => /^(具体做法|具体定法|一一对应的改造做法)$/.test(label(row)));
    if (!method) {
      const headings=subheads(rows);
      if (headings.length || !rows.length) return headings;
      // A compact plain list can start with parallel conditions instead of
      // bold subheads. Keep the original words, never invent a summary.
      const conditions=rows.map(r=>direct(r).match(/^([^，。；：]{2,12})[，：]/)?.[1]);
      return conditions.every(Boolean) ? conditions : [];
    }
    const how = direct(method);
    const parts = children(method);
    if (parts.length && (!how || label(method) === '一一对应的改造做法'
      || /三类(分组标签|情况)/.test(how))) return subheads(parts);
    if (label(method) === '具体定法') {
      const definition = rows.find(row => label(row) === '定义与价值');
      const what = definition && direct(definition);
      const purpose = what?.match(/核心价值是(防止[^（。；]+)/)?.[1];
      if (purpose) return [purpose];
      const concept = what?.split('；')[0];
      if (concept && concept.length <= 35) return [concept];
    }
    const quote = method.querySelector(':scope > strong:not(:first-child)')?.textContent;
    if (quote && quote.length > 40) return [quote];
    return [how.split(/[；。]/)[0]];
  }

  function prepareFaqPoints(leaf, expanded) {
    // bindProjectFollowups owns the folds for explicitly numbered answers.
    if (refIndex.byEdit.get(leaf.dataset.editKey)?.item.review_points) return;
    const body = leaf.querySelector('.leaf-body');
    if (!body) return;
    const list = body.querySelector(':scope > :is(ol,ul)');
    if (!list) return;
    if (list.classList.contains('faq-points')) {
      list.querySelectorAll('.faq-point').forEach((point, i) => {
        point.open = Boolean(expanded?.includes(i));
      });
      return;
    }
    const rows = [...list.children];
    // Unstructured answers and new formats continue to display as written.
    if (rows.length < 2 || rows.some(row => !row.firstElementChild?.matches('strong')
      || row.firstElementChild.querySelector('button,[role="button"]')
      || row.firstChild !== row.firstElementChild)) return;

    const isPrepLeaf = String(leaf.dataset.editKey || '').startsWith('faq::prep-');
    list.classList.add('faq-points');
    const points = [];
    for (const row of rows) {
      const name = row.firstElementChild;
      const qualifier = name.childNodes.length === 1 && name.firstChild.nodeType === Node.TEXT_NODE
        ? name.textContent.match(/^(.{4,})（([^（）]{9,})）$/) : null;
      let prepDirect = '';
      if (isPrepLeaf) {
        const clone = row.cloneNode(true);
        clone.querySelectorAll('ul,ol,:scope > strong:first-child,.hint-q').forEach(el => el.remove());
        prepDirect = clone.textContent.trim().replace(/^[：:]\s*/, '').replace(/[：；。]+$/, '');
      }
      const preview = prepDirect ? [prepDirect] : (qualifier ? [qualifier[2]] : faqPointPreview(row));
      if (qualifier) {
        const suffix = document.createElement('span');
        suffix.className = 'faq-title-note';
        suffix.append(name.firstChild.splitText(qualifier[1].length));
        name.append(suffix);
      }
      const point = document.createElement('details');
      point.className = 'faq-point';
      const head = document.createElement('summary');
      const title = document.createElement('span');
      title.className = 'faq-point-title';
      title.append(name);
      if (row.firstChild?.nodeType === Node.TEXT_NODE && /^[：:]/.test(row.firstChild.data)) {
        row.firstChild.splitText(1);
        const colon = document.createElement('span');
        colon.className = 'faq-colon';
        colon.append(row.firstChild);
        title.append(colon);
      }
      head.append(title);
      const excerpt = document.createElement('span');
      excerpt.className = 'faq-excerpt';
      excerpt.textContent = preview.join(' · ');
      head.append(excerpt);
      head.insertAdjacentHTML('beforeend', ICO_TRI);
      const full = document.createElement('div');
      full.className = 'faq-point-copy';
      full.append(...row.childNodes);
      point.append(head, full);
      row.append(point);
      points.push(point);
    }

    const tools = document.createElement('div');
    tools.className = 'faq-point-tools';
    tools.innerHTML = `<span>${points.length} 个要点</span><button type="button"></button>`;
    const button = tools.querySelector('button');
    const update = () => {
      const open = points.flatMap((p, i) => p.open ? [i] : []);
      if (leaf.isConnected && state.faqReader?.key === leaf.dataset.editKey) state.faqReader.expanded = open;
      button.textContent = open.length === points.length ? '只看要点' : '展开全文';
    };
    points.forEach((point, i) => {
      point.open = Boolean(expanded?.includes(i));
      point.ontoggle = () => {
        if (!point.open && point.contains(state.hintActiveTrigger)) closeHintOverlay(false);
        update();
      };
    });
    button.onclick = () => {
      closeHintOverlay(false);
      const open = !points.every(point => point.open);
      points.forEach(point => { point.open = open; });
      update();
    };
    list.before(tools);
    update();
  }

  function revealFaqMatch(leaf, query) {
    const point = [...leaf.querySelectorAll('.faq-point')].find(p => p.textContent.toLowerCase().includes(query));
    if (!point || point.querySelector('summary')?.innerText.toLowerCase().includes(query)) return;
    point.open = true;
    const match = [...point.querySelectorAll('li')].reverse().find(li => li.textContent.toLowerCase().includes(query)) || point;
    const top = match.getBoundingClientRect().top - mainWrap.getBoundingClientRect().top;
    if (top > mainWrap.clientHeight * 0.55) mainWrap.scrollTop += top - getStickyOffset();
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

  function buildHintCardEditorHtml(hk, hTitle, hBody, isFaqChild = false) {
    const htLim = isFaqChild ? 60 : 24;
    const hbLim = isFaqChild ? 800 : 260;
    return `
      <div class="de-hint-card" data-hint-card="${esc(hk)}">
        <div class="de-hint-head">问号词条 [[${esc(hk)}]]</div>
        <label class="de-field">
          <span class="de-lbl"><span>问号里的标题</span><span class="de-count" data-vlen-for="hint::${esc(hk)}::title">${visualLen(hTitle)}/${htLim}</span></span>
          <input type="text" class="de-input" name="hint::${esc(hk)}::title" value="${esc(hTitle)}" spellcheck="false">
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>解释、例子或补充步骤</span><span class="de-count" data-vlen-for="hint::${esc(hk)}::body_text">${bodyVisualLen(hBody)}/${hbLim}</span></span>
          <textarea class="de-textarea" name="hint::${esc(hk)}::body_text" rows="${isFaqChild ? 4 : 3}" spellcheck="false">${esc(hBody)}</textarea>
        </label>
      </div>
    `;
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

  function getDraftForKey(key) {
    return (key && state.draftEdits && state.draftEdits[key]) || null;
  }

  function draftCountTotal() {
    return Object.keys(state.draftEdits || {}).length;
  }

  function draftCountForCard(cardId) {
    return Object.values(state.draftEdits || {}).filter(e => e && e.card_id === cardId).length;
  }

  async function loadDraftEdits() {
    try {
      const resp = await deskFetch('/api/drafts', { cache: 'no-store' });
      if (!resp.ok) return;
      const res = await resp.json();
      if (res && typeof res.edits === 'object') {
        state.draftEdits = res.edits || {};
      }
    } catch (_) {
      // Non-blocking: workbench remains readable even if drafts endpoint unavailable
    }
  }

  function renderInlineEditor(key) {
    const meta = state.editTargets.get(key);
    if (!meta) return '';
    const existing = getDraftForKey(key);
    const noteVal = existing?.note || '';
    const hasSavedDraft = Boolean(existing);

    function buildHintsEditorSection(curBody) {
      const baseHints = meta.before.hints || {};
      const hkSet = new Set(Object.keys(baseHints));
      for (const fk of Object.keys(existing?.fields || {})) {
        const hm = fk.match(/^hint::(.+?)::(?:title|body_text)$/);
        if (hm) hkSet.add(hm[1]);
      }
      for (const hk of extractHintKeysFromMd(curBody)) hkSet.add(hk);
      const isFaqChildTarget = meta.targetType === 'faq_child';
      const cardsHtml = [...hkSet].map(hk => {
        const b = baseHints[hk] || { title: hk, body_text: '' };
        const hTitle = existing?.fields?.[`hint::${hk}::title`]?.after ?? b.title;
        const hBody = existing?.fields?.[`hint::${hk}::body_text`]?.after ?? b.body_text;
        return buildHintCardEditorHtml(hk, hTitle, hBody, isFaqChildTarget);
      }).join('');
      return `
        <div class="de-hints-sec" data-de-hints-sec>
          <div class="de-hints-bar">
            <span class="de-hints-lbl">词旁的问号说明</span>
            <button type="button" class="de-hints-sync" data-de-sync-hints>从正文更新词条</button>
          </div>
          <div class="de-hints-list" data-de-hints-list>${cardsHtml}</div>
        </div>
      `;
    }

    let fieldsHtml = '';
    if (meta.targetType === 'lead') {
      const curLead = existing?.fields?.lead?.after ?? meta.before.lead;
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>标题下的项目介绍</span><span class="de-count" data-vlen-for="lead">${visualLen(curLead)} 字</span></span>
          <textarea class="de-textarea" name="lead" rows="3" spellcheck="false">${esc(curLead)}</textarea>
        </label>
      `;
    } else if (meta.targetType === 'overview') {
      const curOv = existing?.fields?.overview?.after ?? meta.before.overview;
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>段落介绍</span><span class="de-count" data-vlen-for="overview">${visualLen(curOv)} 字</span></span>
          <textarea class="de-textarea" name="overview" rows="3" spellcheck="false">${esc(curOv)}</textarea>
        </label>
      `;
    } else if (meta.targetType === 'pillar') {
      const curTitle = existing?.fields?.title?.after ?? meta.before.title;
      const curGoal = existing?.fields?.goal?.after ?? meta.before.goal;
      const tMax = meta.isFaqTopic ? 65 : 20;
      const gMax = meta.isFaqTopic ? 220 : 95;
      const tLbl = meta.isFaqTopic ? '专题标题' : '小节标题';
      const gLbl = meta.isFaqTopic
        ? '标题下的简介'
        : '简要说明这部分要解决的问题';
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>${tLbl}</span><span class="de-count" data-vlen-for="title">${visualLen(curTitle)}/${tMax}</span></span>
          <input type="text" class="de-input" name="title" value="${esc(curTitle)}" spellcheck="false">
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>${gLbl}</span><span class="de-count" data-vlen-for="goal">${visualLen(curGoal)}/${gMax}</span></span>
          <textarea class="de-textarea" name="goal" rows="3" spellcheck="false">${esc(curGoal)}</textarea>
        </label>
      `;
    } else if (meta.targetType === 'faq_child') {
      const curTitle = existing?.fields?.title?.after ?? meta.before.title;
      const curCue = existing?.fields?.cue?.after ?? meta.before.cue;
      const curBody = existing?.fields?.body_text?.after ?? meta.before.body_text;
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>这一节的问题</span><span class="de-count" data-vlen-for="title">${visualLen(curTitle)}/65</span></span>
          <input type="text" class="de-input" name="title" value="${esc(curTitle)}" spellcheck="false">
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>这一节的简短回答</span><span class="de-count" data-vlen-for="cue">${visualLen(curCue)}/360</span></span>
          <textarea class="de-textarea" name="cue" rows="3" spellcheck="false">${esc(curCue)}</textarea>
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>展开后显示的内容</span><span class="de-count" data-vlen-for="body_text">${bodyVisualLen(curBody)}/3500</span></span>
          <textarea class="de-textarea is-body" name="body_text" rows="10" spellcheck="false">${esc(curBody)}</textarea>
        </label>
        ${buildHintsEditorSection(curBody)}
      `;
    } else if (meta.targetType === 'faq_item') {
      const curTitle = existing?.fields?.title?.after ?? meta.before.title;
      const curCue = existing?.fields?.cue?.after ?? meta.before.cue;
      const curBody = existing?.fields?.body_text?.after ?? meta.before.body_text;
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>面试官的问题</span><span class="de-count" data-vlen-for="title">${visualLen(curTitle)}/42</span></span>
          <input type="text" class="de-input" name="title" value="${esc(curTitle)}" spellcheck="false">
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>先说结论和判断依据</span><span class="de-count" data-vlen-for="cue">${visualLen(curCue)}/105</span></span>
          <textarea class="de-textarea" name="cue" rows="2" spellcheck="false">${esc(curCue)}</textarea>
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>完整回答</span><span class="de-count" data-vlen-for="body_text">${bodyVisualLen(curBody)}/520</span></span>
          <textarea class="de-textarea is-body" name="body_text" rows="6" spellcheck="false">${esc(curBody)}</textarea>
        </label>
        ${buildHintsEditorSection(curBody)}
      `;
    } else if (meta.isOpenMode) {
      const curTitle = existing?.fields?.title?.after ?? meta.before.title;
      const curBody = existing?.fields?.body_text?.after ?? meta.before.body_text;
      const maxTitle = curTitle.includes('｜') ? 20 : 18;
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>标题</span><span class="de-count" data-vlen-for="title">${visualLen(curTitle)}/${maxTitle}</span></span>
          <input type="text" class="de-input" name="title" value="${esc(curTitle)}" spellcheck="false">
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>正文</span><span class="de-count" data-vlen-for="body_text">${bodyVisualLen(curBody)} 字</span></span>
          <textarea class="de-textarea is-body" name="body_text" rows="5" spellcheck="false">${esc(curBody)}</textarea>
        </label>
        ${buildHintsEditorSection(curBody)}
      `;
    } else {
      const curTitle = existing?.fields?.title?.after ?? meta.before.title;
      const curCue = existing?.fields?.cue?.after ?? meta.before.cue;
      const curBody = existing?.fields?.body_text?.after ?? meta.before.body_text;
      const maxTitle = curTitle.includes('｜') ? 20 : 18;
      fieldsHtml = `
        <label class="de-field">
          <span class="de-lbl"><span>标题</span><span class="de-count" data-vlen-for="title">${visualLen(curTitle)}/${maxTitle}</span></span>
          <input type="text" class="de-input" name="title" value="${esc(curTitle)}" spellcheck="false">
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>收起时显示的提示</span><span class="de-count" data-vlen-for="cue">${visualLen(curCue)}/70</span></span>
          <textarea class="de-textarea" name="cue" rows="2" spellcheck="false">${esc(curCue)}</textarea>
        </label>
        <label class="de-field">
          <span class="de-lbl"><span>展开后显示的正文</span><span class="de-count" data-vlen-for="body_text">${bodyVisualLen(curBody)} 字</span></span>
          <textarea class="de-textarea is-body" name="body_text" rows="5" spellcheck="false">${esc(curBody)}</textarea>
        </label>
        ${buildHintsEditorSection(curBody)}
      `;
    }

    const fieldTitle=meta.targetType==='lead' ? '项目介绍' : meta.targetType==='overview'?'段落介绍':
      [...new Set([meta.sectionLabel,meta.targetLabel].filter(Boolean))].join(' · ') || '这段内容';
    return `
      <form class="draft-editor" data-draft-form="${esc(key)}" data-draft-base="${esc(existing?.token || '')}">
        <div class="de-head">
          <span class="de-head-title">修改${esc(fieldTitle)}</span>
          <span class="de-head-hint">${/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl'} Enter 暂存</span>
        </div>
        ${fieldsHtml}
        <details class="editor-format">
          <summary>字数和排版说明</summary>
          <p>长度按页面显示宽度估算，标题和简介保持简短。正文里可以用 <code>**文字**</code> 加粗，用 <code>- </code> 或 <code>1. </code> 分点，子项缩进两个空格。</p>
          ${fieldsHtml.includes('data-de-sync-hints')?'<p>要加问号时，用 <code>[[词名]]</code> 标出正文中的词，点「从正文更新词条」，再补充解释。</p>':''}
        </details>
        <label class="de-field">
          <span class="de-lbl"><span>给助手的备注（可选）</span></span>
          <input type="text" class="de-input is-note" name="note" value="${esc(noteVal)}" placeholder="例如，希望保留这句原话，补一下我和门店的分工" spellcheck="false">
        </label>
        <div class="de-err" data-de-err hidden></div>
        <div class="de-actions">
          <button type="submit" class="de-btn is-primary" data-de-save>暂存草稿</button>
          <button type="button" class="de-btn" data-de-cancel>取消</button>
          ${hasSavedDraft ? `<button type="button" class="de-btn is-danger" data-de-revert="${esc(key)}">移除暂存</button>` : ''}
        </div>
      </form>
    `;
  }

  /* ===================================================================
     DIRECTION-01 CARD RENDERING
     =================================================================== */

  /* ------------------- Live content references -------------------
     Index original data, never rendered text or the drafts overlay. Only
     relationships are saved. Both directions use the same list of edges.
     Paths use the card's published numbering independent of array order.
     For unnumbered children use ref_id or the unique title, never an index.
  */
  function makeReferenceIndex(payload, bindings, personal) {
    const byItem = new WeakMap();
    const nodes = new Map(), byEdit = new Map(), incoming = new Map(), outgoing = new Map();
    const catalog = [], seen = new Set(), whole = new Map(), errors = [];
    const seg = x => String(x).replaceAll('%', '%25').replaceAll('/', '%2F');
    const append = (map, key, v) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(v);
    };
    function register(node, listed = true) {
      const { id, item, editKey } = node;
      if (seen.has(id)) {
        // An ambiguous title/number must never silently bind to another row.
        nodes.delete(id);
        errors.push(id);
        return;
      }
      seen.add(id);
      nodes.set(id, node);
      byItem.set(item,node);
      if (editKey && !node.hint) byEdit.set(editKey, node);
      if (listed) catalog.push(node);
      for (const [hint, detail] of Object.entries(item.hints || {})) {
        register({ ...node, id: id + '/hint/' + seg(hint), item: detail, parent: id,
          title: detail.title || hint, kind: '问号', hint, path: node.path + ' · ' + node.title });
      }
    }
    for (const card of payload.cards) {
      const cid = card.card_id;
      for (const tab of card.tabs?.length ? card.tabs : [card]) {
        const tid = tab === card ? 'root' : tab.id;
        const page = 'card/' + cid + '/' + tid;
        const base = { cid, tid, page, path: card.title + (tab === card ? '' : ' · ' + (tab.short || tab.title)) };
        register({ ...base, id: page, title: base.path, item: tab, kind: '项目' }, false);
        const sections = sourceSections(tab);
        for (const section of sections) {
          const sid = section.id;
          const secPath = base.path + ' · ' + section.label;
          const prefix = cid + '::' + tid + '::' + sid + '::';
          const isPillar = Boolean(section.pillars?.length);
          const list = (isPillar ? section.pillars : section.items) || [];
          list.forEach((item, idx) => {
            const editKey = prefix + (isPillar ? 'pillar:' : 'item:') + idx;
            const id = page + '/' + sid + '/' + seg(item.ref_id || item.id || item.num || item.title);
            const kind = sid === 'outcomes' ? '成果' : sid === 'tradeoffs' ? '取舍' : isPillar ? '主要工作' : '业务条目';
            register({ ...base, id, editKey, kind, item, title:item.title, path:secPath });
            (item.children || []).forEach((child, j) => {
              register({ ...base, id:id + '/child/' + seg(child.ref_id || child.id || child.num || child.title),
                editKey:editKey + ':child:' + j, title:child.title, path:secPath + ' · ' + item.title,
                kind:'具体措施', item:child });
            });
          });
        }
      }
    }
    for (const group of payload.faq?.groups || []) {
      for (const topic of group.items) {
        const base = 'faq/' + group.id + '/' + topic.id;
        const key = faqItemKey(group,topic);
        const groupName = group.short || group.title;
        const topicName = topic.short || topic.title;
        if (topic.review_card) {
          for (const tab of reviewPages(topic,payload.cards)) {
            const id = base + '/tab/' + (tab.id || 'root');
            const node = {id, page:id, group, topic, item:{}, reviewTab:tab.id, sourcePage:tab.sourcePage, kind:'整卡',
              title:tab.family ? tab.short+' · '+tab.source.short : tab.short || tab.title, path:groupName+' · '+topicName};
            register(node,false);
            append(whole,tab.sourcePage,node);
          }
        }
        const children = topic.children?.length ? topic.children : [topic];
        for (const item of children) {
          const isTopic = item !== topic;
          const id = base + (isTopic ? '/' + item.id : '');
          register({id, page:id, group,topic,item,kind:isTopic?'专题':'问答',
            path:groupName + (isTopic && topicName !== groupName ? ' · ' + topicName : ''),
            title:item.title, editKey:key + (isTopic ? ':c:' + item.id : '')});
        }
      }
    }
    const edges = [], unique = new Set();
    function add(target,source,part,personalOnly,slot) {
      if (typeof source!=='string' || typeof target!=='string' || !source || !target || target===source) return;
      const sig = JSON.stringify([target,source,part,slot?.heading || slot?.reviewPart || '']);
      if (unique.has(sig)) return;
      unique.add(sig);
      const edge = {target,source,part,personal:personalOnly,slot};
      edges.push(edge);
      append(outgoing,target,edge);
      if (!nodes.has(target) || !nodes.has(source)) errors.push(target+' ← '+source);
      else append(incoming,source,edge);
    }
    for (const slot of bindings) {
      for (const source of slot.sources || []) add(slot.target,source,slot.part || 'cue',false,slot);
    }
    for (const n of nodes.values()) {
      for (const ref of Array.isArray(n.item.references) ? n.item.references : []) {
        if (typeof ref === 'string') add(n.id,ref,'full',false);
        else if (ref) add(n.id,ref.source,ref.part || 'full',false,
          ref.anchor || ref.label ? {anchor:ref.anchor,label:ref.label,sources:[ref.source]} : null);
      }
    }
    for (const ref of personal) add(ref.target,ref.source,ref.part,true);
    return { nodes, byItem, byEdit, incoming, outgoing, edges, whole, errors,
      catalog:catalog.filter(x=>nodes.has(x.id)) };
  }

  const refStorageKey = workspacePrefix+'references.v1';
  let refIndex, refPanel = null;
  const refText = html => {
    const template = document.createElement('template');
    template.innerHTML = html || '';
    return template.content.textContent.trim().replace(/\s+/g,' ');
  };
  function personalRefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(refStorageKey) || '[]');
      return Array.isArray(saved) ? saved.filter(r => r && typeof r.source==='string' && typeof r.target==='string'
        && ['cue','full'].includes(r.part)) : [];
    } catch { return []; }
  }
  // Keep the question's wording. Only replace complete, matching sets of figures.
  function citedIntro(intro, source) {

    const range = /\d+(?:\.\d+)?\s*[%％]?\s*[-–—~～至]\s*\d+(?:\.\d+)?\s*[%％]/g;
    const values = source?.cue?.match(range);
    if (!values || values.length !== intro.match(range)?.length) return intro;
    let index = 0;
    return intro.replace(range, () => values[index++]);
  }

  function reviewTable(item) {
    const box = document.createElement('div');
    box.innerHTML = item.body_html;
    const markers = box.querySelectorAll('p[data-review-table]');
    if (markers.length !== 1) return;
    const marker = markers[0];
    const ref = item.references?.[marker.dataset.reviewTable];
    if (ref?.part !== 'full' ||
        marker.querySelector('a[data-ref-go]')?.dataset.refGo !== ref.source) return;
    const source = refIndex.nodes.get(ref.source);
    const table = source?.item?.table_html;
    if (table) marker.insertAdjacentHTML('beforebegin', table);
    return {source:ref.source, html:box.innerHTML};
  }
  function introContent(node, text) {
    if (!node?.introSource) return document.createTextNode(text);
    const link = document.createElement('a');
    link.className = 'wb-inline';
    link.href = referenceHref(node.introSource);
    link.dataset.refGo = node.introSource.id;
    link.textContent = node.cue;
    const suffix = (refIndex.outgoing.get(node.id) || []).find(edge=>edge.slot?.introSuffix);
    const second = suffix && refIndex.nodes.get(suffix.source);
    if (second && node.cue.endsWith(suffix.slot.introSuffix)) {
      const pair=document.createElement('span');
      const rest=link.cloneNode(false);
      rest.href=referenceHref(second);
      rest.dataset.refGo=second.id;
      rest.title=second.title;
      rest.textContent=suffix.slot.introSuffix;
      link.textContent=node.cue.slice(0,-rest.textContent.length);
      pair.append(link,rest);
      return pair;
    }
    return link;
  }
  // Select a published numbered point after its table and live sources have
  // resolved. The original answer and its editing fields stay intact.
  function citedPoint(html,number) {
    const block=document.createElement('div');
    block.innerHTML=html;
    const part=document.createElement('div');
    let selected=false;
    for (const row of [...block.children]) {
      const heading=row.matches('p') && row.firstElementChild?.matches('strong:only-child') &&
        row.textContent.trim().match(/^(\d{2})\s+/);
      if (heading) selected=heading[1]===number;
      else if (selected) part.append(row);
    }
    if (!part.childElementCount) return {cue:'',html:refMissing()};
    const first=part.firstElementChild;
    const cue=first.matches('p') && !first.childElementCount ? first.textContent.trim() : '';
    if (cue && part.childElementCount>1) first.remove();
    else return {cue:'',html:part.innerHTML};
    return {cue,html:part.innerHTML};
  }

  function buildReferences() {
    refIndex = makeReferenceIndex(state.data,studyLinks.inlineReferences,personalRefs());
    for (const n of refIndex.catalog) {
      if (n.item.review_part) {
        const source = reviewPartSource(n, 'main');
        if (source) n.readingItem = combinedReviewAnswer(n.item, source);
      } else if (n.group && Number.isInteger(n.item.review_answer_ref)) {
        // Read a single published answer, never another redirect or the editor's fallback.
        const ref = n.item.references?.[n.item.review_answer_ref];
        const source = refIndex.nodes.get(ref?.source);
        if (ref?.part === 'full' && source?.group && !source.hint && source.item.body_html
          && source.item.review_answer_ref == null && !source.item.review_part && !source.item.review_source_only) {
          n.answerSource = source;
          n.readingItem = { ...n.item, cue:source.item.cue, hints:source.item.hints, jump_tabs:[] };
        }
      }
      const item = n.readingItem || n.item;
      n.cue = (item.cue || item.goal || '').replaceAll('**','');
    }
    for (const n of refIndex.catalog) {
      const plan = n.item.review_points;
      if (Number.isInteger(plan?.intro_ref)) {
        const ref = n.item.references?.[plan.intro_ref];
        n.introSource = refIndex.nodes.get(ref?.source);
        n.cue = citedIntro(plan.intro, n.introSource);
      }
      if (n.item.body_html?.includes('data-review-table')) n.table = reviewTable(n.item);
    }
    // Resolve the original's inline sources and data table after all nodes
    // have been prepared. Order of interview groups must not affect reuse.
    for (const n of refIndex.catalog) {
      const source=n.answerSource;
      if (source) {
        const full=applyReferenceSlots(source.item.body_html,source,true);
        const excerpt=n.item.review_excerpt && citedPoint(full,n.item.review_point);
        n.cue=n.readingItem.cue=excerpt ? excerpt.cue : source.cue;
        n.introSource=excerpt ? null : source.introSource;
        n.readingItem.body_html=(excerpt ? excerpt.html : full+reviewProjectLinks(source.item.jump_tabs))+
          reviewProjectLinks(n.item.jump_tabs);
      }
      const html = applyReferenceSlots((n.readingItem || n.item).body_html,n,true);
      // A link label may mention a result obtained in another project. Keep
      // the link in the reader but do not index that result as this answer's.
      let body=html || '';
      if (body.includes('question-evidence')) {
        const readable=document.createElement('template');
        readable.innerHTML=body;
        readable.content.querySelectorAll('.question-evidence').forEach(el=>el.remove());
        body=readable.innerHTML;
      }
      const text = refText(body.replace(/<\/(?:li|p|th|td|h[1-6])>/gi,'$& '));
      n.published = text;
      n.preview = n.cue || text.slice(0,100);
      n.search = [n.path,n.title,n.kind,n.hint,n.cue,text].join(' ').toLowerCase();
    }
    desk.index=null;
    if (!isMob()) buildDeskSearch();
  }

  function refPage() {
    if (caseProjectOpen()) {
      const {id,tab}=book.project;
      const tid=tab || state.cardMap.get(id)?.tabs?.[0]?.id || 'root';
      return refIndex.nodes.get('card/'+id+'/'+tid);
    }
    if (state.view==='card') {
      const card=state.cardMap.get(state.activeCardId);
      if(!card) return null;
      const tid=card?.tabs?.length ? (state.activeTabByCard[card.card_id] || card.tabs[0].id) : 'root';
      return refIndex.nodes.get('card/'+card.card_id+'/'+tid);
    }
    if (state.view!=='faq' || state.faqReader?.outline) return null;
    if (appEl.querySelector('[data-project-reader]')) {
      const g=state.data.faq.groups.find(x=>x.id===state.activeFaqGroup);
      const item=interviewItemFor(g,state.faqReader || {});
      const tab=appEl.querySelector('[data-review-subtab][aria-current="location"]')?.dataset.reviewSubtab
        || appEl.querySelector('[data-project-reader]').dataset.projectReader;
      return refIndex.nodes.get('faq/'+g.id+'/'+item.id+'/tab/'+tab);
    }
    return refIndex.byEdit.get(state.faqReader?.key);
  }

  const refIcon = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 1 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 1 0 7 7l1.7-1.7"/></svg>';
  function refOrigin(n) {
    return '<button type="button" class="wb-origin" data-ref-go="'+esc(n.id)+'" '+citationDescriptionAttr()+'="'+esc(n.path+' · '+n.title)+'">'+
      refIcon+esc(n.path)+' ↗</button>';
  }
  function refMissing() {
    return '<span class="wb-missing">原文已移动或不可用，请核对引用</span>';
  }
  function reviewPartSource(node, part) {
    const edge = refIndex.outgoing.get(node?.id)?.find(e => e.slot?.reviewPart === part);
    const source = edge && refIndex.nodes.get(edge.source);
    return source?.item.body_html ? source : null;
  }
  // Keep linked projects inside the expanded answer, away from the question title.
  function reviewProjectLinks(jumps) {
    if (!jumps?.length) return '';
    const links = jumps.map(j => {
      if (j.source) return sourceLink(j.source,j.short || j.label);
      const href = '#'+encodeURIComponent(j.card_id)+(j.tab_id ? '/tab/'+encodeURIComponent(j.tab_id) : '');
      return '<a class="wb-inline" href="'+esc(href)+'">'+esc(j.short || j.label || j.card_id)+'</a>';
    });
    return '<p>'+links.join('　·　')+'</p>';
  }
  // Keep the editor's own answer untouched. The reader uses the live primary
  // answer, its hints, other reading links and the separately marked follow-up.
  function combinedReviewAnswer(question, source) {
    const box = document.createElement('div');
    box.innerHTML = question.body_html;
    const more = [...box.querySelectorAll(':scope > [data-review-part="more"]')];
    more.forEach(row => row.remove());
    const links = [...box.querySelectorAll('a.wb-inline')]
      .filter(a => a.getAttribute('href') !== referenceHref(source) && a.dataset.refGo !== source.id);
    const related = links.length ? '<p>'+links.map(a => a.outerHTML).join('　·　')+'</p>' : '';
    return { ...question, cue:source.item.cue, hints:source.item.hints, jump_tabs:source.item.jump_tabs,
      body_html:source.item.body_html + related + more.map(row => row.outerHTML).join('') };
  }
  // Named slots allow legacy answers to retain their wording around referenced
  // results. No edits, HTML or alternate numbers are persisted into the source.
  function applyReferenceSlots(html, node, published = false) {
    if (!node || !html || (state.editMode && !published)) return html;
    if (node.table && html === node.item.body_html) html = node.table.html;
    const slots=new Set((refIndex.outgoing.get(node.id)||[]).map(r=>r.slot).filter(Boolean));
    if (!slots.size) return html;
    const box=document.createElement('div');
    box.innerHTML=html;
    for (const slot of slots) {
      if (slot.anchor || slot.label) {
        const source=slot.sources[0];
        const existing=box.querySelector('[data-ref-go="'+CSS.escape(source)+'"]');
        if (existing) continue;
        let link=sourceLink(source,slot.anchor || slot.label);
        if (slot.sourcePart) {
          // Link to just the published half of a split answer. Its other
          // half may have a different question, project stage and purpose.
          const original=refIndex.nodes.get(source);
          if (isMob()) continue;
          if (!original) { box.insertAdjacentHTML('beforeend',refMissing()); continue; }
          const q=original.item;
          const more=slot.sourcePart==='more';
          const href=questionUrl(original.group,original.topic,{
            tab:{id:more ? q.review_part.tab || q.review_tab : q.review_tab},
            question:{id:q.id+(more ? '-more':'')}
          });
          const title=more ? q.review_part.title : q.review_title || q.title;
          link='<a class="wb-inline study-source detail-hint" href="'+esc(href)+'" aria-label="'+
            esc(slot.anchor+'，'+title)+'">'+esc(slot.anchor)+'<span class="hint-q" aria-hidden="true">?</span></a>';
        }
        if (!link) { box.insertAdjacentHTML('beforeend',refMissing()); continue; }
        if (slot.anchor) {
          const walker=document.createTreeWalker(box,NodeFilter.SHOW_TEXT);
          let text;
          while ((text=walker.nextNode())) {
            if (text.data.includes(slot.anchor) && !text.parentElement.closest('a,button,script,style')) break;
          }
          if (!text) { box.insertAdjacentHTML('beforeend',refMissing()); continue; }
          const match=text.splitText(text.data.indexOf(slot.anchor));
          match.splitText(slot.anchor.length);
          const temp=document.createElement('template');
          temp.innerHTML=link;
          match.replaceWith(temp.content);
        } else {
          let row=box.querySelector(':scope > .question-evidence');
          if (!row) {
            row=document.createElement('div');
            row.className='question-evidence';
            box.append(row);
          }
          row.insertAdjacentHTML('beforeend',link);
        }
        continue;
      }
      // The main answer is already inline. Keep a link to the second answer.
      if (slot.reviewPart === 'main' || slot.introSuffix) continue;
      if (slot.reviewPart === 'more') {
        const source=refIndex.nodes.get(slot.sources[0]);
        const rows=[...box.children].filter(row=>row.dataset.reviewPart===slot.reviewPart);
        if (!source?.item.body_html || !rows.length) continue;
        const link=document.createElement('a');
        link.className='wb-inline';
        link.href=referenceHref(source);
        link.textContent=source.title;
        rows[0].replaceChildren(link);
        rows.slice(1).forEach(row=>row.remove());
        continue;
      }
      // A later stage may still be a proposal. Keep the approved example
      // verbatim and let its published source specify the delivery status.
      if (slot.contextAfter) {
        const matches=[...box.querySelectorAll('li > strong:first-child')].filter(h=>h.textContent.trim()===slot.contextAfter);
        const source=refIndex.nodes.get(slot.sources[0]);
        if (matches.length!==1 || !source?.cue) { box.insertAdjacentHTML('beforeend',refMissing()); continue; }
        const row=matches[0].parentElement;
        row.insertAdjacentHTML('beforeend','<span class="source-status">实施阶段　'+sourceLink(source.id,source.cue)+'</span>');
        continue;
      }
      const headings=[...box.querySelectorAll('li > strong:first-child')].filter(h=>h.textContent.trim()===slot.heading);
      if (headings.length!==1) {
        box.insertAdjacentHTML('beforeend',refMissing());
        continue;
      }
      const label=headings[0], row=label.parentNode;
      const original=row.textContent.slice(label.textContent.length).trim();
      const tail=slot.keepTail ? original.split('。').slice(1).join('。') : '';
      const lead=slot.keepLeadThrough && original.includes(slot.keepLeadThrough)
        ? original.split(slot.keepLeadThrough)[0]+slot.keepLeadThrough : '';
      const next=slot.keepNextLeadAfter && original.split(slot.keepNextLeadAfter)[1];
      if (slot.startAt) {
        const start=[...row.childNodes].find(n=>n.nodeType===3 && n.data.includes(slot.startAt));
        if (!start) { row.insertAdjacentHTML('beforeend',refMissing()); continue; }
        start.data=start.data.split(slot.startAt)[0]+'。';
        while(start.nextSibling) start.nextSibling.remove();
        row.append(document.createElement('br'));
      } else {
        while(label.nextSibling) label.nextSibling.remove();
        row.append('　'+lead);
      }
      slot.sources.forEach((id,index)=>{
        const src=refIndex.nodes.get(id);
        if(index) {
          if (!row.textContent.endsWith('。')) row.append('。');
          row.append(document.createElement('br'));
          if(index===1 && next?.includes('，')) row.append(next.split('，')[0]+'，');
        }
        if(!src?.cue){ row.insertAdjacentHTML('beforeend',refMissing()); return; }
        const b=document.createElement('a');
        b.href=referenceHref(src);
        b.className='wb-inline';
        b.dataset.refGo=id;
        b.setAttribute(citationDescriptionAttr(),'查看原文 · '+src.path+' · '+src.title);
        b.textContent=(slot.includeTitle?.includes(index)?src.title+'。':'')+src.cue;
        row.append(b);
      });
      if (!row.textContent.endsWith('。')) row.append('。');
      if(tail) row.append(tail);
    }
    return box.innerHTML;
  }

  function copyCitationText(html, owner, inReader = true) {
    const copied=document.createElement('div');
    copied.innerHTML=applyReferenceSlots(html||'',owner,true);
    copied.querySelectorAll('[data-hint]').forEach(word=>{
      const h=refIndex.byItem.get((owner?.readingItem || owner?.item)?.hints?.[word.dataset.hint]);
      if(!h) return;
      const q=document.createElement('button');
      q.type='button'; q.className='wb-inline';
      q.dataset.refGo=h.id;
      q.textContent = word.textContent + (inReader || /[?？]$/.test(word.textContent.trim()) ? '' : ' ?');
      q.setAttribute(citationDescriptionAttr(),h.title);
      word.replaceWith(q);
    });
    // Never duplicate editor controls or DOM ids. Let nested source links
    // open within this reader, without wiring unrelated application actions.
    const allowed = inReader ? ':not([data-topic-group][data-answer-key])' : '';
    copied.querySelectorAll('button:not([data-ref-go])'+allowed+', [data-open-doc], [data-open-visual], script, style, iframe, form').forEach(el=>el.remove());
    copied.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
    return copied.innerHTML;
  }

  function referenceMarkup(n,part) {
    if (!n) return refMissing();
    const title='<strong class="wb-ref-title">'+esc(n.title)+'</strong>';
    const intro = n.answerSource ? formatFaqIntroHtml(n.readingItem.cue) : esc(n.cue);
    const cue=n.cue ? '<div class="wb-ref-cue">'+intro+'</div>' : '';
    if (part==='cue' && n.cue) return title+cue;
    // Render one source level only. An embedded answer never recursively
    // transcludes its own references or creates a second editable source.
    const children=(n.item.children || []).map(x=>{
      const entry=refIndex.byItem.get(x);
      return '<div class="wb-ref-child"><strong>'+esc(x.title)+'</strong>'+copyCitationText(x.body_html,entry,false)+'</div>';
    }).join('');
    const full=copyCitationText((n.readingItem || n.item).body_html,n,false)+children;
    if (!full) return title+cue;
    return '<details class="wb-ref-full"><summary>'+title+cue+'</summary><div class="wb-ref-text">'+full+'</div></details>';
  }

  // Resolve only reading links, not directory entries, explicit navigation,
  // same-page jumps or external URLs. No page load is needed for a preview.
  function citationTarget(link) {
    if (!link || !refIndex || (state.editMode && !citationReader) || link.classList.contains('wb-local')) return null;
    const { refGo, answerKey, jumpCard, jumpTab } = link.dataset;
    if (refGo) return refIndex.nodes.get(refGo);
    if (answerKey) return refIndex.byEdit.get(answerKey);
    const rawHref=link.tagName==='A' && link.origin===location.origin && link.pathname===location.pathname
      ? link.hash : link.getAttribute('href');
    const scope=sessionGroup() && studyUrl(book.current)+'/';
    const hash=currentReviewAddress(scope && rawHref?.startsWith(scope+'faq/') ?
      '#'+rawHref.slice(scope.length) : rawHref);
    if (!jumpCard && !hash?.startsWith('#')) return null;
    const [base, search] = (hash || '').slice(1).split('?');
    const params = new URLSearchParams(search);
    if (params.has('questions') || params.has('uses')) return null;
    const ref = params.get('ref');
    if (base.startsWith('faq/group/')) {
      const [, , group, , topic, kind, key] = base.split('/');
      const id = 'faq/' + group + '/' + topic;
      const ask = params.get('ask');
      if (ask) {
        const chapter = state.data.faq.groups.find(g => g.id === group)?.items.find(i => i.id === topic);
        if (!chapter?.review_card) return null;
        const tab = resolveQuestionTab(chapter, key, ask);
        const hit = sectionQuestions(chapter, reviewPages(chapter, state.data.cards))
          .find(e => e.question.id === ask && (!tab || tab === e.tab.id));
        if (!hit) return null;
        if (hit.answerSource) return {...hit.answerSource,href:questionUrl({id:group},chapter,hit)};
        const original = refIndex.byItem.get(hit.question);
        if (original) return {...original, href:questionUrl({id:group}, chapter, hit)};
        return {id:hash, href:questionUrl({id:group},chapter,hit), item:hit.question, title:hit.question.title,
          cue:hit.question.cue, path:[chapter.short,hit.tab.short,hit.label].filter(Boolean).join(' · ')};
      }
      if (kind && kind !== 'question') return null;
      const page = id + (kind ? '/' + key : '');
      return refIndex.nodes.get(page + (ref ? '/' + ref : ''));
    }
    const [cid, tab] = base.split('/tab/');
    const target=resolveCardTarget(jumpCard || cid,jumpTab || tab || '');
    const card = state.cardMap.get(target.cardId);
    if (!card) return null;
    const tid = target.tabId || card.tabs?.[0]?.id || 'root';
    const page='card/'+card.card_id+'/'+tid;
    const related=refIndex.nodes.get(link.dataset.relatedSource);
    if (jumpCard && related?.page===page) return related;
    return refIndex.nodes.get(page+(ref ? '/'+ref : ''));
  }

  const citationSelector = 'a.wb-inline,button.wb-inline[data-ref-go],.wb-quote .wb-origin,' +
    'button.detail-link[data-topic-group][data-answer-key],button.leaf-side-jump[data-from-leaf]';
  const readingScope = '.leaf-body,.leaf-open-body,.leaf-row,.leaf-open-head,.wb-quote,.faq-related';
  function citationLink(el) {
    const link = el.closest?.(citationSelector);
    if (!link || isMob()) return null;
    if (link.classList.contains('study-source')) return link;
    if (link.closest('.interview-home,.draft-editor,.wb-local')) return null;
    if (dBody.contains(link)) return citationReader ? link : null;
    if (hpBody.contains(link)) return link;
    if (!appEl.contains(link) || !link.closest(readingScope)) return null;
    if (link.dataset.jumpCard && !link.closest('.leaf, .faq-topic-heading, header, .extra-projects')) return null;
    return link;
  }

  function citationArticle(node) {
    if (node.article) return node.article;
    const article = document.createElement('article');
    article.className = 'citation-article';
    const source = node.readingItem || node.item;
    if (source.review_source_only) {
      for (const target of originalAnswerSources(source)) {
        const title = document.createElement('h3');
        title.textContent = target.title;
        article.append(title, citationArticle(target));
      }
      if (!article.childElementCount) article.innerHTML = refMissing();
      appendReviewRelated(article, source);
      return article;
    }
    if (node.cid && node.page === node.id) {
      const card=state.cardMap.get(node.cid);
      const roles = source.role_points?.length ? source.role_points : card?.role_points;
      const lead = source.lead || card?.lead;
      if (lead) article.insertAdjacentHTML('beforeend','<p>'+formatFaqIntroHtml(lead)+'</p>');
      if (roles?.length || card?.period) {
        const info=document.createElement('details');
        info.innerHTML='<summary>时间与本人职责</summary><p>'+esc(source.period || card.period)+'</p>'+
          (roles || []).map(entry=>'<p><strong>'+esc(entry.label)+'</strong>　'+copyCitationText(entry.text)+'</p>').join('');
        article.append(info);
      }
      const blocks = sourceSections(source);
      for (const section of blocks) {
        const items = section.pillars?.length ? section.pillars : section.items || [];
        if (!items.length && !section.overview && !section.prose_html) continue;
        const title = document.createElement('h3');
        title.textContent = section.label;
        article.append(title);
        if (section.overview) {
          const overview = document.createElement('p');
          overview.textContent = refText(section.overview);
          article.append(overview);
        }
        if (section.prose_html) article.insertAdjacentHTML('beforeend', copyCitationText(section.prose_html));
        for (const item of items) {
          const child = refIndex.byItem.get(item);
          if (!child) continue;
          const row = document.createElement('details');
          row.innerHTML = '<summary>'+esc(child.title)+'</summary>'+citationArticle(child).innerHTML;
          row.dataset.readingSource=child.id;
          article.append(row);
        }
      }
    } else {
      const cue = node.cue || source.cue || source.goal;
      if (cue) {
        const lead = document.createElement('p');
        lead.className = 'citation-lead';
        if (node.answerSource) lead.innerHTML = formatFaqIntroHtml(source.cue);
        else lead.append(introContent(node, cue.replaceAll('**','')));
        article.append(lead);
      }
      article.insertAdjacentHTML('beforeend', copyCitationText(source.body_html, node));
      for (const child of source.children || []) {
        const heading = document.createElement('h3');
        heading.textContent = child.title;
        article.append(heading);
        article.insertAdjacentHTML('beforeend', copyCitationText(child.body_html,refIndex.byItem.get(child)));
      }
      // Cited figures are read from their original rows, never pasted into a copy.
      for (const edge of extraReferenceEdges(node.id)) {
        const linked = refIndex.nodes.get(edge.source);
        if (!linked) continue;
        const link = document.createElement('button');
        link.type = 'button';
        link.className = 'wb-inline';
        link.dataset.refGo = linked.id;
        link.textContent = linked.cue || linked.title;
        article.append(link);
      }
    }
    const boundary=lookupBoundary(node,article.textContent);
    if (boundary) article.insertAdjacentHTML('beforeend','<div class="source-status">'+boundary+'</div>');
    const more=studyLinks.also?.[node.id];
    if (more?.length && !isMob()) {
      const links=document.createElement('nav');
      links.className='see-evidence';
      links.setAttribute('aria-label','相关依据');
      links.innerHTML=more.map(([key,label])=>sourceLink(key,label)).join('');
      if (links.childElementCount) article.append(links);
    }
    if (!article.textContent.trim()) article.textContent = '此处仅有标题，可打开原文查看上下文。';
    return article;
  }

  let citationReader = null;
  function hideCitationPeek() {
    hintPop.classList.remove('citation-peek');
    hintPop.querySelector('.citation-pin')?.remove();
    hintPop.style.removeProperty('--peek-space');
  }

  function showCitationPeek(link,node) {
    if (!link.isConnected || state.hintPinned || !drawer.hidden || !sModal.hidden || state.editMode) return;
    closeHintOverlay(false);
    state.hintActiveTrigger = link;
    link.setAttribute('aria-expanded','true');
    link.classList.add('is-active');
    hintPop.classList.add('citation-peek');
    hpTitle.textContent = node.title;
    hpBody.replaceChildren(citationArticle(node));
    scopeReadingLinks(hpBody);
    hpBody.scrollTop = 0;
    const full=isFullReading(node);
    const pin=document.createElement(full?'a':'button');
    pin.className='citation-pin';
    if (full) {
      pin.href=readingHref(node);
      pin.textContent='查看原文';
      pin.setAttribute('data-workspace-link','');
      pin.setAttribute('data-reading-link','');
    } else {
      pin.type='button';
      pin.textContent='展开阅读';
      pin.onclick=()=>showCitationReader(link,node);
    }
    hpPinTag.before(pin);
    const rect = link.getBoundingClientRect();
    const available = Math.max(rect.top,window.innerHeight-rect.bottom);
    hintPop.style.setProperty('--peek-space',Math.max(96,available-94)+'px');
    hintPop.hidden = false;
    positionHintPopover(link);
  }

  function showCitationReader(link, node) {
    if (!citationReader) {
      const fromPeek = hintPop.contains(link);
      const trigger = (fromPeek ? state.hintActiveTrigger : link) || link;
      const peek = hintPop.classList.contains('citation-peek') && !hintPop.hidden
        && (fromPeek || state.hintActiveTrigger === link);
      const offset = peek ? hpBody.scrollTop : 0;
      closeAllOverlays();
      showDrawerShell();
      state.lastFocused = trigger;
      citationReader = [];
      drawer.classList.add('citation-drawer');
      dBg.classList.add('citation-backdrop');
      dFoot.hidden = dDocTabs.hidden = dToc.hidden = true;
      dMeta.hidden = false;
      if (fromPeek && peek) {
        const parent = citationTarget(trigger);
        if (parent) citationReader.push({node:parent,article:citationArticle(parent),top:offset});
      }
      if (peek && !fromPeek) {
        citationReader.push({node,article:hpBody.firstElementChild || citationArticle(node),top:offset});
        renderCitationReader();
        return;
      }
    } else {
      citationReader.at(-1).top = dBody.scrollTop;
    }
    const existing = citationReader.findIndex(e=>e.node.id===node.id);
    if (existing >= 0) citationReader.length = existing+1;
    else citationReader.push({node,article:citationArticle(node),top:0});
    renderCitationReader();
  }

  function renderCitationReader() {
    const entry=citationReader.at(-1);
    const {node,article,top} = entry;
    const label=node.group && sourceLabel(node.group.id);
    const path=node.path && node.path!==node.title ? node.path : '';
    dKicker.textContent=label ? evidencePath(node,path) : path || '工作总表 · 原文';
    dTitle.textContent = node.title;
    dMeta.replaceChildren();
    if (citationReader.length > 1) {
      const back = document.createElement('button');
      back.type = 'button';
      back.textContent = '← 返回上一条';
      back.onclick = () => {
        citationReader.pop();
        renderCitationReader();
      };
      dMeta.append(back);
    }
    const original = document.createElement('a');
    // The definition is already visible in the drawer. At the source, show
    // the containing paragraph so a pinned popover cannot cover the evidence.
    const originalNode=node.hint && node.cid ? refIndex.nodes.get(node.parent) : node;
    original.href=readingHref(originalNode || node);
    original.dataset.compare='true';
    original.setAttribute('data-workspace-link','');
    original.setAttribute('data-reading-link','');
    original.textContent='查看原文';
    dMeta.append(original);

    if (!isMob() && node.cid && node.page===node.id) {
      const input=document.createElement('input');
      input.type='search';
      input.className='citation-filter';
      input.placeholder='筛选这页的标题和正文';
      input.setAttribute('aria-label',input.placeholder);
      const rows=[...article.querySelectorAll(':scope > details')];
      const count=document.createElement('span');
      count.setAttribute('aria-live','polite');
      const initial=entry.openRows || rows.filter(row=>row.open);
      entry.openRows=initial;
      input.value=entry.filter || '';
      input.oninput=()=>{
        entry.filter=input.value;
        const terms=input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
        let hits=0;
        for (const row of rows) {
          row.hidden=terms.some(t=>!row.textContent.toLowerCase().includes(t));
          row.open=terms.length ? !row.hidden : initial.includes(row);
          if (!row.hidden) hits++;
        }
        for (const title of article.querySelectorAll(':scope > h3')) {
          let next=title.nextElementSibling;
          while (next && next.tagName!=='H3' && (next.tagName!=='DETAILS'||next.hidden)) next=next.nextElementSibling;
          title.hidden=terms.length>0 && next?.tagName!=='DETAILS';
        }
        count.textContent=terms.length ? hits+' 项' : '';
        dBody.scrollTop=0;
      };
      const box=document.createElement('div');
      box.className='citation-filter-wrap';
      if (input.value) input.oninput();
      box.append(input,count);
      dMeta.append(box);
    }
    dBody.replaceChildren(article);
    allowTableScrolling(dBody);
    scopeReadingLinks(dBody);
    dBody.scrollTop = top;
    dBody.tabIndex = 0;
    dBody.focus({preventScroll:true});
  }

  // Bind once at the shell: FAQ sections, inline hints and references are
  // rebuilt as the user changes projects. Navigation and in-page jumps remain native.
  // A drawer closing under a stationary cursor dispatches pointerover. Only
  // real pointer movement should initiate a new reading session.
  let hoveredCitation = null;
  appShell.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || state.hintPinned || !drawer.hidden || isMob()) return;
    const link = citationLink(e.target);
    if (!link || link === hoveredCitation || hintPop.contains(link)) return;
    const node = citationTarget(link);
    if (!node) return;
    hoveredCitation = link;
    if (state.hintActiveTrigger && state.hintActiveTrigger !== link) closeHintOverlay(false);
    clearHintTimers();
    if (state.hintActiveTrigger !== link) {
      state.hintShowTimer = setTimeout(()=>showCitationPeek(link,node),220);
    }
  }, {passive:true});
  appShell.addEventListener('pointerout', e => {
    const link = hoveredCitation;
    if (!link || !link.contains(e.target) || link.contains(e.relatedTarget)) return;
    hoveredCitation = null;
    if (state.hintShowTimer) clearHintTimers();
    if (state.hintActiveTrigger === link) scheduleHideHint(210);
  });
  appShell.addEventListener('click', e => {
    if (e.button!==0 || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    const link = citationLink(e.target);
    const node = citationTarget(link);
    if (!node) return;
    e.preventDefault();
    e.stopPropagation();
    if (isFullReading(node)) openReading(readingHref(node));
    else showCitationReader(link,node);
  },true);

  function refBlock(edge) {
    const n=refIndex.nodes.get(edge.source);
    return '<section class="wb-quote" data-ref-source="'+esc(edge.source)+'">'+
      (n ? refOrigin(n) : '') + referenceMarkup(n,edge.part)+'</section>';
  }
  function extraReferenceEdges(id) {
    const node = refIndex.nodes.get(id);
    return (refIndex.outgoing.get(id) || []).filter(r => !r.slot &&
      r.source !== node?.introSource?.id && r.source !== node?.answerSource?.id && r.source !== node?.table?.source);
  }
  function extraRefs(id) {
    if(!id || state.editMode) return '';
    return extraReferenceEdges(id).map(refBlock).join('');
  }
  function usesOf(node, exact=false) {
    const edges=refIndex.edges.filter(e=>{
      const from=refIndex.nodes.get(e.source);
      if(!from || !refIndex.nodes.has(e.target)) return false;
      return exact ? node.id===from.id : node.page===from.page;
    });
    return {edges, whole:refIndex.whole.get(node.page)||[]};
  }
  function updateRefButton() {
    const btn=appEl.querySelector('[data-refs]');
    if(!btn) return;
    const page=refPage();
    btn.hidden=!page;
    if(!page) return;
    const own=refIndex.edges.filter(r=>refIndex.nodes.get(r.target)?.page===page.id);
    const used=usesOf(page);
    const count=new Set(used.edges.map(r=>r.target)).size;
    const sources=new Set(own.map(r=>r.source)).size;
    const action=sources||page.reviewTab!==undefined?'引用来源':count?'被引用':'添加引用';
    const total=sources || (page.reviewTab===undefined ? count : 0);
    btn.innerHTML=refIcon+'<span>'+action+(total?' '+total:'')+'</span>';
    btn.title='管理引用 · 查看原文和使用位置';
    btn.dataset.refs=own.length||page.reviewTab!==undefined?'current':count||used.whole.length?'back':'add';
  }

  function backButton(n) {
    if(!n || state.editMode) return '';
    const count=new Set((refIndex.incoming.get(n.id)||[]).map(e=>e.target)).size;
    return count ? '<button type="button" class="wb-back" data-ref-back="'+esc(n.id)+
      '" title="查看哪些地方引用了这段内容">被引用 '+count+'</button>' : '';
  }

  function mountReferences() {
    if (state.editMode || state.view==='resume') return;

    const page=refPage();
    const tools=appEl.querySelector('header .top-actions');
    if(!tools) return;
    tools.insertAdjacentHTML('afterbegin','<button type="button" class="meta-action-btn wb-ref-button" data-refs>引用</button>');
    updateRefButton();
    if(page?.cid || page?.reviewTab!==undefined) {
      const host=appEl.querySelector('.sec-block');
      if(host && page) host.insertAdjacentHTML('beforebegin',extraRefs(page.id));
    }
    for (const el of appEl.querySelectorAll('.leaf[data-edit-key],.pillar[data-edit-key]')) {
      const n=refIndex.byEdit.get(el.dataset.editKey);
      const row=el.querySelector(':scope > .leaf-row,:scope > .leaf-open-head,:scope > .pillar-head');
      row?.insertAdjacentHTML('beforeend',backButton(n));
    }
  }

  function referenceHref(n) {
    const route=n.cid ? n.cid+(n.tid==='root'?'':'/tab/'+n.tid)
      : 'faq/group/'+n.group.id+'/item/'+n.topic.id+(n.reviewTab!==undefined
        ? (n.reviewTab?'/tab/'+n.reviewTab:'') : n.topic.children?.length
          ? '/question/'+(n.hint?refIndex.nodes.get(n.parent).item.id:n.item.id) : '');
    const key=n.id.slice(n.page.length+1);
    return '#'+route+(key?'?ref='+encodeURIComponent(key):'');
  }

  // Full answers, project questions and sources have one address regardless
  // of whether the user arrived by directory, quick lookup or a reference.
  function readingAddress(href) {
    if (isMob() || !href?.startsWith('#')) return href;
    const [path,query]=currentReviewAddress(href).split('?');
    const session=sessionGroup() && book.current;
    let target=path;
    if (path.startsWith('#faq/group/')) {
      const [, , gid, , itemId, kind, childId]=path.split('/');
      const group=state.data.faq.groups.find(g=>g.id===gid);
      const item=group?.items.find(t=>t.id===itemId);
      if (kind==='question' && item?.review_card) {
        const question=item.children?.find(q=>q.id===childId);
        if (question) target=questionAddress(group,item,question);
      }
      if (session && group && item && !book.byGroup.has(gid)) {
        target=studyUrl(session)+'/'+target.slice(1);
      }
    } else if (session) {
      const [id,tab]=path.slice(1).split('/tab/');
      if (state.cardMap.has(id)) target=caseProjectUrl(session,id,tab || '');
    }
    return target+(query?(target.includes('?')?'&':'?')+query:'');
  }
  function scopeReadingLinks(root) {
    if (isMob()) return;
    for (const link of root.querySelectorAll('a.wb-inline[href]')) {
      const href=link.hash;
      if (!href || link.origin!==location.origin || link.pathname!==location.pathname ||
          href.startsWith('#prep/')) continue;
      // Preserve the preview binding even when the native link now points
      // at a reused project chapter instead of the standalone source card.
      const node=refIndex.nodes.get(link.dataset.refGo) || citationTarget(link);
      if (!node) continue;
      if (!link.dataset.refGo && !node.href && refIndex.nodes.has(node.id)) link.dataset.refGo=node.id;
      link.setAttribute('href',readingHref(node));
    }
  }
  function readingHref(node) {
    return readingAddress(node.href || referenceHref(node));
  }
  function isFullReading(node) {
    return !node.hint && (!node.cid || node.id===node.page);
  }
  function openReading(href) {
    if (!href || !leaveEditor()) return;
    state.editMode=false;
    closeAllOverlays();
    if (location.hash===href) {
      revealLinkedReference();
      return;
    }
    visit(href,false);
  }

  function revealLinkedReference() {
    if (state.view === 'faq' && state.faqReader?.locate && !state.editMode) {
      focusProjectQuestion(state.faqReader.locate);
      return;
    }
    const query=location.hash.split('?')[1];
    if(!query || state.editMode) return;
    const params=new URLSearchParams(query);
    if (state.view==='resume' && params.get('section')) {
      const section=document.getElementById(params.get('section'));
      if (appEl.contains(section)) section.scrollIntoView({block:'start'});
      return;
    }
    if (params.has('questions')) {
      appEl.querySelector('[data-review-outline].review-find')?.click();
      return;
    }
    const ask=params.get('ask');
    if (ask) focusProjectQuestion(ask);
    const key=params.get('uses') || params.get('ref');
    const page=refPage();
    const source=ask && page?.topic?.children?.find(q=>q.id===ask);
    const id=refIndex.byItem.get(source)?.id || page?.sourcePage || page?.id;
    const node=key && id && refIndex.nodes.get(id+'/'+key);
    if (node) revealReference(node,'',params.has('uses'));
  }

  // Project reviews reuse the original objects without their editing controls.
  // Give each displayed source a stable address, separate from draft keys.
  function reviewSourceAttr(item) {
    const node = refIndex.byItem.get(item);
    return node?.cid ? ' data-review-source="' + esc(node.id) + '"' : '';
  }

  // Keep a nearby heading readable without losing a deep match in a long section.
  function readingTargetTop(target) {
    let top=target.getBoundingClientRect().top;
    const heading=target.closest('.sec-block')?.querySelector(':scope > .sec-row');
    if (heading && heading.offsetHeight) {
      const start=heading.getBoundingClientRect().top;
      if (top>=start && top-start<=Math.min(96,mainWrap.clientHeight*.16)) top=start;
    }
    return top-mainWrap.getBoundingClientRect().top;
  }

  function pointToReadingTarget(target, focusTarget = target) {
    const top = readingTargetTop(target);
    const destination=mainWrap.scrollTop+top-getStickyOffset()-8;
    fitProjectJump(destination);
    mainWrap.scrollTop=destination;
    updateScrolledHeader();
    target.classList.add('wb-ref-focus');
    setTimeout(() => target.classList.remove('wb-ref-focus'), 2300);
    focusTarget.focus({ preventScroll: true });
  }

  function bindReviewReferences(leaf) {
    for (const link of leaf.querySelectorAll('.wb-inline[data-ref-go]')) {
      const id = CSS.escape(link.dataset.refGo);
      const local = appEl.querySelector('[data-review-source="' + id + '"]');
      // The standalone question has only its own live excerpt. Explicit
      // "查看原文" and "工作总表原卡" links still open the source card.
      const target = local || leaf.querySelector('.wb-quote[data-ref-source="' + id + '"]');
      if (!target || target.contains(link)) continue;
      const section = local?.closest('[data-sec-label]')?.dataset.secLabel;
      link.setAttribute(citationDescriptionAttr(),'在本页查看' + (section || '引用内容'));
      link.classList.add('wb-local');
      link.classList.toggle('points-up', !!(link.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_PRECEDING));
      link.addEventListener('click', e => {
        if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        e.preventDefault();
        e.stopPropagation();
        closeHintOverlay(false);
        const source=local && refIndex.nodes.get(link.dataset.refGo);
        const href=source && !isMob() && readingHref(source);
        if (href && href!==location.hash) {
          rememberReading();
          history.pushState(null,'',href);
          markReadingEntry();
        }
        const pending = target.closest('.sec-pending-body');
        const container = target.closest('.sec-block');
        if (pending?.hidden) container.querySelector('[data-toggle-pending-sec]')?.click();
        if (local?.classList.contains('leaf')) {
          setAnswerOpen(local, true);
          syncSectionToggleLabel(container);
        }
        appEl.querySelector('.review-return')?.remove();
        if (href) {
          const focus=target.querySelector('.leaf-btn,summary,button') || target;
          if (focus===target) target.tabIndex=-1;
          pointToReadingTarget(target,focus);
          return;
        }
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'review-return';
        back.textContent = '↑ 返回追问';
        back.onclick = () => {
          back.remove();
          setAnswerOpen(leaf, true);
          pointToReadingTarget(leaf, link);
        };
        target.append(back);
        pointToReadingTarget(target, back);
      });
    }
  }

  // Navigating an edge should reveal the exact entry, including the correct
  // FAQ question, project tab, collapsed section and optional hint dialog.
  function goToReference(id, origin='') {
    const n=refIndex.nodes.get(id);
    if(!n) return;
    if (!isMob()) {
      if (!leaveEditor()) return;
      const href=readingHref(n);
      state.editMode=false;
      closeAllOverlays();
      if (href!==location.hash) visit(href,false);
      else revealLinkedReference();
      if (origin || !href.includes('?')) revealReference(n,origin);
      return;
    }
    closeAllOverlays();
    if(n.cid) {
      selectCard(n.cid,{tabId:n.tid==='root'?'':n.tid,
        fromFaqJump:state.view==='faq',fromCardJump:state.view==='card'});
    } else if(n.reviewTab!==undefined) {
      openInterviewItem(n.group.id,n.topic.id,n.reviewTab);
    } else {
      selectFaq({groupId:n.group.id,answerKey:n.editKey,fromCard:state.view==='card'});
    }
    if(n.id!==n.page) history.replaceState(null,'',referenceHref(n));
    revealReference(n,origin);
  }

  function revealReference(n,origin,openBacklinks=false) {
    requestAnimationFrame(()=>{
      const page=refPage();
      const parent=n.hint ? refIndex.nodes.get(n.parent) : n;
      const question=page?.topic && page.topic===parent?.topic && parent?.item?.review_tab!==undefined;
      if (!question && n.page!==page?.id && n.page!==page?.sourcePage) return;
      const key=n.editKey;
      const block=question ? appEl.querySelector('.section-questions [data-faq-id="'+CSS.escape(parent.item.id)+'"]') :
        appEl.querySelector('[data-review-source="'+CSS.escape(parent.id)+'"]') ||
        (key && appEl.querySelector('[data-edit-key="'+CSS.escape(key)+'"]'));
      const pending=block?.closest('.sec-pending-body');
      if(pending?.hidden) pending.closest('section').querySelector('[data-toggle-pending-sec]')?.click();
      if(block?.classList.contains('leaf') && n.cid && !n.hint && !block.classList.contains('is-open-static')){
        setAnswerOpen(block,true);
        syncSectionToggleLabel(block.closest('.sec-block'));
      }
      let anchor=block;
      if(n.hint && block) {
        if(n.cid && block.classList.contains('leaf') && !block.classList.contains('is-open-static')) setAnswerOpen(block,true);
        const sel='[data-hint-key="'+CSS.escape(n.hint)+'"]';
        anchor=block.querySelector('.review-point '+sel)||block.querySelector('.faq-example'+sel)||block.querySelector(sel)||block;
      } else if(origin) {
        const bounds=block||appEl;
        anchor=bounds.querySelector('[data-ref-source="'+CSS.escape(origin)+'"], [data-ref-go="'+CSS.escape(origin)+'"]')||block;
      }
      if(!anchor) return;
      for(let p=anchor.parentElement;p && p!==appEl;p=p.parentElement) {
        if (p.tagName==='DETAILS') p.open=true;
      }
      const offset=readingTargetTop(anchor);
      mainWrap.scrollTop+=offset-Math.max(84,getStickyOffset()+16);
      updateScrolledHeader();
      anchor.classList.add('wb-ref-focus');
      setTimeout(()=>anchor.classList.remove('wb-ref-focus'),2300);
      if(openBacklinks) showReferences('back',n.id);
      else if(n.hint && anchor!==block) showHintForTrigger(anchor,{pin:true});
      else if(anchor.matches('button')) anchor.focus({preventScroll:true});
    });
  }

  function displayRefList(edges,back) {
    const groups=new Map();
    for(const e of edges) {
      const key=back?e.target:e.source;
      if(!groups.has(key)) groups.set(key,[]);
      groups.get(key).push(e);
    }
    return [...groups].map(([key,group])=>{
      const n=refIndex.nodes.get(key);
      const first=group[0];
      const action=back?'查看引用位置':'查看原文';
      const info=back ? (refPanel.exactId ? '' : [...new Set(group.map(e=>refIndex.nodes.get(e.source)?.title).filter(Boolean))].join('」「')) : n?.preview;
      const personal=first.personal && !back;
      return '<div class="wb-item">'+
        '<div class="wb-path">'+esc(n?.path || '来源不可用')+'</div>'+
        '<div class="wb-name">'+esc(n?.title || '原文已移动或删除')+'</div>'+
        (info?'<div class="wb-desc">'+(back?'引用了「'+esc(info)+'」':esc(info))+'</div>':'')+
        '<div class="wb-ops">'+(n?'<a href="'+esc(readingHref(n))+'" data-ref-go="'+esc(n.id)+'" data-ref-from="'+
          esc(back?first.source:'')+'">'+action+'</a>':'')+
        (personal?'<button type="button" data-ref-remove="'+esc(key)+'">移除引用</button>':'')+
        (first.personal || n?.hint?'<span>'+[first.personal?'仅本浏览器':'',n?.hint?'问号详情':''].filter(Boolean).join(' · ')+'</span>':'')+'</div></div>';
    }).join('');
  }

  function showReferences(mode='current',exactId='') {
    const page=refPage();
    if(!page || state.editMode) return;
    const exact=exactId && refIndex.nodes.get(exactId);
    const refTarget=exact||page;
    const active=refIndex.edges.filter(r=>refIndex.nodes.get(r.target)?.page===page.id);
    const used=usesOf(refTarget,!!exact);
    const backCount=new Set(used.edges.map(e=>e.target)).size;
    const panelAlreadyOpen=!!refPanel && !drawer.hidden;
    if(!panelAlreadyOpen) closeAllOverlays();
    refPanel={mode,exactId,owner:page.id};
    dKicker.textContent='内容引用';
    dTitle.textContent=refTarget.title;
    dFoot.hidden=!isMob();
    dNext.hidden=dPrev.hidden=dCounter.hidden=true;
    dDocTabs.hidden=dMeta.hidden=dToc.hidden=true;
    drawer.classList.add('wb-ref-drawer');
    if(!panelAlreadyOpen) showDrawerShell();
    dBody.scrollTop=0;
    const tab=(id,label)=>'<button type="button" data-ref-tab="'+id+'" aria-pressed="'+(id===mode)+'">'+label+'</button>';
    const sources=new Set(active.map(edge=>edge.source)).size;
    let out='<div class="wb-tabs" role="group" aria-label="查看和添加引用">'+tab('current','引用来源 '+sources)+
      tab('back','被引用 '+backCount)+tab('add',notesIcon('add')+'添加引用')+'</div>';
    if(mode==='back'){
      if(exact) out+='<button class="wb-quiet" type="button" data-ref-all>← 查看本页全部引用</button>';
      out+=displayRefList(used.edges,true);
      if(used.whole.length) out+='<div class="wb-subtitle">以下页面沿用了整个项目</div>'+used.whole.map(t=>
        '<div class="wb-item"><a class="wb-jump" href="'+esc(readingHref(t))+'" data-ref-go="'+esc(t.id)+'">'+esc(t.path)+' · '+esc(t.title)+'</a></div>').join('');
      if(!used.whole.length&&!backCount) out+='<p class="wb-note">还没有其他页面引用这里的内容。</p>';
    } else if(mode==='current') {
      out+=displayRefList(active,false);
      if(page.reviewTab!==undefined){
        const src=refIndex.nodes.get(page.sourcePage);
        if(src) out+='<div class="wb-item">整页沿用 · '+refOrigin(src)+'</div>';
      }
      if(!active.length && page.reviewTab===undefined)out+='<p class="wb-note">这页还没有直接引用其他段落。可以在「添加引用」里选一段原文。</p>';
    } else {
      out+='<div class="wb-add"><label for="wb-find">查找要引用的原文</label>'+
        '<input id="wb-find" type="search" autocomplete="off" placeholder="输入项目名、问题或正文关键词">'+
        '<div class="wb-filter">'+['全部','主要工作','取舍','成果','问号','问答'].map(k=>'<button type="button" data-ref-kind="'+k+'" aria-pressed="'+(k==='全部')+'">'+k+'</button>').join('')+
        '</div><p class="wb-note">添加后可在本页展开阅读。引用只保存在这个浏览器里，原文不变。</p></div>'+
        '<div id="wb-results"></div>';
    }
    dBody.innerHTML='<div class="wb-panel">'+out+'<div role="status" id="wb-ref-status"></div></div>';
    if (panelAlreadyOpen) dBody.querySelector('[data-ref-tab][aria-pressed=true]')?.focus({preventScroll:true});
    if(mode==='add'){
      const query=dBody.querySelector('#wb-find');
      query.oninput=()=>drawRefResults();
      drawRefResults();
      if(!isMob()) requestAnimationFrame(()=>query.focus({preventScroll:true}));
    }
  }

  function drawRefResults(limit=32) {
    const owner=refPanel?.owner;
    const results=dBody.querySelector('#wb-results');
    if(!owner||!results)return;
    const terms=dBody.querySelector('#wb-find').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const kind=dBody.querySelector('[data-ref-kind][aria-pressed=true]').dataset.refKind;
    const used=new Set(refIndex.edges.filter(e=>refIndex.nodes.get(e.target)?.page===owner).map(e=>e.source));
    const matches=refIndex.catalog.filter(n=>n.page!==owner && (kind==='全部'||n.kind===kind||
      (kind==='主要工作' && n.kind==='具体措施')||(kind==='问答'&&n.kind==='专题')) && terms.every(q=>n.search.includes(q)));
    const options=matches.slice(0,limit).map(n=>{
      const control=used.has(n.id)?'<span>已引用</span>':
        '<button type="button" class="wb-primary" data-ref-add="'+esc(n.id)+'" data-part="full">引用本段</button>'+
        (n.cue?'<button type="button" data-ref-add="'+esc(n.id)+'" data-part="cue">只引简介</button>':'');
      return '<section class="wb-item"><div class="wb-path">'+esc(n.path)+' · '+esc(n.kind)+'</div>'+
        '<div class="wb-name">'+esc(n.title)+'</div><div class="wb-desc">'+esc(n.preview)+'</div>'+
        '<div class="wb-ops">'+control+'<a href="'+esc(readingHref(n))+'" data-ref-go="'+esc(n.id)+'">查看原文</a></div></section>';
    });
    const restoreAt=results.querySelectorAll('.wb-item').length;
    const reset=!matches.length && (terms.length || kind!=='全部');
    const title=matches.length?'找到 '+matches.length+' 处':reset?'没有匹配的段落':'目前只有这一页。收录其他项目或问答后，可以来这里引用。';
    results.innerHTML='<div class="wb-subtitle" role="status">'+title+'</div>'+
      (reset?'<button type="button" class="wb-reset" data-ref-reset>清空搜索，查看全部</button>':'')+
      options.join('')+(limit<matches.length?'<button class="wb-quiet" type="button" data-ref-more="'+(limit+32)+'">再看 '+Math.min(32,matches.length-limit)+' 处</button>':'');
    if(limit>32) results.querySelectorAll('.wb-item')[restoreAt]?.querySelector('button,a')?.focus();
  }

  function updatePersonalRef(source,part) {
    const target=refPanel?.owner;
    if(!target || refPage()?.id!==target || state.activeEditKey) return;
    const refs=personalRefs();
    let next;
    if(part){
      const n=refIndex.nodes.get(source);
      if(!n||target===n.page||refIndex.edges.some(e=>e.target===target && e.source===source))return;
      next=refs.concat({target,source,part});
    }else{
      next=refs.filter(r=>r.target!==target||r.source!==source);
    }
    try {localStorage.setItem(refStorageKey,JSON.stringify(next));}
    catch{
      dBody.querySelector('#wb-ref-status').textContent='浏览器无法保存。请允许本站保存数据后重试。';
      return;
    }
    const oldScroll=mainWrap.scrollTop;
    closeDrawer(false);
    buildReferences();
    renderAll();
    mainWrap.scrollTop=oldScroll;
    updateScrolledHeader();
    if(part){
      const el=appEl.querySelector('[data-ref-source="'+CSS.escape(source)+'"]');
      if(el) {
        const targetTop=el.getBoundingClientRect().top-mainWrap.getBoundingClientRect().top;
        mainWrap.scrollTop+=targetTop-Math.max(90,getStickyOffset()+16);
        el.classList.add('wb-ref-focus');
        setTimeout(()=>el.classList.remove('wb-ref-focus'),2300);
        el.querySelector('summary,button')?.focus({preventScroll:true});
      }
    }else{
      showReferences('current');
      const status=dBody.querySelector('#wb-ref-status');
      dBody.querySelector('.wb-tabs').after(status);
      status.textContent='已移除本机引用，原文保留。';
    }
  }

  appShell.addEventListener('click', e=>{
    const button=e.target.closest('button,a[data-ref-go]');
    if(!button)return;
    if(button.tagName==='A') {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
    }
    const d=button.dataset;
    if(d.refGo)goToReference(d.refGo,d.refFrom);
    else if(d.refBack)showReferences('back',d.refBack);
    else if(d.refs)showReferences(d.refs);
    else if(d.refTab)showReferences(d.refTab, d.refTab==='back'?refPanel?.exactId:'');
    else if(d.refAll!==undefined)showReferences('back');
    else if(d.refKind) {
      dBody.querySelectorAll('[data-ref-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
      drawRefResults();
    }
    else if(d.refReset!==undefined) {
      const input=dBody.querySelector('#wb-find');
      input.value='';
      dBody.querySelector('[data-ref-kind="全部"]').click();
      input.focus();
    }
    else if(d.refMore) drawRefResults(Number(d.refMore));
    else if(d.refAdd)updatePersonalRef(d.refAdd,d.part);
    else if(d.refRemove)updatePersonalRef(d.refRemove);
  });
  window.addEventListener('storage',e=>{
    if(!state.data || (e.key!==refStorageKey && e.key!==null)) return;
    buildReferences();
    if (!['card','faq'].includes(state.view)||state.editMode) return;
    const panel=refPanel;
    rerenderCardPreservingView(state.cardMap.get(state.activeCardId));
    if(panel && panel.owner===refPage()?.id)showReferences(panel.mode,panel.exactId);
  });

  function renderOrganicLinks(item) {
    const parts = [];
    for (const d of (item.details || [])) {
      parts.push(`<button type="button" class="detail-link" data-open-detail="${esc(d.id)}">详情：${esc(d.title)} ↗</button>`);
    }
    for (const v of (item.visuals || [])) {

      parts.push(`<button type="button" class="detail-link" data-open-visual="${esc(v.id)}">${esc(v.kind)}：${esc(v.title)} ↗</button>`);
    }
    for (const doc of (item.attached_docs || [])) {
      parts.push(`<button type="button" class="detail-link" data-open-doc="${esc(doc.id)}" data-doc-anchor="${esc(doc.anchor || '')}">底稿：${esc(doc.title)} ↗</button>`);
    }
    if (!parts.length) return '';
    return `<div class="organic-details">${parts.join('')}</div>`;
  }

  function renderGallery(item) {
    if (!item.images || !item.images.length) return '';
    return `<div class="img-gallery">${item.images.map(img => `
      <button type="button" class="img-thumb-btn" data-zoom-src="${esc(img.src)}" data-zoom-cap="${esc(img.caption)}">
        <img src="${esc(img.src)}" alt="${esc(img.alt)}" loading="lazy">
        <div class="img-thumb-cap">${esc(img.caption)}</div>
      </button>
    `).join('')}</div>`;
  }

  function inferShortJumpCode(j) {
    if (j.short) return String(j.short);
    if (j.tab_id && /^\d+$/.test(String(j.tab_id))) {
      const s = String(j.tab_id);
      return s.length === 2 ? `${s[0]}.${s[1]}` : s;
    }
    const m = String(j.label || '').match(/(\d\.\d|\d{2})/);
    return m ? m[1] : '详情';
  }

  function renderLeafJumps(item, showName = false) {
    if (!item.jump_tabs || !item.jump_tabs.length) return '';
    const btns = item.jump_tabs.map(j => {
      const code = inferShortJumpCode(j);
      const sourceTab=!isMob() && showName && j.tab_id && j.label?.startsWith('跳转到 ') &&
        state.cardMap.get(j.card_id)?.tabs?.find(tab=>tab.id===j.tab_id);
      const tip = sourceTab ? '跳转到 '+(j.label.split(' · ')[0].slice(4))+' · '+
        (sourceTab.short || sourceTab.title) : j.label || `跳转到 ${j.card_id}`;
      const detail = tip.split(' · ').slice(1).join(' · ');
      const caption = showName && detail ? detail : code;
      const source = j.source || studyLinks.related?.[detail];
      const attrs = isMob() ? ` title="${esc(tip)}"` : source ? ` data-related-source="${esc(source)}"` : '';
      return `<button type="button" class="leaf-side-jump" data-jump-card="${esc(j.card_id)}" data-jump-tab="${esc(j.tab_id || '')}" data-from-leaf="1"${attrs} aria-label="${esc(tip)}">${esc(caption)}<span class="lsj-arr" aria-hidden="true">↗</span></button>`;
    }).join('');
    return `<div class="leaf-side-jumps">${btns}</div>`;
  }

  function renderLead(rawLead, editCtx = null) {
    const key = editCtx?.key || '';
    const beforeText = htmlToPlainDraft(rawLead || '');
    if (!beforeText && !(state.editMode && key && getDraftForKey(key))) return '';
    let draft = null;
    if (editCtx) {
      state.editTargets.set(key, {
        key,
        cardId: editCtx.cardId,
        cardTitle: editCtx.cardTitle,
        tabId: editCtx.tabId,
        tabLabel: editCtx.tabLabel,
        sectionId: '_header',
        sectionLabel: '项目介绍',
        targetType: 'lead',
        targetLabel: '项目介绍',
        before: { lead: beforeText, lead_html: rawLead || '' },
      });
      if (state.editMode) draft = getDraftForKey(key);
    }
    if (state.editMode && key && state.activeEditKey === key) {
      return `<div class="card-lead is-editing" data-edit-key="${esc(key)}">${renderInlineEditor(key)}</div>`;
    }
    const dispHtml = draft?.fields?.lead
      ? plainDraftToHtml(draft.fields.lead.after)
      : (rawLead && /<[a-z]/i.test(rawLead) ? rawLead : plainDraftToHtml(beforeText));
    const badge = (state.editMode && draft) ? '<span class="draft-badge">草稿</span>' : '';
    const editBtn = (state.editMode && key)
      ? `<button type="button" class="inline-edit-trigger" data-start-edit="${esc(key)}">${draft ? '续改' : '改'}</button>`
      : '';
    const noteHtml = (state.editMode && draft?.note)
      ? `<div class="draft-note-line">批注：${esc(draft.note)}</div>`
      : '';
    if (!state.editMode) {
      return `<div class="card-lead">${dispHtml}</div>`;
    }
    return `<div class="card-lead is-edit-row${draft ? ' has-draft' : ''}" data-edit-key="${esc(key)}">
      <div class="card-lead-body">${dispHtml}${badge}${noteHtml}</div>
      ${editBtn}
    </div>`;
  }

  function faqExtras(hints, scopeId, isChild, links) {
    const buttons = Object.entries(hints).filter(([, h]) => h.body_html).map(([key, hint]) => {
      const label = key.replace(/([一-龥])([a-zA-Z0-9])/g, '$1 $2').replace(/([a-zA-Z0-9])([一-龥])/g, '$1 $2');
      return `<button type="button" class="hint-trigger faq-example" data-hint-scope="${esc(scopeId)}"
        data-hint-key="${esc(key)}" aria-expanded="false" aria-label="${esc(hint.title || key)}">${esc(label)}</button>`;
    }).join('');
    if (!buttons && !links) return '';
    return `<div class="faq-extras">${buttons ? `<span>${isChild ? '项目案例' : '相关追问'}</span>${buttons}` : ''}${links}</div>`;
  }

  function renderLeaf(item, stacked = false, num = '', editCtx = null, answerSource = null) {
    const refNode = answerSource || refIndex.byEdit.get(editCtx?.key) || refIndex.byItem.get(item);
    if (!state.editMode && (refNode?.answerSource || (editCtx && item.review_part))) {
      item = refNode?.readingItem || item;
    }
    const organic = renderOrganicLinks(item);
    const gallery = renderGallery(item);
    const jumps = renderLeafJumps(item, editCtx?.cardId === 'faq');
    const isOpenMode = item.mode === 'open';

    let key = '';
    let draft = null;
    const beforeHints = {};
    for (const [hk, hv] of Object.entries(item.hints || {})) {
      if (hv && typeof hv === 'object') {
        beforeHints[hk] = {
          title: hv.title || hk,
          body_text: htmlToPlainDraft(hv.body_html || ''),
          body_html: hv.body_html || '',
        };
      }
    }
    if (editCtx) {
      key = editCtx.key;
      const beforeBodyText = htmlToPlainDraft(item.body_html || '');
      state.editTargets.set(key, {
        key,
        cardId: editCtx.cardId,
        cardTitle: editCtx.cardTitle,
        tabId: editCtx.tabId,
        tabLabel: editCtx.tabLabel,
        sectionId: editCtx.sectionId,
        sectionLabel: editCtx.sectionLabel,
        targetType: editCtx.targetType || 'item',
        targetLabel: num || item.num || item.title || '',
        isOpenMode,
        before: {
          title: item.title || '',
          cue: item.cue || '',
          body_text: beforeBodyText,
          body_html: item.body_html || '',
          hints: beforeHints,
        },
      });
      if (state.editMode) draft = getDraftForKey(key);
    }

    const faqIdAttr = item.id ? ` data-faq-id="${esc(item.id)}"` : '';
    if (state.editMode && key && state.activeEditKey === key) {
      return `<div class="leaf${stacked ? ' is-stacked' : ''}${isOpenMode ? ' is-open-static' : ''} is-editing"${faqIdAttr} data-edit-key="${esc(key)}">${renderInlineEditor(key)}</div>`;
    }

    const dispTitle = draft?.fields?.title?.after ?? (item.title || '');
    const dispCue = !state.editMode && refNode?.introSource ? refNode.cue : draft?.fields?.cue?.after ?? (item.cue || '');
    const rawBodyHtml = draft?.fields?.body_text
      ? plainDraftToHtml(draft.fields.body_text.after)
      : (item.body_html || '');

    const effectiveHints = {};
    for (const [hk, hv] of Object.entries(item.hints || {})) {
      if (hv && typeof hv === 'object') {
        const hintNode = refIndex.byItem.get(hv);
        effectiveHints[hk] = { title: hv.title || hk,
          body_html: applyReferenceSlots(hv.body_html || '', hintNode) + extraRefs(hintNode?.id) + backButton(hintNode) };
      }
    }
    if (state.editMode && draft?.fields) {
      for (const [fk, fv] of Object.entries(draft.fields)) {
        const hm = fk.match(/^hint::(.+?)::(title|body_text)$/);
        if (!hm) continue;
        const hk = hm[1];
        const cur = effectiveHints[hk] || { title: hk, body_html: '' };
        if (hm[2] === 'title') cur.title = fv.after || hk;
        else cur.body_html = plainDraftToHtml(fv.after || '');
        effectiveHints[hk] = cur;
      }
    }
    const scopeId = key || `leaf-${++state.hintSeq}`;
    if (Object.keys(effectiveHints).length) {
      state.hintRegistry.set(scopeId, effectiveHints);
    }
    const isFaqChild = editCtx?.targetType === 'faq_child';
    const isFaq = isFaqChild || editCtx?.targetType === 'faq_item';
    const extra = isFaq ? faqExtras(effectiveHints, scopeId, isFaqChild, organic) : '';
    const dispBodyHtml = decorateBodyHints(applyReferenceSlots(rawBodyHtml, refNode), effectiveHints, scopeId, isFaq)
      + extraRefs(refNode?.id);
    const scopeAttr = (Object.keys(effectiveHints).length ? ` data-hint-scope="${esc(scopeId)}"` : '')
      + (editCtx ? '' : reviewSourceAttr(item));
    const draftBadge = (state.editMode && draft) ? '<span class="draft-badge">草稿</span>' : '';
    const editBtn = (state.editMode && key)
      ? `<button type="button" class="inline-edit-trigger" data-start-edit="${esc(key)}">${draft ? '续改' : '改'}</button>`
      : '';
    const noteHtml = (state.editMode && draft?.note)
      ? `<div class="draft-note-line">批注：${esc(draft.note)}</div>`
      : '';

    if (isFaq) {
      let dispNum = String(num ?? '');
      let cleanTitle = String(dispTitle || '');
      const leadNumMatch = cleanTitle.match(/^(\d+)[.、．]\s*(.+)$/);
      if (isFaqChild && leadNumMatch) {
        const parsedLead = Number(leadNumMatch[1]);
        const parsedNum = dispNum !== '' ? Number(dispNum) : NaN;
        if (!dispNum || (!Number.isNaN(parsedNum) && parsedNum === parsedLead)) {
          dispNum = leadNumMatch[1];
          cleanTitle = leadNumMatch[2];
        }
      }
      const intro = isFaqChild ? formatFaqIntroHtml(dispCue) : esc(dispCue);
      const question = esc(cleanTitle).replace(/（[^（）]*）$/, '<span class="faq-qualifier">$&</span>');
      return `<div class="leaf is-stacked${isFaqChild ? ' is-faq-child' : ''}${draft ? ' has-draft' : ''}"${faqIdAttr} data-edit-key="${esc(key)}"${scopeAttr}>
        <div class="leaf-row">
          <div class="faq-question">
            <span class="pillar-num">${esc(dispNum)}</span>
            <div class="leaf-main">
              <h2 class="leaf-name">${question}${draftBadge}</h2>
              ${intro ? `<span class="leaf-cue">${intro}</span>` : ''}
            </div>
            <button type="button" class="faq-read" data-answer-key="${esc(key)}" aria-label="查看答法：${esc(cleanTitle)}" hidden>${ICO_TRI}</button>
          </div>
          ${editBtn}
        </div>
        ${noteHtml}
        <div class="leaf-body" hidden>${dispBodyHtml}${gallery}</div>
        ${extra}
        ${jumps ? `<div class="faq-related">关联项目 ${jumps}</div>` : ''}
      </div>`;
    }

    if (isOpenMode) {
      return `<div class="leaf is-open-static${stacked ? ' is-stacked' : ''}${jumps ? ' has-side-jumps' : ''}${draft ? ' has-draft' : ''}"${key ? ` data-edit-key="${esc(key)}"` : ''}${scopeAttr}>
        <div class="leaf-open-head">
          ${jumps}
          ${stacked && num ? `<span class="pillar-num">${esc(num)}</span>` : '<span class="leaf-open-dot" aria-hidden="true"></span>'}
          <span class="leaf-open-title">${esc(dispTitle)}${draftBadge}</span>
          ${editBtn}
        </div>
        ${noteHtml}
        <div class="leaf-open-body">${dispBodyHtml}${gallery}${organic}</div>
      </div>`;
    }

    if (stacked) {
      return `<div class="leaf is-stacked${jumps ? ' has-side-jumps' : ''}${draft ? ' has-draft' : ''}"${faqIdAttr}${key ? ` data-edit-key="${esc(key)}"` : ''}${scopeAttr}>
        <div class="leaf-row">
          ${jumps}
          <button type="button" class="leaf-btn" aria-expanded="false">
            <span class="pillar-num">${esc(num)}</span>
            <span class="leaf-tri">${ICO_TRI}</span>
            <span class="leaf-main">
              <span class="leaf-name">${esc(dispTitle)}${draftBadge}</span>
              <span class="leaf-cue">${refNode?.answerSource || item.review_tab ? formatFaqIntroHtml(dispCue) : esc(dispCue)}</span>
            </span>
          </button>
          ${editBtn}
        </div>
        ${noteHtml}
        <div class="leaf-body" hidden>${dispBodyHtml}${gallery}${organic}</div>
      </div>`;
    }
    return `<div class="leaf${jumps ? ' has-side-jumps' : ''}${draft ? ' has-draft' : ''}"${faqIdAttr}${key ? ` data-edit-key="${esc(key)}"` : ''}${scopeAttr}>
      <div class="leaf-row">
        ${jumps}
        <button type="button" class="leaf-btn" aria-expanded="false">
          <span class="leaf-tri">${ICO_TRI}</span>
          <span class="leaf-name">${esc(dispTitle)}${draftBadge}</span>
          <span class="leaf-cue">${esc(dispCue)}</span>
        </button>
        ${editBtn}
      </div>
      ${noteHtml}
      <div class="leaf-body" hidden>${dispBodyHtml}${gallery}${organic}</div>
    </div>`;
  }

  function renderOverview(text, editCtx = null) {
    if (!text && !(state.editMode && editCtx && getDraftForKey(editCtx.key))) return '';
    let key = '';
    let draft = null;
    if (editCtx) {
      key = editCtx.key;
      state.editTargets.set(key, {
        key,
        cardId: editCtx.cardId,
        cardTitle: editCtx.cardTitle,
        tabId: editCtx.tabId,
        tabLabel: editCtx.tabLabel,
        sectionId: editCtx.sectionId,
        sectionLabel: editCtx.sectionLabel,
        targetType: 'overview',
        targetLabel: '总览',
        before: { overview: String(text || '') },
      });
      if (state.editMode) draft = getDraftForKey(key);
    }
    if (state.editMode && key && state.activeEditKey === key) {
      return `<div class="overview is-editing" data-edit-key="${esc(key)}">${renderInlineEditor(key)}</div>`;
    }
    const disp = draft?.fields?.overview?.after ?? text;
    const lines = String(disp || '').split(/\n+/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) return '';
    const badge = (state.editMode && draft) ? '<span class="draft-badge">草稿</span>' : '';
    const editBtn = (state.editMode && key)
      ? `<button type="button" class="inline-edit-trigger" data-start-edit="${esc(key)}">${draft ? '续改' : '改'}</button>`
      : '';
    const noteHtml = (state.editMode && draft?.note)
      ? `<div class="draft-note-line">批注：${esc(draft.note)}</div>`
      : '';
    if (!state.editMode) {
      return `<div class="overview">${lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>`;
    }
    return `<div class="overview is-edit-row${draft ? ' has-draft' : ''}" data-edit-key="${esc(key)}">
      <div class="overview-content">${lines.map((l, i) => `<p>${esc(l)}${i === 0 ? badge : ''}</p>`).join('')}${noteHtml}</div>
      ${editBtn}
    </div>`;
  }

  function renderPillars(pillars, ctx = null, afterRow = null) {
    return pillars.map((p, idx) => {
      const num = p.num || String(idx + 1).padStart(2, '0');
      const followups = afterRow ? afterRow(p) : '';
      if (p.children && p.children.length) {
        let pKey = '';
        let pDraft = null;
        if (ctx) {
          pKey = `${ctx.cardId}::${ctx.tabId}::${ctx.sectionId}::pillar:${idx}`;
          state.editTargets.set(pKey, {
            key: pKey,
            cardId: ctx.cardId,
            cardTitle: ctx.cardTitle,
            tabId: ctx.tabId,
            tabLabel: ctx.tabLabel,
            sectionId: ctx.sectionId,
            sectionLabel: ctx.sectionLabel,
            targetType: 'pillar',
            targetLabel: `主干 ${num}`,
            before: { title: p.title || '', goal: p.goal || '' },
          });
          if (state.editMode) pDraft = getDraftForKey(pKey);
        }
        const headHtml = (state.editMode && pKey && state.activeEditKey === pKey)
          ? renderInlineEditor(pKey)
          : (() => {
              const dispTitle = pDraft?.fields?.title?.after ?? (p.title || '');
              const dispGoal = pDraft?.fields?.goal?.after ?? (p.goal || '');
              const badge = (state.editMode && pDraft) ? '<span class="draft-badge">草稿</span>' : '';
              const editBtn = (state.editMode && pKey)
                ? `<button type="button" class="inline-edit-trigger" data-start-edit="${esc(pKey)}">${pDraft ? '续改' : '改'}</button>`
                : '';
              const noteHtml = (state.editMode && pDraft?.note)
                ? `<div class="draft-note-line is-pillar">批注：${esc(pDraft.note)}</div>`
                : '';
              return `<div class="pillar-head${pDraft ? ' has-draft' : ''}">
                <span class="pillar-num">${esc(num)}</span>
                <span class="pillar-title">${esc(dispTitle)}${badge}</span>
                ${editBtn}
              </div>
              ${dispGoal ? `<p class="pillar-goal">${esc(dispGoal)}</p>` : ''}
              ${noteHtml}`;
            })();
        const childrenHtml = p.children.map((ch, cIdx) => {
          const chCtx = ctx ? {
            ...ctx,
            key: `${ctx.cardId}::${ctx.tabId}::${ctx.sectionId}::pillar:${idx}:child:${cIdx}`,
            targetType: 'child',
          } : null;
          return renderLeaf(ch, false, ch.num || String(cIdx + 1).padStart(2, '0'), chCtx);
        }).join('');
        return `<div class="pillar" data-edit-key="${esc(pKey)}"${ctx ? '' : reviewSourceAttr(p)}>${headHtml}<div class="children">${childrenHtml}</div>${extraRefs(refIndex.byItem.get(p)?.id)}</div>`+followups;
      }
      const pLeafCtx = ctx ? {
        ...ctx,
        key: `${ctx.cardId}::${ctx.tabId}::${ctx.sectionId}::pillar:${idx}`,
        targetType: 'pillar_leaf',
      } : null;
      return renderLeaf(p, true, num, pLeafCtx)+followups;
    }).join('');
  }

  // Ultra-quiet 1-line pure-text real business flow (zero boxes, zero borders!)
  function renderFlowBar(activeTabId, flowData) {
    const tf = flowData || state.data.trial_flow;
    if (!tf || !tf.nodes) return '';
    const chainHtml = tf.nodes.map((node, idx) => {
      const owners = node.owners || [];
      const trailSep = idx < tf.nodes.length - 1 ? '<span class="tfl-sep" aria-hidden="true">→</span>' : '';
      const isStageActive = owners.some(o => o.card_id === activeTabId);
      if (!owners.length) {
        return `<span class="tfl-stage is-passive">${esc(node.label)}${trailSep}</span>`;
      }
      const numsHtml = owners.map((o, oIdx) => {
        const cur = o.card_id === activeTabId;
        const slash = oIdx > 0 ? '<span class="tfl-slash">/</span>' : '';
        return `${slash}<button type="button" class="tfl-num${cur ? ' is-current' : ''}" data-jump-card="${esc(o.card_id)}" title="切换到 ${esc(o.code)} ${esc(o.name)}">${esc(o.code)}</button>`;
      }).join('');
      return `<span class="tfl-stage${isStageActive ? ' is-active' : ''}">${esc(node.label)}<span class="tfl-nums">(${numsHtml})${trailSep}</span></span>`;
    }).join('');

    return `<nav class="trial-flow-line" aria-label="${esc(tf.aria_label || '业务流程导览')}">
      <span class="tfl-lbl">${esc(tf.label || '业务流程')}</span>
      <span class="tfl-chain">${chainHtml}</span>
    </nav>`;
  }

  function renderSectionsList(sections, tabCtx = null, afterSection = null) {
    return (sections || []).map((sec, sIdx) => {
      const secId = sec.id || `sec${sIdx}`;
      const secCtx = tabCtx ? {
        ...tabCtx,
        sectionId: secId,
        sectionLabel: sec.label || '',
      } : null;
      let body = '';
      if (sec.overview || (state.editMode && secCtx && getDraftForKey(`${secCtx.cardId}::${secCtx.tabId}::${secId}::overview`))) {
        body += renderOverview(sec.overview || '', secCtx ? { ...secCtx, key: `${secCtx.cardId}::${secCtx.tabId}::${secId}::overview` } : null);
      }
      if (sec.prose_html) body += `<div class="sec-prose">${sec.prose_html}</div>`;
      const hasCollapsibleLeaves = Boolean(
        (sec.pillars || []).some(p => (p.children && p.children.length ? p.children.some(ch => ch.mode !== 'open') : p.mode !== 'open'))
        || (sec.items || []).some(it => it.mode !== 'open')
      );
      if (sec.pillars && sec.pillars.length) {
        body += renderPillars(sec.pillars, secCtx, afterSection ? row=>afterSection(secId,row) : null);
      } else if (sec.items && sec.items.length) {
        const useStacked = sec.items.some(it => (it.title || '').length > 13) || sec.kind === 'tradeoffs' || sec.kind === 'outcomes';
        body += sec.items.map((it, i) => {
          const num = it.num || (sec.kind === 'tradeoffs' ? `T${i + 1}` : String(i + 1).padStart(2, '0'));
          const itCtx = secCtx ? {
            ...secCtx,
            key: `${secCtx.cardId}::${secCtx.tabId}::${secId}::item:${i}`,
            targetType: 'item',
          } : null;
          return renderLeaf(it, useStacked, num, itCtx)+(afterSection ? afterSection(secId,it) : '');
        }).join('');
      }
      const secVisLinks = (sec.visuals || [])
        .filter(Boolean)
        .map(v => `<button type="button" class="detail-link" data-open-visual="${esc(v.id)}">${esc(v.kind)}：${esc(v.title)} ↗</button>`)
        .join('');
      if (secVisLinks) body += `<div class="organic-details" style="margin-top:10px;">${secVisLinks}</div>`;

      const isPendingRewrite = Boolean(sec.pending_rewrite);
      const pendingOpen = Boolean(state.editMode);
      return `<section class="sec-block${sIdx === 0 ? ' is-first' : ''}${isPendingRewrite ? ' is-pending-rewrite' : ''}" data-sec-anchor="sec-${sIdx}" data-sec-label="${esc(sec.label || '')}">
        <div class="sec-row">
          <span class="sec-head-left">
            <span class="sec-lbl">${esc(sec.label)}</span>
            ${isPendingRewrite ? '<span class="sec-pending-badge" title="这部分还没整理，保留上一次的内容">待整理 · 当前原文</span>' : ''}
          </span>
          <span class="sec-head-right">
            ${isPendingRewrite ? `<button type="button" class="sec-act is-pending-toggle" data-toggle-pending-sec aria-expanded="${String(pendingOpen)}">${pendingOpen ? '收起旧稿' : '查看旧稿'}</button>` : ''}
            ${hasCollapsibleLeaves ? `<button type="button" class="sec-act" data-expand-sec${isPendingRewrite && !pendingOpen ? ' hidden' : ''}>全部展开</button>` : ''}
          </span>
        </div>
        ${isPendingRewrite ? `<div class="sec-pending-body"${pendingOpen ? '' : ' hidden'}>${body}</div>` : body}
      </section>${afterSection ? afterSection(secId) : ''}`;
    }).join('');
  }

  function renderMetaInfoPanel(period, rolePoints, panelId) {
    const rows = [];
    if (period) {
      rows.push(`<div class="role-row"><span class="role-lbl">时间阶段</span><span class="role-txt">${esc(period)}</span></div>`);
    }
    for (const r of (rolePoints || [])) {
      rows.push(`<div class="role-row"><span class="role-lbl">${esc(r.label)}</span><span class="role-txt">${r.text}</span></div>`);
    }
    if (!rows.length) return '';
    return `<div class="meta-info-panel" id="${esc(panelId)}" hidden>${rows.join('')}</div>`;
  }

  function renderSubtabIntro(tab, collapseMeta = false) {
    if (!tab.title && !(tab.role_points && tab.role_points.length)) return '';
    const tabDocs = tab.attached_docs || [];
    const docBtn = tabDocs.length
      ? `<button type="button" class="meta-action-btn is-accent" data-open-doc="${esc(tabDocs[0].id)}">${ICO_DOC}<span>本模块底稿${tabDocs.length > 1 ? ` (${tabDocs.length})` : ''}</span></button>`
      : '';
    if (collapseMeta) {
      const hasMeta = Boolean(tab.period || (tab.role_points && tab.role_points.length));
      const infoBtn = hasMeta
        ? `<button type="button" class="info-toggle-btn" data-toggle-meta="subtab-meta-panel" aria-expanded="false" aria-controls="subtab-meta-panel" aria-label="查看时间阶段与角色定位" title="查看时间阶段与角色定位">${ICO_INFO}</button>`
        : '';
      return `<div class="subtab-intro is-compact">
        <div class="subtab-head">
          <div class="subtab-head-main">
            ${tab.title ? `<h2 class="subtab-title">${esc(tab.title)}${infoBtn}</h2>` : ''}
          </div>
          ${docBtn}
        </div>
        ${hasMeta ? renderMetaInfoPanel(tab.period, tab.role_points, 'subtab-meta-panel') : ''}
      </div>`;
    }
    const roleRows = (tab.role_points || []).map(r => `
      <div class="role-row">
        <span class="role-lbl">${esc(r.label)}</span>
        <span class="role-txt">${r.text}</span>
      </div>
    `).join('');
    return `<div class="subtab-intro">
      <div class="subtab-head">
        <div class="subtab-head-main">
          ${tab.title ? `<h2 class="subtab-title">${esc(tab.title)}</h2>` : ''}
          ${tab.period ? `<span class="subtab-period">${esc(tab.period)}</span>` : ''}
        </div>
        ${docBtn}
      </div>
      ${roleRows ? `<div class="role-list is-subtab">${roleRows}</div>` : ''}
    </div>`;
  }

  function buildStickyActionButtons(card) {
    const totalDrafts = draftCountTotal();
    const editBtnLabel = state.editMode
      ? '退出改稿'
      : (totalDrafts ? `改稿 · ${totalDrafts}` : '改稿');
    const docs = card.attached_docs || [];
    const faqCnt = card.faq_count || 0;
    const hasReturnCard = Boolean(state.returnCardCtx && state.returnCardCtx.cardId !== card.card_id);
    const backFaqBtn = state.cameFromFaq
      ? `<button type="button" class="snb-act-btn" data-action="back-faq" title="返回常见问题原浏览位置">← 返回常见问题</button>`
      : '';
    const backCardBtn = hasReturnCard
      ? `<button type="button" class="snb-act-btn" data-action="back-card" title="回到 ${esc(state.returnCardCtx.label)} 原展开位置">← 返回${state.returnCardCtx.shortCode ? ' ' + esc(state.returnCardCtx.shortCode) : '原卡'}</button>`
      : '';
    const diffBtn = (state.editMode && totalDrafts)
      ? `<button type="button" class="snb-act-btn is-diff" data-action="open-diff">差异 (${totalDrafts})</button>`
      : '';
    const faqBtn = faqCnt > 0
      ? `<button type="button" class="snb-act-btn is-doc" data-open-card-faq="${esc(card.card_id)}">${ICO_FAQ}<span>相关问答 (${faqCnt})</span></button>`
      : '';
    const docBtn = docs.length
      ? `<button type="button" class="snb-act-btn is-doc" data-open-doc="${esc(docs[0].id)}">${ICO_DOC}<span>底稿 (${docs.length})</span></button>`
      : '';
    return `
      ${backFaqBtn}
      ${backCardBtn}
      <button type="button" class="snb-act-btn${state.editMode ? ' is-edit-active' : (totalDrafts ? ' has-draft-dot' : '')}" data-action="toggle-edit" aria-pressed="${state.editMode}">${ICO_EDIT}<span>${editBtnLabel}</span></button>
      ${diffBtn}
      ${faqBtn}
      ${docBtn}
    `;
  }

  function renderJumpButtonsHtml(secItems) {
    if (!secItems || secItems.length < 2) return '';
    return secItems.map((it, idx) => `
      <button type="button" class="sec-jump-btn${idx === 0 ? ' is-active' : ''}" data-jump-sec="${esc(it.anchor)}" title="跳到「${esc(it.fullLabel)}」" aria-current="${idx === 0 ? 'location' : 'false'}">${esc(it.shortLabel)}</button>
    `).join('');
  }

  function collectTabbedSections(tab) {
    if (tab.sections && tab.sections.length) {
      return tab.sections.map((s, idx) => ({
        anchor: `sec-${idx}`,
        fullLabel: s.label || '',
        shortLabel: shortSecLabel(s.label || ''),
      }));
    }
    const items = [];
    let idx = 0;
    if (tab.pillars && tab.pillars.length) {
      items.push({ anchor: `sec-${idx++}`, fullLabel: '主要工作', shortLabel: '主要工作' });
    }
    if (tab.tradeoffs && tab.tradeoffs.length) {
      items.push({ anchor: `sec-${idx++}`, fullLabel: '方案取舍与迭代', shortLabel: '取舍' });
    }
    if (tab.outcomes && tab.outcomes.length) {
      items.push({ anchor: `sec-${idx++}`, fullLabel: '成果与业务落地', shortLabel: '成果' });
    }
    return items;
  }

  function renderTabbedBody(card, collapseMeta = false, draftBannerHtml = '') {
    const tabId = state.activeTabByCard[card.card_id] || card.tabs[0].id;
    const tab = card.tabs.find(t => t.id === tabId) || card.tabs[0];
    const secItems = collectTabbedSections(tab);
    const jumpSubRow = secItems.length >= 2
      ? `<nav class="sec-jump-subrow" aria-label="本页章节速跳">${renderJumpButtonsHtml(secItems)}</nav>`
      : '';
    let html = `<div class="tabs-wrap" id="card-tabs-wrap">
      <div class="tabs-head-row">
        <div class="tabs" role="tablist" aria-label="项目章节">
          ${card.tabs.map(t => `
            <button type="button" class="tab-btn" role="tab" data-tab="${esc(t.id)}" aria-selected="${t.id === tab.id}" tabindex="${t.id === tab.id ? 0 : -1}">
              <span class="tab-lbl-desk">${esc(t.short)}</span>
              <span class="tab-lbl-mob">${esc(t.short_mob || t.short)}</span>
            </button>
          `).join('')}
        </div>
        <div class="tabs-sticky-acts">${buildStickyActionButtons(card)}</div>
      </div>
      ${jumpSubRow}
    </div>
    ${draftBannerHtml}`;

    if (tab.show_trial_flow) {
      html += renderFlowBar(tab.id, state.data.trial_flow);
    }

    const tabCtx = {
      cardId: card.card_id,
      cardTitle: card.title || '',
      tabId: tab.id || 'tab',
      tabLabel: tab.short || tab.title || '',
    };

    if (tab.sections && tab.sections.length) {
      html += renderSubtabIntro(tab, collapseMeta);
      html += renderLead(tab.lead || '', { ...tabCtx, key: `${card.card_id}::${tab.id}::_header::lead` });
      html += renderSectionsList(tab.sections, tabCtx);
      return html;
    }

    html += renderLead(tab.lead || '', { ...tabCtx, key: `${card.card_id}::${tab.id}::_header::lead` });

    if (tab.overview || (state.editMode && getDraftForKey(`${card.card_id}::${tab.id}::_tab::overview`))) {
      html += renderOverview(tab.overview || '', {
        ...tabCtx,
        sectionId: '_tab',
        sectionLabel: tabCtx.tabLabel || '总览',
        key: `${card.card_id}::${tab.id}::_tab::overview`,
      });
    }

    let legacySecIdx = 0;
    if (tab.pillars && tab.pillars.length) {
      const hasColP = tab.pillars.some(p => (p.children && p.children.length ? p.children.some(ch => ch.mode !== 'open') : p.mode !== 'open'));
      html += `<section class="sec-block is-first" data-sec-anchor="sec-${legacySecIdx++}" data-sec-label="主要工作">
        <div class="sec-row">
          <span class="sec-lbl">主要工作</span>
          ${hasColP ? '<button type="button" class="sec-act" data-expand-sec>全部展开</button>' : ''}
        </div>
        ${renderPillars(tab.pillars, { ...tabCtx, sectionId: 'work', sectionLabel: '主要工作' })}
      </section>`;
    }

    if (tab.tradeoffs && tab.tradeoffs.length) {
      const hasColT = tab.tradeoffs.some(tr => tr.mode !== 'open');
      html += `<section class="sec-block" data-sec-anchor="sec-${legacySecIdx++}" data-sec-label="方案取舍与迭代">
        <div class="sec-row">
          <span class="sec-lbl">方案取舍与迭代</span>
          ${hasColT ? '<button type="button" class="sec-act" data-expand-sec>全部展开</button>' : ''}
        </div>
        ${tab.tradeoffs.map((tr, i) => renderLeaf(tr, true, tr.num || `T${i + 1}`, {
          ...tabCtx,
          sectionId: 'tradeoffs',
          sectionLabel: '方案取舍与迭代',
          key: `${card.card_id}::${tab.id}::tradeoffs::item:${i}`,
          targetType: 'item',
        })).join('')}
      </section>`;
    }

    if (tab.outcomes && tab.outcomes.length) {
      const hasColO = tab.outcomes.some(oc => oc.mode !== 'open');
      html += `<section class="sec-block is-first" data-sec-anchor="sec-${legacySecIdx++}" data-sec-label="成果与业务落地">
        <div class="sec-row">
          <span class="sec-lbl">成果与业务落地</span>
          ${hasColO ? '<button type="button" class="sec-act" data-expand-sec>全部展开</button>' : ''}
        </div>
        ${tab.outcomes.map((oc, i) => renderLeaf(oc, true, oc.num || String(i + 1).padStart(2, '0'), {
          ...tabCtx,
          sectionId: 'outcomes',
          sectionLabel: '成果与业务落地',
          key: `${card.card_id}::${tab.id}::outcomes::item:${i}`,
          targetType: 'item',
        })).join('')}
        ${tab.overview_detail ? `<div class="organic-details" style="margin-top:16px;padding-left:42px;">
          <button type="button" class="detail-link" data-open-detail="${esc(tab.overview_detail.id)}">查看完整清单：${esc(tab.overview_detail.title)} ↗</button>
        </div>` : ''}
      </section>`;
    }
    return html;
  }

  function renderSectionsBody(card, draftBannerHtml = '') {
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
        <div class="snb-acts">${buildStickyActionButtons(card)}</div>
      </div>
    `;
    return stickyBarHtml + draftBannerHtml + renderSectionsList(card.sections || [], {
      cardId: card.card_id,
      cardTitle: card.title || '',
      tabId: 'root',
      tabLabel: '',
    });
  }

  function faqAnswerByKey(key) {
    return appEl.querySelector(`.leaf[data-edit-key="${CSS.escape(key)}"]`);
  }

  function setAnswerOpen(leaf, open) {
    const body = leaf.querySelector('.leaf-body');
    const btn = leaf.querySelector('.leaf-btn');
    if (!body || !btn) return;
    leaf.classList.toggle('is-open', open);
    body.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
  }

  // A stable question key drives the panel, the jump bar and both directories.
  // Only the explicit outline shows multiple headings. Hidden panels stay searchable.
  function showFaqAnswer(key, outline = false) {
    const bar = appEl.querySelector('.faq-jumps');
    if (!bar) return;
    const buttons = [...bar.querySelectorAll('[data-answer-key]')];
    const current = buttons.find(btn => btn.dataset.answerKey === key) || buttons[0];
    const selected = faqAnswerByKey(current.dataset.answerKey);
    if (!selected) return;
    closeHintOverlay(false);
    const activeKey = current.dataset.answerKey;
    const expanded = state.faqReader?.key === activeKey ? state.faqReader.expanded : null;
    state.faqReader = { key: activeKey, outline, expanded };

    for (const btn of buttons) {
      const leaf = faqAnswerByKey(btn.dataset.answerKey);
      if (!leaf) continue;
      const active = leaf === selected;
      const reading = active && !outline;
      leaf.hidden = !active && !outline;
      leaf.classList.toggle('is-open', reading);
      const body = leaf.querySelector('.leaf-body');
      const read = leaf.querySelector('.faq-read');
      if (body) body.hidden = !reading;
      if (read) read.hidden = !outline;
      // Project-specific follow-ups live on the corresponding module, not
      // alongside general competency questions in the quick navigation.
      if (btn.hasAttribute('data-project-followup')) btn.hidden = !active || outline;
      btn.setAttribute('aria-current', active ? 'location' : 'false');
    }
    appEl.querySelectorAll('.faq-sec, .faq-topic').forEach(group => {
      group.hidden = !outline && !group.contains(selected);
    });
    const toggle = appEl.querySelector('[data-faq-toggle]');
    toggle.textContent = outline ? '返回单题' : '全部提纲';
    if (!isMob() && bar.closest('.side-indexed')) {
      appEl.querySelectorAll('header > .faq-topic-goal,header > .faq-related').forEach(el=>el.hidden=!outline);
    }
    const overview = appEl.querySelector('header > .faq-topic-heading');
    const isPrepGroup = String(state.activeFaqGroup || '').startsWith('prep-');
    if (overview) {
      overview.hidden = !outline && !state.editMode && (!isPrepGroup || !isMob());
      const h2Row = overview.querySelector('.title-row');
      if (h2Row) h2Row.hidden = isPrepGroup && !outline && !state.editMode;
    }
    if (!outline) prepareFaqPoints(selected, expanded);
    mergeRelatedProjects(selected,outline);
    markFaqQuestion(current);
    markInterviewItem(activeKey);
    revealHorizontalButton(current);
    if (!isMob() && appEl.querySelector('.reading-steps')) {
      appEl.querySelector('.reading-steps').remove();
      addReadingSteps();
    }
    updateRefButton();
  }

  function jumpToFaqAnswer(leaf) {
    rememberReading();
    if (!leaf?.isConnected) return;
    const fromOutline = state.faqReader?.outline;
    showFaqAnswer(leaf.dataset.editKey);
    if (appEl.querySelector('header[data-interview-title]') || state.activeFaqGroup !== 'all') syncHash(!fromOutline);
    // A click near the top leaves the tabs in place. From deep in an answer,
    // scroll only as far back as the beginning of the newly selected panel.
    const top = leaf.getBoundingClientRect().top - mainWrap.getBoundingClientRect().top;
    mainWrap.scrollTop += Math.min(0, top - getStickyOffset());
    updateScrolledHeader();
    if (fromOutline) appEl.querySelector('.faq-jumps [aria-current="location"]')?.focus({ preventScroll: true });
  }

  function markFaqQuestion(current) {
    const id = current && faqAnswerByKey(current.dataset.answerKey)?.dataset.faqId;
    appShell.querySelectorAll('[data-faq-question]').forEach(btn => {
      btn.setAttribute('aria-current', btn.dataset.faqQuestion === id ? 'location' : 'false');
    });
  }

  function revealHorizontalButton(current) {
    if (!current) return;
    const bar = current.parentElement;
    if (bar.scrollWidth<=bar.clientWidth) return;
    const item=current.getBoundingClientRect(), bounds=bar.getBoundingClientRect();
    if (item.left<bounds.left || item.right>bounds.right)
      bar.scrollLeft+=item.left-bounds.left-(bounds.width-item.width)/2;
  }

  // A partly visible tab can be focused but remain underneath its fixed
  // neighbour. Reveal the focused tab without activating it or moving the page.
  appShell.addEventListener('focusin',event=>{
    const item=event.target.closest('.faq-jumps button,.doc-rail button,.snb-jumps button,.sec-jump-subrow button');
    if (!item || (!item.matches(':focus-visible') && !item.closest('.doc-rail'))) return;
    requestAnimationFrame(()=>{
      if (item.isConnected && item===document.activeElement) revealHorizontalButton(item);
    });
  });

  function faqJumpButton(item, key, groupId = '', projectFollowup = false) {
    return `<button type="button" data-answer-key="${esc(key)}" title="${esc(item.title)}"
      ${projectFollowup ? 'data-project-followup' : ''}
      ${groupId ? `data-topic-group="${esc(groupId)}"` : ''}>${esc(item.nav_label || faqNavLabel(item))}</button>`;
  }

  function bindFaqReader(singleArticle) {
    appEl.querySelectorAll('[data-answer-key], [data-topic-group]').forEach(btn => {
      btn.onclick = () => {
        const { topicGroup } = btn.dataset;
        const answerKey = btn.classList.contains('faq-open-topic') ? state.faqReader?.key : btn.dataset.answerKey;
        if (topicGroup) selectFaq({ groupId: topicGroup, answerKey, preserveReturnCard: true });
        else jumpToFaqAnswer(faqAnswerByKey(answerKey));
      };
    });
    if (singleArticle) {
      // Keep the question key for search, edits and old links, but read it under the chapter title.
      const leaf = appEl.querySelector('.faq-topic-children > .leaf');
      const key = leaf.dataset.editKey;
      const expanded = state.faqReader?.key === key ? state.faqReader.expanded : null;
      state.faqReader = { key, outline: false, expanded };
      leaf.classList.add('is-open');
      leaf.querySelector('.leaf-name').hidden = true;
      leaf.querySelector('.leaf-body').hidden = false;
      prepareFaqPoints(leaf, expanded);
      markInterviewItem(key);
      return;
    }
    const toggle = appEl.querySelector('[data-faq-toggle]');
    if (!toggle) return;
    const buttons = [...appEl.querySelectorAll('.faq-jumps [data-answer-key]')];
    buttons.forEach((button, i) => {
      const leaf = faqAnswerByKey(button.dataset.answerKey);
      if (!leaf) return;
      leaf.id = `faq-answer-${i}`;
      button.setAttribute('aria-controls', leaf.id);
    });
    toggle.onclick = () => {
      const { key, outline } = state.faqReader;
      if (outline) return jumpToFaqAnswer(faqAnswerByKey(key));
      showFaqAnswer(key, true);
      mainWrap.scrollTop = 0;
      updateScrolledHeader();
    };
    showFaqAnswer(state.faqReader?.key, state.faqReader?.outline);
  }

  function syncSectionToggleLabel(sec) {
    if (!sec) return;
    const btn = sec.querySelector('[data-expand-sec]');
    if (!btn) return;
    const leaves = sectionLeaves(sec);
    const expanded=leaves.length>0 && leaves.every(l=>l.classList.contains('is-open'));
    btn.textContent=(leaves.length>1?'全部':'')+(expanded?'收起':'展开');
    btn.setAttribute('aria-expanded',String(expanded));
    const label=sec.querySelector('.sec-lbl')?.textContent;
    if (label) btn.setAttribute('aria-label',btn.textContent+' · '+label);
  }

  function sectionLeaves(sec) {
    return [...sec.querySelectorAll('.leaf:not(.is-open-static)')].filter(el=>!el.closest('.section-questions'));
  }

  function renderSourceDocs(docs = []) {
    return docs.length ? `
      ${isMob()?'<section class="card-drafts-strip"><div class="card-drafts-lbl">关联底稿</div>':
        '<details class="card-drafts-strip source-docs"><summary>关联底稿（'+docs.length+'）</summary>'}
        <div class="card-drafts-list">
          ${docs.map(d => `<button type="button" class="detail-link" data-open-doc="${esc(d.id)}">底稿：${esc(d.title)} ↗</button>`).join('')}
        </div>
      ${isMob()?'</section>':'</details>'}
    ` : '';
  }

  function renderCardView(card) {
    closeHintOverlay(false);
    state.editTargets.clear();
    state.hintRegistry.clear();
    state.hintSeq = 0;
    appEl.dataset.cardId = card.card_id || '';
    appEl.classList.toggle('is-edit-mode', state.editMode);
    mobHeadKicker.textContent = card.kicker || '工作总表';
    mobHeadTitle.textContent = card.title || '';

    const totalDrafts = draftCountTotal();
    const cardDrafts = draftCountForCard(card.card_id);
    const editBtnLabel = state.editMode
      ? '退出改稿'
      : (totalDrafts ? `改稿 · ${totalDrafts}` : '改稿');
    const editToggleBtn = `<button type="button" class="meta-action-btn${state.editMode ? ' is-edit-active' : (totalDrafts ? ' has-draft-dot' : '')}" id="btn-toggle-edit" aria-pressed="${state.editMode}">${ICO_EDIT}<span>${editBtnLabel}</span></button>`;
    const draftBannerHtml = state.editMode ? `
      <div class="draft-banner" role="status">
        <span class="draft-banner-txt">${demo?'这是示例。点段落旁的「改」试写，刷新后还原。':'点段落旁的「改」。暂存后，回到对话告诉助手要收录哪一句。'}${cardDrafts ? `（已暂存 ${cardDrafts} 处）` : ''}</span>
        <div class="draft-banner-acts">
          <button type="button" class="draft-banner-btn" id="btn-open-drafts-diff">查看差异${totalDrafts ? ` (${totalDrafts})` : ''}</button>
        </div>
      </div>
    ` : '';

    const idx = state.flatCardIds.indexOf(card.card_id);
    const prevCard = idx > 0 ? state.cardMap.get(state.flatCardIds[idx - 1]) : null;
    const nextCard = idx < state.flatCardIds.length - 1 ? state.cardMap.get(state.flatCardIds[idx + 1]) : null;

    const docs = card.attached_docs || [];
    const faqCnt = card.faq_count || 0;
    const topFaqBtn = faqCnt > 0
      ? `<button type="button" class="meta-action-btn is-accent" data-open-card-faq="${esc(card.card_id)}">${ICO_FAQ}<span>相关问答 (${faqCnt})</span></button>`
      : '';
    const topDraftBtn = docs.length
      ? `<button type="button" class="meta-action-btn is-accent" data-open-doc="${esc(docs[0].id)}">${ICO_DOC}<span>关联底稿${docs.length > 1 ? ` (${docs.length})` : ''}</span></button>`
      : '';

    const roleRows = (card.role_points || []).map(r => `
      <div class="role-row">
        <span class="role-lbl">${esc(r.label)}</span>
        <span class="role-txt">${r.text}</span>
      </div>
    `).join('');

    const draftsFooter = renderSourceDocs(docs);

    const pagerHtml = !prevCard && !nextCard ? '' : `
      <nav class="card-pager" aria-label="相邻项目">
        <button type="button" class="pager-btn" ${prevCard ? `data-jump-card="${esc(prevCard.card_id)}"` : 'disabled'}>
          <span aria-hidden="true">←</span>
          <span class="pager-txt">${prevCard ? esc(prevCard.title) : '已是第一个项目'}</span>
        </button>
        <button type="button" class="pager-btn" ${nextCard ? `data-jump-card="${esc(nextCard.card_id)}"` : 'disabled'}>
          <span class="pager-txt">${nextCard ? esc(nextCard.title) : '已是最后一个项目'}</span>
          <span aria-hidden="true">→</span>
        </button>
      </nav>
    `;

    const activeTabId = card.layout === 'tabbed'
      ? (state.activeTabByCard[card.card_id] || card.tabs?.[0]?.id || '')
      : '';
    const headerFlowHtml = card.flow_bar
      ? renderFlowBar(activeTabId, card.flow_bar)
      : (card.show_trial_flow ? renderFlowBar(activeTabId, state.data.trial_flow) : '');
    const collapseMeta = true;
    const hasCardMeta = Boolean(card.period || (card.role_points && card.role_points.length));
    const cardInfoBtn = (collapseMeta && hasCardMeta)
      ? `<button type="button" class="info-toggle-btn is-h1" data-toggle-meta="card-meta-panel" aria-expanded="false" aria-controls="card-meta-panel" aria-label="查看时间阶段与板块定位" title="查看时间阶段与板块定位">${ICO_INFO}</button>`
      : '';

    const hasReturnCard = Boolean(state.returnCardCtx && state.returnCardCtx.cardId !== card.card_id);
    appEl.innerHTML = `
      <header>
        <div class="top-meta">
          <div class="top-meta-left">
            <span class="kicker">${esc(card.kicker || '')}</span>
            ${state.cameFromResume ? '<button type="button" class="back-resume-btn" id="btn-back-resume">← 返回简历</button>' : ''}
            ${state.cameFromFaq ? '<button type="button" class="back-resume-btn" data-action="back-faq">← 返回常见问题</button>' : ''}
            ${hasReturnCard ? `<button type="button" class="back-resume-btn" data-action="back-card">← 返回 ${esc(state.returnCardCtx.label)}</button>` : ''}
          </div>
          <div class="top-actions">
            ${editToggleBtn}
            ${topFaqBtn}
            ${topDraftBtn}
            <button type="button" class="meta-action-btn btn-sim-open" id="btn-sim-open">${ICO_PHONE}<span>手机预览</span></button>
          </div>
        </div>
        <div class="title-row">
          <h1>${esc(card.title)}${cardInfoBtn}</h1>
          ${(!collapseMeta && card.period) ? `<span class="period">${esc(card.period)}</span>` : ''}
        </div>
        ${collapseMeta && hasCardMeta ? renderMetaInfoPanel(card.period, card.role_points, 'card-meta-panel') : ''}
        ${renderLead(card.lead || '', { cardId: card.card_id, cardTitle: card.title || '', tabId: 'root', tabLabel: '', key: `${card.card_id}::root::_header::lead` })}
        ${headerFlowHtml}
        ${(!collapseMeta && roleRows) ? `<div class="role-list">${roleRows}</div>` : ''}
      </header>
      ${card.layout === 'tabbed' ? renderTabbedBody(card, collapseMeta, draftBannerHtml) : renderSectionsBody(card, draftBannerHtml)}
      ${draftsFooter}
      ${pagerHtml}
    `;

    // Sync compact mobile scrolled header actions (edit / diff)
    const mobFaqBackBtn = state.cameFromFaq
      ? `<button type="button" class="mob-head-btn" data-action="back-faq">← 返回问答</button>`
      : '';
    const mobBackBtn = hasReturnCard
      ? `<button type="button" class="mob-head-btn" data-action="back-card">← 返回${state.returnCardCtx.shortCode ? ' ' + esc(state.returnCardCtx.shortCode) : ''}</button>`
      : '';
    const mobDiffBtn = (state.editMode && totalDrafts)
      ? `<button type="button" class="mob-head-btn is-diff" data-action="open-diff">差异 (${totalDrafts})</button>`
      : '';
    mobHeadActs.innerHTML = `
      ${mobFaqBackBtn}
      ${mobBackBtn}
      ${mobDiffBtn}
      <button type="button" class="mob-head-btn${state.editMode ? ' is-edit-active' : (totalDrafts ? ' has-draft-dot' : '')}" data-action="toggle-edit" aria-pressed="${state.editMode}">${ICO_EDIT}<span>${state.editMode ? '退出' : (totalDrafts ? `改稿·${totalDrafts}` : '改稿')}</span></button>
    `;
    mobHeadActs.querySelectorAll('[data-action="back-faq"]').forEach(btn => {
      btn.onclick = () => restoreFaqFromCard();
    });
    mobHeadActs.querySelectorAll('[data-action="back-card"]').forEach(btn => {
      btn.onclick = () => restoreReturnCard();
    });
    mobHeadActs.querySelectorAll('[data-action="toggle-edit"]').forEach(btn => {
      btn.onclick = () => toggleEditMode(card);
    });
    mobHeadActs.querySelectorAll('[data-action="open-diff"]').forEach(btn => {
      btn.onclick = () => openDraftDiffDrawer();
    });

    bindCardInteractions(card);
    mountReferences();
    updateScrollSpy();
  }

  function markInterviewItem(key) {
    appShell.querySelectorAll('[data-interview-prefix]').forEach(btn => {
      const active = key === btn.dataset.interviewPrefix || key.startsWith(btn.dataset.interviewPrefix + ':c:');
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-current', active ? 'page' : 'false');
    });
  }

  function openInterviewItem(groupId, itemId, tabId = '') {
    const group = state.data.faq.groups.find(g => g.id === groupId);
    const item = group?.items.find(it => it.id === itemId);
    if (!item) return;
    const reader = { projectId: item.id, tabId };
    if ((!item.review_card || state.editMode) && item.children?.length) {
      reader.key = faqItemKey(group, item) + ':c:' + item.children[0].id;
    }
    selectFaq({ groupId, reader, preserveReturnCard: true });
  }

  // Reuse the published answer, including its live references and bound hint
  // triggers. Only opt-in questions with matching section numbers get this view.
  function prepareReviewPoints(leaf, question, body, sections) {
    const plan = question.review_points;
    const items = plan?.items;
    if (!plan?.intro || !Array.isArray(items) || items.length < 2 || items.length !== sections.length) return false;
    const blocks = items.map((item, index) => {
      const section = sections[index];
      if (!item.title || item.num !== section.parts[1]) return null;
      const ref = question.references?.[item.cue_ref];
      const source = typeof ref === 'string' ? ref : ref?.source;
      const cue = refIndex.nodes.get(source)?.cue || item.cue;
      return cue ? { item, cue, source, heading: section.heading, nodes: [] } : null;
    });
    if (blocks.some(b => !b)) return false;
    const preamble = blocks.find(b => b.item.num === plan.preamble_in) || blocks[0];
    const extras = [];
    let current = preamble;
    for (const node of [...body.childNodes]) {
      const start = blocks.find(b => b.heading === node);
      if (start) { current = start; continue; }
      const id = node.dataset?.refSource;
      const dest = id ? blocks.find(b => b.source === id) : current;
      (dest ? dest.nodes : extras).push(node);
    }

    const inline = leaf.closest('[data-review-followups]');
    leaf.classList.add('has-review-points');
    if (inline && !leaf.closest('.section-questions')) {
      const heading = document.createElement('h3');
      heading.className = 'review-question-title';
      heading.tabIndex = -1;
      heading.textContent = question.title;
      leaf.querySelector(':scope > .leaf-row').replaceChildren(heading);
      leaf.classList.add('is-open');
      body.hidden = false;
    }
    const intro = document.createElement('div');
    intro.className = 'review-question-intro';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sec-act';
    intro.append(introContent(refIndex.byItem.get(question), plan.intro), toggle);
    const points = blocks.map(({item, cue, nodes}) => {
      const point = document.createElement('details');
      point.className = 'faq-point review-point';
      point.dataset.point = item.num;
      const summary = document.createElement('summary');
      summary.innerHTML = '<span class="review-number">' + esc(item.num) + '</span>' + ICO_TRI +
        '<span class="faq-point-title"><strong>' + esc(item.title) + '</strong></span>' +
        '<span class="faq-excerpt">' + esc(cue) + '</span>';
      const content = document.createElement('div');
      content.className = 'faq-point-copy';
      content.append(...nodes);
      point.append(summary, content);
      return point;
    });
    const updateToggle = () => {
      toggle.textContent = points.every(p => p.open) ? '全部收起' : '全部展开';
    };
    for (const point of points) {
      point.ontoggle = () => {
        if (!point.open && point.contains(state.hintActiveTrigger)) closeHintOverlay(false);
        updateToggle();
      };
    }
    toggle.onclick = () => {
      closeHintOverlay(false);
      const open = !points.every(p => p.open);
      points.forEach(p => { p.open = open; });
      updateToggle();
    };
    updateToggle();
    body.replaceChildren(intro, ...points, ...extras);
    return true;
  }

  // Make the numbered paragraphs inside a question reachable even when it
  // is folded. These are local jumps, not additional interview questions.
  function bindProjectFollowups(chapter) {
    if ((!chapter?.review_card && !chapter?.interview_answers) || state.editMode) return;
    for (const question of chapter.children || []) {
      if (!question.review_tab && !question.review_points) continue;
      if (question.review_source_only && question.body_html?.includes('data-review-related')) {
        const source = originalAnswerSources(question)[0];
        if (source) {
          const row = appEl.querySelector('[data-review-source="'+CSS.escape(source.id)+'"]');
          appendReviewRelated(row?.querySelector(':scope > .leaf-body, :scope > .leaf-open-body'), question);
        }
        continue;
      }
      const leaf = appEl.querySelector('.leaf[data-faq-id="' + CSS.escape(question.id) + '"]');
      const more = appEl.querySelector('.section-questions .leaf[data-faq-id="' + CSS.escape(question.id+'-more') + '"]');
      if (more) bindReviewReferences(more);
      if (!leaf) continue;
      bindReviewReferences(leaf);
      const jumps=leaf.querySelector(':scope > .leaf-row .leaf-side-jumps');
      if (!isMob() && jumps) {
        const related=document.createElement('div');
        related.className='faq-related';
        related.append('相关依据',jumps);
        leaf.querySelector(':scope > .leaf-body').append(related);
        leaf.classList.remove('has-side-jumps');
      }
      const node=refIndex.byItem.get(question);
      const original=node?.answerSource?.item;
      if (node?.readingItem && (!original?.review_points || question.review_excerpt)) continue;
      const body = leaf.querySelector(':scope > .leaf-body');
      const sections = [...body.querySelectorAll(':scope > p > strong:only-child')]
        .filter(el => el.parentElement.textContent.trim() === el.textContent.trim())
        .map(el => ({ heading: el.parentElement, parts: el.textContent.trim().match(/^(\d{2})\s+(.+)$/) }))
        .filter(section => section.parts);
      if (prepareReviewPoints(leaf, original || question, body, sections)) continue;
      const labels = ((original || question).cue || '').split('→').map(x => x.trim().replace(/。$/, ''));
      if (sections.length < 2 || sections.length !== labels.length) continue;
      const nav = document.createElement('nav');
      nav.className = 'review-steps';
      nav.setAttribute('aria-label', question.short + '回答提纲');
      sections.forEach(({heading, parts}, i) => {
        const step = document.createElement('button');
        step.type = 'button';
        step.title = parts[2];
        step.innerHTML = '<b>' + parts[1] + '</b> ' + esc(labels[i]);
        step.onclick = () => {
          closeHintOverlay(false);
          setAnswerOpen(leaf, true);
          heading.tabIndex = -1;
          pointToReadingTarget(heading);
        };
        nav.append(step);
      });
      leaf.classList.add('has-review-steps');
      body.before(nav);
    }
  }

  // Project navigation selects sources, never individual rows within them.
  // Keep the original arrays/objects so hints, citations and attached materials
  // use the same published content in both readers.
  function sourceSections(source) {
    return source.sections?.length ? source.sections : [
      {id:'work',label:'主要工作',pillars:source.pillars},
      {id:'tradeoffs',kind:'tradeoffs',label:'方案取舍与迭代',items:source.tradeoffs},
      {id:'outcomes',kind:'outcomes',label:'成果与业务落地',items:source.outcomes}
    ].filter(s => s.items?.length || s.pillars?.length);
  }

  function reviewPages(item, cards) {
    if (!item?.review_card) return [];
    const main = cards.find(c => c.card_id === item.review_card);
    if (!main) return [];
    const layout=studyLinks.projects?.[item.id];
    if (layout) return layout.map(p=>{
      const card=state.cardMap.get(p.card);
      const source=p.tab?card.tabs.find(t=>t.id===p.tab):card;
      return {id:p.id, short:p.short, sections:sourceSections(source), cardId:p.card, sourceTab:p.tab,
        sourcePage:p.source, family:p.family, alternate:p.alternate, card, source};
    });
    const defaults = main.tabs?.map(t => ({id:t.id, tab:t.id, short:t.short || t.title}));
    const custom = Boolean(item.review_pages?.length);
    const plan = custom ? item.review_pages : defaults?.length ? defaults : [{id:'',short:'项目总览'}];
    return plan.flatMap(slot => {
      const card = slot.card ? cards.find(c => c.card_id === slot.card) : main;
      if (!card) return [];
      const nested = custom && slot.tab && card.tabs?.length > 1;
      const sources = !slot.tab ? [card] : nested ? card.tabs : (card.tabs || []).filter(t => t.id === slot.tab);
      return sources.flatMap(source => {
        const sections = sourceSections(source);
        if (!sections.length) return [];
        const tid = card===source ? '' : source.id;
        const alternate = nested && slot.tab!==tid;
        return [{id:alternate ? slot.id+'--'+tid : slot.id, short:slot.short, sections,
          cardId:card.card_id, sourceTab:tid, sourcePage:'card/'+card.card_id+'/'+(tid || 'root'),
          family:nested ? slot.id : '', alternate, card, source}];
      });
    });
  }

  function reviewSourceIntro(tab,tabs) {
    const {card,source} = tab;
    const meta = renderMetaInfoPanel(card.period,card.role_points,'review-card-info');
    const button = meta ? '<button class="info-toggle-btn" type="button" data-toggle-meta="review-card-info" aria-controls="review-card-info" aria-expanded="false" aria-label="查看时间阶段与角色定位">'+ICO_INFO+(isMob()?'':'<span>时间与职责</span>')+'</button>' : '';
    const heading = '<div class="review-source-title"><h2>'+esc(card.title)+button+'</h2></div>';
    let html = heading + meta + renderLead(card.lead || '');
    if (card.flow_bar || card.show_trial_flow) html+=renderFlowBar(tab.sourceTab,card.flow_bar || state.data.trial_flow);
    if (tab.family) {
      const buttons = tabs.filter(t=>t.family===tab.family).map(t=>
        '<button type="button" data-review-subtab="'+esc(t.id)+'" aria-current="'+(t===tab?'location':'false')+'">'+
        esc(t.source.short || t.source.title)+'</button>');
      html+='<nav class="review-subtabs" aria-label="原卡页签">'+buttons.join('')+'</nav>';
    }
    if (source!==card) {
      if (source.show_trial_flow) html+=renderFlowBar(source.id,state.data.trial_flow);
      if (source.sections?.length) html+=renderSubtabIntro(source,true);
      html+=renderLead(source.lead || '');
      if (!source.sections?.length && source.overview) html+=renderOverview(source.overview);
    }
    return html;
  }

  // A moved follow-up remains reachable at its original parent tab.
  function resolveQuestionTab(item, tab, ask) {
    const parent = ask && item.children?.find(q => q.review_tab === tab && q.id+'-more' === ask);
    return parent?.review_part?.tab || tab;
  }

  // A split question keeps one canonical answer and two contextual entries.
  function sectionQuestions(item, tabs) {
    const located = [];
    for (const tab of tabs) {
      const questions = (item.children || []).filter(q => q.review_tab === tab.id);
      for (const q of questions) {
        const has = section => tab.sections.some(s => s.id === section);
        if (!has(q.review_section)) continue;
        const main = { tab, section:q.review_section, question:q };
        located.push(main);
        const node = refIndex.byItem.get(q);
        if (node?.answerSource) main.answerSource = node;
        const more = q.review_part;
        if (!more) continue;
        const moreTab = more.tab ? tabs.find(t => t.id === more.tab) : tab;
        if (!moreTab?.sections.some(s => s.id === more.section)) continue;
        const view = node?.readingItem || q;
        const text = document.createElement('div');
        const part = document.createElement('div');
        text.innerHTML = view.body_html;
        text.querySelectorAll(':scope > [data-review-part="more"]').forEach(node => part.append(node));
        if (!part.childElementCount || !text.childElementCount) continue;
        main.question = { ...view, title:q.review_title || q.title, body_html:text.innerHTML };
        if (node?.readingItem) {
          main.question.cue = node.cue;
          main.question.body_html += reviewProjectLinks(view.jump_tabs);
          delete main.question.jump_tabs;
        }
        const answerSource = reviewPartSource(node, 'more');
        located.push({ tab:moreTab, section:more.section, answerSource, question:{
          id:q.id+'-more', short:more.short, title:more.title,
          cue:answerSource ? answerSource.cue : more.cue,
          body_html:answerSource ? answerSource.item.body_html : part.innerHTML,
          hints:answerSource?.item.hints
        }});
      }
    }
    return tabs.flatMap(t => t.sections.flatMap(s =>
      located.filter(p => p.tab===t && p.section===s.id).map(p => ({...p, label:s.label}))));
  }

  function renderSectionQuestions(questions) {
    questions = questions.filter(({question}) => !question.review_source_only);
    if (!questions.length) return '';
    return '<aside class="section-questions" data-review-followups aria-label="'+esc(questions[0].label)+'的面试追问">'+
      '<div class="review-label">面试追问<span>'+questions.length+' 题</span></div>'+
      questions.map(({question,answerSource}) => renderLeaf(question,true,'',null,answerSource)).join('')+'</aside>';
  }

  // An index-only prompt has no answer of its own. Its links resolve to live
  // source nodes, including all children of a referenced work pillar.
  function originalAnswerSources(question) {
    return (question.references || []).map(ref => refIndex.nodes.get(ref.source))
      .filter(n => n?.cid && n.editKey && !n.hint && !n.item.review_source_only);
  }

  // The supplement belongs to the question, never to the shared card object.
  function appendReviewRelated(host, question) {
    if (!host || host.querySelector('[data-review-related]')) return;
    const box = document.createElement('div');
    box.innerHTML = question.body_html || '';
    const related = box.querySelector(':scope > p[data-review-related="1"]');
    if (related) host.append(related);
  }

  function revealOriginalAnswer(question) {
    const found = originalAnswerSources(question).map(n =>
      appEl.querySelector('[data-review-source="'+CSS.escape(n.id)+'"]')).filter(Boolean);
    if (!found.length) return;
    for (const block of found) {
      const sec = block.closest('.sec-block');
      if (block.closest('.sec-pending-body[hidden]')) sec.querySelector('[data-toggle-pending-sec]')?.click();
      const rows = block.matches('.leaf') ? [block] : block.querySelectorAll('.leaf');
      rows.forEach(el => setAnswerOpen(el,true));
      syncSectionToggleLabel(sec);
      block.classList.add('wb-ref-focus');
      setTimeout(()=>block.classList.remove('wb-ref-focus'),2600);
    }
    pointToReadingTarget(found[0],found[0].querySelector('.leaf-btn') || found[0]);
  }

  function focusProjectQuestion(id) {
    if (!id) return;
    const original = refPage()?.topic?.children?.find(q => q.id===id);
    if (original?.review_source_only) {
      revealOriginalAnswer(original);
      return;
    }
    const leaf = appEl.querySelector('.section-questions .leaf[data-faq-id="'+CSS.escape(id)+'"]');
    if (!leaf) return;
    closeHintOverlay(false);
    setAnswerOpen(leaf,true);
    if (original?.review_point) {
      const point=leaf.querySelector('.review-point[data-point="'+CSS.escape(original.review_point)+'"]');
      if (point) point.open=true;
    }
    const head = leaf.querySelector('.leaf-row');
    const trigger=original?.review_after ? leaf.closest('.section-questions')?.previousElementSibling : null;
    const context=trigger?.matches('.leaf,.pillar') && trigger.offsetHeight<160 ? trigger : head;
    const label=context.previousElementSibling;
    pointToReadingTarget(label?.matches('.sec-row') ? label : context,head.querySelector('.leaf-btn'));
  }

  function questionUrl(group, item, entry) {
    return '#faq/group/'+encodeURIComponent(group.id)+'/item/'+encodeURIComponent(item.id)+
      (entry.tab.id ? '/tab/'+encodeURIComponent(entry.tab.id) : '')+'?ask='+encodeURIComponent(entry.question.id);
  }

  function gotoProjectQuestion(group, item, entry) {
    const href = questionUrl(group,item,entry);
    if (!isMob()) return openReading(href);
    closeAllOverlays();
    if (refPage()?.topic===item && (refPage()?.reviewTab === entry.tab.id || appEl.querySelector('.section-questions .leaf[data-faq-id="'+CSS.escape(entry.question.id)+'"]'))) {
      if (location.hash !== href) history.replaceState(null,'',href);
      markReadingEntry();
      focusProjectQuestion(entry.question.id);
    } else {
      openInterviewItem(group.id,item.id,entry.tab.id);
      history.replaceState(null,'',href);
      markReadingEntry();
      focusProjectQuestion(entry.question.id);
    }
  }

  function showProjectQuestions(group, review) {
    closeAllOverlays();
    showDrawerShell();
    const direct=review.entries.filter(e=>e.question.review_source_only).length;
    const questions=review.entries.length-direct;
    dKicker.textContent='追问速查 · '+[questions?questions+' 道追问':'',direct?direct+' 处原卡定位':''].filter(Boolean).join(' · ');
    dTitle.textContent=entryName(group,review.item);
    dFoot.hidden=dMeta.hidden=dDocTabs.hidden=dToc.hidden=true;
    const nav = document.createElement('nav');
    nav.className='review-index';
    nav.setAttribute('aria-label','按业务板块查找追问');
    const issues=projectIssues(book.byGroup.get(group.id),review.item);
    for (const note of issues.filter(n=>!n.question)) {
      nav.insertAdjacentHTML('beforeend',discussionNote(note,true));
    }
    let lastTab;
    for (const entry of review.entries) {
      if (entry.tab!==lastTab) {
        lastTab=entry.tab;
        const h=document.createElement('h3');
        h.textContent=entry.tab.short || entry.tab.title;
        if (entry.tab.family) h.textContent+=' · '+(entry.tab.source.short || entry.tab.source.title);
        nav.append(h);
      }
      const jump=document.createElement('a');
      jump.href=questionUrl(group,review.item,entry);
      if (!isMob()) {
        jump.setAttribute('data-workspace-link','');
        jump.setAttribute('data-reading-link','');
      }
      jump.innerHTML='<span>'+esc(entry.question.review_source_only ? '查看项目原文' : entry.label)+'</span><strong>'+esc(entry.question.title)+'</strong>';
      const note=issues.find(n=>n.question===entry.question.id);
      if (note) jump.insertAdjacentHTML('beforeend',discussionNote(note));
      if (isMob()) jump.onclick = e => {
        if(e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
        e.preventDefault();
        gotoProjectQuestion(group,review.item,entry);
      };
      nav.append(jump);
    }
    dBody.replaceChildren(nav);
    dBody.scrollTop=0;
  }

  // Tabbed projects keep their original modules. A single article is the
  // overview, followed by the questions belonging to that project only.
  function reviewBody(tab,tabs,answers=null) {
    const detail=tab.source.overview_detail;
    const link=detail ? '<div class="organic-details"><button class="detail-link" type="button" data-open-detail="'+esc(detail.id)+'">查看完整清单：'+esc(detail.title)+' ↗</button></div>' : '';
    return reviewSourceIntro(tab,tabs)+renderSectionsList(tab.sections,null,answers)+link+
      renderSourceDocs(tab.card.attached_docs);
  }

  // A single shell for both selected projects and on-demand resume material.
  // A tab always changes the source chapter, never the type of answer.
  function projectReader(item,tabs,tab,session,group=null) {
    const entries=group ? sectionQuestions(item,tabs) : [];
    const main=tabs.filter(t=>!t.alternate);
    const labels=main.map(t=>{
      return '<button type="button" data-review-tab="'+esc(t.id)+'" aria-current="'+
        (t.id===(tab.family || tab.id)?'location':'false')+'">'+esc(t.short.split('：')[0])+'</button>';
    });
    const chapters=main.length>1 ? '<nav class="faq-jumps" aria-label="项目章节">'+labels.join('')+'</nav>' : '';
    const find=entries.length ? '<button type="button" class="faq-mode review-find" data-review-outline aria-haspopup="dialog">追问速查 · '+entries.length+'</button>':'';
    const bar='<div class="sticky-nav-bar faq-reader-bar project-reader" id="card-sticky-nav" data-project-reader="'+esc(tab.id || 'root')+'">'+
      chapters+find+'</div>';
    const answers=(sid,row)=>{
      const after=row && (row.ref_id || row.id || row.num || row.title);
      if (row && !after) return '';
      return renderSectionQuestions(entries.filter(e=>e.tab===tab && e.section===sid && e.question.review_after===after));
    };
    const issues=projectIssues(session,item).filter(n=>!n.tab || n.tab===tab.id);
    const body=issues.filter(n=>!n.question).map(n=>discussionNote(n,true)).join('')+reviewBody(tab,tabs,answers);
    return {item,group,bar,body,entries,tab,tabs,issues};
  }

  function bindProjectReader(review,selectPage) {
    // Keep preparation notes separate from the answer and its reusable source.
    for (const note of review.issues.filter(n=>n.question)) {
      const q=review.entries.find(e=>e.question.id===note.question)?.question;
      if (!q) continue;
      const source=q.review_source_only && originalAnswerSources(q)[0];
      const block=source ? appEl.querySelector('[data-review-source="'+CSS.escape(source.id)+'"]') :
        appEl.querySelector('.section-questions [data-faq-id="'+CSS.escape(q.id)+'"]');
      const head=block?.querySelector(':scope > .leaf-row, :scope > .pillar-head');
      if (head) head.insertAdjacentHTML('afterend',discussionNote(note,q.review_source_only));
      else block?.insertAdjacentHTML('afterbegin',discussionNote(note,true));
    }
    appEl.querySelectorAll('[data-review-tab],[data-review-subtab]').forEach(btn=>{
      btn.onclick=()=>selectPage(btn.dataset.reviewSubtab || btn.dataset.reviewTab);
    });
    appEl.querySelectorAll('.trial-flow-line [data-jump-card]').forEach(btn=>{
      const dest=review.tabs.find(t=>t.cardId===review.tab.cardId && t.sourceTab===btn.dataset.jumpCard);
      if (dest) btn.onclick=()=>selectPage(dest.id);
    });
    const find=appEl.querySelector('[data-review-outline]');
    if (find) find.onclick=()=>showProjectQuestions(review.group,review);
    revealHorizontalButton(appEl.querySelector('[data-review-tab][aria-current="location"]'));
    const bar=appEl.querySelector('[data-project-reader]');
    if (bar && !bar.childElementCount) bar.hidden=true;
  }

  function projectReview(group,item) {
    const reader=state.faqReader || {};
    if (!item?.review_card || state.editMode || reader.key || reader.searching || reader.outline) return null;
    const tabs=reviewPages(item,state.data.cards);
    const tab=tabs.find(t=>t.id===reader.tabId) || tabs[0];
    return tab && projectReader(item,tabs,tab,book.byGroup.get(group.id),group);
  }

  function ownsAnswer(q) {
    return !q.review_source_only && q.review_answer_ref==null && !!q.body_html;
  }

  function renderFaqView() {
    appEl.style.removeProperty('--review-jump-height');
    closeHintOverlay(false);
    state.editTargets.clear();
    state.hintRegistry.clear();
    state.hintSeq = 0;
    appEl.dataset.cardId = 'faq';
    appEl.classList.toggle('is-edit-mode', state.editMode);

    const faqData = state.data?.faq || { groups: [], total_count: 0 };
    const allGroups = faqData.groups || [];
    const regularGroups = allGroups.filter(g => !isTopicFaqGroup(g));
    const topicGroups = allGroups.filter(g => isTopicFaqGroup(g) && !book.byGroup.has(g.id));
    const prepGroups = allGroups.filter(g => isPrepFaqGroup(g));
    const regularTotal = regularGroups.reduce((n, g) => n + (g.items || []).length, 0);

    const filterCard = state.faqFilterCardId ? state.cardMap.get(state.faqFilterCardId) : null;
    const isAllTopicsMode = !filterCard && state.activeFaqGroup === 'all-topics';
    const isAllPrepMode = !filterCard && state.activeFaqGroup === 'all-prep';
    const selectedGrp = (!filterCard && !isAllTopicsMode && !isAllPrepMode && state.activeFaqGroup && state.activeFaqGroup !== 'all')
      ? allGroups.find(g => g.id === state.activeFaqGroup)
      : null;
    const isTopicView = isAllTopicsMode || isAllPrepMode || isTopicFaqGroup(selectedGrp);

    const pageTitle = filterCard
      ? compactCardName(filterCard)
      : (isAllPrepMode
          ? '初面备战 · 专题'
          : (isAllTopicsMode
              ? '方法论专题'
              : (selectedGrp
                  ? (isTopicFaqGroup(selectedGrp) ? selectedGrp.title : `${selectedGrp.title} · 常见问题`)
                  : '面试常见问题')));
    const interview = hasProjectReview(selectedGrp);
    const chapter = interview ? interviewItemFor(selectedGrp, state.faqReader || {}) : null;
    const readingChapter = !state.editMode && chapter;
    const singleArticle = isInterviewArticle(readingChapter);
    const soloTopic = !interview && isTopicFaqGroup(selectedGrp) && selectedGrp.items.length === 1 && selectedGrp.items[0].children?.length
      ? selectedGrp.items[0] : null;
    const review = projectReview(selectedGrp, chapter);
    const topKickerText = filterCard ? '相关问答与方法' : (review ? entryName(selectedGrp,chapter) : readingChapter?.title || pageTitle);
    const mobileScene=isMob() && sessionGroup() ? book.current : null;
    mobHeadKicker.textContent=mobileScene ? sessionTitle(mobileScene) :
      isAllPrepMode || interview || isPrepFaqGroup(selectedGrp) ? '面试备战' :
        isTopicView ? '通用方法' : '常见问题';
    mobHeadTitle.textContent = readingChapter?.title || pageTitle;

    const totalDrafts = draftCountTotal();
    const faqDrafts = draftCountForCard('faq');
    const editBtnLabel = state.editMode
      ? '退出改稿'
      : (totalDrafts ? `改稿 · ${totalDrafts}` : '改稿');
    const editToggleBtn = `<button type="button" class="meta-action-btn${state.editMode ? ' is-edit-active' : (totalDrafts ? ' has-draft-dot' : '')}" id="btn-toggle-edit" aria-pressed="${state.editMode}">${ICO_EDIT}<span>${editBtnLabel}</span></button>`;
    const draftBannerHtml = state.editMode ? `
      <div class="draft-banner" role="status">
        <span class="draft-banner-txt">点问题旁的「改」，修改问题、提示或完整回答。${faqDrafts ? `（常见问题已暂存 ${faqDrafts} 处）` : ''}</span>
        <div class="draft-banner-acts">
          <button type="button" class="draft-banner-btn" id="btn-open-drafts-diff">查看差异${totalDrafts ? ` (${totalDrafts})` : ''}</button>
        </div>
      </div>
    ` : '';

    // Filter groups & items according to active group or linked card
    const visibleGroups = [];
    const allFaqDetailIds = [];
    const allFaqDocs = [];
    const seenDocIds = new Set();
    let visibleCount = 0;

    const candidateGroups = filterCard
      ? allGroups
      : (isAllPrepMode
          ? prepGroups
          : (isAllTopicsMode
              ? topicGroups
              : (selectedGrp ? [selectedGrp] : regularGroups)));

    for (const grp of candidateGroups) {
      const items = (grp.items || []).filter(it => {
        if (chapter) return it === chapter;
        if (!filterCard) return true;
        return (it.card_ids || []).includes(filterCard.card_id);
      });
      if (!items.length && !selectedGrp) continue;
      for (const it of items) {
        for (const did of (it.detail_ids || [])) {
          if (!allFaqDetailIds.includes(did)) allFaqDetailIds.push(did);
        }
        for (const doc of (it.related_docs || it.attached_docs || [])) {
          if (doc && doc.id && !seenDocIds.has(doc.id)) {
            allFaqDocs.push(doc);
            seenDocIds.add(doc.id);
          }
        }
      }
      visibleCount += items.length;
      // Edit only locally authored answers, never the body of a reused answer.
      const editable=state.editMode && !isMob() && chapter?.review_card
        ? items.map(it=>({...it,children:(it.children || []).filter(ownsAnswer)})) : items;
      visibleGroups.push({ ...grp, filteredItems: editable });
    }

    const answerJumps = [];
    // Mixed card results put the related sections next to the regular questions.
    const mixedCard = filterCard && visibleGroups.some(g => !isTopicFaqGroup(g));
    const indexOnly = isAllTopicsMode || isAllPrepMode || (filterCard && !mixedCard);
    const showTopicIndex = group => !state.editMode && indexOnly && isTopicFaqGroup(group);
    for (const g of visibleGroups) {
      for (const item of g.filteredItems) {
        const key = faqItemKey(g, item);
        if (!item.children?.length) answerJumps.push(faqJumpButton(item, key));
        else if (!showTopicIndex(g)) {
          for (const ch of item.children) {
            answerJumps.push(faqJumpButton(ch, key + ':c:' + ch.id, '', interview && ch.review_tab && !state.editMode));
          }
        }
      }
    }
    if (readingChapter?.review_card && !review) {
      answerJumps.unshift('<button type="button" data-review-overview>项目总览</button>');
    }
    const hasReturnToCard = Boolean(state.returnCardToFaqCtx);

    const stickyBarHtml = !singleArticle && answerJumps.length ? `
      <div class="sticky-nav-bar faq-reader-bar" id="card-sticky-nav">
        ${hasReturnToCard ? `<button type="button" class="faq-return" data-action="back-from-faq" title="返回 ${esc(state.returnCardToFaqCtx.label)}">← 返回原卡</button>` : ''}
        <nav class="faq-jumps" aria-label="直达答法">${answerJumps.join('')}</nav>
        <button type="button" class="faq-mode" data-faq-toggle>全部提纲</button>
        ${state.editMode && totalDrafts ? `<button type="button" class="faq-quick-edit" data-action="open-diff">差异 (${totalDrafts})</button>` : ''}
        <button type="button" class="faq-quick-edit" data-action="toggle-edit" aria-label="当前页${editBtnLabel}" title="${editBtnLabel}" aria-pressed="${state.editMode}">${ICO_EDIT}</button>
        <button type="button" class="faq-top" data-scroll-top aria-label="回到顶部" title="回到顶部">${ICO_TRI}</button>
      </div>` : '';

    const filterBarHtml = filterCard && visibleCount ? `
      <div class="faq-filter-bar">
        <span class="faq-filter-txt">${mixedCard ? `共 ${answerJumps.length} 道题` : `共 ${visibleCount} 项`}</span>
        <button type="button" class="faq-filter-clear" data-clear-faq-filter>查看全部常见问题（${regularTotal}）</button>
      </div>
    ` : '';

    let soloHeading = '';
    let soloLinks = '';
    let bodyHtml = '';
    if (readingChapter && !singleArticle && !review) {
      const links = !readingChapter.interview_answers && renderLeafJumps(readingChapter, true);
      const goal = readingChapter.goal || readingChapter.cue;
      soloHeading = (goal ? `<p class="faq-topic-goal">${formatFaqIntroHtml(goal)}</p>` : '')
        + (links ? `<div class="faq-related">关联项目 ${links}</div>` : '');
    }
    if (review) {
      bodyHtml = review.body;
    } else if (visibleCount === 0) {
      const emptyScopeName = filterCard
        ? `「${compactCardName(filterCard)}」`
        : (selectedGrp ? `「${selectedGrp.title}」分类下` : '当前题库');
      bodyHtml = `
        <div class="faq-empty-box">
          <h2 class="faq-empty-title">${esc(emptyScopeName)}还没有收录常见问题</h2>
          <button type="button" class="faq-filter-clear" data-clear-faq-filter>查看全部常见问题</button>
        </div>
      `;
    } else {
      let secIdx = 0;
      bodyHtml = visibleGroups.filter(g => g.filteredItems.length > 0).map(grp => {
        const curSecIdx = secIdx++;
        const itemsHtml = grp.filteredItems.map((it, i) => {
          const num = it.num || `Q${i + 1}`;
          if (it.children && it.children.length) {
            const pKey = faqItemKey(grp, it);
            if (showTopicIndex(grp)) {
              return `<article class="faq-index-topic">
                <button type="button" class="faq-index-title" data-topic-group="${esc(grp.id)}" ${grp.items.length > 1 ? `data-answer-key="${esc(pKey + ':c:' + it.children[0].id)}"` : ''}>${esc(it.title)} ${ICO_TRI}</button>
                <p>${formatFaqIntroHtml(it.goal || it.cue)}</p>
                <div class="faq-index-links">${it.children.map(ch => faqJumpButton(ch, pKey + ':c:' + ch.id, grp.id)).join('')}</div>
              </article>`;
            }
            state.editTargets.set(pKey, {
              key: pKey,
              cardId: 'faq',
              cardTitle: '常见问题',
              tabId: grp.id,
              tabLabel: grp.short || grp.title,
              sectionId: 'faq',
              sectionLabel: grp.short || grp.title,
              targetType: 'pillar',
              isFaqTopic: true,
              targetLabel: `专题 ${num}`,
              before: { title: it.title || '', goal: it.goal || it.cue || '' },
            });
            const pDraft = state.editMode ? getDraftForKey(pKey) : null;
            const topicJumps = renderLeafJumps(it, true);
            const topicOrganic = renderOrganicLinks(it);
            const isEditingTopicHead = Boolean(state.editMode && state.activeEditKey === pKey);
            const childrenHtml = it.children.map((ch, cIdx) => {
              const chId = ch.id || `c${cIdx + 1}`;
              const rawNum = ch.num !== undefined && ch.num !== null && String(ch.num).trim() !== ''
                ? String(ch.num).trim()
                : String(cIdx);
              const entry = singleArticle
                ? { ...ch, jump_tabs: [...(it.jump_tabs || []), ...(ch.jump_tabs || [])] }
                : ch;
              return renderLeaf(entry, true, rawNum, {
                cardId: 'faq',
                cardTitle: '常见问题',
                tabId: grp.id,
                tabLabel: grp.short || grp.title,
                sectionId: 'faq',
                sectionLabel: `${grp.short || grp.title} · ${num}`,
                key: `${pKey}:c:${chId}`,
                targetType: 'faq_child',
              });
            }).join('');

            const headHtml = isEditingTopicHead
              ? `<div class="faq-topic-editing">${renderInlineEditor(pKey)}</div>`
              : (() => {
                  const dispTitle = pDraft?.fields?.title?.after ?? (it.title || '');
                  const dispGoal = pDraft?.fields?.goal?.after ?? (it.goal || it.cue || '');
                  const badge = (state.editMode && pDraft) ? '<span class="draft-badge">草稿</span>' : '';
                  const editBtn = state.editMode
                    ? `<button type="button" class="inline-edit-trigger" data-start-edit="${esc(pKey)}">${pDraft ? '续改' : '改'}</button>`
                    : '';
                  const noteHtml = (state.editMode && pDraft?.note)
                    ? `<div class="draft-note-line">批注：${esc(pDraft.note)}</div>`
                    : '';
                  const links = topicJumps ? `<div class="faq-related">关联项目 ${topicJumps}</div>` : '';
                  if (it === soloTopic) soloLinks = links;
                  return `<div class="faq-topic-heading">
                    <div class="title-row"><h2>${esc(dispTitle)}${badge}</h2>${editBtn}</div>
                    ${dispGoal ? `<p class="faq-topic-goal">${formatFaqIntroHtml(dispGoal)}</p>` : ''}
                    ${it === soloTopic ? '' : links}
                    ${noteHtml}
                  </div>`;
                })();

            if (it === soloTopic) soloHeading = headHtml;
            const compact = mixedCard && isTopicFaqGroup(grp) && !state.editMode;
            return `<div class="faq-topic${pDraft ? ' has-draft' : ''}" data-faq-id="${esc(it.id)}" data-edit-key="${esc(pKey)}">
              ${it === soloTopic || it === readingChapter || compact ? '' : headHtml}
              ${topicOrganic}
              <div class="faq-topic-children">${childrenHtml}</div>
            </div>`;
          }
          return renderLeaf(it, true, num, {
            cardId: 'faq',
            cardTitle: '常见问题',
            tabId: grp.id,
            tabLabel: grp.short || grp.title,
            sectionId: 'faq',
            sectionLabel: grp.short || grp.title,
            key: faqItemKey(grp, it),
            targetType: 'faq_item',
          });
        }).join('');
        return `<section class="sec-block faq-sec${curSecIdx === 0 ? ' is-first' : ''}" data-sec-anchor="sec-${curSecIdx}" data-sec-label="${esc(grp.title)}">
          ${selectedGrp ? '' : `<h2 class="faq-group-title">${esc(grp.short || grp.title)}
            ${mixedCard && isTopicFaqGroup(grp) && !state.editMode
              ? `<button type="button" class="faq-open-topic" data-topic-group="${esc(grp.id)}">查看完整专题 ↗</button>` : ''}
          </h2>`}
          ${itemsHtml}
        </section>`;
      }).join('');
    }

    appEl.innerHTML = `
      <header${interview && !state.editMode ? ` data-interview-title="${esc(pageTitle)}"` : ''}>
        <div class="top-meta">
          <div class="top-meta-left">
            <h1 class="faq-context">${mobileScene && review ?
              studyLink(studyUrl(mobileScene),sessionTitle(mobileScene),'mobile-scene-title') :
              esc(topKickerText)}</h1>
            ${hasReturnToCard ? `<button type="button" class="back-resume-btn" data-action="back-from-faq">← 返回 ${esc(state.returnCardToFaqCtx.label)}</button>` : ''}
          </div>
          <div class="top-actions">
            ${review && (isMob() || !chapter.children?.some(ownsAnswer)) ? '' : editToggleBtn}
            <button type="button" class="meta-action-btn btn-sim-open" id="btn-sim-open">${ICO_PHONE}<span>手机预览</span></button>
          </div>
        </div>
        ${filterCard ? `<div class="title-row"><h2>${esc(pageTitle)}</h2></div>` : ''}
        ${soloHeading}
        ${!selectedGrp && !filterCard ? `<button type="button" class="faq-mobile-switch" data-topic-group="${isAllTopicsMode ? 'all' : 'all-topics'}">${isAllTopicsMode ? '常见问题' : '方法论专题'} ${ICO_TRI}</button>` : ''}
      </header>
      ${filterBarHtml}
      ${review ? review.bar : stickyBarHtml}
      ${draftBannerHtml}
      ${bodyHtml}
      ${soloLinks}
    `;

    // Sync mobile scrolled header actions
    const mobBackBtn = hasReturnToCard
      ? `<button type="button" class="mob-head-btn" data-action="back-from-faq">← 返回${state.returnCardToFaqCtx.shortCode ? ' ' + esc(state.returnCardToFaqCtx.shortCode) : ''}</button>`
      : '';
    const mobDiffBtn = (state.editMode && totalDrafts)
      ? `<button type="button" class="mob-head-btn is-diff" data-action="open-diff">差异 (${totalDrafts})</button>`
      : '';
    mobHeadActs.innerHTML = `
      ${mobBackBtn}
      ${mobDiffBtn}
      <button type="button" class="mob-head-btn${state.editMode ? ' is-edit-active' : (totalDrafts ? ' has-draft-dot' : '')}" data-action="toggle-edit" aria-pressed="${state.editMode}">${ICO_EDIT}<span>${state.editMode ? '退出' : (totalDrafts ? `改稿·${totalDrafts}` : '改稿')}</span></button>
    `;

    if (isMob() && review) mobHeadActs.replaceChildren();

    const faqPseudoCard = {
      card_id: 'faq',
      isFaqView: true,
      detail_ids: review?.tab.card.detail_ids || allFaqDetailIds,
      attached_docs: review?.tab.card.attached_docs || allFaqDocs,
    };
    mobHeadActs.querySelectorAll('[data-action="back-from-faq"]').forEach(btn => {
      btn.onclick = () => restoreCardFromFaq();
    });
    mobHeadActs.querySelectorAll('[data-action="toggle-edit"]').forEach(btn => {
      btn.onclick = () => toggleEditMode(faqPseudoCard);
    });
    mobHeadActs.querySelectorAll('[data-action="open-diff"]').forEach(btn => {
      btn.onclick = () => openDraftDiffDrawer();
    });

    appEl.querySelectorAll('[data-action="back-from-faq"]').forEach(btn => {
      btn.onclick = () => restoreCardFromFaq();
    });
    appEl.querySelectorAll('[data-clear-faq-filter]').forEach(btn => {
      btn.onclick = () => selectFaq({ groupId: 'all', preserveReturnCard: Boolean(state.returnCardToFaqCtx) });
    });

    projectControls(review);
    bindCardInteractions(faqPseudoCard);
    bindFaqReader(singleArticle);
    mountReferences();
    bindProjectFollowups(readingChapter);
    // In live interview mode navigation belongs to the question, not its progress log.
    if (readingChapter?.interview_answers || readingChapter?.review_home) {
      appEl.querySelectorAll('.leaf > .faq-related, .leaf > .faq-extras:not(:has(.organic-details))').forEach(el=>el.hidden=true);
    }
    if (readingChapter?.review_home) {
      const home=appEl.querySelector('.leaf-body');
      home?.classList.add('interview-home');
      mountStudyHome(home,selectedGrp);
    }
    if (isMob() && readingChapter && !readingChapter.review_home && selectedGrp.items.some(it=>it.review_home)) {
      const tools = appEl.querySelector('header .top-actions');
      const home = document.createElement('button');
      home.type='button';
      home.className='meta-action-btn interview-home-link';
      home.textContent='回到总览';
      home.onclick=()=>isMob()?selectFaq({groupId:selectedGrp.id}):visit(studyUrl(book.current),false);
      tools.prepend(home);
    }
    if (review) {
      markInterviewItem(faqItemKey(selectedGrp, review.item));
      bindProjectReader(review,key=>openInterviewItem(selectedGrp.id,review.item.id,key));
    }
    const overview = appEl.querySelector('[data-review-overview]');
    if (overview) {
      const tabs = reviewPages(chapter,state.data.cards);
      const entry = sectionQuestions(chapter,tabs).find(e => e.question.id === refIndex.byEdit.get(state.faqReader?.key)?.item.id);
      if (entry) {
        overview.title='回到项目 · '+entry.tab.short;
        overview.textContent = '回到项目 · ' + (isMob()?entry.tab.short:entry.tab.short.split('：')[0]);
        overview.onclick = () => gotoProjectQuestion(selectedGrp,chapter,entry);
      } else overview.onclick = () => openInterviewItem(selectedGrp.id, chapter.id);
    }
  }

  function renderResumeView() {
    if (!isMob()) sbNav.replaceChildren();
    const doc=selectedResume(desk.resumeId);
    if (doc) return renderResumeStudy(doc);
    viewMarkup('<section class="local-start"><h1>还没有简历</h1><p>把准备投递的简历发给你的 AI 助手。没有简历也能先聊项目。</p>'+
      opener('请帮我整理这份简历，找出每段经历对应的项目，保留我写的原话。')+'</section>','resume');
  }


  function rerenderCardPreservingView(card, focusKey = '') {
    const prevScroll = mainWrap.scrollTop;
    const closingEditor = state.view === 'faq' && !state.activeEditKey
      ? appEl.querySelector('.faq-sec .leaf.is-editing') : null;
    const openKeys = new Set(
      [...appEl.querySelectorAll('.leaf.is-open[data-edit-key]')].map(el => el.dataset.editKey)
    );
    const openPendingSecs = new Set(
      [...appEl.querySelectorAll('.sec-block.is-pending-rewrite')]
        .filter(sec => {
          const pb = sec.querySelector('.sec-pending-body');
          return pb && !pb.hidden;
        })
        .map(sec => sec.dataset.secAnchor)
    );
    if (state.view === 'faq' || card?.isFaqView) {
      renderFaqView();
    } else {
      renderCardView(card || state.cardMap.get(state.activeCardId));
    }
    decorateDesktop();
    if (openPendingSecs.size) {
      appEl.querySelectorAll('.sec-block.is-pending-rewrite').forEach(sec => {
        if (openPendingSecs.has(sec.dataset.secAnchor)) {
          const pb = sec.querySelector('.sec-pending-body');
          const pBtn = sec.querySelector('[data-toggle-pending-sec]');
          const expBtn = sec.querySelector('[data-expand-sec]');
          if (pb) pb.hidden = false;
          if (pBtn) {
            pBtn.textContent = '收起旧稿';
            pBtn.setAttribute('aria-expanded', 'true');
          }
          if (expBtn) expBtn.hidden = false;
        }
      });
    }
    if (state.view === 'faq') {
      const editing = appEl.querySelector('.faq-sec .leaf.is-editing');
      if (editing) editing.dataset.prevScroll = String(prevScroll);
    } else if (openKeys.size) {
      appEl.querySelectorAll('.leaf[data-edit-key]').forEach(leaf => {
        if (openKeys.has(leaf.dataset.editKey)) {
          leaf.classList.add('is-open');
          const body = leaf.querySelector('.leaf-body');
          const btn = leaf.querySelector('.leaf-btn');
          if (body) body.hidden = false;
          if (btn) btn.setAttribute('aria-expanded', 'true');
          syncSectionToggleLabel(leaf.closest('.sec-block'));
        }
      });
      appEl.querySelectorAll('.sec-block').forEach(sec => syncSectionToggleLabel(sec));
    }
    mainWrap.scrollTop = Number(closingEditor?.dataset.prevScroll ?? prevScroll);
    updateScrolledHeader();
    if (focusKey) {
      const form = appEl.querySelector(`.draft-editor[data-draft-form="${CSS.escape(focusKey)}"]`);
      const firstField = form?.querySelector('input[type="text"], textarea');
      if (firstField) firstField.focus({ preventScroll: true });
    }
  }

  function draftText(key) {
    const labels={lead:'项目介绍',overview:'段落介绍',title:'标题',cue:'收起时的提示',
      goal:'小节说明',body_text:'正文',note:'给助手的备注'};
    const hint=key.match(/^hint::(.+?)::(title|body_text)$/);
    return hint?'问号「'+hint[1]+'」'+labels[hint[2]]:labels[key] || key;
  }

  function draftSummary(fields,note,changedOnly=false) {
    const rows=Object.entries(fields).filter(([,pair])=>!changedOnly || pair.before!==pair.after)
      .map(([name,pair])=>draftText(name)+'\n'+(pair.after || '（留空）'));
    if (note) rows.push(draftText('note')+'\n'+note);
    return rows.join('\n\n');
  }

  // Reading a parallel change is not consent to replace it. Keep the form's original
  // version until the reader explicitly reopens the latest content.
  async function showDraftProblem(form,key,message,fields,note,lookUp) {
    const error=form.querySelector('[data-de-err]');
    if (!error || !form.isConnected) return;
    error.hidden=false;
    error.innerHTML='<p role="alert">'+esc(message)+'</p>';
    const messageNode=error.firstElementChild;
    const mine=draftSummary(fields,note,true);
    if (mine) error.insertAdjacentHTML('beforeend','<div class="unsaved-copy">'+
      opener(mine,'复制我的输入')+'<p role="status">'+
      (lookUp?'先复制要保留的文字，再打开最新草稿核对。':'可以先复制一份，连接恢复后再暂存。')+'</p></div>');
    // If the reader continues typing after an error, never copy the stale attempt.
    const recovery=error.querySelector('.unsaved-copy');
    if (recovery) form.oninput=()=>{
      if (!recovery.isConnected) return;
      const now=new FormData(form);
      const changes=Object.fromEntries(Object.entries(fields).map(([name,pair])=>
        [name,{before:pair.before,after:now.get(name) ?? pair.after}]));
      const next=draftSummary(changes,now.get('note'),true);
      recovery.hidden=!next;
      recovery.querySelector('.starter p').textContent=next;
      const button=recovery.querySelector('[data-copy]');
      clearTimeout(button._copyReset);
      button.innerHTML=notesIcon('copy')+'<span>复制我的输入</span>';
      recovery.querySelector('[role=status]').textContent='输入有变化，记得重新复制。';
    };
    error.scrollIntoView({block:'nearest'});
    if (!lookUp) return;
    try {
      const res=await deskFetch('/api/drafts');
      if (!res.ok || !error.isConnected || error.hidden) return;
      const latest=(await res.json()).edits?.[key];
      if (!latest || !messageNode.isConnected || error.hidden) return;
      error.insertAdjacentHTML('beforeend','<details class="parallel-copy"><summary>查看另一个窗口暂存的文字</summary>'+
        '<pre>'+esc(draftSummary(latest.fields,latest.note))+'</pre></details>');
    } catch { /* Input and its copy action remain available while offline. */ }
  }

  async function draftFailure(response) {
    const info=await response.json().catch(()=>null);
    if (response.status===403) return '本机链接已失效。请让助手重新打开工作台。';
    return info?.error || '工作台暂时无法读取。请稍后重试。';
  }

  function draftNotice(message) {
    const notice=!drawer.hidden && dBody.querySelector('[data-draft-status]') ||
      appEl.querySelector('.draft-editor [data-de-err]') || appEl.querySelector('.draft-banner-txt');
    if (!notice) return;
    notice.hidden=false;
    notice.textContent=message;
    notice.setAttribute('role','alert');
    notice.scrollIntoView({block:'nearest'});
  }

  function requestDraftRemoval(button,all,run) {
    if (state.editSaving) return;
    const host=button.closest('.draft-editor,.dd-item,.dd-tip');
    if (!host || host.querySelector('.draft-confirm')) return;
    host.closest('.drawer-body')?.querySelector('[data-draft-keep]')?.click();
    const box=document.createElement('div');
    box.className='draft-confirm';
    box.setAttribute('role','group');
    box.setAttribute('aria-label',all?'清空全部草稿':'移除这一处草稿');
    const which=all?'全部 '+draftCountTotal()+' 处草稿':'这一处草稿';
    box.innerHTML='<p>移除'+which+'？正式版不变，未收录的修改将无法找回。</p>'+
      '<button type="button" class="de-btn" data-draft-keep>保留草稿</button>'+
      '<button type="button" class="de-btn is-danger" data-draft-remove>确认移除</button>';
    button.hidden=true;
    if (host.matches('.dd-item')) host.querySelector('.dd-item-acts').after(box);
    else host.append(box);
    const keep=box.querySelector('[data-draft-keep]');
    const discard=box.querySelector('[data-draft-remove]');
    const close=()=>{
      box.remove();
      button.hidden=false;
      if (button.isConnected && !button.closest('[hidden]')) button.focus({preventScroll:true});
    };
    keep.onclick=close;
    box.onkeydown=e=>{
      if (e.key==='Escape') {e.preventDefault();e.stopPropagation();close();}
    };
    discard.onclick=async()=>{
      if (state.editSaving) return;
      keep.disabled=discard.disabled=true;
      try { await run(); }
      finally { close(); }
    };
    keep.focus();
  }

  async function saveDraftFromForm(card, form, key) {
    if (state.editSaving) return;
    const meta = state.editTargets.get(key);
    if (!meta) return;
    const errEl = form.querySelector('[data-de-err]');
    const saveBtn = form.querySelector('[data-de-save]');
    form.oninput=null;
    errEl.hidden=true;
    errEl.removeAttribute('role');
    errEl.replaceChildren();

    const fd = new FormData(form);
    const note = String(fd.get('note') || '').trim();
    const fields = {};
    if (meta.targetType === 'lead') {
      fields.lead = {
        before: meta.before.lead,
        after: String(fd.get('lead') || '').trim(),
        before_html: meta.before.lead_html || '',
      };
    } else if (meta.targetType === 'overview') {
      fields.overview = { before: meta.before.overview, after: String(fd.get('overview') || '').trim() };
    } else if (meta.targetType === 'pillar') {
      fields.title = { before: meta.before.title, after: String(fd.get('title') || '').trim() };
      fields.goal = { before: meta.before.goal, after: String(fd.get('goal') || '').trim() };
    } else if (meta.isOpenMode) {
      fields.title = { before: meta.before.title, after: String(fd.get('title') || '').trim() };
      fields.body_text = {
        before: meta.before.body_text,
        after: String(fd.get('body_text') || '').trim(),
        before_html: meta.before.body_html || '',
      };
    } else {
      fields.title = { before: meta.before.title, after: String(fd.get('title') || '').trim() };
      fields.cue = { before: meta.before.cue, after: String(fd.get('cue') || '').trim() };
      fields.body_text = {
        before: meta.before.body_text,
        after: String(fd.get('body_text') || '').trim(),
        before_html: meta.before.body_html || '',
      };
    }

    // Collect any L2.5 inline hint sub-fields rendered inside the form
    form.querySelectorAll('[data-hint-card]').forEach(cardEl => {
      const hk = cardEl.dataset.hintCard || '';
      if (!hk) return;
      const b = meta.before.hints?.[hk] || { title: hk, body_text: '', body_html: '' };
      const tVal = String(fd.get(`hint::${hk}::title`) || '').trim();
      const bVal = String(fd.get(`hint::${hk}::body_text`) || '').trim();
      fields[`hint::${hk}::title`] = { before: b.title, after: tVal };
      fields[`hint::${hk}::body_text`] = { before: b.body_text, after: bVal, before_html: b.body_html || '' };
    });

    state.editSaving = true;
    const inputs=[...form.querySelectorAll('input,textarea')];
    inputs.forEach(el=>el.readOnly=true);
    if (saveBtn) { saveBtn.disabled = true; saveBtn.textContent = '暂存中…'; }
    try {
      const resp = await deskFetch('/api/drafts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({
          key,
          revision:acceptedVersion,base:form.dataset.draftBase || null,
          card_id: meta.cardId,
          card_title: meta.cardTitle,
          tab_id: meta.tabId,
          tab_label: meta.tabLabel,
          section_id: meta.sectionId,
          section_label: meta.sectionLabel,
          target_type: meta.targetType,
          target_label: meta.targetLabel,
          fields,
          note,
        }),
      });
      if (!resp.ok) {
        throw new Error(await draftFailure(resp));
      }
      const res = await resp.json();
      if (res.edit) state.draftEdits[key] = res.edit;
      else delete state.draftEdits[key];
      state.activeEditKey = null;
      rerenderCardPreservingView(card);
      appEl.querySelector('[data-start-edit="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
    } catch (err) {
      const message=localMessage(err);
      const changed=message.includes('另一个窗口');
      showDraftProblem(form,key,changed?'另一个窗口改动了这份草稿。这次没能暂存，你的输入还在。':
        '暂存未完成，输入还在。'+message,fields,note,changed);
    } finally {
      inputs.forEach(el=>el.readOnly=false);
      if (saveBtn) { saveBtn.disabled = false; saveBtn.textContent = '暂存草稿'; }
      state.editSaving = false;
    }
  }

  async function revertSingleDraft(key, card = null) {
    if (state.editSaving) return false;
    state.editSaving=true;
    try {
      const base=encodeURIComponent(getDraftForKey(key)?.token || '');
      const resp=await deskFetch('/api/drafts?key='+encodeURIComponent(key)+'&base='+base,{method:'DELETE'});
      if (!resp.ok) throw new Error(await draftFailure(resp));
      delete state.draftEdits[key];
      if (state.activeEditKey === key) state.activeEditKey = null;
      if (card) rerenderCardPreservingView(card);
      else if (state.view === 'faq') rerenderCardPreservingView({ isFaqView: true });
      else if (state.view === 'card') rerenderCardPreservingView(state.cardMap.get(state.activeCardId));
      return true;
    } catch (err) {
      draftNotice('未能移除。'+localMessage(err)+' 请重新打开本页核对。');
      return false;
    } finally { state.editSaving=false; }
  }

  async function clearAllDrafts() {
    if (!draftCountTotal() || state.editSaving) return;
    state.editSaving=true;
    try {
      // The server checks the whole-list token on DELETE. First ensure that
      // every matching item is the same version the user actually reviewed.
      const check=await deskFetch('/api/drafts');
      if (!check.ok) throw new Error(await draftFailure(check));
      const latest=await check.json();
      if (Object.keys(latest.edits).length!==draftCountTotal() ||
          Object.entries(latest.edits).some(([k,e])=>!getDraftForKey(k) || getDraftForKey(k).token!==e.token))
        throw new Error('另一个窗口已更新草稿，请重新打开本页核对。');
      const token=encodeURIComponent(latest.token || '');
      const resp = await deskFetch('/api/drafts?all=1&at='+token, { method: 'DELETE' });
      if (!resp.ok) throw new Error(await draftFailure(resp));
      state.draftEdits = {};
      state.activeEditKey = null;
      closeDrawer(false);
      if (state.view === 'faq') rerenderCardPreservingView({ isFaqView: true });
      else if (state.view === 'card') rerenderCardPreservingView(state.cardMap.get(state.activeCardId));
    } catch (err) {
      draftNotice('未能清空。'+localMessage(err));
    } finally { state.editSaving=false; }
  }

  // Mark a localized substitution only when there is shared context. Rendering
  // the original strings intact keeps the comparison selectable and copyable.
  function compareDraftField(before,after) {
    const a=Array.from(before || ''), b=Array.from(after || '');
    let head=0, tail=0;
    while (head<a.length && head<b.length && a[head]===b[head]) head++;
    while (tail+head<a.length && tail+head<b.length && a.at(-tail-1)===b.at(-tail-1)) tail++;
    const render=parts=>{
      if (!parts.length) return '<span class="dd-no-text">（空）</span>';
      const end=parts.length-tail;
      if (head===end || head+tail<Math.max(4,parts.length*.25)) return esc(parts.join(''));
      return esc(parts.slice(0,head).join(''))+'<mark>'+esc(parts.slice(head,end).join(''))+
        '</mark>'+esc(parts.slice(end).join(''));
    };
    return [render(a),render(b)];
  }

  function draftComparison(entry,readingOnly) {
    const subject=entry.card_title?.split('｜')[0] || entry.card_id;
    const path=[subject,entry.tab_label,entry.section_label].filter(Boolean).join(' · ');
    const actual=state.editTargets.get(entry.key)?.before?.title || refIndex.byEdit.get(entry.key)?.title;
    const title=entry.fields?.title?.before || actual || entry.target_label || '暂存的段落';
    const fields=Object.entries(entry.fields || {}).map(([name,value])=>{
      const [before,after]=compareDraftField(value.before,value.after);
      return '<div class="dd-field"><div class="dd-flbl">'+esc(draftText(name))+'</div>'+
        '<div class="dd-before"><span class="dd-tag">原文</span><pre class="dd-pre">'+before+'</pre></div>'+
        '<div class="dd-after"><span class="dd-tag is-after">草稿</span><pre class="dd-pre">'+after+'</pre></div></div>';
    }).join('');
    const ask='请帮我核对面试手记里「'+path+'」的「'+title+'」这处暂存。'+
      '对照原文说清我改了什么，先别把其他草稿一起收录。';
    const actions=readingOnly?'':'<div class="dd-item-acts">'+
      '<button type="button" class="dd-act" data-dd-jump="'+esc(entry.card_id)+'" data-dd-tab="'+esc(entry.tab_id || '')+
      '" data-dd-key="'+esc(entry.key)+'">'+notesIcon('note')+'继续修改</button>'+
      (!demo?'<details class="dd-conversation"><summary>交给助手核对'+notesIcon('down')+'</summary>'+opener(ask)+'</details>':'')+
      '<button type="button" class="dd-act is-danger" data-dd-revert="'+esc(entry.key)+'">移除这处草稿</button></div>';
    return '<article class="dd-item"><header class="dd-item-head"><div class="dd-loc">'+esc(path)+'</div>'+
      '<h3>'+esc(title)+'</h3></header>'+fields+
      (entry.note?'<div class="dd-note"><b>给助手的备注</b> '+esc(entry.note)+'</div>':'')+
      actions+'</article>';
  }

  async function reloadDraftList(button) {
    if (state.editSaving || editorChanged() || !button.isConnected) return;
    button.disabled=true;
    try {
      const response=await deskFetch('/api/drafts');
      if (!response.ok) throw new Error(await draftFailure(response));
      const latest=await response.json();
      if (drawer.hidden || !button.isConnected || state.editSaving || editorChanged()) return;
      state.draftEdits=latest.edits;
      rerenderCardPreservingView(state.cardMap.get(state.activeCardId));
      openDraftDiffDrawer();
      const refresh=dBody.querySelector('[data-draft-refresh]');
      if (refresh) {
        refresh.textContent='已更新';
        refresh.focus({preventScroll:true});
        setTimeout(()=>refresh.textContent='重新读取',2200);
      }
    } catch (err) {
      if (button.isConnected && !drawer.hidden) draftNotice(localMessage(err));
    } finally { button.disabled=false; }
  }

  function openDraftDiffDrawer() {
    state.drawerReqSeq+=1;
    const entries=Object.values(state.draftEdits || {})
      .sort((a,b)=>String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
    const readingOnly=editorChanged() || state.editSaving;
    dBody.classList.remove('prose');
    dDocTabs.hidden=dToc.hidden=true;
    dMeta.hidden=false;
    dMeta.textContent=demo?'示例中的改动只在当前页面保留，刷新后还原。':'暂存的内容还没写入正式记录。';
    dKicker.textContent='工作台 · 草稿箱';
    dTitle.textContent=entries.length?'暂存的修改（'+entries.length+' 处）':'还没有暂存的草稿';
    const tip=readingOnly?'正在输入的文字还没有暂存。可以先对照已有草稿，关闭这个窗口后继续写。':
      !entries.length?'点段落旁的「改」，写完后点「暂存草稿」。再打开这里，就能逐句对照。':
      demo?'对照原文和草稿，试试继续修改或移除其中一处。':
      '先对照原文。要保留哪一处，回到对话告诉助手。';
    dBody.innerHTML='<div class="dd-tip"><span>'+esc(tip)+'</span>'+
      (!demo && !readingOnly?'<button type="button" class="dd-act" data-draft-refresh aria-live="polite">重新读取</button>':'')+
      (entries.length>1 && !readingOnly?'<button type="button" class="de-btn is-danger" id="dd-clear-all">清空全部草稿</button>':'')+
      '</div><div data-draft-status role="status" hidden></div>'+
      '<div class="dd-list">'+entries.map(e=>draftComparison(e,readingOnly)).join('')+'</div>';
    dFoot.hidden=!isMob();
    dPrev.style.visibility=dNext.style.visibility='hidden';
    dCounter.textContent='';
    showDrawerShell(true);

    const refresh=dBody.querySelector('[data-draft-refresh]');
    if (refresh) refresh.onclick=()=>reloadDraftList(refresh);
    const clearBtn=document.getElementById('dd-clear-all');
    if (clearBtn) clearBtn.onclick=()=>requestDraftRemoval(clearBtn,true,clearAllDrafts);
    dBody.querySelectorAll('[data-dd-revert]').forEach(btn=>{
      btn.onclick=()=>requestDraftRemoval(btn,false,async()=>{
        if (await revertSingleDraft(btn.dataset.ddRevert) && !drawer.hidden && btn.isConnected) openDraftDiffDrawer();
      });
    });
    dBody.querySelectorAll('[data-dd-jump]').forEach(btn => {
      btn.onclick = () => {
        if (state.editSaving) return;
        const cid = btn.dataset.ddJump;
        const tid = btn.dataset.ddTab;
        const key = btn.dataset.ddKey;
        closeDrawer(false);
        state.editMode = true;
        state.activeEditKey = key;
        if (cid === 'faq') {
          const faqGrpId = tid || (key ? key.split('::')[1] : '');
          selectFaq({ groupId: resolveFaqNavGroupForId(faqGrpId), editKey: key });
          return;
        }
        if (tid && tid !== 'root') state.activeTabByCard[cid] = tid;
        selectCard(cid);
        const form=appEl.querySelector('.draft-editor[data-draft-form="'+CSS.escape(key)+'"]');
        if (form) {
          form.scrollIntoView({block:'start'});
          form.querySelector('input,textarea')?.focus({preventScroll:true});
        }
      };
    });
  }

  function toggleEditMode(card) {
    if (preview) return;
    const chapter=!isMob() && currentProject();
    if (chapter?.review_card && !state.editMode) {
      const ask=new URLSearchParams(location.hash.split('?')[1]).get('ask');
      const group=state.data.faq.groups.find(g=>g.id===state.activeFaqGroup);
      const owned=chapter.children?.filter(ownsAnswer) || [];
      const target=owned.find(q=>q.id===ask || q.id+'-more'===ask) ||
        owned.find(q=>q.review_tab===state.faqReader?.tabId) || owned[0];
      if (!target) return;
      rememberReading();
      desk.editOrigin={hash:location.hash,topic:chapter.id};
      state.editMode=true;
      state.faqReader={projectId:chapter.id,key:questionKey(group,chapter,target)};
      renderAll();
      mainWrap.scrollTop=0;
      updateScrolledHeader();
      return;
    }
    if (state.editMode && chapter?.review_card && desk.editOrigin?.topic===chapter.id) {
      const origin=desk.editOrigin.hash;
      desk.editOrigin=null;
      state.editMode=false;
      state.activeEditKey=null;
      history.replaceState(null,'',origin);
      // The edit menu is above the fold. If the reader had to return to
      // the header, land back at the addressed question on leaving edit mode.
      displayRoute(!origin.includes('?ask=') || desk.places.get(origin)?.top>0);
      return;
    }
    state.editMode = !state.editMode;
    if (!state.editMode) state.activeEditKey = null;
    rerenderCardPreservingView(card);
  }

  function bindCardInteractions(card) {
    const toggleEditBtn = document.getElementById('btn-toggle-edit');
    if (toggleEditBtn) toggleEditBtn.onclick = () => toggleEditMode(card);
    appEl.querySelectorAll('[data-action="toggle-edit"]').forEach(btn => {
      btn.onclick = () => toggleEditMode(card);
    });

    const diffBtn = document.getElementById('btn-open-drafts-diff');
    if (diffBtn) diffBtn.onclick = () => openDraftDiffDrawer();
    appEl.querySelectorAll('[data-action="open-diff"]').forEach(btn => {
      btn.onclick = () => openDraftDiffDrawer();
    });

    appEl.querySelectorAll('[data-scroll-top]').forEach(btn => {
      btn.onclick = () => mainWrap.scrollTo({ top: 0, behavior: readingMotion() });
    });

    appEl.querySelectorAll('[data-jump-sec]').forEach(btn => {
      btn.onclick = () => scrollToSection(btn.dataset.jumpSec);
    });

    appEl.querySelectorAll('[data-start-edit]').forEach(btn => {
      btn.onclick = e => {
        e.stopPropagation();
        const key = btn.dataset.startEdit;
        state.activeEditKey = key;
        rerenderCardPreservingView(card, key);
      };
    });

    const activeForm = appEl.querySelector('.draft-editor[data-draft-form]');
    if (activeForm) {
      const key = activeForm.dataset.draftForm;
      activeForm.onsubmit = e => {
        e.preventDefault();
        saveDraftFromForm(card, activeForm, key);
      };
      activeForm.addEventListener('keydown', e => {
        if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
          e.preventDefault();
          saveDraftFromForm(card, activeForm, key);
        }
      });
      function wireFormCounterInputs(rootEl) {
        rootEl.querySelectorAll('input[name], textarea[name]').forEach(el => {
          if (el.dataset.vlenBound) return;
          el.dataset.vlenBound = '1';
          el.addEventListener('input', () => {
            const fname = el.getAttribute('name') || '';
            const counter = activeForm.querySelector(`[data-vlen-for="${CSS.escape(fname)}"]`);
            if (!counter) return;
            const rawVal = el.value.trim();
            const meta = state.editTargets.get(key);
            const isFaqField = meta?.targetType === 'faq_item';
            const isFaqChild = meta?.targetType === 'faq_child';
            const isFaqTopic = meta?.targetType === 'pillar' && Boolean(meta?.isFaqTopic);
            if (fname === 'cue') counter.textContent = `${visualLen(rawVal)}/${isFaqField ? 105 : (isFaqChild ? 360 : 70)}`;
            else if (fname === 'goal') counter.textContent = `${visualLen(rawVal)}/${isFaqTopic ? 220 : 95}`;
            else if (fname === 'title') {
              const lim = isFaqTopic
                ? 65
                : (isFaqField ? 42 : (isFaqChild ? 65 : (meta?.targetType === 'pillar' ? 20 : (el.value.includes('｜') ? 20 : 18))));
              counter.textContent = `${visualLen(rawVal)}/${lim}`;
            } else if (fname === 'body_text') {
              counter.textContent = isFaqField
                ? `${bodyVisualLen(rawVal)}/520`
                : (isFaqChild ? `${bodyVisualLen(rawVal)}/3500` : `${bodyVisualLen(rawVal)} 字`);
            } else if (/^hint::.+?::title$/.test(fname)) {
              counter.textContent = `${visualLen(rawVal)}/${isFaqChild ? 60 : 24}`;
            } else if (/^hint::.+?::body_text$/.test(fname)) {
              counter.textContent = `${bodyVisualLen(rawVal)}/${isFaqChild ? 800 : 260}`;
            } else {
              counter.textContent = `${visualLen(rawVal)} 字`;
            }
          });
        });
      }
      wireFormCounterInputs(activeForm);
      const syncHintsBtn = activeForm.querySelector('[data-de-sync-hints]');
      if (syncHintsBtn) {
        syncHintsBtn.onclick = () => {
          const bodyEl = activeForm.querySelector('textarea[name="body_text"]');
          const listEl = activeForm.querySelector('[data-de-hints-list]');
          if (!bodyEl || !listEl) return;
          const existingCards = new Set(
            [...listEl.querySelectorAll('[data-hint-card]')].map(c => c.dataset.hintCard)
          );
          const isFaqChildForm = state.editTargets.get(key)?.targetType === 'faq_child';
          for (const hk of extractHintKeysFromMd(bodyEl.value)) {
            if (!existingCards.has(hk)) {
              listEl.insertAdjacentHTML('beforeend', buildHintCardEditorHtml(hk, hk, '', isFaqChildForm));
              existingCards.add(hk);
            }
          }
          wireFormCounterInputs(listEl);
        };
      }
      const cancelBtn = activeForm.querySelector('[data-de-cancel]');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          state.activeEditKey = null;
          rerenderCardPreservingView(card);
        };
      }
      const revertBtn = activeForm.querySelector('[data-de-revert]');
      if (revertBtn) {
        revertBtn.onclick = () => requestDraftRemoval(revertBtn,false,()=>revertSingleDraft(revertBtn.dataset.deRevert, card));
      }
    }

    allowTableScrolling(appEl);
    bindHintTriggers();

    const simBtn = document.getElementById('btn-sim-open');
    if (simBtn) simBtn.onclick = () => {
      closeHintOverlay(false);
      document.body.classList.add('is-mobile-sim');
      queueReadingLayout();
    };

    const backBtn = document.getElementById('btn-back-resume');
    if (backBtn) backBtn.onclick = () => selectResume({ restoreScroll: true });
    appEl.querySelectorAll('[data-action="back-card"]').forEach(btn => {
      btn.onclick = () => restoreReturnCard();
    });
    appEl.querySelectorAll('[data-action="back-faq"]').forEach(btn => {
      btn.onclick = () => restoreFaqFromCard();
    });
    appEl.querySelectorAll('[data-open-card-faq]').forEach(btn => {
      btn.onclick = () => selectFaq({ filterCardId: btn.dataset.openCardFaq, fromCard: true });
    });

    appEl.querySelectorAll('[data-toggle-meta]').forEach(btn => {
      btn.onclick = () => {
        const panel = document.getElementById(btn.dataset.toggleMeta);
        if (!panel) return;
        const open = panel.hidden;
        panel.hidden = !open;
        btn.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        if (btn.classList.contains('review-meta')) syncProjectLayout();
      };
    });

    // Tab switching + P1-6 scroll reset above tabs if scrolled past
    appEl.querySelectorAll('[data-tab]').forEach(btn => {
      btn.onclick = event => {
        state.activeTabByCard[card.card_id] = btn.dataset.tab;
        syncHash(false);
        const tabsEl = document.getElementById('card-tabs-wrap');
        const tabTop = tabsEl ? tabsEl.offsetTop - (isMob() ? 52 : 8) : 0;
        renderCardView(card);
        decorateDesktop();
        const next=appEl.querySelector('.tabs [aria-selected=true]');
        if (next && event.detail===0) {
          next.focus({preventScroll:true});
          const bar=next.closest('.tabs');
          if (bar.scrollWidth>bar.clientWidth) {
            const box=bar.getBoundingClientRect(), active=next.getBoundingClientRect();
            if (active.left<box.left) bar.scrollLeft-=box.left-active.left;
            else if (active.right>box.right) bar.scrollLeft+=active.right-box.right;
          }
        }
        if (mainWrap.scrollTop > tabTop) {
          mainWrap.scrollTop = Math.max(0, tabTop);
          updateScrolledHeader();
        }
      };
    });

    appEl.querySelectorAll('.leaf-btn').forEach(btn => {
      btn.onclick = () => {
        const leaf = btn.closest('.leaf');
        const opening = !leaf.classList.contains('is-open');
        if (!opening && leaf.contains(state.hintActiveTrigger)) closeHintOverlay(false);
        const projectQuestion=leaf.closest('.section-questions');
        if (projectQuestion && opening && !isMob()) rememberReading();
        setAnswerOpen(leaf, opening);
        if (projectQuestion) {
          const url = location.hash.split('?')[0];
          const id = new URLSearchParams(location.hash.split('?')[1]).get('ask');
          if (opening || id === leaf.dataset.faqId) {
            const href=url+(opening?'?ask='+encodeURIComponent(leaf.dataset.faqId):'');
            if (!isMob() && opening && href!==location.hash) history.pushState(null,'',href);
            else history.replaceState(null,'',href);
            markReadingEntry();
          }
        }
        syncSectionToggleLabel(leaf.closest('.sec-block'));
      };
    });

    appEl.querySelectorAll('[data-toggle-pending-sec]').forEach(btn => {
      btn.onclick = () => {
        const sec = btn.closest('.sec-block');
        const pb = sec?.querySelector('.sec-pending-body');
        if (!pb) return;
        const willOpen = pb.hidden;
        pb.hidden = !willOpen;
        btn.textContent = willOpen ? '收起旧稿' : '查看旧稿';
        btn.setAttribute('aria-expanded', String(willOpen));
        const expBtn = sec.querySelector('[data-expand-sec]');
        if (expBtn) expBtn.hidden = !willOpen;
        updateScrollSpy();
      };
    });

    appEl.querySelectorAll('[data-expand-sec]').forEach(btn => {
      syncSectionToggleLabel(btn.closest('.sec-block'));
      btn.onclick = () => {
        const sec = btn.closest('.sec-block');
        const leaves = sectionLeaves(sec);
        const anyClosed = leaves.some(l => !l.classList.contains('is-open'));
        leaves.forEach(l => setAnswerOpen(l, anyClosed));
        syncSectionToggleLabel(sec);
      };
    });

    appEl.querySelectorAll('[data-open-detail]').forEach(btn => {
      btn.onclick = () => openDetailDrawer(btn.dataset.openDetail, card.detail_ids || []);
    });
    appEl.querySelectorAll('[data-open-visual]').forEach(btn => {
      btn.onclick = () => openVisualDrawer(btn.dataset.openVisual);
    });
    appEl.querySelectorAll('[data-open-doc]').forEach(btn => {
      btn.onclick = () => openDraftDrawer(btn.dataset.openDoc, {
        anchor: btn.dataset.docAnchor || '',
        siblings: card.attached_docs || [],
      });
    });
    appEl.querySelectorAll('[data-zoom-src]').forEach(btn => {
      btn.onclick = () => openLightbox(btn.dataset.zoomSrc, btn.dataset.zoomCap || '');
    });
    appEl.querySelectorAll('[data-jump-card]').forEach(btn => {
      const go = () => {
        if (btn.closest('.trial-flow-line') && state.view==='card') {
          const tab=appEl.querySelector('.tab-btn[data-tab="'+CSS.escape(btn.dataset.jumpCard)+'"]');
          if(tab)return tab.click();
        }
        if (sessionGroup() && !isMob() && !state.editMode) {
          const target=resolveCardTarget(btn.dataset.jumpCard,btn.dataset.jumpTab || '');
          if (state.cardMap.has(target.cardId)) return visit(caseProjectUrl(book.current,target.cardId,target.tabId));
        }
        selectCard(btn.dataset.jumpCard, {
          tabId: btn.dataset.jumpTab || '',
          fromCardJump: state.view === 'card' && btn.dataset.fromLeaf === '1',
          fromFaqJump: state.view === 'faq',
        });
      };
      btn.onclick = go;
      if (btn.tagName !== 'BUTTON') {
        btn.onkeydown = e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            go();
          }
        };
      }
    });
  }

  let renderedForPhone=isMob();
  let layoutTimer;
  function renderAll() {
    renderedForPhone=isMob();
    appShell.classList.remove('unavailable');
    if (desk.editOrigin && (!state.editMode || desk.editOrigin.topic!==currentProject()?.id)) desk.editOrigin=null;
    if (state.view==='faq' && !state.faqFilterCardId && book.byGroup.has(state.activeFaqGroup)) {
      chooseSession(book.byGroup.get(state.activeFaqGroup));
    }
    if (!caseQuestionOpen()) book.materialGroup='';
    if (state.view!=='study') book.route='';
    if (state.view!=='card' && state.view!=='faq' && !state.activeEditKey) state.editMode=false;
    markReadingEntry();
    renderSidebars();
    if (state.view === 'study') renderStudyPage();
    else if (state.view === 'start') renderExampleStart();
    else if (state.view === 'catalog') renderEmptyLibrary();
    else if (state.view === 'library') renderLibrary();
    else if (state.view === 'resume') renderResumeView();
    else if (state.view === 'faq' && state.faqFilterCardId && !isMob() && !state.editMode)
      renderLibrary(state.cardMap.get(state.faqFilterCardId));
    else if (state.view === 'faq') renderFaqView();
    else renderCardView(state.cardMap.get(state.activeCardId));
    if (preview) {
      appEl.querySelectorAll('#btn-toggle-edit,[data-action="toggle-edit"]').forEach(el=>el.remove());
      const note=document.createElement('div');
      note.className='reading-preview-note';
      note.setAttribute('role','status');
      note.innerHTML=previewMessage();
      appEl.prepend(note);
    }
    decorateDesktop();
    if (!isMob() && (area()==='prep' || area()==='faq')) {
      const key=location.hash;
      requestAnimationFrame(()=>{
        if (key!==location.hash) return;
        const current=sbNav.querySelector('[aria-current="page"]');
        if (!current) return;
        const rect=current.getBoundingClientRect(), limits=sbNav.getBoundingClientRect();
        // When a deep link opens a question, keep its heading visible above
        // the active row, below the sticky project switcher on short screens.
        const section=current.closest('.question-group');
        const top=limits.top+(sbNav.querySelector('.project-heading')?.offsetHeight || 0);
        const start=section?.querySelector('h2').getBoundingClientRect().top ?? rect.top;
        const first=rect.bottom-start<=limits.bottom-top ? start : rect.top;
        if (section && first<top) sbNav.scrollTop-=top-first;
        else if (rect.bottom>limits.bottom || rect.top<limits.top) current.scrollIntoView({block:'nearest'});
      });
    }
    trackStudy();
  }

  /* ===================================================================
     UNIFIED DRAWER: DETAIL / VISUAL / ATTACHED DRAFT (P0-2 + P1-8 + P2-2)
     =================================================================== */
  function showDrawerShell(wide = false, isDashboard = false, selectedControl=null) {
    if (drawer.hidden) rememberFocus();
    drawer.classList.toggle('is-wide', wide);
    drawer.classList.toggle('is-dashboard', isDashboard);
    dBody.classList.toggle('is-iframe-body', isDashboard);
    dBg.hidden = false;
    drawer.hidden = false;
    dBody.scrollTop = 0;
    const footerButton=document.getElementById('d-foot-close');
    dFoot.classList.toggle('has-page-actions',!dPrev.hidden && dPrev.style.visibility!=='hidden');
    const focusTarget=selectedControl || (footerButton.offsetHeight ? footerButton : document.getElementById('d-close'));
    if (focusTarget) requestAnimationFrame(()=>{
      if (drawer.hidden || !focusTarget.isConnected) return;
      // A fast keyboard user may already have moved into the drawer this frame.
      if (!selectedControl && drawer.contains(document.activeElement)) return;
      focusTarget.focus({preventScroll:true});
      if (selectedControl) selectedControl.scrollIntoView({block:'nearest',inline:'nearest'});
    });
  }

  // Only align columns with unambiguous numeric data. Leave merged headers,
  // mixed text and the source contents alone.
  function prepareNumericTable(table) {
    const rows=[...table.rows];
    if (rows.length<2 || table.querySelector('[colspan],[rowspan]')) return;
    const columns=rows[0].cells.length;
    if (columns<2 || !rows.every(r=>r.cells.length===columns)) return;
    const number=/^[+\-−]?\d[\d,，]*(?:\.\d+)?[%％]?$/;
    const body=rows[0].querySelector('th') ? rows.slice(1) : rows;
    let count=0;
    for (let i=1;i<columns;i++) {
      if (!body.every(row=>number.test(row.cells[i].textContent.trim()))) continue;
      rows.forEach(row=>row.cells[i].classList.add('numeric-cell'));
      count++;
    }
    if (!count) return;
    for (const row of body) {
      if (/(?:合计|小计|总计)$/.test(row.cells[0].textContent.trim())) row.classList.add('summary-row');
    }
    if (count===columns-1 && rows.every(row=>row.cells[0].textContent.trim().length<=10)) {
      table.classList.add('numeric-table');
      if (columns<=4) table.classList.add('short-table');
    }
  }

  function fitDocumentTabs() {
    if (drawer.hidden || dDocTabs.hidden) return;
    const rail=dDocTabs.querySelector('.doc-rail');
    if (!rail) return;
    const buttons=[...rail.querySelectorAll('[data-switch-doc]')];
    const width=buttons.reduce((total,button)=>total+button.offsetWidth,0);
    const overflow=width>rail.clientWidth+[...dDocTabs.querySelectorAll('[data-doc-step]')].reduce((w,b)=>w+b.offsetWidth,0)+1;
    const selected=rail.querySelector('[aria-pressed=true]');
    const active=buttons.indexOf(selected);
    dDocTabs.querySelectorAll('[data-doc-step]').forEach(button=>{
      button.hidden=!overflow;
      button.disabled=!buttons[active+Number(button.dataset.docStep)];
    });
    revealHorizontalButton(rail.querySelector('button:focus') || selected);
  }

  function documentTabs(siblings,docId) {
    dDocTabs.hidden=siblings.length<2;
    if (dDocTabs.hidden) return;
    const step=(by,label,icon)=>'<button type="button" data-doc-step="'+by+'" aria-label="'+label+'" hidden>'+notesIcon(icon)+'</button>';
    const entries=siblings.map(s=>'<button type="button" class="doc-tab-btn" data-switch-doc="'+esc(s.id)+
      '" aria-pressed="'+(s.id===docId)+'" title="'+esc(s.title)+'">'+esc(s.title)+'</button>').join('');
    dDocTabs.innerHTML=step(-1,'上一份底稿','back')+'<div class="doc-rail">'+entries+'</div>'+step(1,'下一份底稿','go');
    const buttons=[...dDocTabs.querySelectorAll('[data-switch-doc]')];
    const index=siblings.findIndex(s=>s.id===docId);
    buttons.forEach(button=>button.onclick=()=>openDraftDrawer(button.dataset.switchDoc,{siblings}));
    dDocTabs.querySelectorAll('[data-doc-step]').forEach(button=>{
      button.onclick=()=>buttons[index+Number(button.dataset.docStep)]?.click();
    });
    requestAnimationFrame(fitDocumentTabs);
  }
  if (window.ResizeObserver) new ResizeObserver(fitDocumentTabs).observe(dDocTabs);

  function allowTableScrolling(root) {
    root.querySelectorAll('.tbl-wrap').forEach(box=>{
      if (!box.querySelector('table') || box.hidden || box.hasAttribute('tabindex')) return;
      prepareNumericTable(box.querySelector('table'));
      box.tabIndex=0;
      box.setAttribute('role','region');
      box.setAttribute('aria-label','数据表，内容超出时可横向滚动');
    });
  }

  function bindDrawerImageZoom() {
    allowTableScrolling(dBody);
    dBody.querySelectorAll('img').forEach(img => {
      const parentA = img.closest('a');
      if (parentA && /\.(?:png|jpe?g|webp|gif)(?:\?|$)/i.test(parentA.getAttribute('href') || '')) {
        parentA.onclick = e => {
          e.preventDefault();
          openLightbox(img.getAttribute('src'), img.getAttribute('alt') || '');
        };
      }
      img.onclick = e => {
        e.preventDefault();
        e.stopPropagation();
        openLightbox(img.getAttribute('src'), img.getAttribute('alt') || '');
      };
    });
    dBody.querySelectorAll('a[href$=".html"]').forEach(a => {
      if (!isMob() && a.origin===location.origin) {
        a.removeAttribute('target');
        return;
      }
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener');
    });
  }

  function openDetailDrawer(detailId, siblingIds = []) {
    state.drawerReqSeq += 1;
    const rec = state.data.details[detailId];
    if (!rec) return;
    const listIds = siblingIds.length && siblingIds.includes(detailId) ? siblingIds : [detailId];
    state.drawerListIds = listIds;
    const idx = listIds.indexOf(detailId);

    dBody.classList.remove('prose');
    dDocTabs.hidden = true;
    dToc.hidden = true;
    dMeta.hidden = true;
    dKicker.textContent = (isMob() && listIds.length > 1)
      ? `项目详情 · ${idx + 1} / ${listIds.length}`
      : (listIds.length > 1 ? '项目详情' : '展开详情');
    dTitle.textContent = rec.title;
    dBody.innerHTML = rec.html;
    bindDrawerImageZoom();

    dFoot.hidden = !isMob() && listIds.length<2;
    dPrev.style.visibility = listIds.length > 1 ? 'visible' : 'hidden';
    dNext.style.visibility = listIds.length > 1 ? 'visible' : 'hidden';
    dCounter.textContent = listIds.length > 1 ? `${idx + 1} / ${listIds.length}` : '';

    const prevId = idx > 0 ? listIds[idx - 1] : '';
    const nextId = idx < listIds.length - 1 ? listIds[idx + 1] : '';
    dPrev.disabled = !prevId;
    dNext.disabled = !nextId;
    dPrevTxt.textContent = isMob() ? '上一条' : (prevId ? state.data.details[prevId].title : '已是首条');
    dNextTxt.textContent = isMob() ? '下一条' : (nextId ? state.data.details[nextId].title : '已是末条');
    dPrev.dataset.tid = prevId;
    dNext.dataset.tid = nextId;

    showDrawerShell(false);
  }

  function openVisualDrawer(visualId) {
    state.drawerReqSeq += 1;
    const vis = state.data.visuals[visualId];
    if (!vis) return;
    dDocTabs.hidden = true;
    dToc.hidden = true;
    dMeta.hidden = true;
    // P0-2: Apply `.prose` scope when rendering #handout-workflow so all 15 handout-workflow.css rules take effect!
    dBody.classList.toggle('prose', Boolean(vis.is_handout_workflow));
    dKicker.textContent = vis.kind || '图表原件';
    dTitle.textContent = vis.title;
    dBody.innerHTML = vis.html || '';

    if (vis.is_handout_workflow) {
      const det = dBody.querySelector('#handout-workflow');
      if (det) det.open = true;
      if (typeof window.setupHandoutWorkflow === 'function') {
        window.setupHandoutWorkflow(dBody,vis.workflow);
      }
    }
    bindDrawerImageZoom();

    dFoot.hidden = !isMob();
    dPrev.style.visibility = 'hidden';
    dNext.style.visibility = 'hidden';
    dCounter.textContent = '';

    showDrawerShell(true, Boolean(vis.is_iframe_dashboard));
  }

  async function openDraftDrawer(docId, opts = {}) {
    const seq = ++state.drawerReqSeq;
    const siblings = opts.siblings || [];
    const switching=!drawer.hidden && !dDocTabs.hidden;
    const anchor = opts.anchor || '';
    const highlightQuery = opts.highlightQuery || '';

    dBody.classList.remove('prose');
    dKicker.textContent = '关联底稿';
    dTitle.textContent = '正在加载底稿…';
    dMeta.hidden = true;
    dToc.hidden = true;
    dBody.innerHTML = '<div class="loading-state" role="status">正在打开底稿…</div>';

    documentTabs(siblings,docId);

    dFoot.hidden = !isMob();
    dPrev.style.visibility = 'hidden';
    dNext.style.visibility = 'hidden';
    dCounter.textContent = '';
    showDrawerShell(true,false,switching ? dDocTabs.querySelector('[aria-pressed=true]') : null);

    try {
      const resp = await deskFetch(`/api/doc?id=${encodeURIComponent(docId)}`, { cache: 'no-store' });
      if (!resp.ok) throw new Error(resp.status===403?'本机链接已失效。请让助手重新打开工作台。':
        '可以先看其他底稿，或让助手核对这份文件。');
      const doc = await resp.json();
      if (seq !== state.drawerReqSeq || drawer.hidden) return; // P1-8 race guard!

      const position=siblings.findIndex(s=>s.id===docId);
      const count=position>=0 && siblings.length>1?'　'+(position+1)+' / '+siblings.length:'';
      dKicker.textContent=(doc.tag || '关联底稿')+count;
      dTitle.textContent=doc.title;
      dMeta.textContent=[doc.rel_path,doc.updated_at].filter(Boolean).join(' · ');
      dMeta.hidden=!dMeta.textContent;
      dBody.innerHTML = doc.html;
      if((doc.material_id||doc.file)&&!demo){
        const b=document.createElement('button');b.className='notes-btn';b.dataset.raw=doc.material_id||doc.file;b.textContent='查看原件副本';dBody.append(b);
      }
      bindDrawerImageZoom();

      if (doc.toc && doc.toc.length > 1) {
        dToc.innerHTML = doc.toc.map(h =>
          `<button type="button" class="toc-chip${h.level === 3 ? ' is-h3' : ''}" data-toc-id="${esc(h.id)}">${esc(h.title)}</button>`
        ).join('');
        dToc.hidden = false;
        dToc.querySelectorAll('[data-toc-id]').forEach(btn => {
          btn.onclick = () => {
            dToc.querySelectorAll('.toc-chip').forEach(c => c.classList.remove('is-active'));
            btn.classList.add('is-active');
            const target = dBody.querySelector('#' + CSS.escape(btn.dataset.tocId));
            if (target) target.scrollIntoView({ behavior: readingMotion(), block: 'start' });
          };
        });
      } else {
        dToc.hidden = true;
      }

      if (anchor) {
        const target = dBody.querySelector('#' + CSS.escape(anchor));
        if (target) target.scrollIntoView({ block: 'start' });
      } else if (highlightQuery) {
        const ql = highlightQuery.toLowerCase();
        const blocks = [...dBody.querySelectorAll('p, li, td, h2, h3')];
        const terms=ql.split(/\s+/).filter(term=>!doc.title.toLowerCase().includes(term));
        const hit = blocks.find(el => (el.textContent || '').toLowerCase().includes(ql)) ||
          (terms.length && blocks.find(el=>terms.every(term=>el.textContent.toLowerCase().includes(term))));
        if (hit) {
          hit.classList.add('draft-hit-flash');
          requestAnimationFrame(() => hit.scrollIntoView({ behavior: readingMotion(), block: 'center' }));
          setTimeout(() => hit.classList.remove('draft-hit-flash'), 1800);
        }
      }
    } catch (err) {
      if (seq !== state.drawerReqSeq || drawer.hidden) return;
      dTitle.textContent=siblings.find(s=>s.id===docId)?.title || '关联底稿';
      dBody.innerHTML='<div class="doc-error"><h3>暂时打不开这份底稿</h3><p role="alert">'+
        esc(localMessage(err))+'</p><button type="button" class="notes-btn" data-retry-doc>重新读取</button></div>';
      dBody.querySelector('[data-retry-doc]').onclick=()=>openDraftDrawer(docId,opts);
    }
  }

  /* ===================================================================
     MOBILE DIRECTORY SHEET & FULL-HEADER SWIPE-DOWN (P1-1)
     =================================================================== */
  function openDirSheet() {
    closeAllOverlays();
    rememberFocus();
    renderSidebars();
    dirBg.hidden = false;
    dirSheet.hidden = false;
    const resume=state.view==='resume' && selectedResume(desk.resumeId);
    if (resume) renderResumeDirectory(resume,mobNav);
    if (state.view === 'faq') markFaqQuestion(appEl.querySelector('.faq-jumps [aria-current="location"]'));
    const activeEl = mobNav.querySelector('[aria-current="location"]') ||
      mobNav.querySelector('[data-interview-item][aria-current=page]') ||
      mobNav.querySelector('.nav-item.is-active, .faq-nav-item.is-active');
    if (activeEl) requestAnimationFrame(() => activeEl.scrollIntoView({ block: 'nearest' }));
    requestAnimationFrame(()=>{
      if (dirSheet.hidden) return;
      const bottom=document.getElementById('dir-foot-close');
      (bottom.offsetHeight?bottom:document.getElementById('dir-close')).focus({preventScroll:true});
    });
  }

  function attachSwipeDown(zoneEl, sheetEl, onClose) {
    let startY = null;
    zoneEl.addEventListener('touchstart', e => {
      if (e.touches.length === 1) startY = e.touches[0].clientY;
    }, { passive: true });
    zoneEl.addEventListener('touchmove', e => {
      if (startY === null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy > 0) sheetEl.style.transform = `translateY(${dy}px)`;
    }, { passive: true });
    zoneEl.addEventListener('touchcancel',()=>{
      sheetEl.style.transform='';
      startY=null;
    },{passive:true});
    zoneEl.addEventListener('touchend', e => {
      if (startY === null) return;
      const dy = (e.changedTouches[0]?.clientY ?? startY) - startY;
      sheetEl.style.transform = '';
      startY = null;
      if (dy > 58) onClose();
    });
  }

  /* ===================================================================
     BY-BUSINESS CMD+K INSTANT SEARCH (P1-3 + P1-4: Resume + Tab + Kbd!)
     =================================================================== */
  // Search uses the same resolved reading objects as citations. The legacy
  // search_index groups whole pages and still contains editable fallback prose.
  const vocabulary = [
    '借阅 借书 取书 首借','门店 店铺 到店', '预约 预订 预定','学校 校园 社团','库存 存货 余量','试点 推广 放量','候补 排队 队首','试验 实验 验证','交货 履约 发货','费用 价格 金额','营收 业绩 收入','评测 测评', '发版 发布 回归', '放量 扩量 全量 灰度 加量',
    '回执 回传', '延迟 滞后 晚到', '漏记 漏算 少算', '剔除 排除 隔离', '填表 填写 手填',
    '补发 重发 再发', '漏发 未收 没收到 收不到', '试用 使用体验 不好用', '来电 打来 打电话 回电',
    '实收 收到 拿到 送达', '材料 资料 报告', '对照 比较 对比 基线', '完工 结案 结单 关单',
    '联系不上 无人接听 没人接 未接', '翻找 翻页 翻阅', '机器人 agent',
    '接管 接手 转人工 人工交接 人机协同 转真人', '父母 家长', '孩子 学员 学生',
    '感知 看见 看到 看懂 理解 认可', '跟进 触达 督学 回访',
    '转化率 成单率 成交率 报名率', '效率 提效 减负 工时 省时',
    '付费 订阅 买单 掏钱 收费 变现', '商业化 变现 订阅 付费',
    '优先级 排期 取舍 暂缓', '课件 ppt', '一线 调研 访谈',
    '负责 职责 角色 分工', '带队 带人 团队管理', '复用 通用 模板',
    '拒绝 抗拒 停发', '漏回 未回 未回复 没回复 未答复 没回信 不回复',
    '图片 照片 图像 相片', '不清晰 看不清楚 看不清 模糊',
    '没图 无图 没有图 没有图片 没有照片 没照片 未附图 没传图',
    '采纳 使用 采用', '成本 费用 降本', '会议 纪要',
    '群里 群内 群聊', '私聊 私下 单聊', '催课 督学 提醒', '调课 换课', '老师 教师',
    '销冠 优秀销售 骨干 优秀员工', '退步 退化 回退 回归', '聊天窗口 im 侧栏',
    '买量 投放 获客 广告', '一场 单场 每场', '审核 审查 复核 人审', '交接 转交 接手',
    '低代码 低码 零代码', '营收 收入 营业额', '成交 购买 成单', '组间污染 串组 交叉污染', '随机 分组 分流',
    '复盘 结果 成果', '差异化 独立价值 核心价值', '对照实验 ab实验 abtest',
    '转型 演进 重构', '生命周期 全周期', '落地 接入', '留存 复访', '指标准确 核验 统计口径',
  ].map(group=>group.split(' '));
  const lookupWords = new Map();
  for (const cluster of vocabulary) {
    for (const word of cluster) if (!lookupWords.has(word)) lookupWords.set(word,cluster);
  }
  const knownPhrases = [...new Set([
    '扫码','报表','留资','授权','建单','统计口径','转化率','邀约率','分阶段','业务','系统','客服','回复','接收','补发','生成','反馈','两份','开单','机器人','真人','工单','承接','查看','满意',
    ...lookupWords.keys(), '试听','约课','线索','销售','家长','生成',
    '成单','加微','到课','整套','缺课','催课','内部','外部','工具','平台','模型','回归','报告','阅读','日活','高价值','提示词','分母','分子','主管','收入','成本','企业','盈利','商业化','选择','价值','确认','验证','付费','拒绝','转型','个人','比较',
    '看板','漏斗','体验营','优先','项目','试卷','试课','学情','教研','选题','讲义','人机','人工','付费流','自然流',
    '群邀请','私聊','群里','群聊','邀约','邀请','漏掉','群发','谈单','促转','试卷诊断','诊断','试卷','审核','审查',
    '举例','老师','教学','作业','课包','转化','教研','数据','工作台','多角色','分流','分组','口语','分层',
    '低代码','零代码','跨部门','分阶段','中台','上下文','延迟','灰度','口语课','试用期','面试官','班主任','促单','报名','续课','对照组','促转','课程顾问','班课',
    '转行','沟通','家长','付钱','买量','单场','一场','用户','付费','营销','实验','实际','变化','统计','退步',

  ])].filter(t=>/^\p{Script=Han}+$/u.test(t)).sort((a,b)=>b.length-a.length);
  const phrasePattern = new RegExp('('+knownPhrases.join('|')+')','gu');
  const wordSplit = typeof Intl.Segmenter==='function' ? new Intl.Segmenter('zh',{granularity:'word'}) : null;
  const filler = /^(之后|后来|然后|真的|算不算|好多|是不是|到底|已经|工作|实际|变化|知道|判断|多少|原因|用户|其实|为什么|请问|凭什么|为啥|为什么要|假如|如果|怎么|如何|可以|能否|是否|时候|多少|什么|哪些|这个|那个|哪个|到底|你们|你会|你在|我们|当时|一下|现在|已经|还是|分别|真的|直接|还要|或者|就是|问题|情况|没有|有没有|具体|让我|做到|怎样|那么|这个时候|项目|产品)$/;
  function normalizeSearch(text) {
    const value=String(text||'').normalize('NFKC').toLowerCase();
    // Normalize only explicit units in the source. Do not infer a change
    // from two rates, or interpret an ordinary list of points as a rate.
    return (value.includes('百分') ? spokenNumber(value,false) : value)
      .replace(/[‐‑‒–—−~～至到]/g,(x,i,s)=>/[\d%]\s*$/.test(s.slice(Math.max(0,i-4),i)) && /^\s*\d/.test(s.slice(i+1,i+5))?'-':x)
      .replace(/(\d)\s*%(?=\s*-\s*\d)/g,'$1')
      .replace(/(\d),(\d{3})(?!\d)/g,'$1$2')
      .replace(/a\s*\/\s*b/g,'ab').replace(/\s+/g,'').trim();
  }
  function lookupTerms(query) {
    const seekingEvidence=/(?:实际|亲自|当时|改了|用过|样本|证据|真[的正]?用|做过)/.test(query) &&
      !/(?:假设|如果|设计|推演|你会)/.test(query);
    query=spokenNumber(query).replace(/^(?:(?:你们|你|当时|能|要|请问)\s*)*(?:怎么|如何|怎样|凭什么|拿什么|用什么)(?:来)?(?:证明|知道|看出|判断|确认)(?=.{3})/,'');
    // In a spoken question, a short condition can be the entire search key.
    // Preserve it before segmentation and keep the unmodified query for title matches.
    const subject=query.replace(/(?:应该|该|要)?(?:怎么办|怎么处理|如何处理|怎么解决|咋办)(?:呢|啊|呀|吗)?[？?。！!\s]*$/u,'').trim();
    if (subject.length>=2) query=subject;
    query=query.replace(/(?:还可以|还能不能|还能|还会|能不能)(?=[\p{Script=Han}]{2,})/gu,' ');
    // Distinguish evidence of adoption from shipping a report or tool.
    if (/(?:一线|销售|老师|教师|客服|员工|业务员|运营|用户|团队)/.test(query) &&
        /(?:真[的正在]*|实际|到底|有没[有]?|是不是|是否|怎么知道|怎么判断).{0,7}(?:用上|在用|用了|使用|采纳|用过)|用没用/.test(query)) {
      query=query.replace(/(?:真的|实际|到底)?(?:用上了?|在用|用了|用没用|用过)/g,' 采纳 ');
      if (!/采纳/.test(query)) query+=' 采纳';
    }
    query=query.replace(/(?:带|管)(?:了|过|着)?(?:几|多少)(?:个)?人/g,' 带人 团队 ')
      .replace(/(?:转给|转到|转)(?:真人|人工)/g,' 转人工 ')
      .replace(/翻(?:了)?(?:半天|来翻去)/g,' 翻找 ')
      .replace(/(?:报告|报表)(?=.{0,2}出来了?)/g,'$& 生成 ')
      .replace(/(?:关|结)了单/g,' 关单 ')
      .replace(/重新发(?:送)?/g,' 重发 ')
      .replace(/(?:回执|数据|消息|群里)(?=.{0,4}(?:看不见|没显示|找不到))/g,'$& 没收到 ')
      .replace(/(?:手工|人工|自己)?填(?:个|张|一张|一下)?表(?:格)?/g,' 填表 ')
      .replace(/(?:系统|接口|回执|数据)(?=.{0,2}(?:来得慢|回得慢|回得晚|没回来|还没回))/g,' 回执 延迟 ')
      .replace(/剔出去|剔出来|剔掉/g,' 剔除 ')
      .replace(/(?:同一|一个|单个|1)?场(?:会|会议)/g,' 单场 会议 ')
      .replace(/生成(?:整套|一套|全套)课件/g,'生成 整套 PPT')
      .replace(/(?:回归|评估|测评|评测)(?=集)/g,'测评 ')
      .replace(/(?:直接)?(?:让)?(?:大模型|模型|AI)(?:独立|自己|直接)?(?:完成)?谈单/gi,'AI 谈单 真人')
      .replace(/(?:人|谁|要|再|还)审(?=[吗嘛么呢？?]|$)/g,' 审核 ')
      .replace(/(?:错过|漏了|漏掉)/g,' 漏掉 ');
    if (/平台|客户|企业|业务/.test(query) && /每个|每家|每条|各家|逐个|定制|一套套/.test(query) &&
        /重做|重新|一套|定制|单独|重建|共用/.test(query)) query+=' 配置 复用';
    const comparative=/比.{1,12}(?:好|强|高|快|低|优)|胜过|优于|(?:跟|和|与|拿|同).{1,12}比(?:较|的|过|[，。？,?]|$)|和谁比|比的对象|比较对象|对照组|相比/.test(query);
    if (comparative && !/比较|对比|对照/.test(query)) query+=' 对比';
    const normalized=normalizeSearch(query);
    const words=[];
    // Preserve separately typed keywords, and keep numeric ranges intact.
    const raw=query.normalize('NFKC').toLowerCase().replace(/a\s*\/\s*b/gi,'ab')
      .replace(/(\d)\s*%?\s*[-‐‑‒–—−~～至到]\s*(?=\d)/g,'$1-').replace(/(\d),(\d{3})(?!\d)/g,'$1$2');
    for (const part of raw.match(/[a-z]+\d*|\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?)?(?:%|个百分点)?|\p{Script=Han}+/gu) || []) {
      if (!/^\p{Script=Han}/u.test(part)) { words.push(part); continue; }
      // Extra terminology may join whole words, but must not consume half
      // of a following word (e.g. 上课时 / 间 versus 上课 / 时间).
      const extra=sessionGroup() && scenePhrases.get(book.current);
      let pattern=phrasePattern;
      if (extra?.length) {
        const boundary=wordSplit && new Set([...wordSplit.segment(part)].map(seg=>seg.index));
        const keep=extra.filter(word=>{
          const i=part.indexOf(word);
          return i>=0 && (!boundary || i+word.length===part.length || boundary.has(i+word.length));
        });
        if (keep.length) pattern=new RegExp('('+[...knownPhrases,...keep].sort((a,b)=>b.length-a.length).join('|')+')','gu');
      }
      for (const sub of part.split(pattern)) {
        if (!sub || filler.test(sub)) continue;
        if (sub.length<=2 || knownPhrases.includes(sub) ||
            (sub.length<=4 && /^(?:没|无|未|缺|不)/.test(sub) && sub===subject)) {
          if (sub.length>=2) words.push(sub);
          continue;
        }
        const segments=wordSplit ? [...wordSplit.segment(sub)].map(s=>s.segment) : [sub];
        const useful=segments.filter(w=>w.length>=2 && !filler.test(w));
        words.push(...useful);
      }
    }
    const specific=words.filter(word=>!['有人','没到','能算','没拿到','能不能','哪条','真让','好的','一次','那份','不就','最后','值得','就算','东西','自己','不用','觉得','哪里','一个','时的','的吗','不要','对方','马上','一张','一份','每个','当作','已经','出来','也能','全部','过了','一定'].includes(word) &&
      (!['业务','系统'].includes(word) || !words.some(w=>['回执','回传','扫码','报表'].includes(w))));
    const terms=[...new Set(specific.length ? specific : words)].slice(0,14).map(word=>{
      const alternatives=(lookupWords.get(word)||[]).filter(s=>s!==word);
      return {word,alternatives,numeric:/^\d/.test(word)};
    });
    return {normalized,comparative,seekingEvidence,terms:terms.length ? terms : [{word:normalized,alternatives:[]}]};
  }

  const scenePhrases=new Map();
  function buildDeskSearch() {
    desk.matches=null;
    const rows=[];
    // Keep short business terms supplied by new interviews intact, even
    // when a generic Chinese word splitter would absorb their neighbours.
    scenePhrases.clear();
    for (const session of book.sessions) {
      const terms=new Set();
      for (const {item} of session.entries) {
        for (const row of [item,...(item.children || [])]) {
          if (typeof row.keywords!=='string') continue;
          for (const word of row.keywords.split(/\s+/)) {
            if (/^\p{Script=Han}{2,6}$/u.test(word) && !knownPhrases.includes(word)) terms.add(word);
          }
        }
      }
      scenePhrases.set(session,[...terms]);
    }
    const sourceNames=new Map();
    for (const [source,label] of Object.values(studyLinks.also || {}).flat()) {
      if (!sourceNames.has(source)) sourceNames.set(source,[]);
      sourceNames.get(source).push(searchTitle(label));
    }
    const companies=new Map(state.data.sidebar_companies.map(c=>[c.id,c.name]));
    const add=record=>{
      const {node,title,path,text}=record;
      const card=node?.cid && state.cardMap.get(node.cid);
      const company=companies.get(card?.company_id);
      if (company && !path.includes(company)) record.path=company+' · '+path;
      record.heading=normalizeSearch(title);
      // An exact evidence label must still find the source after an
      // unnecessary tab or index-only item has become an inline link.
      record.evidenceLabels=[...(sourceNames.get(node?.id) || []),
        ...(node?.item?.references || []).filter(r=>r?.label).map(r=>searchTitle(r.label))];
      if (node?.group && !node.hint && node.item?.id) {
        const label=node.item.nav_label || studyLinks.questionLabels?.[node.item.id] ||
          (!book.byGroup.has(node.group.id) && isTopicFaqGroup(node.group) ? faqNavLabel(node.item) : '');
        if (label) {
          record.alias=searchTitle(label);
          record.heading+='\n'+record.alias;
        }
      }
      record.context=normalizeSearch([path,card?.kicker,companies.get(card?.company_id),node?.item?.short,node?.hint].join(' '));
      record.hints=[studyLinks.keywords[node?.id],studyLinks.keywords[node?.answerSource?.id],
        node?.item?.keywords,node?.answerSource?.item?.keywords].filter(Boolean).join(' ')
        .replace(/(\d)\s+(?=个百分点)/g,'$1').split(/\s+/).map(normalizeSearch);
      record.content=normalizeSearch(text);
      rows.push(record);
    };
    const split = new Map();
    for (const group of state.data.faq.groups) {
      for (const topic of group.items) {
        if (!topic.children?.some(q=>q.review_part)) continue;
        const parts=sectionQuestions(topic,reviewPages(topic,state.data.cards));
        for (const entry of parts) {
          const original=topic.children.find(q=>q.review_part && (q.id===entry.question.id || q.id+'-more'===entry.question.id));
          if (!original) continue;
          const node=refIndex.byItem.get(original);
          if (!node) continue;
          // Preserve both natural wordings, but show only the answer to this part.
          const part=entry.question;
          const id=questionUrl(group,topic,entry);
          const target=entry.answerSource || {id,href:id,path:node.path,item:part,title:part.title,cue:part.cue};
          const text=[part.cue,refText(applyReferenceSlots(part.body_html,target,true))].filter(Boolean).join('　');
          if (!split.has(original)) split.set(original,[]);
          split.get(original).push({kind:'faq',route:id,node:target,path:node.path,title:part.title,
            text,groupId:group.id,projectName:entryName(group,topic)});
        }
      }
    }
    for (const node of refIndex.nodes.values()) {
      const item=node.readingItem || node.item;
      if (split.get(node.item)?.length===2) {
        split.get(node.item).forEach(add);
        continue;
      }
      if (node.reviewTab!==undefined || node.topic?.review_home) continue;
      if (node.cid && node.id===node.page) {
        const card=state.cardMap.get(node.cid);
        const roles = item.role_points?.length ? item.role_points : card.role_points;
        const intro=[item.period || card.period,...(roles||[]).map(r=>r.label+' '+refText(r.text)),
          item.lead || card.lead,...sourceSections(item).flatMap(s=>[s.overview,refText(s.prose_html)])]
          .filter(Boolean).join('　');
        if (intro) add({kind:'card',node,role:true,path:node.path,title:'时间、本人职责与项目背景',text:intro});
        continue;
      }
      if (!node.title) continue;
      const linked=item.review_source_only ? originalAnswerSources(item)
        .map(n=>[n.cue,n.published].filter(Boolean).join('　') || n.title).join('　') : '';
      const text=[node.cue, linked || node.published].filter(Boolean).join('　');
      if (!text) continue;
      add({kind:node.cid?'card':'faq',node,path:node.path,title:node.title,text});
    }
    for (const result of state.data.search_index) {
      if (result.kind!=='detail') continue;
      add({kind:'detail',detail:result,path:state.cardMap.get(result.card_id)?.title || '机制详情',
        title:result.title,text:result.text});
    }
    for (const doc of state.data.resumes || []) {
      for (const section of doc.search_chunks) {
        if (!section.anchor || section.title.includes('基本信息')) continue;
        add({kind:'resume',doc,section,path:'简历原句 · '+doc.label,title:section.title,text:section.text});
      }
    }
    desk.index = rows;
  }

  function termAt(text,word) {
    if (!word) return -1;
    let i = text.indexOf(word);
    if (!/^\d/.test(word)) return i;
    while (i>=0) {
      const left=text[i-1] || '',right=text[i+word.length] || '';
      if (!/[\d.]/.test(left) && (!/\d$/.test(word) || !/[\d.]/.test(right))) return i;
      i=text.indexOf(word,i+1);
    }
    if (/^\d+(?:\.\d+)?%$/.test(word)) {
      const prefix=word.slice(0,-1)+'-';
      const start=termAt(text,prefix);
      if (start>=0 && /^\d+(?:\.\d+)?%/.test(text.slice(start+prefix.length))) return start;
    }
    return -1;
  }

  function rankedResults(query) {
    const {terms,normalized,comparative,seekingEvidence}=lookupTerms(query);
    const measured=query.match(/(\d+)\s*(位|名|人|节|份|天|条|周|次|倍)/);
    const titleQuery=searchTitle(query);
    const origin=refPage();
    const here=origin?.sourcePage || origin?.page;
    const doc=selectedResume(state.view==='resume'?desk.resumeId:'');
    const ranked=[];
    const counts = new Map(terms.map(({word})=>[word,desk.index.filter(r=>
      r.content.includes(word) || r.heading.includes(word) || r.context.includes(word) || r.hints.includes(word)).length]));
    // A distinctive noun is a better discriminator than a repeated word such as “业务”.
    const weight = word => {
      const count=counts.get(word) || 1;
      return Math.max(0.5,Math.min(1.65,Math.log2(1+desk.index.length/count)/4));
    };
    const required=terms.filter(t=>counts.get(t.word) || t.alternatives.length || t.numeric).length;
    for (const row of desk.index) {
      if (row.doc && row.doc!==doc) continue;
      let score=0, matched=0, exact=0, strong=0, tagged=0;
      const highlights=[];
      const {heading,context,content,node}=row;
      const numericOnly=terms.length && terms.every(t=>t.numeric);
      const titleHit=!numericOnly && (row.kind==='faq' || row.evidenceLabels.length>0) && matchesTitle(row,titleQuery);
      for (const {word,alternatives,numeric} of terms) {
        let best=0, use='';
        for (const term of [word,...alternatives]) {
          const title=termAt(heading,term)>=0;
          const body=termAt(content,term)>=0;
          const path=termAt(context,term)>=0;
          const tag=row.hints.includes(term);
          if (!title && !body && !path && !tag) continue;
          const strength=(title?7:0)+(body?6:0)+(path?4:0)+(tag?12:0);
          const value=(term===word || ['评测','测评'].includes(word)?1:0.68)*strength;
          if (value>best) { best=value; use=term; }
          if (term===word) break;
        }
        if (!best) {
          if (numeric) { score=-1;break; }
          continue;
        }
        if (termAt(content,use)>=0 || termAt(heading,use)>=0) strong++;
        matched++;
        if (row.hints.includes(use)) tagged++;
        if (use===word && (termAt(content,use)>=0 || termAt(heading,use)>=0 || termAt(context,use)>=0)) exact++;
        score+=(best+(use===word?5:0)+9)*weight(word);
        highlights.push(use);
      }
      const metricTitle=terms.some(t=>t.numeric && /[.%]/.test(t.word) && termAt(heading,t.word)>=0);
      if (!titleHit && (score<0 || !matched || !metricTitle && matched<Math.ceil(Math.max(required*0.46,terms.length*0.3)))) continue;
      if (metricTitle && !numericOnly) score+=32;
      if (numericOnly && terms.every(t=>termAt(content,t.word)>=0)) {
        score+=38;
        if (/分母|样本|同期|对照|[0-9]+\/[0-9]+/.test(content)) score+=18;
      }
      const comparisonEvidence=comparative && /对比|对照|比较|基线|怎么比/.test(heading) && /样本|基线|对照组/.test(content);
      if (comparisonEvidence) score+=24;
      const contiguous=termAt(heading,normalized)>=0 || termAt(content,normalized)>=0;
      const pathExact=termAt(context,normalized)>=0;
      const full=titleHit || matched===terms.length || contiguous || pathExact;
      score+=matched*5 + exact*3 + (full?24:0) + (contiguous?10:0) + (heading===normalized?24:0);
      // Prefer an intact phrase in a question over isolated words from a title and a number.
      if (!full && row.kind==='faq' && highlights.some((word,i)=>
        i>0 && word!==highlights[i-1] && heading.includes(highlights[i-1]+word))) score+=16;
      if (content.length>600 && !contiguous) score-=Math.min(9,content.length/270);
      if (tagged && terms.length>1) score+=4;
      if (tagged>1 && heading.length<56) score+=5;
      if (/发版|能否上线|能不能上|上线门槛|放行/.test(query) && row.hints.includes('放行')) score+=28;
      if (/率|人数|订单|样本|比例/.test(query) && query.includes('分母') && row.hints.includes('分母')) score+=18;
      if (/感知|看到|看见|感受|看出/.test(query) && /家长|父母|孩子/.test(query) && row.hints.includes('感知')) score+=19;
      if (terms.some(t=>t.word==='采纳') && /(?:采纳|实际使用|真的用|怎么知道.{0,15}用)/.test(heading+' '+content.slice(0,75))) score+=18;
      if (row.role && tagged) score+=6;
      if (node?.page===here) score+=5;
      if (sessionGroup() && book.byGroup.get(row.groupId || node?.group?.id)===book.current) score+=4;
      if (node?.kind==='成果' || node?.kind==='取舍') score+=3;
      if (row.kind==='faq' && node?.item?.review_source_only && strong>0 && matched>1) score+=6;
      if (seekingEvidence && studyLinks.applications?.[node?.topic?.id]) score-=32;
      if (measured && content.includes(measured[1]+measured[2])) score+=20;
      if (!strong) score-=8;
      if (row.role && !tagged && !/职责|负责|项目|角色|分工|你做|时间|任职|背景/.test(query)) score-=4;
      if (row.role && /职责|负责|角色|分工|你做|任职/.test(query)) score+=16;
      if (row.kind==='detail') score-=5;

      if (terms.some(t=>['付费','订阅','商业化'].includes(t.word)) && heading.includes('承诺') && !normalized.includes('承诺')) score-=6;
      if (normalized.includes('ppt') && /整套|直接|不生成|暂缓/.test(normalized) && /整套|优先级/.test(heading)) score+=12;
      if (heading.includes('整套') && heading.includes('ppt') && normalized.includes('ppt') && /整套|为什么不|为啥不/.test(normalized)) score+=24;
      if (desk.chip?.ids.includes(node?.cid || row.detail?.card_id)) {
        score+=58;
        for (const term of lookupTerms(desk.chip.text).terms) {
          if (termAt(content,term.word)>=0 || termAt(heading,term.word)>=0) score+=term.numeric?12:4;
        }
      }
      ranked.push({...row,score,highlights,full,titleHit,comparisonEvidence,exact:titleHit || exact===terms.length});
    }
    // Keep resume wording distinct from current evidence. In particular, the wording
    // of a resume may be the reason a figure is being challenged.
    return ranked.sort((a,b)=>Number(a.kind==='resume')-Number(b.kind==='resume') ||
      Number(b.titleHit)-Number(a.titleHit) || b.score-a.score);
  }

  function documentExcerpt(hit,query) {
    const doc=state.data.docs_meta?.find(item=>item.id===hit.doc_id);
    if (!doc?.html) return hit.snippet;
    const fragment=document.createElement('template');
    fragment.innerHTML=doc.html;
    const contains=text=>text.toLowerCase().includes(query.toLowerCase());
    // A hit in a table is only meaningful together with the row and column labels.
    for (const table of fragment.content.querySelectorAll('table')) {
      const headers=[...table.querySelectorAll('thead tr:last-child th')].map(cell=>cell.textContent.trim());
      for (const row of table.querySelectorAll('tbody tr')) {
        const cells=[...row.cells].map(cell=>cell.textContent.trim());
        if (cells.some(contains)) return cells.map((value,i)=>i && headers[i]?headers[i]+' '+value:value).join(' · ');
      }
    }
    for (const part of fragment.content.querySelectorAll('p,li,blockquote')) {
      const text=part.textContent.replace(/\s+/g,' ').trim();
      if (contains(text)) return text;
    }
    return hit.snippet;
  }


  // Pick whole Chinese sentences near a match whenever they fit. Avoid
  // splitting percentages, counts and parenthesised formulas at either edge.
  function snippetRange(text,index,length,limit) {
    if (!limit || text.length<=limit) return [0,text.length];
    const stop=/[。！？!?；;\n]/u;
    const from=index, to=Math.min(text.length,index+length);
    const breaks=[0];
    for (let i=0;i<text.length;i++) if (stop.test(text[i])) breaks.push(i+1);
    if (breaks.at(-1)!==text.length) breaks.push(text.length);
    let left=breaks.findLastIndex(n=>n<=from);
    let right=breaks.findIndex(n=>n>=to);
    if (right<=left) right=Math.min(left+1,breaks.length-1);
    let start=breaks[left],end=breaks[right];
    if (end-start<=limit+24) {
      while (start>0 || end<text.length) {
        if (left && end-breaks[left-1]<=limit) start=breaks[--left];
        else if (right+1<breaks.length && breaks[right+1]-start<=limit) end=breaks[++right];
        else break;
      }
      return [start,end];
    }
    start=Math.max(start,from-Math.floor(limit*.45));
    end=Math.min(end,Math.max(to,start+limit));
    const cut=/[，,、。；;：:\s]/u;
    for (let i=start;i<Math.min(start+28,from);i++) if (cut.test(text[i])) {start=i+1;break;}
    for (let i=end-1;i>=Math.max(to,end-24);i--) if (cut.test(text[i])) {end=i;break;}
    const unit=/[0-9.%％,／/]/;
    while (start>0 && unit.test(text[start]) && unit.test(text[start-1])) start--;
    while (end<text.length && unit.test(text[end-1]) && unit.test(text[end])) end++;
    for (const [a,b] of [['（','）'],['(',')'],['【','】']]) {
      const pre=text.lastIndexOf(a,start-1);
      if (start && pre>=0 && pre>text.lastIndexOf(b,start-1) && start-pre<45) start=pre;
      const next=text.indexOf(b,end);
      if (next!==-1 && next-end<45 && text.lastIndexOf(a,end-1)>text.lastIndexOf(b,end-1)) end=next+1;
    }
    return [start,end];
  }


  function markLookup(text, terms, limit=0) {
    const words=[...new Set(terms)].filter(Boolean).sort((a,b)=>b.length-a.length);
    if (!words.length) return esc(text);
    const patterns=words.map(word=>{
      if (/^\d/.test(word)) {
        return '(?<![\\d.])'+word.replace(/\./g,'\\.').replace('-', '\\s*[%％]?\\s*[-–—~～至到]\\s*')
          .replace(/%$/,'[%％]')+(word.endsWith('%')?'':'(?![\\d.])');
      }
      return word.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    });
    const re=new RegExp(patterns.join('|'),'igu');
    const matches=[...text.matchAll(re)];
    const center=matches.find(match=>/\d/.test(match[0])) || matches[0];
    const [start,end]=snippetRange(text,center?.index || 0,center?.[0]?.length || 1,limit);
    let out=start && !/[。！？!?；;\n]/u.test(text[start-1])?'…':'',cursor=start;
    for (const hit of matches) {
      if (hit.index<start || hit.index>=end) continue;
      out+=esc(text.slice(cursor,hit.index))+'<mark>'+esc(hit[0])+'</mark>';
      cursor=hit.index+hit[0].length;
    }
    return out+esc(text.slice(cursor,end))+(end<text.length && !/[。！？!?；;\n]/u.test(text[end-1])?'…':'');
  }

  function searchStart() {
    state.searchSelectedIdx=-1;
    desk.scope='all';
    if (sessionGroup() && book.current && !state.activeEditKey && questionList(book.current).length)
      showSessionIndex(book.current);
    else deskSuggestions();
    sBody.scrollTop=0;
  }

  function searchEmpty(q,filtered=false) {
    const text=filtered?'这个分类里没有匹配的内容':'没有找到“'+esc(q)+'”';
    const prompt=filtered?'其他分类里还有结果。':q.length<2 && state.data.docs_meta?.length?
      '输入两个字以上，也能查关联底稿。':'把问题换成项目名、数字或关键词试试。';
    const fallback=filtered?'查看全部结果':sessionGroup() && book.current && questionList(book.current).length?
      '回到本场问题':'清空搜索';
    return '<div class="res-empty"><strong>'+text+'</strong><p>'+prompt+'</p><button type="button" data-lookup-empty="'+
      (filtered?'all':'clear')+'">'+fallback+notesIcon('go')+'</button></div>';
  }

  function searchRetry() {
    return '<div class="res-status search-retry">暂时读不到底稿，其他结果仍可打开。'+
      '<button type="button" data-lookup-retry>重新查底稿</button></div>';
  }

  function deskSuggestions() {
    const page=refPage();
    const cardId=page?.cid || page?.sourcePage?.split('/')[1] || (state.view==='card'?state.activeCardId:'');
    const groups=[...(state.data.hot_search_groups || [])];
    const current=groups.find(g=>cardId && g.card_ids.includes(cardId));
    const chip=(word,label,group)=>'<button type="button" class="hot-chip" data-hot-q="'+esc(word)+
      '" data-hot-group="'+esc(group || '')+'">'+esc(label)+'</button>';
    const draw=g=>'<div class="hot-group"><div class="hot-lbl">'+esc(g.label)+(g===current?'<span class="hot-lbl-cur">当前项目</span>':'')+
      '</div><div class="hot-chips">'+g.chips.map(ch=>chip(ch.q,ch.label,g.label)).join('')+'</div></div>';
    const nearby=current?[current]:[];
    const other=groups.filter(g=>!nearby.includes(g));
    const names=[...state.cardMap.values()].sort((a,b)=>Number(b.card_id===cardId)-Number(a.card_id===cardId));
    const choices=[...new Set(names.map(c=>c.title).filter(Boolean))].slice(0,5);
    const picks=(label,list)=>'<div class="hot-group"><h3 class="hot-lbl">'+label+'</h3><div class="hot-chips">'+
      list.map(word=>chip(word,word)).join('')+'</div></div>';
    const blank=!choices.length && !state.data.resumes?.length && !state.data.faq?.groups?.length;
    const ideas=(demo?picks('试试从一句话或一个数字找依据',['41%','为什么还不推广','候补']):'')+
      (choices.length?picks('按项目查找',choices):'');
    const help=isMob()?'输入项目名、数字或一句话，点结果查看。':
      '<kbd>↑</kbd> <kbd>↓</kbd> 选结果　<kbd>Enter</kbd> 打开　<kbd>Esc</kbd> 返回';
    sBody.innerHTML=blank?'<div class="search-start-blank">'+notesIcon('search')+
      '<h3>还没有可以搜索的内容</h3><p>和助手聊一段经历。等收录了第一个项目，就能搜到你说过的做法和数字。</p></div>':
      '<div class="search-ideas">'+nearby.map(draw).join('')+(current?'':ideas)+
      (other.length?'<details class="other-searches"><summary>更多常用检索词</summary>'+other.map(draw).join('')+'</details>':'')+
      '<p class="lookup-help">'+help+'</p></div>';
    sBody.querySelectorAll('[data-hot-q]').forEach(btn=>btn.onclick=()=>{
      const group=groups.find(g=>g.label===btn.dataset.hotGroup);
      desk.chip=group ? {label:group.label, ids:group.card_ids, query:btn.dataset.hotQ, text:btn.textContent} : null;
      desk.matches=null;
      sInput.value=btn.dataset.hotQ;
      triggerSearch();
      if (isMob()) sInput.blur();
      else {sInput.focus();sInput.select();}
    });
  }

  // Result links and the in-memory search position belong to one interview or library.
  // Browsing a paragraph must not erase an unfinished edit.
  sBody.addEventListener('click',event=>{
    if (!isOrdinaryClick(event)) return;
    const target=event.target.closest('[data-lookup-empty],[data-lookup-retry],.res-item');
    if (!target) return;
    if (target.hasAttribute('data-lookup-empty')) {
      if (target.dataset.lookupEmpty==='all') {
        desk.scope='all';
        renderDeskResults(sInput.value.trim());
        sInput.focus();
      } else sClear.click();
    } else if (target.hasAttribute('data-lookup-retry')) {
      triggerSearch(desk.limit);
      sInput.focus({preventScroll:true});
    } else if (isMob()) {
      const preview=target.matches('[data-hit-doc],[data-hit-detail]');
      if (!preview && !leaveEditor()) {event.preventDefault();event.stopImmediatePropagation();return;}
      state.searchSelectedIdx=[...sBody.querySelectorAll('.res-item')].indexOf(target);
      if (target.hasAttribute('data-reading-link')) {
        event.preventDefault();
        closeSearch(false);
        state.editMode=false;
        visit(target.hash,false);
      }
    }
  },true);

  function openLookupResult(row,index) {
    const origin=state.lastFocused;
    state.searchSelectedIdx=index;
    closeSearch(false);
    if (row.kind==='detail') {
      const detail=row.detail;
      openDetailDrawer(detail.detail_id,state.cardMap.get(detail.card_id)?.detail_ids);
    } else if (row.kind==='doc') {
      const owner=state.cardMap.get(row.docHit.card_id);
      openDraftDrawer(row.docHit.doc_id,{siblings:owner?.attached_docs || [],highlightQuery:sInput.value.trim()});
    } else if (row.kind==='resume') {
      // Read the exact resume paragraph, with its published evidence, without switching views.
      const section = row.section;
      const fragment=document.createElement('article');
      fragment.className='citation-article';
      fragment.innerHTML=row.doc.html;
      let el=fragment.querySelector('#'+CSS.escape(section.anchor))?.nextElementSibling;
      const article=document.createElement('article');
      article.className='citation-article';
      while (el && !/^H[234]$/.test(el.tagName)) {
        const next=el.nextElementSibling;
        if (!el.classList.contains('resume-jump-row')) article.append(el);
        el=next;
      }
      addResumeNotes(article);
      const node={id:'resume/'+row.doc.id+'/'+section.anchor,title:row.title,path:row.path,
        href:'#resume/'+row.doc.id+'?section='+section.anchor,item:{},article};
      showCitationReader(origin,node);
    } else {
      showCitationReader(origin,row.node);
      if (row.role) {
        const info=dBody.querySelector('details');
        if (info) info.open=true;
      }
    }
    state.lastFocused=origin;
    if (row.kind!=='doc') {
      const terms=row.highlights;
      const blocks=[...dBody.querySelectorAll('p,li,td,h3')];
      const score=el=>terms.reduce((total,term)=>total+
        (termAt(normalizeSearch(el.textContent),term)>=0 ? (/^\d/.test(term)?4:1):0),0);
      const best=blocks.filter(el=>el.getClientRects().length).sort((a,b)=>score(b)-score(a))[0];
      if (best && score(best)) {
        best.classList.add('lookup-match');
        if (best.getBoundingClientRect().top > dBody.getBoundingClientRect().bottom-80) {
          dBody.scrollTop+=best.getBoundingClientRect().top-dBody.getBoundingClientRect().top-60;
        }
      }
    }
  }

  // Only a project name should take Enter away from an answer. Match the
  // current interview's labels and the same card names as the flyout, not
  // mentions in other interviews, full-text matches or numeric evidence.
  function searchProjects(query) {
    const session=sessionGroup() && book.current;
    if (desk.chip || !canSwitchReading() || !session && !['cards','faq'].includes(area())) return [];
    const key=name=>normalizeSearch(name).replace(/[·.、|:]/g,'').replace(/从(?=\d+-\d)/g,'');
    const q=key(query);
    if (q.length<2 || !/[a-z\p{Script=Han}]/u.test(q) || q==='ai' || /[?？%]/.test(q)) return [];
    // A short name may omit a modifier in the middle of the title. Keep
    // all typed words, in order, with no expansion from the answer index.
    const words=wordSplit ? [...wordSplit.segment(q)].map(s=>s.segment) : [];
    const match=names=>Math.max(0,...names.filter(Boolean).map(name=>{
      const title=key(name);
      if (title===q) return 3;
      if (title.startsWith(q)) return 2;
      if (title.includes(q)) return 1;
      if (words.length<2 || words.some(w=>w.length<2)) return 0;
      let from=0;
      for (const word of words) {
        const at=title.indexOf(word,from);
        if (at<0) return 0;
        from=at+word.length;
      }
      return 1;
    }));
    const results=[];
    const add=(score,id,title,part='')=>{
      if (!score) return;
      const prepared=preparedPage(session,id);
      results.push({kind:'project',href:session?caseProjectUrl(session,id):'#'+id,title,part,local:!!session,
        prepared:!!prepared,full:true,score,topic:prepared?.entry.item.id || id});
    };
    for (const {entry:{item},label} of session ? projectPlan(session) : []) {
      const first=studyLinks.projects[item.id]?.find(p=>!p.alternate);
      add(match([label,item.short]),first?.card || item.review_card,label);
    }
    for (const company of state.data.sidebar_companies) {
      for (const {id,short} of groupDirectory(company)) {
        const prepared=preparedPage(session,id);
        const names=[short,projectLabel(id),studyLinks.mentionedProjects?.[id],prepared?.page.short];
        const score=match(names);
        if (!score) continue;
        const title=prepared ? entryName(prepared.entry.group,prepared.entry.item) : short;
        const part=prepared && key(title)!==key(short) ? short : '';
        add(score,id,title,part);
      }
    }
    // For a shared prefix prefer the prepared project over a general history card.
    const exact=results.some(r=>r.score===3);
    const pool=results.filter(r=>!exact || r.score===3);
    pool.sort((a,b)=>Number(b.prepared)-Number(a.prepared) || b.score-a.score);
    const seen=new Set();
    return pool.filter(row=>{
      if (seen.has(row.topic) || row.prepared!==pool[0].prepared) return false;
      seen.add(row.topic);
      return true;
    }).slice(0,3);
  }

  function searchMethods(query) {
    const name=searchTitle(query);
    if (desk.chip || !name) return [];
    return state.data.faq.groups.flatMap(group=>{
      if (book.byGroup.has(group.id) || !isTopicFaqGroup(group)) return [];
      return group.items.flatMap(item=>{
        if (![group.title,group.short,item.title,item.short].some(t=>t && searchTitle(t)===name)) return [];
        return [{kind:'method',title:group.short || group.title,full:true,local:!!sessionGroup(),
          href:readingAddress(entryUrl(group,item))}];
      });
    });
  }

  function renderDeskResults(q,keepPosition=false) {
    const top=keepPosition ? sBody.scrollTop : 0;
    const previous=keepPosition ? state.searchSelectedIdx : 0;
    if (!q) return searchStart();
    if (desk.query!==q || !desk.matches) {
      desk.matches=organizeResults(rankedResults(q),q);
      desk.query=q;
    }
    const exactAnswer=desk.matches[0]?.kind==='faq' && desk.matches[0].titleHit;
    const projects=searchProjects(q).filter(row=>!exactAnswer || row.score===3);
    const hits=projects.concat(searchMethods(q),desk.matches);
    const docs=state.draftSearchHits.map(hit=>({kind:'doc',title:hit.title,path:state.cardMap.get(hit.card_id)?.title || hit.tag,
      text:documentExcerpt(hit,q),docHit:hit,highlights:q.split(/\s+/),full:true,exact:true}));
    const all=hits.concat(docs);
    const categories=[['all','全部'],['card','工作总表'],['faq','问答与方法'],['study','面试备战'],['detail','详情'],['resume','简历'],['doc','底稿']];
    const type=r=>r.kind==='method' ? 'faq' : r.kind==='project' ? (r.prepared?'study':'card') :
      r.kind==='faq' && book.byGroup.has(r.groupId || r.node?.group?.id)?'study':r.kind;
    const visible=desk.scope==='all'?all:all.filter(hit=>type(hit)===desk.scope);
    const options=categories.map(([id,name])=>{
      const count=id==='all'?all.length:all.filter(hit=>type(hit)===id).length;
      if (!count && id!=='all' && id!==desk.scope) return '';
      return '<button type="button" data-scope="'+id+'" aria-pressed="'+(id===desk.scope)+
        '">'+name+' <span>'+count+'</span></button>';
    }).join('');
    const nearby=visible.filter(row=>row.local).length;
    const heading=nearby?book.current.name+' · 本场优先':'搜索结果';
    const focusScope=sBody.querySelector('[data-scope]:focus')?.dataset.scope;
    let html=!all.length && !state.draftSearchPending ? '' : '<div class="lookup-controls">'+
      '<strong>'+esc(heading)+'</strong><div role="group" aria-label="筛选来源" id="lookup-scope">'+options+'</div></div>';
    html+=lookupContext(q);
    if (desk.chip) html+='<div class="lookup-help">优先显示 '+esc(desk.chip.label)+' 的相关段落</div>';
    if (/离职|离开|跳槽|去留|求职动机|转行|毕业.*产品|简历/.test(q) && desk.scope==='all') {
      html+='<div class="lookup-choices"><button type="button" data-resume-link>核对当前参考简历</button>'+
        studyLinks.career.map(([cid,title])=>'<button type="button" data-career="'+esc(cid)+'">'+esc(title)+'</button>').join('')+'</div>';
    }
    const partial=visible.length && !visible[0].full;
    if (partial) html+='<div class="res-status">以下内容只包含部分关键词。</div>';
    let lastKind='';
    visible.slice(0,desk.limit).forEach((row,index)=>{
      if (index && index===nearby) html+='<h3 class="other-hits">其他资料</h3>';
      const {kind,node,title,path,text,highlights}=row;
      if (kind==='method') {
        html+='<a class="res-item search-project" data-workspace-link data-reading-link data-result="'+index+
          '" href="'+esc(row.href)+'"><span class="res-item-head"><span class="res-tag">通用方法</span>'+
          '<span class="res-title">'+esc(row.title)+'</span><span class="project-go">打开专题 ›</span></span></a>';
        return;
      }
      if (kind==='project') {
        html+='<a class="res-item search-project" href="'+esc(row.href)+'" data-result="'+index+
          '" data-case-project data-workspace-link data-continue><span class="res-item-head">'+
          '<span class="res-tag">'+(row.prepared?'本场项目':row.local?'本场项目':'工作总表')+'</span><span class="res-title">'+
          esc(title)+(row.part?' <span class="project-part">· '+esc(row.part)+'</span>':'')+
          '</span><span class="project-go">打开项目 <span aria-hidden="true">›</span></span></span></a>';
        return;
      }
      if (kind!==lastKind && (kind==='doc' || kind==='resume')) {
        html+='<div class="lookup-caution">'+(kind==='doc'?'关联底稿 · 回答时请用工作总表中的最新记录':'简历原句 · 点击核对工作台依据')+'</div>';
      }
      lastKind=kind;
      const label=kind==='doc'?'底稿':kind==='detail'?'详情':kind==='resume'?'简历':
        kind==='faq'?(row.local ? studyLinks.applications?.[node.topic?.id] || (node.hint?'问号':'本场问答')
          :sourceLabel(row.groupId || node.group?.id)):node.hint?'问号':row.role?'职责':node.kind;
      const signal=row.checkComparison?'核对比较对象':!row.full?'部分命中':!row.exact?'相关词':'';
      const pathLabel=row.local && kind==='faq' ?
        row.projectName || (node.topic?.review_card ? entryName(node.group,node.topic) : node.hint ? node.topic?.title :
          node.group && node.topic ? questionHeading(node.group,node.topic) : '') :
        node?.group ? evidencePath(node,path).replace(label+' · ','') : path;
      const stage=(refIndex.outgoing.get(node?.id)||[]).find(edge=>edge.slot?.contextAfter);
      const status=stage && refIndex.nodes.get(stage.source)?.cue;
      // When the question is the match, show its actual lead rather than
      // the last occurrence of that word deep in a table or a footnote.
      const numeric=highlights.some(term=>/^\d/.test(term));
      const cue=node?.cue && kind==='faq' && !numeric && (row.titleHit ||
        highlights.length && highlights.every(term=>termAt(row.heading,term)>=0));
      const snippet=cue ? markLookup(node.cue,highlights,125) : markLookup(text,highlights,highlights.includes('分母')?158:106);
      const boundary=lookupBoundary(node,text);
      const showStatus=status && !snippet.includes(esc(status))
        && (node.hint || /超纲|二次排查|自动选题/.test(snippet.replace(/<\/?mark>/g,'')));
      const href=kind==='faq' && !node.hint ? (row.route || readingHref(node)) : '';
      const owner=href && book.byGroup.get(row.groupId || node?.group?.id);
      const action=href ? (owner && owner!==book.current && sessionGroup() ? '切到'+(owner.round || owner.name) : '打开题目') :
        kind==='doc'?'看底稿':kind==='detail'?'看详情':kind==='resume'?'看简历':'预览';
      const tag=href?'a':'button';
      const attrs=href?'href="'+esc(href)+'" data-workspace-link data-reading-link':'type="button"';
      html+=`<${tag} ${attrs} class="res-item" data-result="${index}">
        <div class="res-item-head"><span class="res-tag">${esc(label)}</span>
        <span class="res-title">${markLookup(title,highlights)}</span>
        ${signal?'<span class="lookup-signal">'+signal+'</span>':''}
        ${action?'<span class="lookup-action" aria-hidden="true">'+esc(action)+'</span>':''}</div>
        ${pathLabel && pathLabel!==label?'<div class="lookup-path">'+esc(pathLabel)+'</div>':''}
        <div class="res-snip">${snippet}</div>
        ${showStatus?'<span class="source-status">实施阶段　'+esc(status)+'</span>':''}
        ${boundary?'<span class="source-status">'+esc(refText(boundary))+'</span>':''}</${tag}>`;
    });
    if (visible.length>desk.limit) html+='<button type="button" class="lookup-more">继续查看 '+(visible.length-desk.limit)+' 条</button>';
    if (!visible.length && !state.draftSearchPending && !state.draftSearchError) html+=searchEmpty(q,all.length>0);
    if (state.draftSearchPending) html+='<div class="res-status">正在核对 '+state.data.docs_meta.length+' 份关联底稿…</div>';
    else if (state.draftSearchError) html+=searchRetry();
    if (keepPosition) {
      // The slower document lookup appends to the same ranked set. Keep
      // visible buttons mounted while someone is pressing or focusing one.
      const template=document.createElement('template');
      template.innerHTML=html;
      const rows=[...template.content.children];
      rows.forEach((row,i)=>{
        const old=sBody.children[i];
        if (!old) sBody.append(row);
        else if (row.hasAttribute('data-result') && old.dataset.result===row.dataset.result &&
                 old.getAttribute('href')===row.getAttribute('href') && old.innerHTML===row.innerHTML) return;
        else if (!old.isEqualNode(row)) old.replaceWith(row);
      });
      while (sBody.children.length>rows.length) sBody.lastElementChild.remove();
    } else sBody.innerHTML=html;
    const items=[...sBody.querySelectorAll('[data-result]')];
    items.forEach((button,i)=>{
      if (button.tagName==='BUTTON') button.onclick=()=>openLookupResult(visible[i],i);
    });
    const resume=sBody.querySelector('[data-resume-link]');
    if (resume) resume.onclick=()=>{
      if (!leaveEditor()) return;
      closeSearch(false);
      selectResume({restoreScroll:true});
    };
    sBody.querySelectorAll('[data-career]').forEach(button=>button.onclick=()=>{
      const row=desk.index.find(r=>r.node?.cid===button.dataset.career && r.role);
      if (row) openLookupResult({...row,highlights:[]},0);
    });
    const scopes=[...sBody.querySelectorAll('#lookup-scope [data-scope]')];
    for (const [idx,button] of scopes.entries()) {
      button.onclick=()=>{
        if (desk.scope!==button.dataset.scope) {
          desk.scope=button.dataset.scope;
          renderDeskResults(q);
        }
        sInput.focus({preventScroll:true});
      };
      button.onkeydown=e=>{
        if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return;
        e.preventDefault();
        const step=e.key==='ArrowRight'?1:-1;
        scopes[(idx+step+scopes.length)%scopes.length].focus({preventScroll:true});
      };
    }
    if (keepPosition && focusScope) scopes.find(b=>b.dataset.scope===focusScope)?.focus({preventScroll:true});
    const more=sBody.querySelector('.lookup-more');
    if (more) more.onclick=()=>{
      const firstNew=desk.limit;
      desk.limit+=30;
      renderDeskResults(q,true);
      sBody.querySelector('[data-result="'+firstNew+'"]')?.focus({preventScroll:true});
      state.searchSelectedIdx=firstNew;
      updateSearchSelection();
    };
    state.searchSelectedIdx=items.length ? Math.max(0,Math.min(previous,items.length-1)) : -1;
    items[state.searchSelectedIdx]?.classList.add('is-selected');
    sBody.scrollTop=top;
  }

  function highlightSnippet(text, query) {
    const idx = text.toLowerCase().indexOf(query.toLowerCase());
    if (idx < 0) return esc(text.slice(0, 90));
    const [start,end]=snippetRange(text,idx,query.length,98);
    const pre = (start && !/[。！？!?；;\n]/u.test(text[start-1])?'…':'') + esc(text.slice(start, idx));
    const hit = esc(text.slice(idx, idx + query.length));
    const post = esc(text.slice(idx + query.length, end)) + (end<text.length && !/[。！？!?；;\n]/u.test(text[end-1])?'…':'');
    return `${pre}<mark>${hit}</mark>${post}`;
  }

  function openSearch() {
    if (!state.data) return;
    if (!isMob() && !desk.index) buildDeskSearch();
    const origin=(!drawer.hidden || !hintPop.hidden) && state.lastFocused?.isConnected ? state.lastFocused : null;
    closeAllOverlays();
    if (origin) state.lastFocused=origin;
    else rememberFocus();
    state.searchSelectedIdx = -1;
    sBg.hidden = false;
    sModal.hidden = false;
    if (!isMob()) dismissPicker();
    desk.searchArea=searchArea();
    const saved=lastSearches.get(desk.searchArea);
    sInput.placeholder=isMob()?'搜项目、数字或问题':'搜项目、数字或问题，用空格分开关键词';
    sInput.value=saved?.query || '';
    desk.scope=saved?.scope || 'all';
    desk.chip=saved?.chip || null;
    desk.matches=null;
    desk.mobileCounts=saved?.expanded || {};
    triggerSearch(saved?.limit);
    sInput.focus({preventScroll:true});
    sInput.select();
    if (saved) {
      restoreLookupPosition(saved);
      // The document list arrives after local matches. Do not clip a selection
      // near the end of that list to the last initially available document.
      if (state.draftSearchPending) desk.restoreLookup=saved;
    }
  }

  function restoreLookupPosition(saved) {
    const items=sBody.querySelectorAll('.res-item');
    state.searchSelectedIdx=Math.min(saved.index,items.length-1);
    items.forEach((el,i)=>el.classList.toggle('is-selected',i===state.searchSelectedIdx));
    sBody.scrollTop=saved.scroll;
  }

  function finishDocumentSearch() {
    const saved=desk.restoreLookup;
    const active=document.activeElement;
    const key=active?.dataset?.scope;
    const selected=state.searchSelectedIdx;
    const scrolled=sBody.scrollTop;
    renderSearchBody(true);
    if (saved) restoreLookupPosition(saved);
    else if (isMob()) restoreLookupPosition({index:selected,scroll:scrolled});
    if (key && !active.isConnected) sBody.querySelector('[data-scope="'+CSS.escape(key)+'"]')?.focus({preventScroll:true});
    desk.restoreLookup=null;
  }
  for (const action of ['keydown','pointerdown','wheel','touchstart']) {
    sModal.addEventListener(action,()=>desk.restoreLookup=null,{capture:true,passive:true});
  }

  function updateSearchSelection() {
    const items = [...sBody.querySelectorAll('.res-item')];
    items.forEach((el, i) => {
      el.classList.toggle('is-selected', i === state.searchSelectedIdx);
      if (i === state.searchSelectedIdx) {
        const top = sBody.getBoundingClientRect().top+(sBody.querySelector('.lookup-controls')?.offsetHeight || 0);
        if (el.getBoundingClientRect().top<top) sBody.scrollTop+=el.getBoundingClientRect().top-top;
        else el.scrollIntoView({block:'nearest'});
      }
    });
  }

  // Search still matches the same index. Compose its preview from the fields
  // a user can actually read, without IDs, binding keys or page names.
  function resultExcerpt(hit,query) {
    if (hit.kind!=='faq' && hit.kind!=='card') return highlightSnippet(hit.text,query);
    const card=state.cardMap.get(hit.card_id);
    const root=hit.kind==='faq' ? state.data.faq.groups.find(g=>g.id===hit.group_id)?.items.find(i=>i.id===hit.faq_id) :
      card?.tabs?.find(t=>t.id===hit.tab_id) || card;
    const text=[];
    function visibleContent(row) {
      if (!row || typeof row!=='object') return;
      for (const name of ['title','lead','goal','cue','overview','body_html','table_html']) {
        if (typeof row[name]!=='string') continue;
        const value=refText(row[name]).trim();
        if (value) text.push(value);
      }
      for (const name of ['sections','items','pillars','children','tradeoffs','outcomes']) {
        if (Array.isArray(row[name])) row[name].forEach(visibleContent);
      }
      Object.values(row.hints || {}).forEach(visibleContent);
    }
    visibleContent(root);
    return highlightSnippet(text.join('  '),query);
  }

  function renderSearchBody(keepPosition=false) {
    const q = sInput.value.trim();
    sClear.hidden = !q;
    if (!isMob()) return renderDeskResults(q,keepPosition);

    if (!q) return searchStart();

    const ql = q.toLowerCase();
    const unit=normalizeSearch(spokenNumber(q));
    const contains= /^\d/.test(unit) ?
      text=>termAt(normalizeSearch(text),unit)>=0 :
      text=>text.toLowerCase().includes(ql);
    const cardHits = [];
    const faqHits = [];
    const detailHits = [];
    const resumeHits = [];
    const detailIds=new Set();
    const session=book.current && searchArea()===studyUrl(book.current) ? book.current : null;
    for (const entry of state.data.search_index) {
      const card=entry.kind==='card' && state.cardMap.get(entry.card_id);
      const tab=card && card.tabs?.find(part=>part.id===entry.tab_id);
      const names=[entry.title,entry.group_title,entry.kicker,tab?.title,tab?.label];
      if (contains(entry.text) || names.some(t=>t && contains(t))) {
        if (entry.kind === 'card') cardHits.push(entry);
        else if (entry.kind === 'faq') faqHits.push(entry);
        else if (entry.kind === 'detail' && !detailIds.has(entry.detail_id)) {
          detailHits.push(entry);
          detailIds.add(entry.detail_id);
        }
        else if (entry.kind === 'resume') resumeHits.push(entry);
      }
    }

    // Keep the first page compact without hiding later hits from a large library.
    const counts=desk.mobileCounts || (desk.mobileCounts={});
    const limit=type=>counts[type] || (type==='resume'?6:10);
    const more=(type,hits)=>{
      const n=hits.length-limit(type);
      return n<=0?'':'<button type="button" data-mobile-more="'+type+'">再看 '+Math.min(n,12)+' 条</button>';
    };
    const tier=h=>session && session.groups.some(g=>g.id===h.group_id || g===h.group_id) ? 0 : 1;
    if (session) faqHits.sort((a,b)=>tier(a)-tier(b));
    let html = '';
    // Offer the same active-interview question links in a narrow reader, too.
    // Ordinary document and project results remain available below them.
    if (session && q.length>=2 && !state.editMode) {
      if (!desk.index) buildDeskSearch();
      const answers=rankedResults(q).filter(row=>row.kind==='faq' && !row.node?.hint &&
        row.node?.topic?.review_card && book.byGroup.get(row.groupId || row.node.group?.id)===session &&
        (row.full || row.highlights.length>=2)).slice(0,3);
      if (answers.length) {
        html+='<div class="res-group-lbl">本场追问</div>'+answers.map(row=>
          '<a class="res-item" data-ask-result href="'+esc(row.route || readingHref(row.node))+'">'+
          '<span class="res-item-head"><span class="res-title">'+markLookup(row.title,row.highlights)+'</span>'+
          (row.full?'':'<span class="res-tag">部分命中</span>')+'</span>'+
          '<span class="res-snip">'+markLookup(row.text,row.highlights,92)+'</span></a>').join('');
      }
    }
    if (cardHits.length) {
      html += `<div class="res-group-lbl">工作总表（${cardHits.length}）</div>`;
      html += cardHits.slice(0,limit('card')).map(h => `
        <button type="button" class="res-item" data-hit-card="${esc(h.card_id)}" data-hit-tab="${esc(h.tab_id || '')}">
          <div class="res-item-head">
            <span class="res-tag">${esc(h.kicker)}</span>
            <span class="res-title">${esc(h.title)}</span>
          </div>
          <div class="res-snip">${resultExcerpt(h, q)}</div>
        </button>
      `).join('');
      html+=more('card',cardHits);
    }
    if (faqHits.length) {
      html += `<div class="res-group-lbl">问答与方法（${faqHits.length}）</div>`;
      html += faqHits.slice(0,limit('faq')).map(h => `
        <button type="button" class="res-item" data-hit-faq="${esc(h.faq_id)}" data-hit-faq-group="${esc(h.group_id || 'all')}">
          <div class="res-item-head">
            <span class="res-tag">${esc(h.group_title || '常见问题')} · ${esc(h.num || 'Q')}</span>
            <span class="res-title">${esc(h.title)}</span>
          </div>
          <div class="res-snip">${resultExcerpt(h, q)}</div>
        </button>
      `).join('');
      html+=more('faq',faqHits);
    }
    if (detailHits.length) {
      html += `<div class="res-group-lbl">项目详情（${detailHits.length}）</div>`;
      html += detailHits.slice(0,limit('detail')).map(h => `
        <button type="button" class="res-item" data-hit-detail="${esc(h.detail_id)}" data-hit-owner="${esc(h.card_id)}" data-hit-tab="${esc(h.tab_id || '')}">
          <div class="res-item-head">
            <span class="res-tag">详情</span>
            <span class="res-title">${esc(h.title)}</span>
          </div>
          <div class="res-snip">${resultExcerpt(h, q)}</div>
        </button>
      `).join('');
      html+=more('detail',detailHits);
    }
    if (resumeHits.length) {
      html += `<div class="res-group-lbl">简历（${resumeHits.length}）</div>`;
      html += resumeHits.slice(0,limit('resume')).map(h => `
        <button type="button" class="res-item" data-hit-resume="${esc(h.anchor || '')}" data-resume-version="${esc(h.resume_id || '')}">
          <div class="res-item-head">
            <span class="res-tag">${esc(state.data.resumes.find(d=>d.id===h.resume_id)?.label || '简历')}</span>
            <span class="res-title">${esc(h.title)}</span>
          </div>
          <div class="res-snip">${resultExcerpt(h, q)}</div>
        </button>
      `).join('');
      html+=more('resume',resumeHits);
    }
    if (state.draftSearchHits.length) {
      html += `<div class="res-group-lbl">关联底稿（${state.draftSearchHits.length}）</div>`;
      html += state.draftSearchHits.slice(0,limit('doc')).map(h => `
        <button type="button" class="res-item" data-hit-doc="${esc(h.doc_id)}" data-hit-owner="${esc(h.card_id)}" data-hit-tab="${esc(h.tab_id || '')}">
          <div class="res-item-head">
            <span class="res-tag">${esc(h.tag)}</span>
            <span class="res-title">${esc(h.title)}</span>
          </div>
          <div class="res-snip">${highlightSnippet(documentExcerpt(h,q), q)}</div>
        </button>
      `).join('');
      html+=more('doc',state.draftSearchHits);
    } else if (state.draftSearchPending) {
      html+='<div class="res-status">正在查找关联底稿…</div>';
    } else if (state.draftSearchError) html+=searchRetry();
    if (!html) html=searchEmpty(q);
    sBody.innerHTML = html;
    if (!keepPosition) sBody.scrollTop=0;
    const primary=sBody.querySelector('[data-ask-result]');
    state.searchSelectedIdx = primary ? 0 : -1;
    primary?.classList.add('is-selected');
    sBody.querySelectorAll('[data-ask-result]').forEach(link=>link.onclick=e=>{
      if (!isOrdinaryClick(e)) return;
      e.preventDefault();
      state.searchSelectedIdx=[...sBody.querySelectorAll('.res-item')].indexOf(link);
      openReading(link.hash);
    });

    sBody.querySelectorAll('[data-mobile-more]').forEach(button=>button.onclick=()=>{
      const type=button.dataset.mobileMore;
      const old=limit(type);
      counts[type]=old+12;
      renderSearchBody(true);
      const next=sBody.querySelectorAll('[data-hit-'+type+']')[old];
      if (next) {
        state.searchSelectedIdx=[...sBody.querySelectorAll('.res-item')].indexOf(next);
        next.focus();
        updateSearchSelection();
      }
    });
    sBody.querySelectorAll('[data-hit-card]').forEach(btn => {
      btn.onclick = () => {
        const cid = btn.dataset.hitCard;
        const tid = btn.dataset.hitTab || '';
        closeSearch(false);
        if (session && !state.editMode) {
          visit(caseProjectUrl(session,cid,tid==='root'?'':tid));
          expandMatchingLeaf(q);
        } else selectCard(cid, { tabId: tid || undefined, highlightQuery: q });
      };
    });
    sBody.querySelectorAll('[data-hit-faq]').forEach(btn => {
      btn.onclick = () => {
        const fid = btn.dataset.hitFaq;
        const fgid = btn.dataset.hitFaqGroup || '';
        closeSearch(false);
        selectFaq({ groupId: resolveFaqNavGroupForId(fgid), focusFaqId: fid, highlightQuery: q });
      };
    });
    sBody.querySelectorAll('[data-hit-detail]').forEach(btn => {
      btn.onclick = () => {
        const owner = btn.dataset.hitOwner;
        const tid = btn.dataset.hitTab || '';
        const did = btn.dataset.hitDetail;
        closeSearch(false);
        const res = resolveCardTarget(owner, tid);
        const card = state.cardMap.get(res.cardId);
        openDetailDrawer(did, card?.detail_ids || [did]);
      };
    });
    sBody.querySelectorAll('[data-hit-resume]').forEach(btn => {
      btn.onclick = () => {
        const anchor = btn.dataset.hitResume || '';
        closeSearch(false);
        selectResume({ anchor, id:btn.dataset.resumeVersion });
      };
    });
    sBody.querySelectorAll('[data-hit-doc]').forEach(btn => {
      btn.onclick = () => {
        const owner = btn.dataset.hitOwner;
        const tid = btn.dataset.hitTab || '';
        const docId = btn.dataset.hitDoc;
        closeSearch(false);
        const res = resolveCardTarget(owner, tid);
        const card = state.cardMap.get(res.cardId);
        openDraftDrawer(docId, { siblings: card?.attached_docs || [], highlightQuery: q });
      };
    });
  }

  function triggerSearch(limit) {
    desk.restoreLookup=null;
    desk.limit=Number.isInteger(limit) ? limit : 24;
    if (!Number.isInteger(limit)) {desk.scope='all';desk.mobileCounts={};}
    const q = sInput.value.trim();
    if (desk.chip && q!==desk.chip.query) desk.chip=null;
    clearTimeout(state.searchTimer);
    if (state.searchAbort) { state.searchAbort.abort(); state.searchAbort = null; }
    state.draftSearchHits = [];
    state.draftSearchError = '';
    state.draftSearchPending = q.length >= 2 && !!state.data.docs_meta?.length;
    renderSearchBody();
    if (!state.draftSearchPending) return;
    state.searchTimer = setTimeout(async () => {
      const ctrl = new AbortController();
      state.searchAbort = ctrl;
      try {
        const resp = await deskFetch(`/api/search?q=${encodeURIComponent(q)}`, { cache: 'no-store', signal: ctrl.signal });
        if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
        const res = await resp.json();
        if (sInput.value.trim() === q && !ctrl.signal.aborted) {
          state.draftSearchPending = false;
          state.draftSearchHits = res.draft_hits || [];
          finishDocumentSearch();
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        if (sInput.value.trim() === q && !ctrl.signal.aborted) {
          state.draftSearchPending = false;
          state.draftSearchError = err?.message || '网络异常';
          finishDocumentSearch();
        }
      }
    }, 140);
  }

  /* ===================================================================
     IMAGE LIGHTBOX
     =================================================================== */
  function openLightbox(src, caption = '') {
    rememberFocus();
    lbImgSlot.innerHTML = `<img src="${esc(src)}" alt="${esc(caption)}">`;
    lbCap.textContent = caption;
    lightbox.hidden = false;
    requestAnimationFrame(() => document.getElementById('lb-close')?.focus({ preventScroll: true }));
  }

  /* ===================================================================
     GLOBAL EVENT WIRING & BOOTSTRAP
     =================================================================== */
  mainWrap.addEventListener('scroll', () => {
    if (state.view==='resume' && !isMob()) updateResumeSection();
    updateScrolledHeader();
    if (!hintPop.hidden) {
      if (state.hintPinned && state.hintActiveTrigger) positionHintPopover(state.hintActiveTrigger);
      else closeHintOverlay(false);
    }
  }, { passive: true });
  // Rebuild mode-specific navigation when a split view, orientation change or
  // zoom crosses the reader breakpoint. Never replace an unsaved editor.
  function refreshReadingLayout() {
    if (!state.data || isMob()===renderedForPhone || appShell.classList.contains('unavailable')) return;
    if (state.activeEditKey || state.editSaving || state.editMode) {
      renderSidebars();
      return;
    }
    if (!sModal.hidden || !drawer.hidden || !lightbox.hidden || byID('notes-dialog').open) return;
    closeProjectPanel();
    closeHintOverlay(false);
    closeDirSheet(false);
    const saved=readingSnapshot();
    const selector='.leaf.is-open[data-faq-id],.example-story [data-chapter],.cv-page section';
    const targets=[...appEl.querySelectorAll(selector)];
    const anchor=targets.filter(el=>el.getBoundingClientRect().bottom>80 && el.getBoundingClientRect().top<innerHeight)
      .sort((a,b)=>Math.abs(a.getBoundingClientRect().top-100)-Math.abs(b.getBoundingClientRect().top-100))[0];
    const index=targets.indexOf(anchor);
    const relative=anchor?.getBoundingClientRect().top;
    renderAll();
    restoreReading(saved);
    const next=appEl.querySelectorAll(selector)[index];
    if (saved.top>72 && next) {
      const offset=Math.min(Math.max(100,getStickyOffset()+12,relative),mainWrap.clientHeight*.53);
      mainWrap.scrollTop+=next.getBoundingClientRect().top-offset;
      updateScrolledHeader();
    }
    if (state.view==='resume' && !isMob()) updateResumeSection();
  }

  function queueReadingLayout() {
    clearTimeout(layoutTimer);
    if (renderedForPhone!==isMob()) layoutTimer=setTimeout(refreshReadingLayout,155);
  }
  const layoutObserver=new MutationObserver(queueReadingLayout);
  for (const el of [sModal,drawer,lightbox,byID('notes-dialog')]) {
    layoutObserver.observe(el,{attributes:true,attributeFilter:['hidden','open']});
  }
  window.addEventListener('resize', () => {
    queueReadingLayout();
    if (state.view === 'faq') revealHorizontalButton(appEl.querySelector('.faq-jumps [aria-current="location"]'));
    syncProjectLayout();
    if (!hintPop.hidden && state.hintActiveTrigger) {
      if (isMob()) closeHintOverlay(false);
      else positionHintPopover(state.hintActiveTrigger);
    }
  });
  hintPop.addEventListener('mouseenter', () => {
    if (!isMob()) clearHintTimers();
  });
  hintPop.addEventListener('mouseleave', () => {
    if (!isMob()) scheduleHideHint(160);
  });
  hintPop.querySelector('#hp-close').onclick = () => closeHintOverlay(false);
  hintBg.onclick = () => closeHintOverlay(true);
  hintSheet.querySelector('#hs-close').onclick = () => closeHintOverlay(true);
  hintSheet.querySelector('#hs-foot-close').onclick = () => closeHintOverlay(true);
  attachSwipeDown(hintSheet.querySelector('#hs-drag-zone'), hintSheet, () => closeHintOverlay(true));
  document.addEventListener('click', e => {
    if (hintPop.hidden) return;
    if (hintPop.contains(e.target) || e.target.closest?.('.hint-trigger')) return;
    closeHintOverlay(false);
  });

  document.getElementById('btn-sim-exit').onclick = () => {
    closeHintOverlay(false);
    document.body.classList.remove('is-mobile-sim');
    queueReadingLayout();
  };
  document.getElementById('sb-search-btn').onclick = openSearch;
  // Switching workspaces and navigating within them are separate actions.
  // A second click on the active tab must not navigate or drop an edit.
  modeCardsBtn.onclick = () => { if (state.view==='start') visit('#book'); else if (area()!=='cards') visit('#library'); };
  modeFaqBtn.onclick = () => { if (area()!=='faq') visit(desk.lastVisit.get('questions') || '#questions'); };

  mobBtnDir.onclick = openDirSheet;
  if (mobBtnFaq) mobBtnFaq.onclick = () => mobileArea('faq');
  mobBtnView.onclick = () => mobileArea(state.view==='resume'?'card':'resume');
  mobBtnSearch.onclick = openSearch;

  dirBg.onclick = () => closeDirSheet(true);
  document.getElementById('dir-close').onclick = () => closeDirSheet(true);
  document.getElementById('dir-foot-close').onclick = () => closeDirSheet(true);
  attachSwipeDown(document.getElementById('dir-drag-zone'), dirSheet, () => closeDirSheet(true));

  dBg.onclick = () => closeDrawer(true);
  document.getElementById('d-close').onclick = () => closeDrawer(true);
  document.getElementById('d-foot-close').onclick = () => closeDrawer(true);
  dPrev.onclick = () => { if (dPrev.dataset.tid) openDetailDrawer(dPrev.dataset.tid, state.drawerListIds); };
  dNext.onclick = () => { if (dNext.dataset.tid) openDetailDrawer(dNext.dataset.tid, state.drawerListIds); };
  attachSwipeDown(document.getElementById('d-drag-zone'), drawer, () => closeDrawer(true));

  sBg.onclick = () => closeSearch(true);
  document.getElementById('s-close').onclick = () => closeSearch(true);
  sClear.onclick = () => { sInput.value = ''; triggerSearch(); sInput.focus(); };
  sInput.addEventListener('input', triggerSearch);
  sInput.addEventListener('keydown', e => {
    if (e.isComposing || e.keyCode===229) return;
    const items = [...sBody.querySelectorAll('.res-item')];
    if (!items.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      state.searchSelectedIdx = (state.searchSelectedIdx + 1) % items.length;
      updateSearchSelection();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      state.searchSelectedIdx = (Math.max(0,state.searchSelectedIdx) - 1 + items.length) % items.length;
      updateSearchSelection();
    } else if (e.key === 'Enter' && state.searchSelectedIdx >= 0) {
      e.preventDefault();
      items[state.searchSelectedIdx].click();
    }
  });

  document.getElementById('lb-close').onclick = () => closeLightbox(true);
  lightbox.onclick = e => { if (e.target === lightbox) closeLightbox(true); };

  document.addEventListener('keydown', e => {
    if(document.getElementById('notes-dialog').open)return;
    if (e.isComposing) return;
    const overlay=[lightbox,sModal,hintSheet,drawer,dirSheet].find(el=>!el.hidden);
    if (overlay && e.key==='Tab') {
      const focusable=[...overlay.querySelectorAll('a[href],input,button,summary,textarea,select,[tabindex="0"]')]
        .filter(el=>!el.disabled && el.tabIndex>=0 && el.getClientRects().length &&
          getComputedStyle(el).visibility!=='hidden' && !el.closest('[inert],[aria-hidden=true]'));
      if (focusable.length) {
        e.preventDefault();
        const i=focusable.indexOf(document.activeElement);
        const pos=i<0?(e.shiftKey?focusable.length-1:0):(i+(e.shiftKey?-1:1)+focusable.length)%focusable.length;
        const nextFocus=focusable[pos];
        if (nextFocus.closest('.doc-rail')) {
          nextFocus.focus({preventScroll:true});
          revealHorizontalButton(nextFocus);
        } else nextFocus.focus();
      }
      return;
    }
    const jump=e.target.closest('.faq-jumps button');
    if (jump && !e.metaKey && !e.ctrlKey && !e.altKey &&
        ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) {
      const enabled=[...jump.parentElement.querySelectorAll('button:not(:disabled)')].filter(b=>b.offsetWidth);
      const offset=e.key==='ArrowRight'?1:-1;
      const next=e.key==='Home'?0:e.key==='End'?enabled.length-1:
        (enabled.indexOf(jump)+offset+enabled.length)%enabled.length;
      e.preventDefault();
      enabled[next]?.focus({preventScroll:true});
      return;
    }
    const choice=e.target.closest('.tabs [data-tab],#d-doc-tabs [data-switch-doc]');
    if (choice && !e.metaKey && !e.ctrlKey && !e.altKey &&
        ['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) {
      const choices=[...choice.parentElement.querySelectorAll('button:not(:disabled)')];
      const offset=e.key==='ArrowRight'?1:-1;
      const target=e.key==='Home'?0:e.key==='End'?choices.length-1:
        (choices.indexOf(choice)+offset+choices.length)%choices.length;
      e.preventDefault();
      choices[target]?.click();
      return;
    }
    const slash = e.key==='/' && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing
      && !isMob() && !e.target.closest('input,textarea,select,[contenteditable=true]');
    if (slash || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      if (!lightbox.hidden) closeLightbox(false);
      if (sModal.hidden) openSearch();
      else closeSearch(true);
      return;
    }
    if (e.key === 'Escape') {
      clearTimeout(projectTimer);
      if (!lightbox.hidden) closeLightbox(true);
      else if (!sModal.hidden) closeSearch(true);
      else if (!hintSheet.hidden || !hintPop.hidden) closeHintOverlay(true);
      else if (!drawer.hidden) closeDrawer(true);
      else if (!dirSheet.hidden) closeDirSheet(true);
      else if (dismissPicker(true)) return;
      else if (!projectPanel.hidden) closeProjectPanel(true);
      else if (state.activeEditKey && (state.view === 'card' || state.view === 'faq')) {
        if (!leaveEditor()) return;
        state.activeEditKey = null;
        rerenderCardPreservingView(state.view === 'faq' ? { isFaqView: true } : state.cardMap.get(state.activeCardId));
      }
    }
  });

  // The first row switches project pages. Keep the second row in the
  // same sticky container so every jump uses the measured height of both.
  function projectControls(review) {
    if (!review || isMob() || state.editMode) return;
    const bar=appEl.querySelector('#card-sticky-nav');
    const title=appEl.querySelector('.review-source-title');
    if (!bar || !title) return;
    const toggle=title.querySelector('[data-toggle-meta]');
    const meta=appEl.querySelector('#review-card-info');
    const sections=review.tab.sections.map((sec,i)=>({
      anchor:'sec-'+i,
      shortLabel:({background:'背景', 'pain-points':'痛点', work:'主要工作', tradeoffs:'取舍',
        outcomes:'成果', role:'分工', solutions:'方案', followup:'后续'})[sec.id] || shortSecLabel(sec.label),
      fullLabel:sec.label,
    }));
    if (meta) {
      const source=document.createElement('div');
      source.className='role-row';
      source.innerHTML='<span class="role-lbl">来源</span><span class="role-txt">'+esc(review.tab.card.title)+'</span>';
      meta.prepend(source);
      toggle?.classList.add('review-meta');
    }
    if (sections.length>1) {
      const row=document.createElement('div');
      row.className='study-tools';
      const nav=document.createElement('nav');
      nav.className='study-sections';
      nav.setAttribute('aria-label','本页速查');
      nav.innerHTML=renderJumpButtonsHtml(sections);
      for (const button of nav.querySelectorAll('[title]')) {
        button.setAttribute('aria-description',button.title);
        button.removeAttribute('title');
      }
      row.append(nav);
      if (toggle) row.append(toggle);
      bar.classList.add('with-study-tools');
      bar.append(row);
      if (meta) bar.append(meta);
    } else if (toggle) {
      appEl.querySelector('header .top-actions').prepend(toggle);
    }
    title.remove();
  }

  // The same destinations can be listed at both topic and question level.
  // Keep question links first and show only the additional topic material.
  function mergeRelatedProjects(activeLeaf, outline) {
    if (isMob() || state.editMode) return;
    const extra=appEl.querySelector(':scope > .faq-related:last-child, :scope > .extra-projects > .faq-related');
    if (!extra || !activeLeaf) return;
    const key=button=>{
      const resolved=resolveCardTarget(button.dataset.jumpCard,button.dataset.jumpTab || '');
      return [resolved.cardId,resolved.tabId,button.dataset.relatedSource || ''].join('|');
    };
    const shown=new Set(outline?[]:[...activeLeaf.querySelectorAll('.faq-related [data-jump-card]')].map(key));
    const links=[...extra.querySelectorAll('[data-jump-card]')];
    for (const button of links) {
      const id=key(button);
      button.hidden=shown.has(id);
      shown.add(id);
    }
    const count=links.filter(btn=>!btn.hidden).length;
    let group=extra.closest('.extra-projects');
    if (!group) {
      group=document.createElement('details');
      group.className='extra-projects';
      group.innerHTML='<summary></summary>';
      extra.replaceWith(group);
      group.append(extra);
    }
    group.hidden=!count;
    group.firstElementChild.textContent='本专题的其他项目（'+count+'）';
    if (extra.firstChild?.nodeType===Node.TEXT_NODE) extra.firstChild.nodeValue='';
  }

  // Only move after an intentional expansion at the lower edge of the reading area.
  appEl.addEventListener('click',event=>{
    if (isMob() || state.editMode) return;
    if (event.target.closest('[data-expand-sec],.leaf-btn,[data-toggle-pending-sec],.sec-block summary,.review-point summary')) {
      requestAnimationFrame(syncProjectLayout);
    }
    const hit=event.target.closest('.faq-point > summary,.leaf-btn');
    if (!hit) return;
    requestAnimationFrame(()=>{
      const item=hit.closest('.faq-point,.leaf');
      if (!item?.isConnected || !item.matches('[open],.is-open')) return;
      const rect=item.getBoundingClientRect();
      const bottom=mainWrap.getBoundingClientRect().bottom;
      if (rect.bottom<=bottom || rect.top<bottom*0.48) return;
      const distance=Math.min(rect.top-Math.max(getStickyOffset()+12,100),rect.bottom-bottom+34);
      if (distance>0) mainWrap.scrollTop+=distance;
    });
  });

  function spokenNumber(query,shortcuts=true) {
    const digits='零一二三四五六七八九';
    const integer=word=>{
      if (/^\d+$/.test(word)) return word;
      if (word.length===1 && digits.includes(word)) return digits.indexOf(word);
      if (!/^[一二三四五六七八九]?十[一二三四五六七八九]?$/.test(word)) return word;
      const [left,right]=word.split('十');
      return 10*(left?digits.indexOf(left):1)+(right?digits.indexOf(right):0);
    };
    return query.replace(/百分之\s*([一二三四五六七八九十]{1,3}|\d+(?:\.\d+)?)|([一二三四五六七八九十]{1,3}|\d+(?:\.\d+)?)\s*个(百分)?点/g,
      (original,rate,points,explicit)=>rate ? integer(rate)+'%' :
        (explicit || shortcuts) ? integer(points)+'个百分点' : original);
  }

  function lookupContext(query) {
    const notes=[];
    if (/个(?:百分)?点/.test(query)) {
      notes.push('按百分点查找。请展开原文核对变化前后的比例。');
    }
    if (/离职|离开|为什么走|跳槽|换工作|去留|任职不长|选择这份|工作期待|求职动机|转行|毕业.*产品/.test(query)) {
      notes.push('个人原因以本人说法为准。项目经历可以核对时间和业务选择。');
    }
    const recap=sessionGroup() && studyLinks.briefs[book.current.id]?.debrief;
    if (recap?.terms?.some(word=>query.includes(word) ||
        word.length===4 && query.includes(word.slice(0,2)) && query.includes(word.slice(2)))) {
      notes.push(book.current.name+'面后信息 · '+recap.text+'下方其他项目只供对照。');
    }
    return notes.map(line=>'<div class="lookup-caution">'+esc(line)+'</div>').join('');
  }

  function evidenceLinks(items) {
    return items.map(([id,label])=>sourceLink(id,label)).filter(Boolean).join('');
  }
  function careerEvidence(){return evidenceLinks(studyLinks.career||[]);}

  function metricLabel(check) {
    const node=refIndex.nodes.get(check.source);
    const text=node?.published || '';
    if (check.format==='range') {
      const rates=node?.cue?.match(/\d+%\s*[–—~-]\s*\d+%/g);
      if (rates?.length===2) return rates.join(' → ');
    } else if (check.format==='comparison' && node?.item?.comparison) { return node.item.comparison;

    }
    return check.fallback || node?.cue || node?.title || check.label;
  }

  function retrospectiveEvidence(debrief) {
    return esc(debrief.text)+(debrief.links?.length?'<br>可借鉴　'+evidenceLinks(debrief.links):'');
  }

  function mountStudyHome(home, group) {
    const doc = selectedResume();
    if (!home || isMob() || !doc || state.editMode) return;
    // The saved preparation note may predate a move. Its shortcuts describe
    // today's live project index, even if the original note remains unchanged.
    for (const item of group.items.filter(i=>i.review_card)) {
      const index=home.querySelector('a[href="'+CSS.escape(entryUrl(group,item)+'?questions=1')+'"]');
      if (index) {
        const rows=sectionQuestions(item,reviewPages(item,state.data.cards));
        index.textContent=rows.length+(rows.some(r=>r.question.review_source_only)?' 项速查':' 道追问');
      }
    }
    const header = document.createElement('div');
    header.className = 'study-brief';
    const line=(name,body)=>'<div><strong>'+esc(name)+'</strong><span>'+body+'</span></div>';
    header.innerHTML=line('简历',
      '<button type="button" class="study-resume">'+esc(resumeLabel(doc))+'</button><small>'+esc(resumeCaption(doc))+'</small>');
    header.innerHTML+=line('履历',careerEvidence());
    const info=studyLinks.briefs[book.byGroup.get(group.id)?.id];
    if (info?.debrief) header.innerHTML+=line('面后回看',retrospectiveEvidence(info.debrief));
    if (info?.checks?.length) header.innerHTML+=line('核对数字',evidenceLinks(info.checks.flatMap(row=>
      [[row.source,row.fallback || row.label],...(row.related?[row.related]:[])])));
    header.querySelector('.study-resume').onclick=()=>selectResume({restoreScroll:true});
    home.prepend(header);
    // Keep the original preparation log available, out of the reading path.
    const progress=home.lastElementChild;
    if (progress?.matches('p') && /试讲|已整理/.test(progress.textContent)) {
      const details=document.createElement('details');
      details.className='study-progress';
      details.innerHTML='<summary>原备战进度</summary>';
      progress.replaceWith(details);
      details.append(progress);
    }
  }

  // Remember only UI state. The content itself always comes from the current payload.
  function displayRoute(resumePosition) {
    closeAllOverlays();
    // #library is the stable entry URL. Resolve it before looking up the
    // saved card position, without inserting a separate index in history.
    if (state.flatCardIds.length && location.hash.split('?')[0]==='#library') {
      const recent=desk.lastVisit.get('cards');
      const first=state.flatCardIds[0];
      const valid=recent && state.cardMap.has(recent.slice(1).split(/[/?]/)[0]);
      history.replaceState(null,'',valid?recent:'#'+first);
    }
    const prior=history.state?.readingId && desk.historyPlaces.get(history.state.readingId);
    const place=resumePosition && (!isMob() || location.hash==='#start') ?
      (prior?.hash===location.hash ? prior.place : desk.places.get(location.hash)) : null;
    const restore=place && place.version===state.data.built_at;
    state.faqReader=null;
    if (restore && book.byGroup.has(place.group) && place.view==='resume') chooseSession(book.byGroup.get(place.group));
    state.cameFromResume=false;
    state.cameFromFaq=null;
    state.returnCardCtx=state.returnCardToFaqCtx=null;
    parseHash();
    if (restore && place.reader && state.view==='faq' &&
        (prior?.hash===location.hash || desk.places.get(location.hash)===place)) state.faqReader={...place.reader};
    if (state.view==='card') ensureCardVisibleInSidebar(state.activeCardId);
    renderAll();
    if (restore && (prior?.hash===location.hash || desk.places.get(location.hash)===place) && restoreReading(place)) return;
    if (resumePosition && state.view==='resume' && !isMob() && !location.hash.includes('?section=')) {
      const bookmark=readPreference('resume.'+desk.group+'.'+desk.resumeId);
      if (bookmark?.version===state.data.built_at && Number.isFinite(bookmark.top)) {
        mainWrap.scrollTop=bookmark.top;
        updateResumeSection();
        updateScrolledHeader();
        return;
      }
    }
    if (state.view==='card' && !isMob()) alignCompanyDirectory();
    mainWrap.scrollTop=0;
    updateScrolledHeader();
    revealLinkedReference();
  }

  function onLocationNav() {
    if (!state.data || (desk.displayed===location.hash && (isMob() || history.state?.readingId===desk.historyId))) return;
    if (state.activeEditKey && !leaveEditor()) {
      history.pushState({readingId:desk.historyId},'',desk.displayed);
      return;
    }
    if (desk.displayed) rememberReading(desk.displayed);
    displayRoute(true);
  }
  window.addEventListener('hashchange', onLocationNav);
  window.addEventListener('popstate', onLocationNav);

  function showAdmissionStatus(rejected) {
    let note=document.getElementById('study-update-notice');
    if (!rejected) { note?.remove(); return; }
    if (note) return;
    note=document.createElement('div');
    note.id='study-update-notice';
    note.setAttribute('role','status');
    note.textContent='新内容还没通过检查，暂时保留上一版。';
    document.getElementById('sidebar').append(note);
  }

  function applyWorkbenchPayload(payload) {
    showAdmissionStatus(payload.study_update_rejected);
    studyLinks={...libraryLinks,...payload.study,
      keywords:{...libraryLinks.keywords,...payload.study.keywords,...payload.study.lookupTerms},
      questionLabels:{...libraryLinks.questionLabels,...payload.study.questionLabels}};
    state.data = payload;
    acceptedVersion=Number(payload.built_at);
    state.cardMap.clear();
    payload.cards.forEach(c => state.cardMap.set(c.card_id, c));
    buildSessionCatalog(payload);
    buildReferences();
    // P1-2: Build flatCardIds strictly from SIDEBAR_SCHEMA order so sidebar & prev/next pager match 100%!
    state.flatCardIds = [];
    const shouldSeedOpen = !state.groupsSeeded;
    if (shouldSeedOpen) {
      state.openCompanies.clear();
      state.openGroups.clear();
      state.groupsSeeded = true;
    }
    for (const co of payload.sidebar_companies) {
      if (shouldSeedOpen && co.default_open) state.openCompanies.add(co.id);
      for (const grp of co.groups) {
        if (shouldSeedOpen && grp.default_open) state.openGroups.add(grp.id);
        for (const item of grp.cards) {
          if (state.cardMap.has(item.id)) state.flatCardIds.push(item.id);
        }
      }
    }
  }

  async function checkFreshness(force = false) {
    if (!state.data || state.freshChecking || state.activeEditKey || state.editMode || !sModal.hidden ||
        !drawer.hidden || !projectPanel.hidden || byID('notes-dialog').open || !hintPop.hidden || !hintSheet.hidden) return;
    const now = Date.now();
    if (!force && now - state.freshCheckAt < 2000) return;
    state.freshCheckAt = now;
    state.freshChecking = true;
    try {
      const hResp = await deskFetch('/api/health', { cache: 'no-store' });
      if (!hResp.ok) return;
      const health = await hResp.json();
      showAdmissionStatus(health.status==='rejected');
      if (preview && health.preview) {
        const outcome=health.preview;
        if (['read','refresh','closed'].includes(outcome.step) && outcome.step!==previewOutcome?.step) {
          previewOutcome=outcome;
          const note=appEl.querySelector('.reading-preview-note');
          if (note) note.innerHTML=previewMessage();
        }
        return;
      }
      const changedProgress=!demo && !preview && state.view==='catalog' && (
        (health.pending!=null && health.pending!==(state.data.agenda?.length || 0)) ||
        (health.ledgers!=null && health.ledgers!==Object.keys(state.data.ledgers || {}).length));
      if (!health.built_at || (!changedProgress && health.built_at === state.data.built_at)) return;
      const wResp = await deskFetch('/api/workbench', { cache: 'no-store' });
      if (!wResp.ok) return;
      const payload = await wResp.json();
      if (state.activeEditKey || state.editMode || refPanel || citationReader || !sModal.hidden || !drawer.hidden || !projectPanel.hidden || byID('notes-dialog').open) return;
      const openQuotes = new Set([...appEl.querySelectorAll('.wb-quote > details[open]')]
        .map(el => el.parentElement.dataset.refSource));
      const prevScroll = mainWrap.scrollTop;
      // Refresh by stable paragraph/question ID, even if the assistant corrected its title.
      const identity=leaf=>leaf.dataset.editKey || leaf.dataset.reviewSource || leaf.dataset.faqId ||
        leaf.querySelector('.leaf-name')?.textContent?.trim();
      const openKeys=new Set([...appEl.querySelectorAll('.leaf.is-open')].map(identity).filter(Boolean));
      applyWorkbenchPayload(payload);
      await loadDraftEdits();
      if (state.activeEditKey || state.editMode) return;
      // An open empty library must follow the first approved project, just like reopening #library.
      if (state.view==='catalog' && state.flatCardIds.length) {
        history.replaceState(history.state,'','#library');
        displayRoute(false);
        return;
      }
      if (state.view === 'card' && !state.cardMap.has(state.activeCardId)) {
        history.replaceState(history.state,'','#library');
        displayRoute(false);
        return;
      }
      if (state.view === 'card') ensureCardVisibleInSidebar(state.activeCardId);
      renderAll();
      appEl.querySelectorAll('.wb-quote > details').forEach(el => {
        if (openQuotes.has(el.parentElement.dataset.refSource)) el.open = true;
      });
      if ((state.view==='card' || state.view==='faq') && openKeys.size) {
        for (const leaf of appEl.querySelectorAll('.leaf')) {
          if (openKeys.has(identity(leaf)) && leaf.querySelector(':scope > .leaf-row .leaf-btn')) {
            setAnswerOpen(leaf,true);
          }
        }
      }
      appEl.querySelectorAll('.sec-block').forEach(sec => syncSectionToggleLabel(sec));
      mainWrap.scrollTop = prevScroll;
      updateScrolledHeader();
    } catch (_) {
      // Silent: keep current loaded view intact if server is temporarily restarting
    } finally {
      state.freshChecking = false;
    }
  }

  // Reuse the existing mtime check. A visible reader also refreshes when
  // the source is updated externally without a focus or navigation event.
  setInterval(() => {
    if (!document.hidden && !state.editMode && drawer.hidden
        && hintPop.hidden && hintSheet.hidden && sModal.hidden && lightbox.hidden) checkFreshness();
  }, 7000);
  window.addEventListener('focus', () => checkFreshness());
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkFreshness();
  });

  async function boot() {
    try {
      const resp = await deskFetch('/api/workbench', { cache: 'no-store' });
      if (!resp.ok) {
        const problem=new Error('读取失败');
        problem.status=resp.status;
        throw problem;
      }
      const payload = await resp.json();
      applyWorkbenchPayload(payload);
      await loadDraftEdits();
      state.activeCardId = state.flatCardIds[0] || '';
      const isEntry=!location.hash && !isMob();
      if (isEntry) history.replaceState(null,'',lastStudyPage());
      const reload=performance.getEntriesByType('navigation')[0]?.type==='reload';
      displayRoute(isEntry || reload);
    } catch (err) {
      appShell.classList.add('unavailable');
      const expired=err?.status===403;
      const local=connected && !demo;
      const title=expired?'请重新打开工作台':preview?'这份预览暂时打不开':local?'暂时连不上本机工作台':'示例暂时打不开';
      const message=expired?'本机链接可能已经过期。请回到帮你安装的助手，让它重新打开面试手记。':
        preview?'候选稿可能已经更新或收录。请让助手查看当前记录，再发来能打开的链接。':
        local?'先检查本机服务是否还在运行。重新打开时请使用助手返回的完整链接。':'请刷新页面。如果你用的是下载包，请重新解压完整文件夹。';
      const prompt=preview?'请检查我刚才看的候选稿。已收录就发对应原文，尚未收录就发最新预览，请不要重复写入。':
        '请从当前安装重新打开面试手记，保留原有资料，检查后把新链接发给我。';
      appEl.innerHTML='<section class="reader-alert" role="alert"><div class="reader-overline">面试手记</div>'+
        '<h1>'+title+'</h1><p>'+message+'</p>'+(local?opener(prompt,'复制给助手'):'')+
        (preview && !expired?'<button type="button" data-library-return class="reader-primary">返回资料库</button>':'')+
        '<button type="button" data-reload class="reader-primary">重新加载</button>'+
        (local?'<button type="button" data-sample class="notes-btn">先看示例指南</button>':'')+'</section>';
      appEl.querySelector('[data-reload]').onclick=()=>location.reload();
      appEl.querySelector('[data-library-return]')?.addEventListener('click',()=>location.assign(location.pathname));
    }
  }

  boot();
})();
