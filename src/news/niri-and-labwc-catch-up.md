Every Aequalyn system has all three sessions: Hyprland, niri and labwc. This release closes
the gap between them.

- **Alt + Tab:** niri and labwc get Hyprland's full window switcher, with its layouts, Shift
  to go back and switching on release. Turned off, each compositor's own switcher takes over.
- **Screens, Super + O:** the same monitor manager and Screens page as on Hyprland. Changes
  apply at once and are kept; labwc's are set again at every login.
- **Plume:** the cursor effects (trails, halos, shake to find and the looks) now follow the
  pointer on niri and labwc too, and the cursor theme and size are written to each
  compositor's own config.

What still differs is what each compositor itself can draw: blur and the thirty lock screen
designs are Hyprland's. [The sessions](/docs/sessions/) compares them side by side.
