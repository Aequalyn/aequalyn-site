We measured a real install from its own log: 3 minutes 47 seconds, and most of it was not
installing at all.

## Where the time went, and what changed

- **The NVIDIA driver was compiled from source** on the machine: 1 minute 51, half of the
  install. With only the standard kernel, Aequalyn now installs Arch's **prebuilt**
  `nvidia-open`, which Arch rebuilds with every kernel update. With another kernel the
  driver is still compiled (DKMS), and older cards keep their own legacy driver.
- **The boot image was built three times.** It is now built once, by Limine, which is what the
  system boots from; the stock build only runs as a fallback.
- **Snapshots of a half-installed system.** The snapshot hook took eight of them during the
  install, each logging an error, and put them in the boot menu. Snapshots now start after the
  install.
- **Copying from the USB stick.** While you fill in the wizard, the installer now reads the
  bundled packages and the login screens' themes into memory at idle priority, so the copy
  later comes from RAM.

Every step now logs how long it took, so the next slow part is easy to find.
