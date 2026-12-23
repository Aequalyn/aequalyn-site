# Download the ISO

**[Download the newest ISO](/iso/latest)**, about 6.3 GiB: one file, straight from aequalyn.com,
with nothing to join. Its checksum is [here](/iso/latest.sha256).

`https://aequalyn.com/iso/latest` always leads to the newest release. If aequalyn.com doesn't
have it at the moment, it leads to that release on GitHub instead. Only the newest ISO is kept
here; every release, the newest included, is on GitHub [in parts](#from-github-in-parts).

## Check the download

With the ISO and its `.sha256` in the same folder, on Linux:

```sh
cd ~/Downloads
# must print "OK"; on macOS: shasum -a 256 -c
sha256sum -c aequalyn-*-x86_64.iso.sha256
```

On Windows, in PowerShell, compare the two numbers this prints:

```powershell
Get-FileHash aequalyn-*-x86_64.iso -Algorithm SHA256
Get-Content aequalyn-*-x86_64.iso.sha256
```

Then write it to a USB stick, as [below](#then).

## From GitHub, in parts

The ISO of each release is on the
[aequalyn-iso releases page](https://github.com/Aequalyn/aequalyn-iso/releases), under the
release's own name and named after it: **v0.1.0.0**, `aequalyn-0.1.0.0-x86_64.iso`, for
Aequalyn 0.1.0.0. An ISO you [build yourself](/docs/build-iso/) is named after the day it was
built instead, like `aequalyn-2026.12.18-x86_64.iso`.

The ISO is **about 6.3 GiB**, and GitHub Releases cap **each file at 2 GiB**, so it isn't
shipped as one download. It is **split into raw parts** of 1900 MiB or less (4 of them
at this size), plus a checksum:

```
aequalyn-0.1.0.0-x86_64.iso.001
aequalyn-0.1.0.0-x86_64.iso.002
aequalyn-0.1.0.0-x86_64.iso.003
aequalyn-0.1.0.0-x86_64.iso.004
aequalyn-0.1.0.0-x86_64.iso.sha256      (SHA-256 checksum; a GPG .sig may also be attached)
```

Download **every** `.0xx` part the release has, and the `.sha256`. The commands below join
however many parts there are; for another release, put its version where they say `0.1.0.0`.

## What the `.001`, `.002` … parts are — read this first

These are **raw byte ranges** of the original `.iso`, cut with `split`. They are **not**
separate `.zip` files, and **each part cannot be extracted on its own**. You **concatenate
them back in order** to get the original ISO byte-for-byte. Nothing is renamed or removed;
just put them all in one folder and keep their names.

> **WinRAR / WinZip / 7-Zip — what each can do.**
> **7-Zip** (free, Windows + Linux) can both split and re-combine raw `.001`
> parts (*Tools → Combine files*), **and** extract ordinary archives.
> **WinRAR** and **WinZip** *extract archives*, but they **cannot** unpack a
> raw `.001` byte-split — those need concatenation (`copy /b`, `cat`, or
> 7-Zip *Combine*). WinRAR only opens its own `.part1.rar` volumes and
> WinZip only its own `.z01` spanned-ZIP volumes. So for these `.001`
> parts: **7-Zip or the built-in commands below; not WinRAR/WinZip.**
> You don't strictly need any archiver at all — Windows `copy /b` and
> Linux/macOS `cat` are enough.

## On Windows

Download all the parts into the **same folder**, then in that folder:

### A. No extra software (PowerShell)

```powershell
$name = "aequalyn-0.1.0.0-x86_64.iso"
$out = [System.IO.File]::Create("$PWD\$name")
Get-ChildItem "$name.[0-9][0-9][0-9]" | Sort-Object Name | ForEach-Object {
  $in = [System.IO.File]::OpenRead($_.FullName); $in.CopyTo($out); $in.Dispose()
}
$out.Close()
```

The parts are joined **in order** (`.001`, `.002`, …), and the `.iso` is created next to them.

### B. No extra software (Command Prompt)

```bat
copy /b aequalyn-0.1.0.0-x86_64.iso.001 + aequalyn-0.1.0.0-x86_64.iso.002 + aequalyn-0.1.0.0-x86_64.iso.003 + aequalyn-0.1.0.0-x86_64.iso.004 aequalyn-0.1.0.0-x86_64.iso
```

`/b` = binary mode. Name every part, in order: add `+ ….005` if the release has five.

### C. 7-Zip (if installed)

*Tools → Combine files*, select `…iso.001`, output `aequalyn-…-x86_64.iso`.

### Verify

```powershell
Get-FileHash aequalyn-0.1.0.0-x86_64.iso -Algorithm SHA256
```
or in Command Prompt `CertUtil -hashfile aequalyn-0.1.0.0-x86_64.iso SHA256`, and compare
with the number in `aequalyn-0.1.0.0-x86_64.iso.sha256`. If a GPG `.sig` is attached,
`gpg --verify aequalyn-…-x86_64.iso.sig aequalyn-…-x86_64.iso`.

## Linux / macOS

```sh
cd ~/Downloads
name=aequalyn-0.1.0.0-x86_64.iso
cat "$name".[0-9][0-9][0-9] > "$name"     # the shell lists the parts in order
sha256sum -c "$name.sha256"                # must print "OK"; on macOS: shasum -a 256 -c "$name.sha256"
# optional signature check, when a .sig is attached
gpg --verify "$name.sig" "$name"
```

## Then

Once `sha256sum`/`CertUtil`/`Get-FileHash` matches, you have one ISO. Write it
to a USB stick (e.g. **Ventoy**, `dd`, `Rufus`, `gnome-disks`, **Startup Disk
Creator**, `Fedora Media Writer`) and boot it. See
[Install from the ISO](/docs/install/) and
[The live session](/docs/live-session/).

**Checksum vs signature.** The `.sha256` confirms the re-assembled ISO is
byte-identical to what was published (integrity); a GPG `.sig`/`.asc`
additionally proves it came from Aequalyn (authenticity). Verify *after*
re-assembling, not the individual parts.
