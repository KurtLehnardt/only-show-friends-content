// core.js — shared, defensive helpers for hiding things on Facebook.
// Relies only on roles, aria-labels and link URLs, never on Facebook's generated
// class names or element ids (both change constantly).
var FBCore = (function () {
  // Every post has exactly one "..." menu:
  //   normal posts: "Actions for this post by <name>"
  //   ads:          "Open menu for <advertiser> sponsored content"
  // Add translations here if your Facebook isn't in English.
  const POST_MENU = [
    '[aria-haspopup="menu"][aria-label^="Actions for this post"]',
    '[aria-haspopup="menu"][aria-label^="Open menu for"][aria-label$="sponsored content"]',
  ].join(',');

  function postMenuCount(node) {
    return node.querySelectorAll(POST_MENU).length;
  }

  // Find the feed unit (one post, or one section like a Reels carousel) containing `el`.
  // A feed unit is a child of the list of posts; that list is recognised as an element
  // with two or more direct children that each contain a post menu.
  // Returns:
  //   { done: true,  node }  -> hide `node`
  //   { done: true,  node: null } -> out of scope (not in the main feed, or in a dialog): give up
  //   { done: false }        -> feed not rendered far enough yet: try again later
  function findFeedUnit(el) {
    const main = el.closest('[role="main"]');
    if (!main || el.closest('[role="dialog"]')) return { done: true, node: null };
    for (let node = el; node.parentElement && node.parentElement !== main; node = node.parentElement) {
      const parent = node.parentElement;
      let withMenu = 0;
      for (const child of parent.children) {
        if (child.querySelector(POST_MENU) && ++withMenu >= 2) break;
      }
      if (withMenu >= 2) {
        // Safety net: never hide anything that holds more than one post.
        return { done: true, node: postMenuCount(node) <= 1 ? node : null };
      }
    }
    return { done: false };
  }

  // The comment containing `el`, if any. Comments are role="article" and, unlike posts,
  // contain no post menu.
  function commentOf(el) {
    const article = el.closest('[role="article"]');
    return article && !article.querySelector(POST_MENU) ? article : null;
  }

  function hide(node) {
    node.style.setProperty('display', 'none', 'important');
    node.querySelectorAll('video').forEach(v => { try { v.pause(); v.muted = true; } catch (e) {} });
  }

  // Track per-element progress in memory (no attributes written to the page, so
  // several extensions running on the same page can't interfere with each other).
  function tracker(maxTries) {
    const done = new WeakSet();
    const tries = new WeakMap();
    return {
      isDone: el => done.has(el),
      markDone: el => { done.add(el); },
      // Count a failed attempt; give up after maxTries so hopeless elements stop costing time.
      fail: el => {
        const n = (tries.get(el) || 0) + 1;
        tries.set(el, n);
        if (n >= maxTries) done.add(el);
      },
    };
  }

  // Run `fn` now and then at most once per `ms` while the page keeps changing.
  // (A plain debounce never fires while Facebook mutates the DOM non-stop.)
  function watch(fn, ms) {
    let pending = false;
    const run = () => { pending = false; try { fn(); } catch (e) { /* never break the page */ } };
    run();
    new MutationObserver(() => {
      if (pending) return;
      pending = true;
      setTimeout(run, ms || 200);
    }).observe(document.body, { childList: true, subtree: true });
  }

  // Text of an element with whitespace (incl. non-breaking spaces) collapsed, lowercased.
  function normText(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  return { POST_MENU, postMenuCount, findFeedUnit, commentOf, hide, tracker, watch, normText };
})();
