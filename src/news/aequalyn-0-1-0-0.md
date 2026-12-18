Aequalyn **0.1.0.0** is the first real release. Everything before it carried a 0.0 number and
reached you the moment it was written. From now on there is a version that stands still: the
**Stable** channel gets this one, and the next only when it is ready. It took five weeks, some
1,900 commits across ten repositories, and everybody who reported what broke.

This is the whole list.

## One desktop, three compositors

- **Hyprland, niri or labwc.** Pick one or several in the installer, switch at the login screen,
  and add or remove one later with `aequalyn install compositor` and `aequalyn remove compositor`.
- **The same everywhere:** one bar, one Control Center, one Store, one list of keys and one set
  of settings. A theme chosen on one is there on the others.
- **Each in its own way:** 38 window layouts and floating workspaces on Hyprland, scrolling
  columns on niri, windows that float and snap on labwc, with an editor for their title bars.
- **Aequalyn Gaming:** a console for the controller. Steam and every other game, five open at
  once, apps on your second screen, the controller as a mouse, and an on-screen keyboard.

## The bar and the docks

- **58 looks for the bar and 32 for the docks,** in five families: Calm, Isles, Pebbles, Glow and
  Crafted. Eight ensembles dress both in one click.
- **Build your own** from 32 ends, 30 surfaces, 22 line styles and 18 ornaments.
- **On any edge,** with widgets in three regions you reorder by dragging and a quick panel under
  most of them.
- **Up to 16 docks,** four on each edge of every screen, each with its own apps, size and way of
  hiding.
- **Panels too:** quick panels, launchers, notifications, the power menu and the Control Center
  can wear the same look, all at once or each family its own.

## Themes and wallpapers

- **95 themes,** nearly all as a dark and a light pair. Aequalyn's own pair comes installed, the others are one click away in the Store.
- **Or no theme at all:** colours made from your wallpaper, with your choice of scheme, contrast
  and dark, light or automatic.
- **Everything follows:** the shell, GTK and Qt apps, terminals, browsers, the login screen,
  Discord, Vesktop, Zed and VS Code.
- **A picker with eight layouts** that previews a theme on the whole desktop while you rest on it,
  and now shows live wallpapers as pictures too.
- **Wallpapers** that stand still, play as video, rotate, follow the time of day, or differ per
  workspace.

## The Control Center

- **34 pages,** Home and five groups, and a search that finds every setting on them.
- **VPN, new:** add a WireGuard or OpenVPN file from your provider, your router or your work, and
  it becomes a switch. The bar shows a lock while it is on.
- **Wi-Fi:** hotel and café sign-ins, hidden networks, eduroam and other enterprise networks, also
  from the setup file a school gives out, with the reason when joining fails. The speed test now
  has a panel of its own.
- **Clock:** choose your time zone by city, by name or as a plain offset, and set the time yourself
  or leave it to the internet.
- **Firewall:** blocks what comes in and lets replies through, with a switch for each local app.
- **Notifications:** choose where they pop up. They never cover the bar or a dock.
- **Screens, sound, keyboard, mouse, touchpad, Bluetooth, shortcuts,** the lock screen, sleep, the
  cursor, fonts, the desktop's right-click menu, the clipboard, the screensaver and Fastfetch: a page each.

## The Store and the Market

- **Apps from everywhere:** Arch, the AUR, Flathub, Snap and AppImages, with web apps and AI tools
  beside them.
- **The Market:** plugins, themes, cursors, wallpapers, looks and apps that others made. A bot
  checks each one, a person approves it, and you get exactly the commit that was reviewed.
- **It says what a plugin can do** before you install it, read from its code.
- **Installs run in a terminal you can see,** in tabs, and one that needs too much memory is
  stopped before it slows down your desktop. You choose the limit.

## 48 plugins, each on or off at once

- **Find and start:** the app launcher, the programs menu, the command palette, default apps.
- **Files:** Aequalyn FM, a file manager that is also every app's open and save window.
- **Copy and capture:** Clipscape, a clipboard history for text and pictures; screenshots, screen
  recording, text copied off the screen, a colour picker.
- **On the desktop:** Showcase's widgets, Plume's cursor effects, the Altscape window switcher, a
  screensaver.
- **Every day:** media, weather, notes, timer, calculator, emoji, focus, break reminders, night light,
  battery guard, disk watch, a system monitor.

## The lock screen and the login screen

- **30 lock screen designs** on Hyprland, one of them yours to make, and a lock screen of
  Aequalyn's own on niri and labwc.
- **Ten login screens, all drawn for Aequalyn,** in your theme's colours. The fifty by other
  people that used to come along are gone, about 900 MB of them. If you use one, it stays.

## Faster

- **Starting up:** the new `aequalyn-boot` measures every start against a target and removes what is
  not needed. On our test laptop, with two graphics cards, a start went from about 21 to 16 seconds with
  everything on. New installs get its standard setup; on yours, run `sudo aequalyn-boot tune`.
  [How it works](/docs/boot/).
- **The Control Center** frees its pages when you close it, so it no longer freezes when it opens again.
- **The theme picker** draws only what you see, and stays quick with hundreds of themes.
- **Panels** open without blurring pixels for seconds, and the app list is built once, not once per app.

## Safer

- **One door to administrator rights:** a window names who asks and the exact command. Anything
  that tries another way is stopped.
- **Walls around plugins:** what runs in the background has no network, no files and no view of
  your screen beyond what it declared. A plugin that needs full access asks for a clear yes.
- **A watchdog** restarts what crashes or hangs and turns off what keeps failing, so a broken plugin
  never takes the desktop with it.
- **Snapshots** around every change of packages, in the boot menu, and a page to restore them.

## The installer

- **Offline or online,** beside Windows or on the whole disk, with encryption if you want it, on UEFI
  and legacy BIOS.
- **Eight profiles:** minimal, casual, developer, creator, gamer, student, work and AI, in any mix.
- **Nothing happens before you approve it:** every choice is in one file you see first.
- **A repair tool** for the keyring, the kernel, the boot loader and the compositors.

## In your language

The desktop, the installer and this website speak English, Romanian, Dutch, French and Spanish.
The desktop alone has some 4,900 translated texts.

## Fixed on the way here

- JetBrains apps such as CLion and IntelliJ IDEA open at the right size.
- Docks come back after the computer sleeps or the screens change.
- An app picked from a dock's + button is pinned to it again.
- Panels close when you click beside them.
- The password window takes your typing at once.
- Updates keep the configuration files you changed, and renew the ones you never touched.

[The change log](https://github.com/Aequalyn/aequalyn/blob/main/CHANGELOG.md) has every one, by date.

## Getting it

- **Already on Aequalyn:** Control Center, System, Updates. Or run `aequalyn-update` in a terminal.
- **On edge and want this version:** set the channel to Stable on the same page. Your settings go
  back to how they were when you left it.
- **On Arch Linux:** [install it on your system](/docs/existing-system/).
- **From a USB stick:** [the ISO of 0.1.0.0](https://github.com/Aequalyn/aequalyn-iso/releases/tag/v0.1.0.0),
  `aequalyn-0.1.0.0-x86_64.iso` in four parts; [how to put it together](/docs/download-iso/).

## What we know

- niri and labwc draw less than Hyprland: no blur from the compositor, and one lock screen design.
  [The sessions](/docs/sessions/) compares the three.
- VPNs and eduroam are new. If yours does not connect, tell us what the page says.
- 0.1 is a beginning, not a finish. Something broken? [Tell us](/docs/help/).

Thank you to [nightdevil00](https://github.com/nightdevil00), and to everyone who tried this
while it still broke every other day.
