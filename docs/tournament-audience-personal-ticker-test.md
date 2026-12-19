# TEST: private Zuschauer-Turnierbegleitung

- Public Spielzeit links/IDs and supported external MeinTurnierplan/TURNIERlive links can be pasted or scanned. External pages use the existing read-only tournament analysis API; external sources are polled every 15 seconds while visible. No manager or account required.
- Team picker excludes unresolved group/knockout placeholders. An optional private team and unmatched private fixtures can be added manually. Such fixtures are not automatically linked to official ones.
- Players are entered individually or as newline-separated names and scoped to their team. No player names or private goals are published; the spectator ledger is stored in this browser under the tournament ID.
- Each actual fixture has a separate personal home/away tally with optional named scorers. Undo removes the latest personal goal. If an official score already exists, spectators may adopt it as their initial tally without inventing scorers. Official and private scores are displayed separately and compared, never written back or silently merged.
- Existing trainer/admin flows and production branch are untouched. External push is not offered; official import coverage depends on the provider. No OCR or cross-device syncing included.
- Verification: TypeScript, Vite build, audience renderer and QR tests, and external link/local score model tests.
