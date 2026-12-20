# FogShield Mobile UI/UX Audit

**Audit scope:** All FogShield mobile screens and shared mobile navigation/theme behavior.

**Audit status:** Read-only static audit. No application source code was modified.

**Validation performed:**

- Mobile TypeScript typecheck: passed.
- Mobile Jest suite: passed, 9 of 9 tests.
- No live Android/iOS emulator screenshot pass was available for this audit.

## Audit Summary

The mobile app has a consistent dark/light theme, bilingual English/Hindi content, persistent bottom tabs, native date/time controls, cached fallback data, and typed API error handling. The most important work should focus on keyboard-safe forms, safe-area handling, destructive-action confirmation, mobile-readable result screens, and stateful loading/error/empty experiences.

The two highest-priority implementation areas are:

1. The assistant composer and other keyboard-driven screens.
2. The raw JSON screens and crowded mobile details that do not provide a readable, accessible experience.

## Critical Findings

### 1. Assistant and other keyboard-driven content may be obscured

**Affected screen:** [AssistantScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/AssistantScreen.tsx:282)

- The assistant has no `KeyboardAvoidingView`.
- It does not explicitly respond to keyboard height or safe-area insets.
- The fixed intro area leaves a limited message viewport.
- The composer may remain behind the keyboard or bottom navigation area.
- Message input, send, and voice controls need consistent behavior while the keyboard is open.

**Required fix:**

- Wrap keyboard-sensitive content in `KeyboardAvoidingView`.
- Select the behavior appropriate to Android and iOS.
- Apply bottom safe-area padding to the composer.
- Keep the latest message visible after keyboard events.
- Ensure the composer remains usable in both portrait and compact-height layouts.

### 2. Destructive actions can be triggered without confirmation

**Affected screens:**

- [SettingsPrivacyScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/SettingsPrivacyScreen.tsx:36)
- [SavedJourneysScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/SavedJourneysScreen.tsx:47)

- “Clear all” removes local cache and journeys without a confirmation dialog.
- Individual journey deletion has no confirmation or undo.
- The two clear actions have potentially indistinguishable labels.

**Required fix:**

- Add a confirmation modal for clear-all actions.
- Add a confirmation or undo affordance for individual journey deletion.
- Clearly state what data will be deleted.
- Add Cancel and destructive Confirm actions.
- Do not show success status for failed operations.

### 3. Settings success and error feedback is misleading

**Affected screen:** [SettingsPrivacyScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/SettingsPrivacyScreen.tsx:13)

- Invalid backend URL errors are displayed using the success color.
- Technical emulator, localhost, and endpoint information is exposed directly to normal users.
- Persistence status is mixed with technical endpoint classification.

**Required fix:**

- Render success and error feedback with separate success/danger styles.
- Hide developer-only backend controls in normal production builds.
- Group technical diagnostics in an expandable developer section.
- Provide one clear saved state and one clear validation state.

### 4. Large-text mode is incomplete

**Affected areas:** shared theme, bottom navigation, map callouts, charts, source pills, and fixed-text controls.

- `Large Text` scales only selected text styles.
- Map callout text, chart labels, source pills, and some buttons remain fixed.
- Fixed-height controls and cards may not accommodate 200% system text scaling.
- Wide Hindi tab labels may clip or wrap unpredictably.

**Required fix:**

- Apply the shared font scale to all user-facing text.
- Remove fixed-height constraints from text containers where possible.
- Respect system text scaling.
- Test bottom navigation and buttons at normal and 200% text scale.

### 5. Deep secondary screens lose bottom-tab context

**Affected navigation:** [RootNavigator](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/_layout.tsx:13)

- Secondary screens use stack navigation and hide the bottom tabs.
- Multiple dashboard tiles push separate screens onto the stack.
- This can make the navigation hierarchy feel inconsistent.
- There is no persistent “back to dashboard” affordance beyond the native stack header.

**Required fix:**

- Provide a clear, consistent stack header/back behavior.
- Use consistent titles and action placement.
- Decide whether assistant and journey brief belong to tabs or secondary stack destinations.
- Keep the navigation model shallow and predictable.

## Screen-by-Screen Findings

### Entry and Routing

**Location:** [index.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/index.tsx)

**Findings:**

- Settings hydration is represented only by a full-screen spinner.
- Routing depends on `onboardingCompleted`.
- A routing loop or flash may occur if settings restore changes after the initial navigation decision.

**Fixes:**

- Add branded loading copy beneath the hydration indicator.
- Prevent content or navigation flashes during settings restoration.
- Add an error/recovery state if settings hydration fails and offline mode is enabled.

### Splash

**Location:** [SplashScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/SplashScreen.tsx)

**Findings:**

- Automatic redirect and Continue action can fire in the same short window.
- A 1.4-second splash is an unnecessary mandatory wait.
- Safe-area behavior is not explicitly applied.

**Fixes:**

- Remove the timed Continue race or preserve Continue only as a manual fallback.
- Shorten or eliminate the timed delay.
- Apply safe-area insets to the splash container.
- Use a clear app name and purpose rather than a redundant splash badge.

### Onboarding

**Location:** [OnboardingScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/OnboardingScreen.tsx)

**Findings:**

- The onboarding description may be too dense for first-time users.
- Offline-only mode is presented before users understand live-data value.
- Large vertical padding may clip on compact devices.
- Primary completion is the only strong action.

**Fixes:**

- Use one short page or three focused steps.
- Explain offline mode as a privacy/network choice with clear consequences.
- Apply safe-area and compact-height spacing.
- Add selected-state affordances that are visible in both themes.

### Home Dashboard

**Location:** [HomeDashboardScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/HomeDashboardScreen.tsx:87)

**Positive findings:**

- Weather data is clearly labeled as model-based rather than official.
- Quick links cover core journeys.
- Cached data is preserved.
- Hindi and English labels are available.

**Findings:**

- Initial loading shows only an indicator beside the title.
- Metrics remain blank while loading.
- No pull-to-refresh exists.
- Cached data can appear beside an error without a prominent freshness label.
- The warning-status and IMD button row may be cramped on narrow devices.
- The tile formula can produce crowded cards in large-text mode.

**Fixes:**

- Add metric skeleton placeholders.
- Add pull-to-refresh.
- Add clear Cached, Refreshing, Fresh, and Stale states.
- Stack warning text and the official-link button on narrow screens.
- Use adaptive flex layouts instead of minimum fixed tile widths.
- Increase quick-link tap targets to at least 44 pixels high.

### Bottom Navigation

**Location:** [tabs/_layout.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/(tabs)/_layout.tsx:11)

**Findings:**

- Five tabs are dense on 320–360 pixel devices.
- Unicode glyph icons can render inconsistently.
- Hindi labels may be too wide.
- Fixed tab-bar height plus scaled text may clip labels.
- No explicit accessibility labels are declared.

**Fixes:**

- Replace glyph text with consistent vector icons.
- Define explicit accessibility labels and hints.
- Make tab-bar height grow with text rather than only adding a fixed 14-point increment.
- Test Hindi labels at normal and large text sizes.
- Keep `tabBarHideOnKeyboard` and safe-area padding.
- Reconsider whether five tabs are necessary for the primary navigation hierarchy.

### Highway Map

**Location:** [HighwayMapScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/HighwayMapScreen.tsx:55)

**Findings:**

- A fixed 260-pixel map may compete with scrolling in a vertical `ScrollView`.
- The initial region is fixed and may not fit all returned coordinates.
- Markers are approximate corridor metadata, not accident or live navigation locations.
- No marker clustering or selected-marker interaction exists.
- An empty-coordinate dataset provides no explicit no-map state.
- Fixed text sizes do not respond consistently to large-text settings.

**Fixes:**

- Fit the map region to returned valid coordinates.
- Use native map/list separation or improve scroll gesture handling.
- Add a prominent legend: approximate corridor reference only.
- Add a compact empty state if no valid coordinates exist.
- Add marker-selection behavior that is usable without tap precision.
- Apply font scaling to callouts and labels.

### Plan Journey

**Location:** [PlanJourneyScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/PlanJourneyScreen.tsx:76)

**Positive findings:**

- Validation covers supported cities, same origin/destination, date, and time.
- Native date/time pickers are used on Android and iOS.
- Offline mode is communicated before submission.

**Findings:**

- City suggestions appear only after partial text and may disappear during input transitions.
- Web date/time fields are free text rather than native controls.
- iOS date/time modal behavior needs runtime verification.
- Offline errors detect the word “offline” in text rather than using cache state consistently.
- The saved-brief action is only shown when the error string matches an offline phrase.
- The primary generate button is not persistent when users scroll.

**Fixes:**

- Replace text suggestions with a supported-city picker or improve suggestion accessibility.
- Use native date/time controls consistently across mobile platforms.
- Standardize web date/time inputs.
- Open cached briefs based on cache availability rather than error-string matching.
- Disallow live generation in offline-only mode with a clear explanation.
- Keep the primary action accessible near the form footer.

### Journey Brief

**Location:** [JourneyBriefScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/JourneyBriefScreen.tsx:115)

**Findings:**

- Technical cache timestamps are difficult to interpret.
- Save, Speak, Share, and View Saved Journeys are visually inconsistent.
- Save/share feedback is mixed with cache metadata and screen warnings.
- The no-brief state pushes back to the form.
- The share flow can expose route and travel information without a clear confirmation.

**Fixes:**

- Present freshness as “Updated 12 minutes ago.”
- Separate primary and secondary actions visually.
- Add share confirmation and privacy copy.
- Keep a direct official-IMD verification action in the brief.
- Use reusable success/error banners.

### Saved Journeys

**Location:** [SavedJourneysScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/SavedJourneysScreen.tsx:57)

**Findings:**

- Open, Share, and Delete are crowded into one action row.
- Opened details appear below the list rather than in a clear detail view.
- No sorting or duplicate controls exist.
- Shared output does not consistently include the same safety disclaimer as Journey Brief.
- Delete/clear-all flows lack confirmation.

**Fixes:**

- Use a detail sheet or dedicated detail state.
- Add sort controls for travel date and saved date.
- Confirm delete and clear-all operations.
- Keep action labels iconically consistent and accessible.
- Apply one standard share/disclaimer template.

### Official Alerts

**Location:** [OfficialAlertsScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/OfficialAlertsScreen.tsx:68)

**Findings:**

- “Unavailable” can be mistaken for “no warnings.”
- Cached alerts do not have a consistently prominent cache timestamp.
- `n/a` timestamps are technical placeholders.
- The state model has loading, available, unavailable, and error states but they are not visually distinct enough.
- Refresh can be hidden behind retry or cache behavior.

**Fixes:**

- Implement explicit Live, Cached, Unavailable, and No Active Alerts states.
- Add cache age and source details.
- Replace `n/a` with user-readable fallback copy.
- Add pull-to-refresh or a clear refresh action.
- Keep the official IMD portal link prominent.

### Accident Analytics

**Location:** [AccidentAnalyticsScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/AccidentAnalyticsScreen.tsx:91)

**Positive findings:**

- Missing values are not estimated.
- Verification notice and source link are present.
- Year and metric filtering is available.

**Findings:**

- Chart has no y-axis scale or explicit unit legend.
- Year chips require horizontal discovery.
- Fixed 118-pixel chart height and 54-pixel bars can be cramped.
- 9–10 pixel labels are too small for comfortable reading.
- The chart is not described for screen readers.

**Fixes:**

- Add y-axis or scaling labels and a plain-text table alternative.
- Increase chart label and touch-target sizes.
- Make selected-year behavior unambiguous in the summary card.
- Add accessibility labels and chart descriptions.
- Keep missing values visibly distinct.

### FogShield Replay

**Location:** [FogShieldReplayScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/FogShieldReplayScreen.tsx:43)

**Findings:**

- Verification status has no simple in-context explanation.
- Cards are repetitive and long.
- There are no corridor, region, or year filters.
- Timeline stages are always expanded.

**Fixes:**

- Use expandable cards.
- Add corridor/region filters.
- Explain verification statuses in plain language.
- Add an explicit historical/demo designation where applicable.

### Forecast Reliability

**Location:** [ForecastReliabilityScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/ForecastReliabilityScreen.tsx:32)

**Critical finding:**

- API payload is dumped directly with `JSON.stringify`.
- Raw implementation keys are shown to users.
- The screen is not usable as a forecast-reliability interface.

**Fixes:**

- Render typed metrics with labels, units, sample size, timestamp, and confidence.
- Use cards or sections rather than raw JSON.
- Show unavailable/withheld states explicitly.
- Add interpretation copy for each metric.

### Competitor Comparison

**Location:** [CompetitorComparisonScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/CompetitorComparisonScreen.tsx:32)

**Critical finding:**

- API payload is displayed as raw JSON.
- The screen does not communicate comparison meaning or differences.

**Fixes:**

- Create a mobile comparison card or vertically stacked comparison layout.
- Separate coverage, official status, limitations, and sources.
- Include a last-updated timestamp.
- Avoid wide, unreadable horizontal tables.

### Assistant

**Location:** [AssistantScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/AssistantScreen.tsx:282)

**Findings:**

- Composer can be obscured by the keyboard.
- The 300-character limit has no character-count or limit-state behavior.
- Native platforms only provide keyboard-microphone instructions, not app voice recognition.
- Listen, source, retry, and follow-up controls need stronger visual hierarchy.
- Follow-up prompts appear only for the latest answer.
- No new-conversation action exists.

**Fixes:**

- Implement keyboard-safe composer layout.
- Add character count near the limit.
- Present voice support accurately for each platform.
- Add source and timestamp metadata for answers.
- Add clear “New conversation” and “Retry” actions.
- Keep follow-ups visually distinct from assistant answers.

### Emergency Information

**Location:** [EmergencyInfoScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/EmergencyInfoScreen.tsx:12)

**Findings:**

- Calling is initiated immediately with no confirmation.
- National Emergency and UP Police 112 appear as duplicates.
- No safety guidance or location context is included.
- Calling a helpline should be distinguishable from ordinary contact actions.

**Fixes:**

- Add a confirmation dialog before initiating a call.
- Explain that 112 covers emergency police/fire/ambulance services.
- De-duplicate repeated 112 entries or label them by region.
- Add basic fog-safety instructions and stop/park guidance.
- Open location support through explicit consent.

### About FogShield

**Location:** [AboutFogShieldScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/AboutFogShieldScreen.tsx:56)

**Findings:**

- Source loading has no retry action.
- External URLs are shortened and may not clearly indicate external navigation.
- There is no freshness or source-category summary.
- The source screen relies on fetched network data.

**Fixes:**

- Add retry and cache/fresh states.
- Categorize sources as weather, official alerts, accident records, or historical references.
- Add external-link affordances and clear labels.
- Add a last-updated timestamp.

### Settings and Privacy

**Location:** [SettingsPrivacyScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/SettingsPrivacyScreen.tsx)

**Findings:**

- Offline-only, large-text, speech consent, language, theme, backend URL, and clearing are combined in one flat screen.
- Rows do not explain consequences.
- Backend URL editing is exposed to all users.
- Success/error feedback has weak visual distinction.
- Clearing cache and journeys is exposed beside other settings.

**Fixes:**

- Group settings into Privacy, Appearance, and Developer sections.
- Explain consequences for offline and large-text options.
- Move backend URL controls into an expandable developer section.
- Add confirmation to clearing actions.
- Use distinct success, warning, and danger feedback.

## Cross-Screen Loading, Error, and Empty-State Requirements

### Required loading states

- Replace spinner-only states with contextual text when an operation is slow.
- Use skeleton placeholders for metrics and cards.
- Prevent repeated submissions while loading.
- Preserve partially loaded content where possible.
- Add refresh behavior for network-backed screens.
- Show cache age and stale status.

### Required error states

- Separate network, timeout, HTTP, offline-only, cancellation, and settings-hydration errors.
- Avoid technical endpoint strings in normal user-facing copy.
- Provide Retry for recoverable errors.
- Preserve cached content while showing a clear warning.
- Avoid silent fallback or success-shaped failure.
- Use danger/warning colors consistently.

### Required empty states

- Never present a blank screen for no results.
- Explain why there are no items.
- Provide a next action where relevant.
- Differentiate no alerts from unavailable official feeds.
- Differentiate no cached journey from no generated brief.

## Prioritized Implementation Checklist

### P0: Critical usability and safety

- [ ] Audit all keyboard-sensitive screens.
- [ ] Add `KeyboardAvoidingView` to [AssistantScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/AssistantScreen.tsx:282).
- [ ] Apply keyboard-safe bottom padding to the assistant composer.
- [ ] Ensure latest assistant messages remain visible after sending.
- [ ] Apply safe-area insets to top-level and secondary layouts.
- [ ] Add safe-area padding to the bottom composer and tab bar.
- [ ] Confirm every call-to-action has a minimum usable tap target.
- [ ] Add confirmation before clearing all cache and journeys.
- [ ] Add confirmation or undo before deleting an individual journey.
- [ ] Clearly distinguish official alerts, unavailable feeds, cached alerts, and no alerts.
- [ ] Replace direct emergency calling without confirmation.
- [ ] Replace raw `JSON.stringify` output in [ForecastReliabilityScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/ForecastReliabilityScreen.tsx:32).
- [ ] Replace raw `JSON.stringify` output in [CompetitorComparisonScreen.tsx](/C:/Users/LENOVO/Pictures/Screenshots/FogShield-AI-FINAL/mobile/app/screens/CompetitorComparisonScreen.tsx:32).
- [ ] Verify that no safety-oriented UI implies FogShield replaces official IMD or NHAI guidance.

### P1: Navigation and layout

- [ ] Standardize root, tab, and stack headers.
- [ ] Verify deep-screen back behavior.
- [ ] Add explicit titles to secondary screens.
- [ ] Replace bottom-tab Unicode glyphs with consistent vector icons.
- [ ] Add explicit bottom-tab accessibility labels and hints.
- [ ] Test five tabs on 320 px and 360 px device widths.
- [ ] Test all Hindi labels at normal and large text sizes.
- [ ] Ensure tab-bar height grows with text and safe-area insets.
- [ ] Prevent tab-bar overlap with assistant and other bottom controls.
- [ ] Add consistent Home or Back affordances for deep screens.
- [ ] Remove redundant Splash/Continue behavior.
- [ ] Prevent onboarding layout clipping on short screens.

### P1: Responsive layouts

- [ ] Replace fixed-width dashboard tiles with adaptive flex/grid layouts.
- [ ] Test every screen at 320 px width.
- [ ] Test every screen at 360 px width.
- [ ] Test landscape behavior even if portrait is the primary orientation.
- [ ] Test compact-height layouts.
- [ ] Test tablet layouts.
- [ ] Apply large text scaling consistently to every text style.
- [ ] Replace fixed-height cards and controls with content-driven minimum heights.
- [ ] Add wrapping for long Hindi and English labels.
- [ ] Recheck map callouts and chart labels at 200% text scale.
- [ ] Ensure assistant bubbles, source links, and follow-ups wrap safely.
- [ ] Ensure saved-journey action rows wrap instead of overflow.

### P1: Accessibility

- [ ] Add explicit accessibility roles to all interactive controls.
- [ ] Add labels to switches, icon buttons, and external-link buttons.
- [ ] Add hints to emergency, share, delete, and voice actions.
- [ ] Add accessibility state to selected chips and year/metric controls.
- [ ] Increase all tap targets to at least 44 by 44 pixels where applicable.
- [ ] Replace 9–10 pixel chart/source text with 11–12 pixel minimum text.
- [ ] Add chart descriptions for screen readers.
- [ ] Add live-region announcements for loading, success, error, and offline states.
- [ ] Verify color is not the only indicator of status.
- [ ] Add accessible text alternatives for map markers.
- [ ] Ensure clear focus order in forms and modal dialogs.
- [ ] Test TalkBack and VoiceOver navigation paths.

### P1: Consistent loading/error/empty states

- [ ] Create reusable loading, retry, cached, stale, warning, success, and empty components.
- [ ] Add skeleton placeholders to the Home Dashboard metrics.
- [ ] Add pull-to-refresh to network-backed primary screens.
- [ ] Separate loading, network, timeout, HTTP, offline-only, and hydration failures.
- [ ] Remove technical endpoint and HTTP text from normal user-facing copy.
- [ ] Preserve cached content and prominently show cache age.
- [ ] Add retry actions to every recoverable error.
- [ ] Add empty states to replay, alerts, journeys, sources, and reliability screens.
- [ ] Ensure no alert screen displays a blank state for unavailable official feeds.
- [ ] Replace `n/a`, `N/A`, and raw status constants with readable labels.
- [ ] Avoid success-style rendering for error messages.
- [ ] Never present success until persistence or network operations complete successfully.

### P1: Assistant usability

- [ ] Add keyboard-safe layout.
- [ ] Scroll to the latest turn after responses.
- [ ] Keep the composer visible while keyboard is open.
- [ ] Add character-count feedback near 300 characters.
- [ ] Add accurate voice-support copy for Android, iOS, and web.
- [ ] Add a visible New Conversation action.
- [ ] Separate the retry action from cached-answer success.
- [ ] Label generated versus rule-based answers consistently.
- [ ] Show source links with external-link affordances.
- [ ] Add answer timestamps and confidence metadata where available.
- [ ] Test Hinglish input and mixed-language rendering.
- [ ] Ensure source and follow-up controls wrap at small widths.

### P1: Journey and privacy flows

- [ ] Improve city selection with an accessible picker.
- [ ] Verify iOS date/time spinner behavior.
- [ ] Standardize date/time handling on web.
- [ ] Add explicit offline-mode guidance before journey submission.
- [ ] Open saved briefs based on cache state, not error text matching.
- [ ] Add cache freshness to Journey Brief.
- [ ] Confirm sharing of route and travel details.
- [ ] Add sorting and a clear detail view to Saved Journeys.
- [ ] Use one share/disclaimer template across brief and saved journeys.
- [ ] Confirm clear and delete operations.

### P1: Map and chart behavior

- [ ] Fit map region to valid returned coordinates.
- [ ] Add an explicit no-valid-marker state.
- [ ] Label map markers as approximate corridor references.
- [ ] Improve map gesture behavior inside scrolling.
- [ ] Verify map callout text in both themes and languages.
- [ ] Add y-axis/unit labels to accident charts.
- [ ] Add a chart table alternative.
- [ ] Increase chart label size and touch targets.
- [ ] Add missing-value patterns or text beyond color.
- [ ] Test chart behavior with only one, several, or no data rows.

### P1: Alerts and emergency behavior

- [ ] Implement four visually distinct official-alert states.
- [ ] Add cache timestamp and source timestamp to alerts.
- [ ] Add clear refresh behavior.
- [ ] Keep the IMD portal link prominent.
- [ ] Add confirmation before telephone calls.
- [ ] De-duplicate or clarify 112 services.
- [ ] Add brief fog-safety instructions to Emergency Info.
- [ ] Verify all telephone links on real Android and iOS devices.

### P2: Data presentation

- [ ] Replace raw JSON in Forecast Reliability.
- [ ] Replace raw JSON in Competitor Comparison.
- [ ] Add structured cards for replay case details.
- [ ] Add filter controls for replay cases.
- [ ] Clarify verification status language.
- [ ] Categorize and label data sources.
- [ ] Add last-updated timestamps to sources and comparisons.
- [ ] Add empty and unavailable states to About FogShield.

### P2: Typography and colors

- [ ] Review all text for 4.5:1 contrast where applicable.
- [ ] Avoid warning text on the wrong background.
- [ ] Ensure cyan, amber, red, and green states have text labels.
- [ ] Reduce all-caps or tiny metadata usage.
- [ ] Use consistent title/body/metadata hierarchy.
- [ ] Set line-height explicitly for multiline Hindi text.
- [ ] Test dark and light themes on all screens.
- [ ] Review selected and disabled button contrast.

### P2: Information architecture

- [ ] Decide whether Assistant belongs in bottom navigation or is dashboard-only.
- [ ] Decide whether Saved Journeys is primary or part of the Journey Brief flow.
- [ ] Decide whether Forecast Reliability and Competitor Comparison belong in primary or diagnostic navigation.
- [ ] Ensure quick-link labels match destination titles.
- [ ] Add a clear route from the dashboard to emergency information.
- [ ] Keep official and third-party sources distinct.

## Recommended Test Matrix

### Devices and dimensions

- [ ] Android small: 320 x 568 equivalent.
- [ ] Android common: 360 x 800 equivalent.
- [ ] Android large: 412 x 915 equivalent.
- [ ] iOS compact-height device.
- [ ] iOS common-height device.
- [ ] iOS large device.
- [ ] Tablet/large-width layout.
- [ ] Web layout if Expo web remains supported.

### Text and locale

- [ ] English at 100% text scale.
- [ ] Hindi at 100% text scale.
- [ ] English at 200% text scale.
- [ ] Hindi at 200% text scale.
- [ ] Long route and source names.
- [ ] Empty, cached, stale, and unavailable content.

### Network states

- [ ] Settings hydration pending.
- [ ] Offline-only mode enabled.
- [ ] Settings restoration failure.
- [ ] Network timeout.
- [ ] HTTP 500/503.
- [ ] Invalid backend URL.
- [ ] First successful live request.
- [ ] Cached fallback.
- [ ] Stale cached fallback.
- [ ] Request cancelled by navigation or setting change.

### Interaction states

- [ ] Keyboard open/closed.
- [ ] Voice input supported.
- [ ] Voice input unsupported.
- [ ] Native date/time picker open/closed.
- [ ] iOS modal backdrop and Done action.
- [ ] Android date/time picker.
- [ ] External link success and failure.
- [ ] Telephone link success and failure.
- [ ] Share success and cancellation.
- [ ] Delete confirmation and cancel.
- [ ] Clear-all confirmation and cancel.

## Implementation Order

1. Keyboard, safe-area, and bottom-navigation foundations.
2. Shared loading, error, empty, and confirmation components.
3. Settings and journey privacy flows.
4. Assistant usability.
5. Journey form, brief, and saved journeys.
6. Dashboard and official alert states.
7. Map and accident chart accessibility.
8. Structured Forecast Reliability and Competitor Comparison screens.
9. Replay, Emergency Info, About, and secondary navigation polish.
10. Full responsive, bilingual, and text-scale regression pass.

## Explicitly Out of Scope for This Audit

- No application source code was modified.
- No UI fix implementation was started.
- No automated testing agent work was interrupted.
- No branch or commit was created for application changes.
- The implementation work should wait until the testing agent has finished.
