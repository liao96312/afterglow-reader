(() => {
  const content = document.getElementById('content');
  const chapters = document.getElementById('chapters');
  const chapterList = document.getElementById('chapter-list');
  const chapterJump = document.getElementById('chapter-jump');
  const chapterJumpInput = document.getElementById('chapter-jump-input');
  const openFile = document.getElementById('open-file');
  const directoryToggle = document.getElementById('directory-toggle');
  const autoScrollButton = document.getElementById('auto-scroll');
  const settingsToggle = document.getElementById('settings-toggle');
  const settingsPanel = document.getElementById('settings-panel');
  const fontFamily = document.getElementById('font-family');
  const fontSize = document.getElementById('font-size');
  const fontWeight = document.getElementById('font-weight');
  const textColor = document.getElementById('text-color');
  const lineHeight = document.getElementById('line-height');
  const letterSpacing = document.getElementById('letter-spacing');
  const opacity = document.getElementById('opacity');
  const opacityValue = document.getElementById('opacity-value');
  const opacityClear = document.getElementById('opacity-clear');
  const scrollSpeed = document.getElementById('scroll-speed');
  const settingsConfirm = document.getElementById('settings-confirm');
  const settingsCancel = document.getElementById('settings-cancel');
  const adChrome = document.getElementById('ad-chrome');
  const adSource = document.getElementById('ad-source');
  const adTitlebarBadge = document.getElementById('ad-titlebar-badge');
  const adBadge = document.getElementById('ad-badge');
  const adTitle = document.getElementById('ad-title');
  const adSubtitle = document.getElementById('ad-subtitle');
  const adCta = document.getElementById('ad-cta');
  const adDismiss = document.getElementById('ad-dismiss');
  const adTitlebar = document.getElementById('ad-titlebar');
  const adStyleSwitch = document.getElementById('ad-style-switch');
  const adHotnewsTitle = document.getElementById('ad-hotnews-title');
  const adHotnewsSubtitle = document.getElementById('ad-hotnews-subtitle');
  const adHotnewsCta = document.getElementById('ad-hotnews-cta');
  const appLabel = document.getElementById('app-label');
  const toast = document.getElementById('toast');
  const readingProgress = document.getElementById('reading-progress');
  const toolbar = document.getElementById('toolbar');
  const completion = document.getElementById('book-complete');
  const completionOpen = document.getElementById('complete-open');
  const completionDirectory = document.getElementById('complete-directory');
  const completionRestart = document.getElementById('complete-restart');
  let raf = 0;
  let targetScroll = 0;
  let autoScroll = false;
  let autoSpeed = 40;
  let lastFrame = 0;
  let windowRequestPending = false;
  let windowRequestDirection = 0;
  let windowRequestCooldownDirection = 0;
  let progressTimer = 0;
  let progressSequence = 0;
  let dragState = null;
  let toastTimer = 0;
  let readingProgressTimer = 0;
  let toolbarHideTimer = 0;
  let toolbarRevealTimer = 0;
  let readerInteractionRequested = false;
  let hasBook = false;
  let completionArmed = false;
  let currentBookKey = '';
  let lastScrollY = 0;
  // Chapter metadata of the open book, in reading order (index 0 = 第 1 章).
  let chapterItems = [];
  let currentChapterId = null;
  let committedSettings = null;
  let settingsSnapshot = null;
  let settingsAnchor = null;
  let adDisguiseActive = false;
  // Reading position kept across F9 enter / style switch / F9 exit (see captureAdLayoutAnchor).
  let adLayoutAnchor = null;
  let adLayoutRestoreToken = 0;
  let adLayoutRestoreUntil = 0;
  let adChromeStateBeforeAd = null;

  const showToast = (message) => {
    if (!toast) return;
    window.clearTimeout(toastTimer);
    toast.textContent = message;
    toast.hidden = false;
    toastTimer = window.setTimeout(() => { toast.hidden = true; }, 3000);
  };

  const updateReadingProgress = () => {
    const pageHeight = Math.max(1, innerHeight);
    const totalPages = Math.max(1, Math.ceil(document.documentElement.scrollHeight / pageHeight));
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const ratio = maxScroll ? Math.min(1, scrollY / maxScroll) : 1;
    const currentPage = Math.min(totalPages, Math.floor(ratio * totalPages) + 1);
    const percent = Math.round(ratio * 100);
    readingProgress.textContent = `阅读进度 ${percent}% · 第 ${currentPage} / ${totalPages} 页`;
  };

  const showReadingProgress = () => {
    if (!hasBook) return;
    updateReadingProgress();
    readingProgress.hidden = false;
    window.clearTimeout(readingProgressTimer);
    readingProgressTimer = window.setTimeout(() => { readingProgress.hidden = true; }, 2000);
  };

  const showToolbar = () => {
    window.clearTimeout(toolbarRevealTimer);
    document.body.classList.remove('toolbar-hidden');
    window.clearTimeout(toolbarHideTimer);
  };

  const hideToolbar = () => {
    if (!settingsPanel.classList.contains('hidden')) cancelSettings(false);
    // Keep the directory open while the chapter-jump field has focus, otherwise the 2s
    // auto-hide would close the panel mid-typing.
    const chapterFocus = chapters.contains(document.activeElement);
    document.body.classList.add('toolbar-hidden');
    if (chapterFocus) {
      window.clearTimeout(toolbarHideTimer);
      return;
    }
    chapters.classList.add('hidden');
    settingsPanel.classList.add('hidden');
    if (document.activeElement && document.activeElement !== document.body) {
      content.tabIndex = -1;
      content.focus({ preventScroll: true });
    }
    window.clearTimeout(toolbarHideTimer);
  };

  const scheduleToolbarHide = () => {
    window.clearTimeout(toolbarHideTimer);
    toolbarHideTimer = window.setTimeout(hideToolbar, 2000);
  };

  const setAutoScrollState = (active) => {
    autoScroll = active;
    autoScrollButton.classList.toggle('active', autoScroll);
    autoScrollButton.textContent = autoScroll ? '暂停滚动' : '自动滚动';
  };

  toolbar.addEventListener('pointerenter', showToolbar);
  toolbar.addEventListener('pointerleave', scheduleToolbarHide);
  settingsPanel.addEventListener('pointerenter', showToolbar);
  settingsPanel.addEventListener('pointerleave', scheduleToolbarHide);
  chapters.addEventListener('pointerenter', showToolbar);
  chapters.addEventListener('pointerleave', scheduleToolbarHide);
  addEventListener('click', (event) => {
    if (adDisguiseActive || !document.body.classList.contains('toolbar-hidden') || event.clientY > 64 || event.target.closest('.window-resize-handle')) return;
    window.clearTimeout(toolbarRevealTimer);
    toolbarRevealTimer = window.setTimeout(() => {
      showToolbar();
      scheduleToolbarHide();
    }, 400);
  }, true);

  openFile.onclick = () => {
    showToolbar();
    completion.classList.add('hidden');
    showToast('正在打开文件…');
    window.chrome?.webview?.postMessage(JSON.stringify({ type: 'openFile' }));
  };
  completionOpen.onclick = () => openFile.click();
  completionDirectory.onclick = () => {
    setDirectoryVisible(true);
    showToolbar();
  };
  completionRestart.onclick = () => {
    completion.classList.add('hidden');
    completionArmed = false;
    scrollTo(0, 0);
    targetScroll = 0;
    showToolbar();
  };
  directoryToggle.onclick = () => {
    setDirectoryVisible(chapters.classList.contains('hidden'));
    showToolbar();
  };
  const readSettingsControls = () => {
    const backgroundAlpha = clampOpacity(opacity.value);
    return {
      fontFamily: fontFamily.value,
      fontSize: Number(fontSize.value),
      fontWeight: fontWeight.value,
      textColor: textColor.value,
      lineHeight: Number(lineHeight.value),
      letterSpacing: Number(letterSpacing.value),
      opacity: backgroundAlpha,
      opaquePage: backgroundAlpha > 0,
      scrollPixelsPerSecond: Number(scrollSpeed.value)
    };
  };
  const clampOpacity = (value) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) return 0.94;
    return Math.min(1, Math.max(0, parsed));
  };
  const applySettingsToPage = (settings) => {
    const backgroundAlpha = clampOpacity(settings.opacity);
    document.documentElement.style.setProperty('--font-family', settings.fontFamily || 'Microsoft YaHei');
    document.documentElement.style.setProperty('--font-size', `${settings.fontSize || 20}px`);
    document.documentElement.style.setProperty('--font-weight', settings.fontWeight || '400');
    document.documentElement.style.setProperty('--text-color', settings.textColor || '#2a2521');
    document.documentElement.style.setProperty('--line-height', settings.lineHeight || 1.9);
    document.documentElement.style.setProperty('--letter-spacing', `${Number(settings.letterSpacing) || 0}px`);
    // Chrome (toolbar/panels) stays readable even when the page itself is fully transparent.
    document.documentElement.style.setProperty('--chrome-alpha', String(Math.max(backgroundAlpha, 0.9)));
    // Alpha 0 must resolve to a literal transparent page: no warm-white film, only text on the desktop.
    document.documentElement.style.setProperty('--reader-background', backgroundAlpha > 0 ? `rgb(247 243 234 / ${backgroundAlpha})` : 'transparent');
    opacityValue.textContent = `${Math.round(backgroundAlpha * 100)}%`;
    autoSpeed = settings.scrollPixelsPerSecond || 220;
  };
  const fillSettingsControls = (settings) => {
    fontFamily.value = settings.fontFamily || 'Microsoft YaHei';
    fontSize.value = settings.fontSize || 20;
    fontWeight.value = settings.fontWeight || '400';
    textColor.value = settings.textColor || '#2a2521';
    lineHeight.value = settings.lineHeight || 1.9;
    letterSpacing.value = Number(settings.letterSpacing) || 0;
    opacity.value = clampOpacity(settings.opacity);
    scrollSpeed.value = settings.scrollPixelsPerSecond || 220;
  };
  const beginSettings = () => {
    if (adDisguiseActive) {
      return;
    }
    if (!settingsSnapshot) {
      settingsSnapshot = { ...(committedSettings || readSettingsControls()) };
      settingsAnchor = window.captureCurrentAnchor?.() || null;
    }
    settingsPanel.classList.remove('hidden');
    showToolbar();
  };
  const previewSettings = () => {
    beginSettings();
    applySettingsToPage(readSettingsControls());
    if (settingsAnchor?.id) requestAnimationFrame(() => restoreAnchor(settingsAnchor.id, settingsAnchor.offset));
  };
  const publishSettings = () => {
    const settings = readSettingsControls();
    committedSettings = { ...settings };
    window.chrome?.webview?.postMessage(JSON.stringify({ type: 'settingsChanged', ...settings }));
  };
  const cancelSettings = (close = true) => {
    if (settingsSnapshot) {
      fillSettingsControls(settingsSnapshot);
      applySettingsToPage(settingsSnapshot);
      if (settingsAnchor?.id) requestAnimationFrame(() => restoreAnchor(settingsAnchor.id, settingsAnchor.offset));
    }
    settingsSnapshot = null;
    settingsAnchor = null;
    if (close) settingsPanel.classList.add('hidden');
  };
  window.openSettings = beginSettings;
  settingsToggle.onclick = () => {
    if (adDisguiseActive) {
      return;
    }
    settingsPanel.classList.contains('hidden') ? beginSettings() : cancelSettings();
  };
  [fontFamily, fontSize, fontWeight, textColor, lineHeight, letterSpacing, scrollSpeed].forEach(control => control.addEventListener('input', previewSettings));
  opacity.addEventListener('input', previewSettings);
  opacityClear.onclick = () => {
    opacity.value = 0;
    previewSettings();
    showToast('背景已设为完全透明');
  };
  settingsConfirm.onclick = () => {
    publishSettings();
    settingsSnapshot = null;
    settingsAnchor = null;
    settingsPanel.classList.add('hidden');
    scheduleToolbarHide();
  };
  settingsCancel.onclick = () => { cancelSettings(); scheduleToolbarHide(); };
  window.setFontFamilies = (families) => {
    const selected = fontFamily.value;
    fontFamily.replaceChildren();
    for (const name of families) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      option.style.fontFamily = name;
      fontFamily.append(option);
    }
    fontFamily.value = selected;
  };
  window.applyReaderSettings = (settings) => {
    if (adDisguiseActive) {
      committedSettings = { ...settings };
      fillSettingsControls(settings);
      return;
    }
    committedSettings = { ...settings };
    fillSettingsControls(settings);
    applySettingsToPage(settings);
  };

  const applyAdChromeStyle = (style) => {
    const next = style === 'hotnews' ? 'hotnews' : 'promo';
    if (!adChrome) return next;
    adChrome.classList.remove('ad-style-promo', 'ad-style-hotnews');
    adChrome.classList.add(`ad-style-${next}`);
    document.body.classList.remove('ad-style-promo', 'ad-style-hotnews');
    if (adDisguiseActive) document.body.classList.add(`ad-style-${next}`);
    return next;
  };

  const paintAdChrome = (payload) => {
    if (!adChrome) return;
    const background = payload.background || '#c41e3a';
    document.documentElement.style.setProperty('--ad-bg', background);
    document.documentElement.style.setProperty('--ad-cta-bg', payload.ctaBackground || '#ffd24a');
    document.documentElement.style.setProperty('--ad-cta-fg', payload.ctaForeground || '#7a3e00');
    if (adSource) adSource.textContent = payload.source || '热点资讯';
    const badge = payload.badge || '广告';
    if (adTitlebarBadge) adTitlebarBadge.textContent = badge;
    adBadge.textContent = badge;
    const title = payload.title || '';
    const subtitle = payload.subtitle || '';
    adTitle.textContent = title;
    adSubtitle.textContent = subtitle;
    adCta.textContent = payload.cta || '';
    if (adDismiss) adDismiss.textContent = payload.dismiss || '今日不再显示';
    if (adHotnewsTitle) adHotnewsTitle.textContent = title;
    if (adHotnewsSubtitle) adHotnewsSubtitle.textContent = subtitle;
    if (adHotnewsCta) adHotnewsCta.textContent = payload.cta ? `${payload.cta.replace(/[›>]\s*$/, '').trim()} ›` : '立即查看 ›';
    applyAdChromeStyle(payload.chromeStyle);
  };

  const requestCycleAdChromeStyle = () => {
    if (!adDisguiseActive) return;
    window.chrome?.webview?.postMessage(JSON.stringify({ type: 'cycleAdChromeStyle' }));
  };

  // Top of the area where text is actually readable: under the toolbar strip normally, under the
  // ad title/promo band (and above the ad footer) while disguised.
  const readingViewport = () => {
    if (adDisguiseActive && adChrome && !adChrome.classList.contains('hidden')) {
      const top = document.getElementById('ad-top');
      const footer = document.getElementById('ad-footer');
      const topEdge = top ? top.getBoundingClientRect().bottom : 0;
      let bottomEdge = innerHeight;
      if (footer && getComputedStyle(footer).display !== 'none') {
        bottomEdge = Math.min(bottomEdge, footer.getBoundingClientRect().top);
      }
      return { top: topEdge, bottom: bottomEdge };
    }
    const reader = document.getElementById('reader');
    const paddingTop = reader ? parseFloat(getComputedStyle(reader).paddingTop) || 0 : 0;
    return { top: paddingTop, bottom: innerHeight };
  };

  // Anchor = the text line at the top of the readable area, identified by paragraph + character
  // offset (stable across reflow when the window shrinks/widens), plus that line's distance from
  // the readable-area top. Falls back to the paragraph box, then to scrollY.
  const captureAdLayoutAnchor = () => {
    const view = readingViewport();
    // At the very top there is nothing above to anchor to (and the book title <h1> has no paragraph
    // id), so keep the top itself.
    const anchor = { scrollY, atTop: scrollY <= 0.5, paragraphId: null, charOffset: 0, lineOffset: 0, paragraphTop: 0, hasLine: false };
    const paragraphs = [...content.querySelectorAll('[data-paragraph-id]')];
    const paragraph = paragraphs.find(node => node.getBoundingClientRect().bottom > view.top + 1);
    if (!paragraph) return anchor;
    anchor.paragraphId = paragraph.dataset.paragraphId;
    anchor.paragraphTop = paragraph.getBoundingClientRect().top - view.top;
    const rect = content.getBoundingClientRect();
    const x = Math.min(Math.max(rect.left + 24, 1), Math.max(1, innerWidth - 2));
    const y = Math.min(Math.max(view.top + 2, 1), Math.max(1, innerHeight - 2));
    let range = null;
    try {
      if (document.caretRangeFromPoint) range = document.caretRangeFromPoint(x, y);
      else if (document.caretPositionFromPoint) {
        const position = document.caretPositionFromPoint(x, y);
        if (position) {
          range = document.createRange();
          range.setStart(position.offsetNode, position.offset);
          range.collapse(true);
        }
      }
    } catch { range = null; }
    if (range && range.startContainer.nodeType === Node.TEXT_NODE && paragraph.contains(range.startContainer)) {
      const lineRect = range.getClientRects()[0] || range.getBoundingClientRect();
      if (lineRect && (lineRect.height || lineRect.top)) {
        const probe = document.createRange();
        probe.selectNodeContents(paragraph);
        try {
          probe.setEnd(range.startContainer, range.startOffset);
          anchor.charOffset = probe.toString().length;
          anchor.lineOffset = lineRect.top - view.top;
          anchor.hasLine = true;
        } catch { anchor.hasLine = false; }
      }
    }
    return anchor;
  };

  const textPositionAt = (root, charOffset) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let remaining = charOffset;
    let node = walker.nextNode();
    let last = null;
    while (node) {
      const length = node.textContent.length;
      if (remaining <= length) return { node, offset: remaining };
      remaining -= length;
      last = node;
      node = walker.nextNode();
    }
    return last ? { node: last, offset: last.textContent.length } : null;
  };

  const lineRectAt = (position) => {
    const range = document.createRange();
    range.setStart(position.node, position.offset);
    range.collapse(true);
    let rect = range.getClientRects()[0];
    if ((!rect || !rect.height) && position.offset < position.node.textContent.length) {
      range.setEnd(position.node, position.offset + 1);
      rect = range.getClientRects()[0];
    }
    if ((!rect || !rect.height) && position.offset > 0) {
      range.setStart(position.node, position.offset - 1);
      range.setEnd(position.node, position.offset);
      rect = range.getClientRects()[0];
    }
    return rect && (rect.height || rect.top) ? rect : null;
  };

  const restoreAdLayoutAnchor = (anchor) => {
    if (!anchor) return;
    if (raf && !autoScroll) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (anchor.atTop) {
      if (scrollY !== 0) scrollTo(0, 0);
      targetScroll = scrollY;
      return;
    }
    let delta = null;
    const paragraph = anchor.paragraphId
      ? content.querySelector(`[data-paragraph-id="${CSS.escape(anchor.paragraphId)}"]`)
      : null;
    const view = readingViewport();
    if (paragraph && anchor.hasLine) {
      const position = textPositionAt(paragraph, anchor.charOffset);
      const rect = position ? lineRectAt(position) : null;
      if (rect) delta = rect.top - (view.top + anchor.lineOffset);
    }
    if (delta === null && paragraph) {
      delta = paragraph.getBoundingClientRect().top - (view.top + anchor.paragraphTop);
    }
    if (delta === null) delta = anchor.scrollY - scrollY;
    if (Math.abs(delta) > 0.5) scrollBy(0, delta);
    targetScroll = scrollY;
  };

  // Re-apply the anchor now and again over the next frames / short delay, because the WPF window
  // resize reaches the WebView asynchronously after the script runs.
  const scheduleAdLayoutRestore = () => {
    if (!adLayoutAnchor) return;
    const token = ++adLayoutRestoreToken;
    adLayoutRestoreUntil = performance.now() + 600;
    const run = () => {
      if (token !== adLayoutRestoreToken || !adLayoutAnchor) return;
      restoreAdLayoutAnchor(adLayoutAnchor);
    };
    run();
    requestAnimationFrame(run);
    requestAnimationFrame(() => requestAnimationFrame(run));
    window.setTimeout(run, 80);
    window.setTimeout(run, 250);
    window.setTimeout(() => {
      if (token !== adLayoutRestoreToken) return;
      run();
      adLayoutAnchor = null;
      adLayoutRestoreUntil = 0;
    }, 600);
  };

  const cancelAdLayoutRestore = () => {
    if (!adLayoutAnchor) return;
    adLayoutRestoreToken++;
    adLayoutAnchor = null;
    adLayoutRestoreUntil = 0;
  };

  // Called by the host BEFORE it resizes/moves the window for F9 enter or exit, so the anchor
  // reflects the layout the user was actually reading.
  window.prepareAdDisguiseLayoutChange = () => {
    adLayoutRestoreToken++;
    adLayoutAnchor = captureAdLayoutAnchor();
    if (!adDisguiseActive) {
      adChromeStateBeforeAd = {
        toolbarHidden: document.body.classList.contains('toolbar-hidden'),
        settingsOpen: !settingsPanel.classList.contains('hidden'),
        chaptersOpen: !chapters.classList.contains('hidden')
      };
    }
    return true;
  };

  addEventListener('resize', () => {
    if (adLayoutAnchor && performance.now() <= adLayoutRestoreUntil) restoreAdLayoutAnchor(adLayoutAnchor);
  });

  window.setAdDisguiseMode = (payload = {}) => {
    const nextActive = !!payload.active;
    if (nextActive && adDisguiseActive) {
      // Style switch (⌄ / F6): padding differs per skin, so keep the same text line in view.
      adLayoutRestoreToken++;
      adLayoutAnchor = captureAdLayoutAnchor();
      paintAdChrome(payload);
      applyAdChromeStyle(payload.chromeStyle);
      scheduleAdLayoutRestore();
      return;
    }
    adDisguiseActive = nextActive;
    if (adDisguiseActive) {
      // Only remember chrome visibility here if the host did not prepare beforehand.
      if (!adChromeStateBeforeAd) {
        adChromeStateBeforeAd = {
          toolbarHidden: document.body.classList.contains('toolbar-hidden'),
          settingsOpen: !settingsPanel.classList.contains('hidden'),
          chaptersOpen: !chapters.classList.contains('hidden')
        };
      }
      // Do not cancel settings, close the directory or hide the toolbar state: the ad CSS hides
      // them visually, and cancelling would revert an unconfirmed settings preview.
      window.clearTimeout(toolbarRevealTimer);
      window.clearTimeout(toolbarHideTimer);
      if (toast) toast.hidden = true;
      if (readingProgress) readingProgress.hidden = true;
      paintAdChrome(payload);
      adChrome.classList.remove('hidden');
      adChrome.setAttribute('aria-hidden', 'false');
      document.body.classList.add('ad-disguise');
      applyAdChromeStyle(payload.chromeStyle);
      scheduleAdLayoutRestore();
    } else {
      adChrome.classList.add('hidden');
      adChrome.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('ad-disguise', 'ad-style-promo', 'ad-style-hotnews');
      // Background/settings are left untouched: ad mode never changes them any more.
      if (adChromeStateBeforeAd) {
        settingsPanel.classList.toggle('hidden', !adChromeStateBeforeAd.settingsOpen);
        chapters.classList.toggle('hidden', !adChromeStateBeforeAd.chaptersOpen);
        document.body.classList.toggle('toolbar-hidden', adChromeStateBeforeAd.toolbarHidden);
        if (!adChromeStateBeforeAd.toolbarHidden && !adChromeStateBeforeAd.settingsOpen) scheduleToolbarHide();
        adChromeStateBeforeAd = null;
      }
      scheduleAdLayoutRestore();
    }
  };
  autoScrollButton.onclick = () => {
    if (!autoScroll && scrollY >= Math.max(0, document.documentElement.scrollHeight - innerHeight - 2)) {
      showToast('已经到达书末');
      setAutoScrollState(false);
      return;
    }
    window.toggleAutoScroll?.();
    showToolbar();
  };

  const postWindowAction = (message) => (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    window.chrome?.webview?.postMessage(JSON.stringify(message));
  };

  appLabel.addEventListener('pointerdown', postWindowAction({ type: 'beginWindowDrag' }));
  adTitlebar?.addEventListener('pointerdown', (event) => {
    if (event.target.closest('#ad-style-switch')) return;
    postWindowAction({ type: 'beginWindowDrag' })(event);
  });
  adStyleSwitch?.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    event.stopPropagation();
  });
  adStyleSwitch?.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    requestCycleAdChromeStyle();
  });
  for (const handle of document.querySelectorAll('.window-resize-handle')) {
    handle.addEventListener('pointerdown', postWindowAction({
      type: 'beginWindowResize',
      edge: handle.dataset.edge
    }));
  }

  const requestReaderInteraction = () => {
    if (readerInteractionRequested) return;
    readerInteractionRequested = true;
    window.chrome?.webview?.postMessage(JSON.stringify({ type: 'readerPointerEntered' }));
  };

  document.addEventListener('pointerenter', requestReaderInteraction, true);
  addEventListener('pointermove', (event) => {
    requestReaderInteraction();
    if (event.pointerType === 'mouse') showReadingProgress();
  }, { passive: true });
  window.resetReaderInteraction = () => { readerInteractionRequested = false; };

  window.setChapterIndex = (items) => {
    chapterItems = Array.isArray(items) ? items : [];
    chapterList.replaceChildren();
    for (const item of chapterItems) {
      const link = document.createElement('button');
      link.type = 'button';
      link.dataset.chapterId = item.id;
      link.textContent = item.title;
      link.title = item.title;
      link.onclick = () => requestChapter(item.id);
      chapterList.append(link);
    }
    const count = chapterItems.length;
    chapterJump.classList.toggle('hidden', count === 0);
    chapterJumpInput.max = String(Math.max(1, count));
    chapterJumpInput.placeholder = count ? `跳转到第几章 1-${count}` : '跳转到第几章';
    setActiveChapter(currentChapterId || chapterItems[0]?.id || null);
  };

  const setActiveChapter = (id) => {
    currentChapterId = id || null;
    for (const link of chapterList.querySelectorAll('button')) {
      link.classList.toggle('active', link.dataset.chapterId === id);
    }
  };

  const chapterButton = (chapterId) => (chapterId
    ? chapterList.querySelector(`button[data-chapter-id="${CSS.escape(chapterId)}"]`)
    : null);

  // Centre a chapter row inside the panel's own scroller: opening the directory lands on the
  // chapter being read instead of the first one, which matters for books with hundreds of chapters.
  const revealChapter = (chapterId) => {
    if (chapters.classList.contains('hidden')) return;
    const target = chapterButton(chapterId) || chapterList.querySelector('button.active') || chapterList.firstElementChild;
    if (!target) return;
    const box = chapterList.getBoundingClientRect();
    const rect = target.getBoundingClientRect();
    const delta = (rect.top + rect.height / 2) - (box.top + box.height / 2);
    if (Math.abs(delta) > 1) chapterList.scrollTop += delta;
  };

  const setDirectoryVisible = (visible) => {
    chapters.classList.toggle('hidden', !visible);
    if (!visible) return;
    revealChapter(currentChapterId);
    // The panel has no layout while hidden, so centre again after it is displayed.
    requestAnimationFrame(() => revealChapter(currentChapterId));
  };

  const requestChapter = (chapterId) => {
    if (!chapterId) return;
    setActiveChapter(chapterId);
    revealChapter(chapterId);
    window.chrome?.webview?.postMessage(JSON.stringify({ type: 'selectChapter', chapterId }));
  };

  const jumpToChapterNumber = () => {
    const count = chapterItems.length;
    if (!count) {
      showToast('还没有可跳转的章节');
      return;
    }
    const raw = String(chapterJumpInput.value ?? '').trim();
    const number = Number(raw);
    if (!raw || !Number.isInteger(number) || number < 1 || number > count) {
      showToast(`请输入 1–${count} 之间的章节号`);
      chapterJumpInput.select?.();
      return;
    }
    const target = chapterItems[number - 1];
    if (!target) {
      showToast(`请输入 1–${count} 之间的章节号`);
      return;
    }
    chapterJumpInput.value = '';
    chapterJumpInput.blur();
    requestChapter(target.id);
    showToast(`跳转到第 ${number} 章 · ${target.title}`);
  };

  chapterJump.addEventListener('submit', (event) => {
    event.preventDefault();
    event.stopPropagation();
    jumpToChapterNumber();
  });
  // The panel is fixed on top of the page: keep its own scroll/typing out of the text scroller.
  chapterJump.addEventListener('pointerdown', (event) => event.stopPropagation());
  chapterJumpInput.addEventListener('wheel', (event) => event.stopPropagation());

  const restoreAnchor = (anchorId, anchorOffset) => {
    if (!anchorId) return false;
    const anchor = document.querySelector(`[data-paragraph-id="${CSS.escape(anchorId)}"]`);
    if (!anchor) return false;
    const targetOffset = Number.isFinite(anchorOffset) ? anchorOffset : 0;
    anchor.scrollIntoView({ block: 'start' });
    const correct = () => {
      if (!anchor.isConnected) return;
      const delta = anchor.getBoundingClientRect().top - targetOffset;
      if (Math.abs(delta) > 0.5) scrollBy(0, delta);
      targetScroll = scrollY;
    };
    correct();
    requestAnimationFrame(correct);
    requestAnimationFrame(() => requestAnimationFrame(correct));
    return true;
  };

  window.renderWindow = (payload) => {
    const book = payload.book;
    const bookKey = book.Path || book.Title || '';
    const restoringSameBook = currentBookKey !== '' && currentBookKey === bookKey && Boolean(payload.anchorId);
    lastScrollY = scrollY;
    completionArmed = restoringSameBook;
    completion.classList.add('hidden');
    readingProgress.hidden = true;
    currentBookKey = bookKey;
    setAutoScrollState(false);
    content.replaceChildren();
    hasBook = true;
    const title = document.createElement('h1');
    title.textContent = book.Title;
    content.append(title);
    for (const chapter of book.Chapters) {
      const section = document.createElement('section');
      section.id = chapter.Id;
      if (chapter.Title.trim() !== chapter.Paragraphs[0]?.PlainText?.trim()) {
        const heading = document.createElement('h2');
        heading.textContent = chapter.Title;
        section.append(heading);
      }
      for (const paragraph of chapter.Paragraphs) {
        const node = document.createElement('p');
        node.dataset.paragraphId = paragraph.Id;
        node.innerHTML = paragraph.Html;
        section.append(node);
      }
      content.append(section);
    }
    showToast(`${book.Title} · ${book.Chapters.length} 章`);
    setActiveChapter(payload.selectedChapterId || book.Chapters[0]?.Id);
    if (!restoreAnchor(payload.anchorId, payload.anchorOffset)) {
      scrollTo(0, 0);
      targetScroll = scrollY;
    }
    requestAnimationFrame(() => { lastScrollY = scrollY; });
    const completedDirection = windowRequestDirection;
    windowRequestDirection = 0;
    windowRequestPending = false;
    windowRequestCooldownDirection = completedDirection;
  };

  window.windowRequestHandled = (hasMore = true) => {
    const completedDirection = windowRequestDirection;
    windowRequestDirection = 0;
    windowRequestPending = false;
    windowRequestCooldownDirection = completedDirection;
    if (!hasMore) {
      windowRequestCooldownDirection = 0;
      setAutoScrollState(false);
      targetScroll = scrollY;
    }
  };

  const anchorForWindowRequest = () => {
    const nodes = [...document.querySelectorAll('[data-paragraph-id]')];
    const visible = nodes.find(node => node.getBoundingClientRect().bottom > 0);
    const anchor = visible || nodes[0];
    return anchor ? { id: anchor.dataset.paragraphId, offset: anchor.getBoundingClientRect().top } : { id: null, offset: 0 };
  };

  window.captureCurrentAnchor = () => ({ ...anchorForWindowRequest(), sequence: progressSequence });

  const requestWindow = (direction) => {
    if (windowRequestPending || !window.chrome?.webview) return;
    windowRequestPending = true;
    windowRequestDirection = Math.sign(direction);
    const anchor = anchorForWindowRequest();
    window.chrome.webview.postMessage(JSON.stringify({ type: 'requestWindow', direction, anchorId: anchor.id, anchorOffset: anchor.offset }));
  };

  const publishProgress = () => {
    progressTimer = 0;
    if (!window.chrome?.webview) return;
    const anchor = anchorForWindowRequest();
    window.chrome.webview.postMessage(JSON.stringify({ type: 'progressChanged', paragraphId: anchor.id, offset: anchor.offset, sequence: ++progressSequence }));
  };

  const updateActiveFromScroll = () => {
    const section = [...content.querySelectorAll('section')].find(node => node.getBoundingClientRect().bottom > 0);
    if (section) setActiveChapter(section.id);
  };

  const updateCompletion = () => {
    if (!hasBook || !completionArmed) {
      completion.classList.add('hidden');
      return;
    }
    const bottom = document.documentElement.scrollHeight - innerHeight;
    completion.classList.toggle('hidden', scrollY < Math.max(0, bottom - 2));
  };

  const clampTarget = (value) => Math.max(0, Math.min(value, document.documentElement.scrollHeight - innerHeight));
  const animate = (now) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;
    if (autoScroll) targetScroll = clampTarget(targetScroll + autoSpeed * dt);
    const distance = targetScroll - scrollY;
    const maxStep = (autoScroll ? autoSpeed : 1600) * dt;
    const step = Math.sign(distance) * Math.min(Math.abs(distance) * Math.min(1, dt * 12), maxStep);
    if (Math.abs(step) > 0.1) scrollBy(0, step);
    if (autoScroll && scrollY >= document.documentElement.scrollHeight - innerHeight - 1) {
      setAutoScrollState(false);
      targetScroll = scrollY;
    }
    if (autoScroll || Math.abs(targetScroll - scrollY) > 0.5) raf = requestAnimationFrame(animate);
    else raf = 0;
  };

  const startAnimation = () => {
    if (!raf) {
      lastFrame = performance.now();
      raf = requestAnimationFrame(animate);
    }
  };

  window.toggleAutoScroll = () => {
    setAutoScrollState(!autoScroll);
    targetScroll = scrollY;
    if (autoScroll) startAnimation();
  };

  addEventListener('wheel', (event) => {
    if (event.ctrlKey) return;
    // Panels above the text own their wheel events (chapter list, settings).
    if (event.target instanceof Element && event.target.closest('#chapters, #settings-panel')) return;
    cancelAdLayoutRestore();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1;
    const delta = event.deltaY * unit;
    if (event.deltaMode === 0 && Math.abs(delta) < 40) return;
    event.preventDefault();
    targetScroll = clampTarget(targetScroll + delta);
    startAnimation();
  }, { passive: false });

  const isInteractiveTarget = (target) => target instanceof Element
    && Boolean(target.closest('a, button, input, textarea, select, [contenteditable="true"], [data-window-action]'));

  addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || isInteractiveTarget(event.target)) return;
    dragState = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startScroll: scrollY,
      active: false
    };
  });

  addEventListener('pointermove', (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    const dx = event.clientX - dragState.startX;
    const dy = event.clientY - dragState.startY;
    if (!dragState.active && Math.hypot(dx, dy) < 6) return;
    dragState.active = true;
    cancelAdLayoutRestore();
    setAutoScrollState(false);
    document.documentElement.classList.add('dragging');
    targetScroll = clampTarget(dragState.startScroll - dy);
    startAnimation();
    event.preventDefault();
  }, { passive: false });

  const finishDrag = (event) => {
    if (!dragState || dragState.pointerId !== event.pointerId) return;
    if (dragState.active) event.preventDefault();
    document.documentElement.classList.remove('dragging');
    dragState = null;
  };

  addEventListener('pointerup', finishDrag);
  addEventListener('pointercancel', finishDrag);

  addEventListener('keydown', (event) => {
    if (event.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return;
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', ' ', 'Home', 'End'].includes(event.key)) cancelAdLayoutRestore();
    if (adDisguiseActive && event.key === 'F6') {
      requestCycleAdChromeStyle();
      event.preventDefault();
      return;
    }
    if (!autoScroll) {
      if (raf && ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(event.key)) {
        cancelAnimationFrame(raf);
        raf = 0;
        targetScroll = scrollY;
      }
      return;
    }
    if (event.key === 'ArrowUp') { autoSpeed = Math.max(10, autoSpeed - 10); event.preventDefault(); }
    if (event.key === 'ArrowDown') { autoSpeed = Math.min(400, autoSpeed + 10); event.preventDefault(); }
    if (event.key === ' ') { setAutoScrollState(false); targetScroll = scrollY; event.preventDefault(); }
  });

  addEventListener('scroll', () => {
    if (!raf && !autoScroll && !dragState) targetScroll = scrollY;
    updateActiveFromScroll();
    if (scrollY > lastScrollY + 1) completionArmed = true;
    lastScrollY = scrollY;
    updateCompletion();
    if (!readingProgress.hidden) updateReadingProgress();
    if (!progressTimer) progressTimer = setTimeout(publishProgress, 250);
  }, { passive: true });

  showToolbar();
  scheduleToolbarHide();
  window.chrome?.webview?.postMessage(JSON.stringify({ type: 'readerReady' }));
})();
