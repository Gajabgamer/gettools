---
title: "How a Six-Digit PIN Connects Two Clipboards"
slug: "how-six-digit-pin-and-encrypted-clipboard-sharing-works"
date: "2026-12-24"
updated: "2026-12-24"
description: "Inside the design of Toolso.me Online Clipboard: temporary Cloudflare Durable Objects storage, short expiration timers, burn after reading, and optional AES GCM encryption."
category: "Engineering"
cover: "/images/journal/transfer.jpg"
coverAlt: "A six-digit code connecting two phones"
status: "published"
readMinutes: 6
relatedTools: ["/online-clipboard", "/string/password-generator", "/image-generic/qr-code"]
sourceUrl: ""
---

Moving a quick link, code snippet, or screenshot from your phone to a lab PC, virtual machine, or client laptop should not require signing into email, opening a personal chat account, or pairing Bluetooth. That everyday annoyance is why we built the [Toolso.me Online Clipboard](/online-clipboard).

While every other tool on Toolso.me runs 100 percent locally in your browser with zero server contact, cross device sharing physically needs a brief meeting point between two separate machines. Designing that temporary relay carefully meant prioritizing small lifetimes, minimal metadata, and optional client side encryption.

## Why a Six Digit PIN Works Better Than Long URLs

Typing a 40 character random link on a fresh computer keyboard or inside a remote desktop session is error prone and slow. A six digit code grouped cleanly into two triples is easy to read across a room, fast to type once, and pairs naturally with a scannable QR code when your phone camera is handy.

Every clip also carries a strict automatic expiration timer (15 minutes, 1 hour, or 24 hours). Rather than accumulating permanent user data, items clean themselves up automatically once the clock runs out.

## How Temporary Storage Runs at the Edge

When you click Send, your payload routes to a Cloudflare Worker backed by SQLite Durable Objects. That setup keeps retrieval fast worldwide while isolating each short lived record cleanly.

Two additional safety controls give you tighter control over sensitive text or screenshots:

- **Delete after reading (burn mode).** As soon as the receiving device successfully fetches the clip, the server removes it immediately so nobody else can reuse the code.
- **Delete Now button.** If you finish copying early or paste the wrong snippet by mistake, one click purges the record instantly without waiting for the timer.

## Adding Client Side AES GCM Encryption

Standard six digit codes are convenient for public links and classroom notes, yet short codes should never guard passwords or private API tokens on their own. Enabling **Encrypt (QR / Link only)** changes the security model completely:

1. Your browser generates a fresh random 256 bit AES GCM key locally using the Web Crypto API.
2. Text and attached files are encrypted inside your browser *before* anything travels over HTTPS.
3. The server receives only unreadable ciphertext and returns a six digit slot code.
4. The decryption key is placed strictly inside the `#fragment` portion of your share link and encoded into the QR code.

Browsers never transmit the `#fragment` section of a URL to web servers during an HTTP request. As a result, the relay server never sees your plaintext content or the decryption key, and the six digit PIN alone cannot unlock an encrypted clip.

## Honest Security Habits

Even with strong cryptography and automatic expiration, temporary clipboards are designed for convenience rather than permanent archival. Use burn after reading for one time transfers, share the full QR code or link whenever encryption is enabled, and keep long term secrets inside a dedicated password manager.
