// content.js
// Only Show Friends Content: hides every Facebook feed post that isn't from one of your
// friends (or you). Ads, Pages, groups, suggested posts and people you only follow are hidden.
//
// How it knows who your friends are: open your Friends page (facebook.com/me/friends) and
// click "Save my friends list" in the banner. The list is stored only in this browser
// (chrome.storage.local) and never sent anywhere.
//
// Uses FBCore from core.js (loaded first, see manifest.json).
(function () {
  const STORAGE_KEY = 'osfc';
  let friends = null; // Set of profile keys, or null until loaded
  let self = null;

  // ---- Profile keys -------------------------------------------------------
  // A stable key for a profile link: "id:<number>" for profile.php?id=… and group
  // member links, or "u:<username>" for vanity URLs. Built from URLs only.
  const RESERVED = /^(friends|groups|watch|reel|reels|marketplace|gaming|events|pages|photo|photos|videos|stories|notifications|messages|settings|help|policies|privacy|bookmarks|saved|memories|me|home\.php|login|search|hashtag|profile\.php|share|permalink\.php|story\.php|ads|business)$/i;

  function profileKey(href) {
    try {
      const u = new URL(href, location.origin);
      if (!/(^|\.)facebook\.com$/.test(u.hostname)) return null;
      if (u.pathname === '/profile.php') {
        const id = u.searchParams.get('id');
        return id ? 'id:' + id : null;
      }
      const seg = u.pathname.split('/').filter(Boolean);
      if (seg[0] === 'groups' && seg[2] === 'user' && seg[3]) return 'id:' + seg[3];
      if (seg.length !== 1 || RESERVED.test(seg[0])) return null;
      return 'u:' + seg[0].toLowerCase();
    } catch (e) {
      return null;
    }
  }

  // ---- Storage ------------------------------------------------------------
  function load() {
    chrome.storage.local.get(STORAGE_KEY, data => {
      const v = data[STORAGE_KEY];
      friends = v && v.friends ? new Set(v.friends) : new Set();
      self = v ? v.self : null;
    });
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes[STORAGE_KEY]) load();
  });
  load();

  // ---- Small on-page banner ----------------------------------------------
  function banner(id) {
    let box = document.getElementById(id);
    if (box) return box;
    box = document.createElement('div');
    box.id = id;
    box.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483647;max-width:360px;' +
      'background:#fff;color:#050505;border:1px solid #ccd0d5;border-radius:8px;padding:12px 14px;' +
      'box-shadow:0 2px 12px rgba(0,0,0,.2);font:14px/1.4 system-ui,sans-serif';
    document.body.appendChild(box);
    return box;
  }

  function setBanner(box, parts) {
    box.textContent = '';
    const title = document.createElement('div');
    title.textContent = 'Only Show Friends Content';
    title.style.cssText = 'font-weight:600;margin-bottom:4px';
    box.appendChild(title);
    for (const p of parts) box.appendChild(p);
  }

  function text(t) { const d = document.createElement('div'); d.textContent = t; return d; }
  function button(label, onClick) {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = 'margin:8px 8px 0 0;padding:6px 10px;border:0;border-radius:6px;background:#0866ff;color:#fff;font-weight:600;cursor:pointer';
    b.addEventListener('click', onClick);
    return b;
  }
  function closeButton(box) {
    const b = button('Dismiss', () => box.remove());
    b.style.background = '#e4e6eb';
    b.style.color = '#050505';
    return b;
  }

  // ---- Friends page: save the list ----------------------------------------
  function friendsPageOwnerKey() {
    const seg = location.pathname.split('/').filter(Boolean);
    if (location.pathname === '/profile.php') {
      const sk = new URLSearchParams(location.search).get('sk') || '';
      const id = new URLSearchParams(location.search).get('id');
      return /^friends/.test(sk) && id ? 'id:' + id : null;
    }
    if (seg.length === 2 && /^friends(_all)?$/.test(seg[1]) && !RESERVED.test(seg[0])) {
      return 'u:' + seg[0].toLowerCase();
    }
    return null;
  }

  function collectFriendKeys(owner) {
    const main = document.querySelector('[role="main"]');
    if (!main) return new Set();
    const keys = new Set();
    main.querySelectorAll('a[href]').forEach(a => {
      const k = profileKey(a.getAttribute('href'));
      if (k && k !== owner) keys.add(k);
    });
    return keys;
  }

  async function saveFriends(box, owner) {
    // Scroll to the bottom until no more friends load, so the whole list is captured.
    let last = -1, stable = 0;
    while (stable < 4) {
      window.scrollTo(0, document.body.scrollHeight);
      await new Promise(r => setTimeout(r, 1500));
      const n = collectFriendKeys(owner).size;
      setBanner(box, [text(`Loading your friends list… ${n} found so far. Keep this tab open.`)]);
      if (n === last) stable++; else stable = 0;
      last = n;
    }
    const keys = collectFriendKeys(owner);
    chrome.storage.local.set({ [STORAGE_KEY]: { friends: [...keys], self: owner, savedAt: Date.now() } }, () => {
      window.scrollTo(0, 0);
      setBanner(box, [
        text(`Saved ${keys.size} friends. Your feed now only shows their posts.`),
        text('Come back here and save again whenever you add or remove friends.'),
        closeButton(box),
      ]);
    });
  }

  function offerSave() {
    const owner = friendsPageOwnerKey();
    if (!owner || friends === null || document.getElementById('osfc-save')) return;
    const box = banner('osfc-save');
    const savedNote = friends.size ? ` (currently ${friends.size} saved)` : '';
    setBanner(box, [
      text(`Is this your own friends list? Save it so your feed only shows your friends' posts${savedNote}.`),
      button('Save my friends list', () => saveFriends(box, owner)),
      closeButton(box),
    ]);
  }

  // ---- Home feed: hide non-friend posts -----------------------------------
  function promptSetup() {
    if (location.pathname !== '/' || document.getElementById('osfc-setup')) return;
    const box = banner('osfc-setup');
    const open = button('Open my friends list', () => { location.href = '/me/friends'; });
    setBanner(box, [
      text('No friends list saved yet, so nothing is hidden. Open your friends list and click "Save my friends list".'),
      open,
      closeButton(box),
    ]);
  }

  const menus = FBCore.tracker(20);

  // Author keys of a post: profile links in the post's first heading (the "Name" line,
  // which also covers "Name shared a post", "Name is with …" and "Name > Group").
  function authorKeys(unit) {
    const header = unit.querySelector('h2, h3, h4');
    if (!header) return [];
    return [...header.querySelectorAll('a[href]')].map(a => profileKey(a.getAttribute('href'))).filter(Boolean);
  }

  // Returns true when finished with this post (decided), false to retry later.
  function decide(menu) {
    const r = FBCore.findFeedUnit(menu);
    if (!r.done) return false;
    if (!r.node) return true;
    const unit = r.node;
    if (/sponsored content$/.test(menu.getAttribute('aria-label') || '')) { FBCore.hide(unit); return true; }
    const keys = authorKeys(unit);
    if (!keys.length) return false; // header not rendered yet (after max tries it's left as is)
    if (keys.some(k => friends.has(k) || k === self)) return true; // a friend's (or your) post
    FBCore.hide(unit);
    return true;
  }

  function filterFeed() {
    if (!friends || !friends.size) { if (friends) promptSetup(); return; }
    const setup = document.getElementById('osfc-setup');
    if (setup) setup.remove();
    document.querySelectorAll('[role="main"] ' + FBCore.POST_MENU.split(',').join(', [role="main"] ')).forEach(menu => {
      if (menus.isDone(menu)) return;
      if (decide(menu)) menus.markDone(menu); else menus.fail(menu);
    });
  }

  FBCore.watch(() => {
    if (friends === null) return; // still loading the saved list
    offerSave();
    filterFeed();
  });
})();
