---
version: alpha
name: Satsang Foundation (CVP Washim Edition)
description: A serene, editorial light system with warm earth-toned accents and a contemplative, humanist voice.
colors:
  primary: "#a86538"
  brand-crimson: "#830e10"
  primary-ink: "#8c512a"
  secondary: "#cccccc"
  tertiary: "#040404"
  neutral: "#f7efe4"
  surface: "#ffffff"
  on-surface: "#3b2b23"
  on-surface-muted: "#6b5346"
  muted: "#e8dfd0"
  backdrop: "#00000080"
  error: "#a86538"
typography:
  headline-display:
    fontFamily: "Playfair Display, Noto Serif Devanagari"
    fontSize: 60px
    fontWeight: 600
    lineHeight: 75px
    letterSpacing: 0px
  headline-lg:
    fontFamily: "Playfair Display, Noto Serif Devanagari"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Playfair Display, Noto Serif Devanagari"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Playfair Display, Noto Serif Devanagari"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0px
  body-md:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 22px
    letterSpacing: 0px
  label-md:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 13px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0px
  button:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  overline:
    fontFamily: "Source Sans 3, Noto Sans Devanagari"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.02em
rounded:
  none: 0px
  sm: 4px
  md: 8px
  lg: 16px
  xl: 24px
  full: 9999px
spacing:
  xs: 8px
  sm: 16px
  md: 32px
  lg: 48px
  xl: 144px
---

# CVP Washim — Satsang Foundation Design System (site3.0)

Serene, devotional, editorial light system using exact Satsang Foundation tokens with bilingual Devanagari pairing (`Noto Serif Devanagari` for `Playfair Display`, `Noto Sans Devanagari` for `Source Sans 3`).

- **Contrast note:** `#a86538` on `#ffffff` measures `4.58:1` (passes WCAG AA). On `#f7efe4` parchment, `#a86538` measures `4.02:1`, so small `12px` chip and overline text on parchment uses `--color-primary-ink: #8c512a` to keep normal text readable while preserving the exact camel-brown hue.
- **No flashy gradients or sharp corners:** Flat tonal layering (`#ffffff` surface, `#f7efe4` parchment, `#e8dfd0` 1px borders), soft rounded containers (`16px`), inputs (`8px`), and full-pill buttons (`9999px`, `44px` height).
- **Motion:** Progressive reveal (`.motion-ready` on `<html>` only after `IntersectionObserver` is active; visible by default), `cubic-bezier(0.16, 1, 0.3, 1)` entrances, `prefers-reduced-motion` renders final state immediately.

## Official Brand Identity Assets

Derived pixel-accurately from the official crimson (`#830e10`) crest with clean anti-aliased alpha extraction (no AI redrawing of sacred symbols or Devanagari text).

- **Navbar emblem:** `./assets/images/brand/logo-mark.png` (`256×256`, white rounded badge, ~37 KB — replaces legacy 5.07 MB GitHub image)
- **Transparent emblem variants:** `./assets/images/brand/logo-emblem-transparent.png` (crimson) & `./assets/images/brand/logo-emblem-light.png` (white for dark surfaces)
- **Full lockup (crest + wordmark):** `./assets/images/brand/logo-full-transparent.png` (footer) & `./assets/images/brand/logo-full-white.png`
- **Social share preview (`og:image`):** `./assets/images/brand/og-image.png` (`1200×630` parchment editorial card)
- **Favicons & PWA icons** (in `site/`, `docs/`, and synced to `site/app/`): `favicon.ico` (`16/32/48` rounded squircle), `favicon-16x16.png`, `favicon-32x32.png`, `apple-touch-icon.png` (`180×180`), `icon-192.png`, `icon-512.png`. `Index.html` embeds the `32×32` PNG inline as a data URI for instant Apps Script loading.
