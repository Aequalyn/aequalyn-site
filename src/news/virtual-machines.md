## What works where

| | Live ISO | Install | Installed system |
| --- | --- | --- | --- |
| GNOME Boxes | works | works | works, changes persist |
| Oracle VirtualBox | works | works | works, changes persist |
| VMware Workstation | functional | functional | functional, with a few small issues |

## What Aequalyn does for you

- **Guest tools on the ISO.** The live image carries VirtualBox's and VMware's guest tools
  (clipboard, shared folders, the screen following the window's size). Their services only
  start inside their own hypervisor, so real hardware is not affected.
- **Guest tools on the installed system.** The installer sees which program it runs in and
  installs and enables the same tools there. Systems installed earlier get them through
  `aequalyn-update`.
- **Software drawing.** A virtual graphics card is not usable for rendering, so inside
  VirtualBox and VMware the live desktop, the installer and the installed desktop draw in
  software: Hyprland, niri and labwc alike.

## For testing, not for daily use

We offer VM support for testing purposes and don't encourage running Aequalyn for daily use
in a VM. For the best experience, install it on the disk with the **Install Aequalyn**
wizard. The settings to give each program (memory, firmware, graphics) are on the
[Virtual machines](/docs/virtual-machines/) page.
