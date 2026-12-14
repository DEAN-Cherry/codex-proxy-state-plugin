#!/usr/bin/env bash
# Run against scripts/qa-host.mjs serving the built frontend, never the preview.
set -euo pipefail
session=$(agent-browser session id --scope worktree --prefix state-theme)
browser() { agent-browser --session "$session" "$@"; }
trap 'browser close' EXIT
browser open "http://127.0.0.1:${QA_PORT:-4178}/"
browser wait '#status-filter'
browser eval '(() => {
  if (!document.querySelector("link[href=\"./app.css\"]") || !document.querySelector("script[src=\"./app.js\"]"))
    throw new Error("Expected production assets")
  const root = document.documentElement
  const card = document.querySelector("article")
  const select = document.querySelector("#status-filter")
  const input = document.querySelector("#account-filter").parentElement
  // Measure the target color, not a frame of the input transition.
  input.style.transition = "none"
  const bg = el => getComputedStyle(el).backgroundColor
  const results = []
  for (const prefix of ["z", "cp", ""]) {
    let previous
    for (const mode of ["light", "dark"]) {
      window.qaSetTheme(mode, prefix)
      const colors = [card, select, input].map(bg)
      const radius = parseFloat(getComputedStyle(card).borderRadius)
      if (!(radius > 0) || colors.some((value, i) => value === "transparent" || value === "rgba(0, 0, 0, 0)" || value === previous?.[i]))
        throw new Error(`${prefix} ${mode}: radius=${radius} colors=${colors}`)
      previous = colors
      results.push({ prefix: prefix || "fallback", mode, colors, radius })
      // Distinguish a working bridge from defaults coincidentally matching the palette.
      if (prefix) {
        root.style.setProperty(`--${prefix}-card-bg`, "#123456")
        root.style.setProperty(`--${prefix}-input-bg`, "#234567")
        if (bg(card) !== "rgb(18, 52, 86)" || bg(select) !== "rgb(35, 69, 103)" || bg(input) !== bg(select))
          throw new Error(`Host override not applied: ${prefix} ${mode}`)
      }
    }
  }
  return results
})()'
