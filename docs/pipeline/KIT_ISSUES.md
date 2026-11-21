# Kit issues (jb-components @ 982956eb)

## K1 — tap targets under 44 px on mobile
- Components: Tabs, SegmentedControl (sm 32 px / md 40 px), admin/RowMenu trigger, admin/FilterSelect, ChartCard view toggle
- Found by: QA round 1, `screenshot.mjs` at 390 px
- PRD: ลองดิ US-31 AC1 asks for ≥ 44 × 44 px; the kit rule (05-rules "มือถือ") says ~40 px
- Impact: usable, below WCAG 2.5.5 (AAA) / the PRD target. Fix belongs in the kit (size token), not in the app.

## K2 — screenshot checker false positives on animated kit parts
- DonutChart center value (AnimatedNumber) reported as clipped while animating; SegmentedControl moving highlight reported as overlapping its buttons.
- Suggest: `data-allow-overlap` on the highlight and a settled state before capture.

## K3 — admin/ImagePicker: `accept` is hard-coded
- `accept="image/png,image/jpeg,image/webp"` hides .heic (iPhone) and .avif files in the OS file dialog. Suggest an `accept` prop.
- Workaround in ลองดิ: FileDrop with `accept="image/*,.heic,.heif,.avif"`.
