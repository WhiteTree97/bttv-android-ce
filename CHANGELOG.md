# Changelog

# Unreleased (master)

# 0.48.1-beta
- 7TV zero-width (overlay) emotes: an overlay emote such as `PETPET` or `SnowTime` written after
  another emote (Twitch, BTTV, FFZ or 7TV) is drawn on top of it, up to four overlays per emote. On
  its own it is shown as a normal emote. BTTV's overlay emotes (`SantaHat`, `TopHat`, `IceCold`,
  `SoSnowy`, `ReinDeer`, `CandyCane`, `cvMask`, `cvHazmat`) work the same way.
- 7TV personal emotes: the personal emote set of a 7TV subscriber is shown on that chatter's own
  messages in any channel. BTTV CE listens to the 7TV event service for the channel you are watching
  and loads a chatter's set when 7TV announces it.
- New switches in BTTV CE Settings → Emotes: 7TV Zero-Width Emotes and 7TV Personal Emotes (both on
  by default; both need 7TV Emotes on).
- Same app and signing identity: installs over 0.48.0-beta and earlier and keeps your login and
  settings; the in-app update card offers this release.

# 0.48.0-beta
- Update to Twitch 32.5.0 (Android 9+, ARM64 and ARMv7).
- Same app and signing identity: installs over 0.47.0-beta and earlier and keeps your login and
  settings; the in-app update card offers this release.
- `:` emote suggestions: BTTV, FFZ and 7TV emotes appear after the first letter, are listed
  alphabetically together with Twitch's own suggestions (Twitch's order is kept), and up to 25 are
  shown instead of 8.
- Fixed `:` suggestions disappearing, and tapping them doing nothing, on Twitch 32.5.0.
- Show Deleted Messages, Channel Points auto-claim, the emote picker and chat clip cards carried over
  to Twitch 32.5.0.
- The build instructions now rebuild this release from Twitch 32.5.0 and the published 0.47.0-beta
  APK (`port/twitch-32.5.0`).

# 0.47.0-beta
- Update to Twitch 32.4.0 (Android 9+, ARM64 and ARMv7).
- Same app and signing identity: installs over 0.46.0-beta, 0.45.0-beta and 0.44.2-beta and keeps your
  login and settings; the in-app updater offers this release.
- New update notice: a rounded card below the status bar with "Later" and "Update" buttons, which
  slides in and can be swiped up to dismiss. It replaces the grey bar that could sit under the status
  bar. It is first shown when an update after 0.47.0-beta is available.
- BTTV CE Settings are opened from Twitch's main Settings screen; Twitch 32.4.0 removed the older
  Settings screen.
- The launcher icon follows Twitch 32.4.0 (the plain Glitch logo on the BTTV CE cyan background).
- The build instructions now rebuild this release from Twitch 32.4.0 and the published 0.46.0-beta
  APK (`port/twitch-32.4.0`).

# 0.46.0-beta
- Update to Twitch 32.3.0 (Android 9+, ARM64 and ARMv7).
- Same app and signing identity: installs over 0.45.0-beta and 0.44.2-beta and keeps your login and
  settings; the in-app updater offers this release.
- BTTV, FFZ and 7TV emotes are back inside Twitch's redesigned emote picker, with its new pinned
  section headers.
- Show Deleted Messages works again with Twitch 32.3.0's chat rows.
- Fix chat occasionally stopping with "More messages below" while you are not scrolling: offset
  changes caused by old messages leaving the list no longer pause chat. Scrolling up still pauses.
- Twitch 32.3.0 itself now shows some deleted messages struck through with the moderator's name.
- Credits now name the BTTV Android CE maintainer.
- The build instructions now rebuild this release from Twitch 32.3.0 (`port/twitch-32.3.0`).

# 0.45.0-beta
- Port to Twitch 32.0.0 (React Native and Hermes) with Android 9+, ARM64 and ARMv7 support.
- Same app and signing identity as 0.44.2-beta: installs over it and keeps your login and settings;
  the 0.44.2-beta in-app updater offers this release.
- BTTV, FFZ and 7TV emotes in live chat, the native emote picker, autocomplete, Frequently Used and
  emote details, including animated GIF and WebP emotes.
- Four animation modes (Animate forever, Animate, Static, Disabled), now also applied to autocomplete
  previews. Reduce Motion and backgrounding pause animations.
- BTTV, FFZ and Chatterino badges; Split Chat; Highlight Keywords; Chat Blacklist; Always Show Chat
  Timestamps; Show Deleted Messages; Anonymous Chat; Sleep Timer.
- Automatic bonus Channel Points and Hide Twitch Stories.
- Optional browser checkout for Bits and for subscriptions and gifts, each off by default.
- BTTV CE Settings and player Quick Settings.
- Manual and optional automatic update checks against this repository, with verified,
  user-confirmed installation through Android's installer.
- Known issue: chat can occasionally stop following new messages ("More messages below"), as in
  the official Twitch 32.0 app.

# 0.44.2-beta
- Port to Twitch 31.2.0 with Android 10+, ARM64 and ARMv7 support.
- Restore BTTV/FFZ/7TV live-chat emotes, native picker and autocomplete integration.
- Restore chat features and BTTV main/stream quick settings.
- Restore manual and optional automatic update checking with verified, user-confirmed updates.
- Update Docker/manual builds, input validation, APK verification and third-party notices.

# 0.43.2-beta - authored by [@Zerwin](https://github.com/Zerwin)
- fix issue which prevented bttv-settings from being persisted
- fix broken split chat

# 0.43.0-beta
- rebase to v19.0.1

# 0.41.0-beta
- rebase to v16.9.1

# 0.40.4-beta
- fix issue related to 7TV emote names

# 0.40.3-beta
- fix issue for 7TV Emotes without owner

# 0.40.2-beta
- move to 7TV API v3
- remove support for 7TV badges

# 0.40.1-beta 
- rebase to v15.4.1

# 0.39.0-beta
- rebase to v15.0.0

# 0.38.0-beta 
- rebase to v14.9.5

# 0.37.0-beta
- rebase to v14.7.0
- fix ffz badges
- "View Info" used to open the SubscribeRedirect flow, fixed that

# 0.36.0-beta
- rebase to v14.5.2
- fix login issues

# 0.35.1-beta
- add toggle to control automatic update checks
- fix sleep timer for livestreams

# 0.35.0-beta
- rebase to v14.3.2

# 0.34.0-beta
- rebase to v14.1.0

# 0.33.0-beta
- rebase to v14.0.0

# 0.32.1-beta
- rebase to v13.6.2
- fix blacklist issue

# 0.31.0-beta
- rebase to v13.4.1
- remove uptime feature as it is now a native feature
- fix wide emotes

# 0.30.1-beta
- fix split chat color in dark mode
- improve emote quality

# 0.30.0-beta
- add blacklist feature
- rebase to v13.3.1

# 0.29.0-beta
- rebase to v13.2.0
- add third party badges:
  - bttv
  - FFZ
  - 7TV
  - Chatterino
- adding support for svgs

# 0.28.0-beta
- rebase to v13.1.0

# 0.27.0-beta
- rebase to v13.0.0
- fix deleted messages issue

# 0.26.0-beta
- rebase to v12.8.0
- fix crash related to anon chat feature
- add bttv emote toggles to bottom chat settings (more are planned)

# 0.25.1-beta
- rebase to v12.7.1

# 0.25.0-beta
- rebase to v12.7.0

# 0.24.0-beta
- rebase to v12.6.0

# 0.23.1-beta
- fix issue that prevented install for some users

# 0.23.0-beta
- rebase to v12.5.2

# 0.22.2-beta
- rebase to v12.4.1
- fix url-after-mention bug
- fix bttv settings crash

# v0.21.0-beta
- rebase to v12.3.0
- anon chat issues fixed

# v0.20.0-beta
- rebase to v12.2.0
- add devtools toggle

# v0.19.0-beta
- add anon chat
- add some bttv-android settings to stream settings
- fix bug related to Watch Parties

# v0.18.0-beta
- fix watch parties
- add "Show Uptime" option

# v0.17.2-beta
- rebase to v12.1.2
- stabilize split chat

# v0.17.0-beta
- rebase to v12.1.1

# v0.16.0-beta
- rebase to v12.0.1

# v0.15.1-beta
- fix a split-chat related bug

# v0.15.0-beta
- rebase to v11.9.0
- improve the highlight keyword dialog
- highlight keywords in VODs
- you can now highlight users like this: &lt;fosefx&gt;

# v0.14.1-beta
- fix webp animations (again)
- adjust split chat colors

# v0.14.0-beta
- rebase to v11.7.0
- add split chat feature
- Emotes now behave like animated sub emotes, you disable this in the settings

# v0.13.1-beta
- add "show deleted messages" feature
- fix some bugs related to missing emotes

# v0.13.0-beta
- rebase to v11.6.0
- add "Get Bits" Button with redirect
- adding spaces between emotes back

## v0.12.0-beta
- gift subs now redirect to sub web page
- update to base v11.5.0

## v0.11.0-beta
- update to base v11.4.0
- "Subscribe"-Buttons now open web page

## v0.10.1-beta
- minor changes

## v0.10.0-beta
- bump base to 11.3.0
- subscription message are now parsed

## v0.9.2-beta
- rebase to universal apk

## v0.9.1-beta
- fix installation issue on some ABIs

## v0.9.0-beta
- update to base v11.2.1
- support for animated webp emotes (7TV)
- add emotes to colon-autocomplete
- fix bug that prevented channels from overwriting each other's emotes

## v0.8.2-beta
- add static versions of Gif Emotes
- fix crash when opening friends page
- fix broken strings

## v0.8.1-beta
- adds highlight keywords feature
- fix issue related to formatting of strings
- wide emotes are wide now
- reduce amount of update notifications (again)

## v0.8.0-beta
- update base to 11.0.0
- adds translations (FR, NL)

## v0.7.1-beta
- add 7TV support
- reduce amount of update notifications

## v0.7.0-beta
- update base to 10.9.1
- add auto-redeem channel points feature
- add sleep timer

## v0.6.1-beta
- fix crashes at startup

## v0.6.0-beta
- update base to 10.9.0
- improve performance for livestreams

## v0.5.0-beta
- update base to 10.8.0
- resolve bug that caused heavily increased file size of mod's apk file (49% in total)
- fixes bug that changed the email verify banners texts instead of the update banners texts

## v0.4.1-beta
- fix an issue that prevented both twitch and bttv-android to be installed
- adds periodic update checks
- recolor ic_launcher_round.png images
- developer experience improvements

## v0.4.0-beta
- update base to 10.7.0
