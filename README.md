# Only Show Friends Content

A Chrome extension that makes your Facebook feed show only posts from your friends (and you). Everything else in the feed is hidden:

- ads (sponsored posts)
- posts from Pages, including ones you follow
- group posts by people who aren't your friends
- suggested posts and posts from people you only follow

## Install

1. Download or clone this repository.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select this folder.

## Set up (once)

1. Go to [facebook.com/me/friends](https://www.facebook.com/me/friends).
2. Click **Save my friends list** in the box at the bottom left. The page scrolls by itself until your whole list has loaded. Keep the tab open until it says "Saved".
3. Go back to your feed.

Until a list is saved, nothing is hidden. Save again whenever you add or remove friends.

Your friends list is stored only in this browser (`chrome.storage.local`). It is never sent anywhere.

## How it works

- **Friends:** each friend is stored as their profile address (`facebook.com/<username>` or `profile.php?id=…`).
- **Posts:** a post counts as a friend's when its name line links to one of those profiles.
- **Finding posts:** posts are found by their "…" menu and the feed's structure, not by Facebook's generated class names or element ids, so routine Facebook markup changes don't break it.

## Limits

- **Group posts:** a friend's post in a group can be hidden, because group posts sometimes link to the member's numeric id rather than their username.
- **Sections:** sections without a post menu, like Reels or People You May Know, are left alone. The sibling extensions hide those.
- **Language:** labels are matched in English. For another language, translate the menu labels in `core.js`.
