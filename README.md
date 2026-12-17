[![license: MIT][license-badge]][license-file]
[![BTTV Android CE release][bttv-version]][latest-release]
![build on][base-version]
![CE latest release downloads, including prereleases][downloads-latest]
![CE downloads across all releases][downloads-total]
[![Original BTTV Discord][discord-badge]][discord-invite]

# BTTV Android CE

**BTTV Android CE** is an unofficial, independently community-maintained
continuation of [BTTV Android][upstream-project], based on **Twitch 32.5.0**
(current release: 0.48.1-beta). It adds BetterTTV, FrankerFaceZ and 7TV emotes to the Twitch Android
Mobile<sup><a href="#no-tv">1</a></sup> app. It is not an official upstream BTTV
release and is not endorsed by the original maintainers.

Community source, issues and releases: [WhiteTree97/bttv-android-ce][ce-project].
Maintained by [@WhiteTree97](https://github.com/WhiteTree97).

> This project is **not affiliated** to Twitch Interactive Inc, NightBot LLC, Dan Salvato LLC or the SevenTV project!
> THE SOFTWARE IS PROVIDED "AS IS", **WITHOUT WARRANTY OF ANY KIND**!

 [![Hero image][hero-img]][hero-img]

## Contributing and support

Report CE bugs and feature requests in the [CE issue tracker][ce-issues], rather
than the original project's tracker. See [CONTRIBUTING.md](CONTRIBUTING.md).
The linked [Discord][discord-invite] and [Crowdin translation project][crowdin]
belong to the original BTTV community; they are retained as upstream resources,
not presented as CE-managed support or translation services.

## Features

### Emotes

- BTTV, FFZ and 7TV global and channel emotes
- Animated GIF and WebP emotes, including long 7TV animations
- Four animation modes: Animate forever, Animate (follows Twitch's Animated Emotes setting), Static and Disabled
- Third-party emotes in the native emote picker
- Emote autocomplete, with the same animation modes
- 7TV zero-width (overlay) emotes, drawn on top of the emote before them (can be turned off)
- 7TV personal emotes of 7TV subscribers, shown on their own messages (can be turned off)
- Frequently Used emotes
- Emote details

### Chat

- Split Chat
- Show Deleted Messages
- Highlight Keywords
- Chat Blacklist
- Always Show Chat Timestamps
- BTTV, FFZ and Chatterino Badges
- Anonymous Chat

### Other features

- Auto-Claim Bonus Channel Points
- Sleep Timer
- Hide Stories
- BTTV CE Settings and player Quick Settings
- Manual and automatic update checking, with verified, user-confirmed installation and an update card below the status bar
- Optional browser checkout for Bits and for subscriptions and gifts (each off by default)

## Known issues

- Anonymous Chat is read-only. Enabling or disabling it requires restarting the app.
- Personal emotes appear once 7TV announces the chatter's set, which happens when they are active in chat with the 7TV extension or Chatterino7.
- Push notifications may not work.
- <span id="no-tv">BTTV Android CE is not designed for Android TV, as it modifies the Twitch mobile app rather than the Twitch Android TV app.</span>

# Install

Requires Android 9 or later on an ARM64 or ARMv7 device.

1. Skim through this [guide on how to enable third-party app installations][enable-guide].
2. Go to the [CE releases][latest-release] page and download the single APK attached to the
   latest release (`BTTV-Android-CE-v<version>.apk`). If no APK is listed, no CE download is
   available there. Do not substitute an upstream APK or an unsigned intermediate.

   [![How to download][howtodl]][latest-release]

BTTV Android CE installs alongside the official Twitch app (package `tv.twitch.bttvandroid.app`).

## Updating

- BTTV Android CE checks `WhiteTree97/bttv-android-ce` for new releases. Automatic checks can be
  turned on or off in BTTV CE Settings → Updates & About, and you can check manually there.
- An update is only installed after you confirm it. It must be the same app, signed by the same
  release key, with a higher version. Android's own installer prompt does the installation.
- **0.48.0-beta → 0.48.1-beta:** your current in-app updater offers 0.48.1-beta. Your login and
  settings are kept. You can also install the APK manually over the existing app. 0.47.0-beta and
  earlier update the same way.
- Release signing certificate SHA-256:
  `C03ABF50F3E83F3976BEC5FB8D52FEC4D55DE70AED694F65AE6A450B412CCA15`. An APK signed with a
  different key cannot update an existing installation in place.

3. (Optional) Prevent Twitch from opening when you interact with twitch.tv links:
   Long-press on the Twitch App -> "App Info" -> "Advanced" -> "Open by default"
   -> "Open supported links" -> "Ask every time" (might vary depending on OEM).

# Build it yourself

> These instructions rebuild BTTV Android CE **0.48.1-beta** from version **32.5.0 (3205006)** of the
> official Twitch Android app. Make sure you use the correct version before creating an issue!

The build kit is in [port/twitch-32.5.0](port/twitch-32.5.0). It carries the BTTV CE classes and files of
the published 0.47.0-beta release over to Twitch 32.5.0, applies the BTTV CE changes and checks every
input and the result against the SHA-256 pins in
[port/twitch-32.5.0/inputs.json](port/twitch-32.5.0/inputs.json). Nothing is downloaded for you.
The resulting app requires Android 9 or later and supports ARM64 and ARMv7.

## Prerequisites

- Python 3.11 or later and a Java JDK 11 or later (`java` and `javac` on PATH). Windows, Linux and
  macOS work; about 6 GB of free disk space and 6 GB of RAM are needed.
- [Apktool][apktool] **2.9.3** JAR and [APKEditor](https://github.com/REAndroid/APKEditor) **1.4.9** JAR.
- The Twitch **32.5.0 (3205006)** bundle from a trusted source such as [APKMirror][apkmirror]
  (`.apkm`, with the base, `arm64_v8a`, `armeabi_v7a`, `xxhdpi` and `xxxhdpi` APKs).
- `BTTV-Android-CE-v0.47.0-beta.apk` from the
  [0.47.0-beta release](https://github.com/WhiteTree97/bttv-android-ce/releases/tag/v0.47.0-beta).
- To sign: [Android SDK][sdk] Build Tools **36.0.0** (`apksigner`) and your own signing key.

## How to

1. Clone this repository and open a terminal in it.
2. Build the unsigned APK (use `python` instead of `python3` on Windows):

   ```bash
   python3 port/twitch-32.5.0/build.py \
     --apkm tv.twitch.android.app_32.5.0-3205006.apkm \
     --ce047 BTTV-Android-CE-v0.47.0-beta.apk \
     --apktool apktool_2.9.3.jar --apkeditor APKEditor-1.4.9.jar \
     --work build-work --output BTTV-Android-CE-v0.48.1-beta-unsigned.apk
   ```

   The script stops if any input differs from its pin. On success it prints `PASS`: the output is
   byte-identical to the unsigned build of the published 0.48.1-beta release. `build-work` and the
   output must not exist yet; delete `build-work` afterwards.
3. Sign it with your own key (the output is already aligned for 16 KiB pages):

   ```bash
   apksigner sign --ks your-key.p12 --min-sdk-version 24 \
     --v1-signing-enabled false --v2-signing-enabled true --v3-signing-enabled true \
     --out BTTV-Android-CE-v0.48.1-beta.apk BTTV-Android-CE-v0.48.1-beta-unsigned.apk
   apksigner verify --verbose BTTV-Android-CE-v0.48.1-beta.apk
   ```

   On Windows, [port/twitch-32.5.0/sign.ps1](port/twitch-32.5.0/sign.ps1) does the same with pinned
   Build Tools 36.0.0 hashes. `--min-sdk-version 24` only keeps the v2 signature that Android 9 needs;
   the app itself still requires Android 9.
4. Transfer the APK to your device and [install it](https://www.wikihow.com/Install-APK-Files-from-a-PC-on-Android).

An APK signed with your own key installs as a separate signature and cannot update an installation
of the published release in place (uninstall first, which removes the app's data). See the
[release and signing requirements](RELEASING.md) for maintainer builds.

The [GitLab mirror][mirror-gitlab] belongs to the original BTTV project; it is
not a mirror or download source for CE.

**Original project attribution (preserved):**

Made with ♥️ by [@FoseFx](https://github.com/FoseFx) and contributors. MIT License.

[license-badge]: https://img.shields.io/github/license/WhiteTree97/bttv-android-ce?style=flat-square
[license-file]: ./LICENSE
[ce-project]: https://github.com/WhiteTree97/bttv-android-ce
[ce-issues]: https://github.com/WhiteTree97/bttv-android-ce/issues
[upstream-project]: https://github.com/bttv-android/bttv
[bttv-version]: https://img.shields.io/github/v/release/WhiteTree97/bttv-android-ce?include_prereleases&style=flat-square
[base-version]: https://img.shields.io/badge/build%20on-v32.5.0-blueviolet?style=flat-square
[downloads-latest]: https://img.shields.io/github/downloads-pre/WhiteTree97/bttv-android-ce/latest/total?color=yellow&style=flat-square
[downloads-total]: https://img.shields.io/github/downloads/WhiteTree97/bttv-android-ce/total?color=yellowgreen&label=downloads%20total&style=flat-square
[latest-release]: https://github.com/WhiteTree97/bttv-android-ce/releases
[crowdin]: https://crowdin.com/project/bttv-android
[discord-badge]: https://img.shields.io/discord/856518013292249089?color=blue&label=upstream%20discord&logo=discord&logoColor=white&style=flat-square
[discord-invite]: https://discord.gg/7jgDGdXXqN
[enable-guide]: https://www.howtogeek.com/696504/how-to-install-third-party-app-stores-on-android/
[howtodl]: ./.github/dltut.webp?raw=true
[hero-img]: ./.github/bttvog.jpg?raw=true
[apktool]: https://ibotpeaches.github.io/Apktool/
[sdk]: https://developer.android.com/studio/#downloads
[apkmirror]: https://www.apkmirror.com/apk/twitch-interactive-inc/twitch/
[mirror-gitlab]: https://gitlab.com/fosefx/bttv


The following gallery credits the BTTV Android CE maintainer and preserves the original BTTV
contributor credits and links. It does not imply endorsement of this community continuation.

## Contributors ✨

Thanks goes to these wonderful people ([emoji key](https://allcontributors.org/docs/en/emoji-key)):

<!-- ALL-CONTRIBUTORS-LIST:START - Do not remove or modify this section -->
<!-- prettier-ignore-start -->
<!-- markdownlint-disable -->
<table>
  <tbody>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/WhiteTree97"><img src="https://avatars.githubusercontent.com/u/117411666?v=4?s=100" width="100px;" alt="WhiteTree97"/><br /><sub><b>WhiteTree97</b></sub></a><br /><a href="#maintenance-WhiteTree97" title="Maintenance">🚧</a> <a href="https://github.com/WhiteTree97/bttv-android-ce/commits?author=WhiteTree97" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://bmn.dev/"><img src="https://avatars.githubusercontent.com/u/22842759?v=4?s=100" width="100px;" alt="Max Baumann"/><br /><sub><b>Max Baumann</b></sub></a><br /><a href="#maintenance-FoseFx" title="Maintenance">🚧</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/LEMIBANDDEXARI"><img src="https://avatars.githubusercontent.com/u/70129787?v=4?s=100" width="100px;" alt="LEMIBANDDEXARI"/><br /><sub><b>LEMIBANDDEXARI</b></sub></a><br /><a href="#translation-LEMIBANDDEXARI" title="Translation">🌍</a> <a href="#ideas-LEMIBANDDEXARI" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/bttv-android/bttv/issues?q=author%3ALEMIBANDDEXARI" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/StephanBruh"><img src="https://avatars.githubusercontent.com/u/19285400?v=4?s=100" width="100px;" alt="Stephan"/><br /><sub><b>Stephan</b></sub></a><br /><a href="#ideas-StephanBruh" title="Ideas, Planning, & Feedback">🤔</a> <a href="#translation-StephanBruh" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/zeykafx"><img src="https://avatars.githubusercontent.com/u/37271973?v=4?s=100" width="100px;" alt="Corentin Detry"/><br /><sub><b>Corentin Detry</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Azeykafx" title="Bug reports">🐛</a> <a href="#translation-zeykafx" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://dioneb.me"><img src="https://avatars.githubusercontent.com/u/15141090?v=4?s=100" width="100px;" alt="Dione Batista"/><br /><sub><b>Dione Batista</b></sub></a><br /><a href="#translation-Santagain" title="Translation">🌍</a> <a href="https://github.com/bttv-android/bttv/issues?q=author%3ASantagain" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Spkz"><img src="https://avatars.githubusercontent.com/u/19599808?v=4?s=100" width="100px;" alt="Erős Dániel"/><br /><sub><b>Erős Dániel</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ASpkz" title="Bug reports">🐛</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Xslash58"><img src="https://avatars.githubusercontent.com/u/75801324?v=4?s=100" width="100px;" alt="Xslash"/><br /><sub><b>Xslash</b></sub></a><br /><a href="#translation-Xslash58" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/GogaFroga"><img src="https://avatars.githubusercontent.com/u/80777820?v=4?s=100" width="100px;" alt="Artur"/><br /><sub><b>Artur</b></sub></a><br /><a href="#translation-GogaFroga" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/YOEL-44"><img src="https://avatars.githubusercontent.com/u/7842997?v=4?s=100" width="100px;" alt="YOEL_44"/><br /><sub><b>YOEL_44</b></sub></a><br /><a href="#translation-YOEL-44" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/albertopasqualetto"><img src="https://avatars.githubusercontent.com/u/39854348?v=4?s=100" width="100px;" alt="albertopasqualetto"/><br /><sub><b>albertopasqualetto</b></sub></a><br /><a href="#translation-albertopasqualetto" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/kendricktsoi"><img src="https://avatars.githubusercontent.com/u/53035976?v=4?s=100" width="100px;" alt="kendricktsoi"/><br /><sub><b>kendricktsoi</b></sub></a><br /><a href="#translation-kendricktsoi" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ashamefuldog"><img src="https://avatars.githubusercontent.com/u/52229049?v=4?s=100" width="100px;" alt="ashamefuldog"/><br /><sub><b>ashamefuldog</b></sub></a><br /><a href="#ideas-ashamefuldog" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Zeuxis29"><img src="https://avatars.githubusercontent.com/u/84096340?v=4?s=100" width="100px;" alt="Zeuxis29"/><br /><sub><b>Zeuxis29</b></sub></a><br /><a href="#translation-Zeuxis29" title="Translation">🌍</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/xplod62"><img src="https://avatars.githubusercontent.com/u/87228564?v=4?s=100" width="100px;" alt="xplod62"/><br /><sub><b>xplod62</b></sub></a><br /><a href="#ideas-xplod62" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/colahobi"><img src="https://avatars.githubusercontent.com/u/73035288?v=4?s=100" width="100px;" alt="colahobi"/><br /><sub><b>colahobi</b></sub></a><br /><a href="#ideas-colahobi" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Epicnicity322"><img src="https://avatars.githubusercontent.com/u/13574419?v=4?s=100" width="100px;" alt="Christiano Rangel"/><br /><sub><b>Christiano Rangel</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3AEpicnicity322" title="Bug reports">🐛</a> <a href="#ideas-Epicnicity322" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/GauravM512"><img src="https://avatars.githubusercontent.com/u/37218716?v=4?s=100" width="100px;" alt="GauravM512"/><br /><sub><b>GauravM512</b></sub></a><br /><a href="#ideas-GauravM512" title="Ideas, Planning, & Feedback">🤔</a> <a href="https://github.com/bttv-android/bttv/issues?q=author%3AGauravM512" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/nelswad90"><img src="https://avatars.githubusercontent.com/u/2206347?v=4?s=100" width="100px;" alt="Dennis Magee"/><br /><sub><b>Dennis Magee</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Anelswad90" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Senpai206"><img src="https://avatars.githubusercontent.com/u/68463773?v=4?s=100" width="100px;" alt="Senpai206"/><br /><sub><b>Senpai206</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ASenpai206" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ReggX"><img src="https://avatars.githubusercontent.com/u/1953510?v=4?s=100" width="100px;" alt="ReggX"/><br /><sub><b>ReggX</b></sub></a><br /><a href="#ideas-ReggX" title="Ideas, Planning, & Feedback">🤔</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ZerolCamb"><img src="https://avatars.githubusercontent.com/u/64336142?v=4?s=100" width="100px;" alt="ZerolCamb"/><br /><sub><b>ZerolCamb</b></sub></a><br /><a href="#translation-ZerolCamb" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/metezd"><img src="https://avatars.githubusercontent.com/u/37701679?v=4?s=100" width="100px;" alt="Mete"/><br /><sub><b>Mete</b></sub></a><br /><a href="#translation-metezd" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/splizh"><img src="https://avatars.githubusercontent.com/u/85130943?v=4?s=100" width="100px;" alt="splizh"/><br /><sub><b>splizh</b></sub></a><br /><a href="#translation-splizh" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://bandism.net/"><img src="https://avatars.githubusercontent.com/u/22633385?v=4?s=100" width="100px;" alt="Ikko Ashimine"/><br /><sub><b>Ikko Ashimine</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/commits?author=eltociear" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://e-hentai.ml"><img src="https://avatars.githubusercontent.com/u/50764666?v=4?s=100" width="100px;" alt="KeepSOBP"/><br /><sub><b>KeepSOBP</b></sub></a><br /><a href="#translation-KeepSOBP" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/jhurag"><img src="https://avatars.githubusercontent.com/u/25354634?v=4?s=100" width="100px;" alt="jhurag"/><br /><sub><b>jhurag</b></sub></a><br /><a href="#translation-jhurag" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Avernys"><img src="https://avatars.githubusercontent.com/u/75722852?v=4?s=100" width="100px;" alt="Avernys"/><br /><sub><b>Avernys</b></sub></a><br /><a href="#translation-Avernys" title="Translation">🌍</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Jfamig"><img src="https://avatars.githubusercontent.com/u/21336678?v=4?s=100" width="100px;" alt="Jfamig"/><br /><sub><b>Jfamig</b></sub></a><br /><a href="#ideas-Jfamig" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/NumbPat"><img src="https://avatars.githubusercontent.com/u/88035271?v=4?s=100" width="100px;" alt="NumbPat"/><br /><sub><b>NumbPat</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ANumbPat" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/JRoy"><img src="https://avatars.githubusercontent.com/u/10731363?v=4?s=100" width="100px;" alt="Josh Roy"/><br /><sub><b>Josh Roy</b></sub></a><br /><a href="#ideas-JRoy" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Lather0519"><img src="https://avatars.githubusercontent.com/u/32637838?v=4?s=100" width="100px;" alt="Lather0519"/><br /><sub><b>Lather0519</b></sub></a><br /><a href="#translation-Lather0519" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/zezofelipe"><img src="https://avatars.githubusercontent.com/u/37094298?v=4?s=100" width="100px;" alt="zezofelipe"/><br /><sub><b>zezofelipe</b></sub></a><br /><a href="#translation-zezofelipe" title="Translation">🌍</a> <a href="#ideas-zezofelipe" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ARTH-V-R"><img src="https://avatars.githubusercontent.com/u/101481528?v=4?s=100" width="100px;" alt="ARTH-V-R"/><br /><sub><b>ARTH-V-R</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3AARTH-V-R" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/linkmath"><img src="https://avatars.githubusercontent.com/u/43995639?v=4?s=100" width="100px;" alt="linkmath"/><br /><sub><b>linkmath</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Alinkmath" title="Bug reports">🐛</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="http://thedearbear.com"><img src="https://avatars.githubusercontent.com/u/37769766?v=4?s=100" width="100px;" alt="Oleg"/><br /><sub><b>Oleg</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ATheDearbear" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/3bood-k"><img src="https://avatars.githubusercontent.com/u/74608947?v=4?s=100" width="100px;" alt="3bood_k"/><br /><sub><b>3bood_k</b></sub></a><br /><a href="#translation-3bood-k" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/moonMan8"><img src="https://avatars.githubusercontent.com/u/107777735?v=4?s=100" width="100px;" alt="moonMan8"/><br /><sub><b>moonMan8</b></sub></a><br /><a href="#ideas-moonMan8" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/mariusandersen"><img src="https://avatars.githubusercontent.com/u/3061094?v=4?s=100" width="100px;" alt="Marius Andersen"/><br /><sub><b>Marius Andersen</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Amariusandersen" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/mklwong"><img src="https://avatars.githubusercontent.com/u/8085890?v=4?s=100" width="100px;" alt="mklwong"/><br /><sub><b>mklwong</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Amklwong" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/owwouwu"><img src="https://avatars.githubusercontent.com/u/112671011?v=4?s=100" width="100px;" alt="owwouwu"/><br /><sub><b>owwouwu</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Aowwouwu" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Wissididom"><img src="https://avatars.githubusercontent.com/u/30803034?v=4?s=100" width="100px;" alt="Wissididom"/><br /><sub><b>Wissididom</b></sub></a><br /><a href="#translation-Wissididom" title="Translation">🌍</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/theSaintKappa"><img src="https://avatars.githubusercontent.com/u/96151089?v=4?s=100" width="100px;" alt="SaintKappa"/><br /><sub><b>SaintKappa</b></sub></a><br /><a href="#translation-theSaintKappa" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/sassvagyok"><img src="https://avatars.githubusercontent.com/u/76638318?v=4?s=100" width="100px;" alt="sassvagyok"/><br /><sub><b>sassvagyok</b></sub></a><br /><a href="#translation-sassvagyok" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/wacra"><img src="https://avatars.githubusercontent.com/u/82950858?v=4?s=100" width="100px;" alt="Wacra"/><br /><sub><b>Wacra</b></sub></a><br /><a href="#ideas-wacra" title="Ideas, Planning, & Feedback">🤔</a></td>
      <td align="center" valign="top" width="14.28%"><a href="http://steamcommunity.com/profiles/76561198158864042 "><img src="https://avatars.githubusercontent.com/u/36592509?v=4?s=100" width="100px;" alt="Blueberryy"/><br /><sub><b>Blueberryy</b></sub></a><br /><a href="#translation-Blueberryy" title="Translation">🌍</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Dlevda"><img src="https://avatars.githubusercontent.com/u/122129905?v=4?s=100" width="100px;" alt="Dlevda"/><br /><sub><b>Dlevda</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ADlevda" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/AFranzo"><img src="https://avatars.githubusercontent.com/u/17572007?v=4?s=100" width="100px;" alt="AFranzo"/><br /><sub><b>AFranzo</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/commits?author=AFranzo" title="Documentation">📖</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/framerunner"><img src="https://avatars.githubusercontent.com/u/78372766?v=4?s=100" width="100px;" alt="Samsa"/><br /><sub><b>Samsa</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Aframerunner" title="Bug reports">🐛</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Benderosy"><img src="https://avatars.githubusercontent.com/u/126038064?v=4?s=100" width="100px;" alt="Benderosy"/><br /><sub><b>Benderosy</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ABenderosy" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/LtHusky1218"><img src="https://avatars.githubusercontent.com/u/126059193?v=4?s=100" width="100px;" alt="LtHusky1218"/><br /><sub><b>LtHusky1218</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3ALtHusky1218" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/abraxas86"><img src="https://avatars.githubusercontent.com/u/8891358?v=4?s=100" width="100px;" alt="abraxas86"/><br /><sub><b>abraxas86</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Aabraxas86" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Vikings09876"><img src="https://avatars.githubusercontent.com/u/11668494?v=4?s=100" width="100px;" alt="Ataraxia"/><br /><sub><b>Ataraxia</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3AVikings09876" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/zakary2841"><img src="https://avatars.githubusercontent.com/u/26402356?v=4?s=100" width="100px;" alt="zakary2841"/><br /><sub><b>zakary2841</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Azakary2841" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ecan18"><img src="https://avatars.githubusercontent.com/u/149601367?v=4?s=100" width="100px;" alt="ecan18"/><br /><sub><b>ecan18</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3Aecan18" title="Bug reports">🐛</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Alucard-xi"><img src="https://avatars.githubusercontent.com/u/98977509?v=4?s=100" width="100px;" alt="Alucard"/><br /><sub><b>Alucard</b></sub></a><br /><a href="#translation-Alucard-xi" title="Translation">🌍</a></td>
    </tr>
    <tr>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/Zerwin"><img src="https://avatars.githubusercontent.com/u/46265592?v=4?s=100" width="100px;" alt="Zerwin"/><br /><sub><b>Zerwin</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/commits?author=Zerwin" title="Code">💻</a></td>
      <td align="center" valign="top" width="14.28%"><a href="https://github.com/ChristineBean11"><img src="https://avatars.githubusercontent.com/u/191286941?v=4?s=100" width="100px;" alt="ChristineBean11"/><br /><sub><b>ChristineBean11</b></sub></a><br /><a href="https://github.com/bttv-android/bttv/issues?q=author%3AChristineBean11" title="Bug reports">🐛</a></td>
    </tr>
  </tbody>
</table>

<!-- markdownlint-restore -->
<!-- prettier-ignore-end -->

<!-- ALL-CONTRIBUTORS-LIST:END -->

This project follows the [all-contributors](https://github.com/all-contributors/all-contributors) specification. Contributions of any kind welcome!

## Third-party notices

This project incorporates third-party open-source components distributed under
their respective licenses.

See [Third-party Notices](THIRD_PARTY_NOTICES.md) for licensing information,
copyright notices and attributions.
