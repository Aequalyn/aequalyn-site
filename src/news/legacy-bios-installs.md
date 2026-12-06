GNOME Boxes, and many older PCs, start a machine in legacy BIOS mode. On a GPT disk the
Limine boot loader needs a small **BIOS boot partition** for the part of itself that runs
before the system. The installer did not make one, so a whole-disk install in BIOS mode got
all the way to the boot loader step and stopped there.

## What changed

- On legacy BIOS the whole-disk install now turns the 1 MiB gap before the first partition
  into that BIOS boot partition. The EFI and system partitions keep their places and
  numbers, and the boot loader is pointed at it.
- `aequalyn-repair --mode bootloader` does the same for an existing disk: it reuses a BIOS
  boot partition when there is one, and makes one in the gap when that space is free.

On legacy BIOS only the whole-disk install is offered; boot in UEFI mode to install beside
another system. An install that failed in BIOS mode before this fix skipped everything after
the boot loader step, so it needs to be made again.
