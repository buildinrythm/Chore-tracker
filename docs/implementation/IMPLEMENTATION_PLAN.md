# ChoreTracker UI implementation plan

This document tracks the upcoming work to bring the app's Home, Chores, and
Household screens in line with the product requirements in
[`BUILD_PLAN.md`](../../../Downloads/BUILD_PLAN.md) and the supplied Chores screen
reference. It is an implementation checklist, not a change to the app itself.

## Design references

- `BUILD_PLAN.md` describes the intended Home, Quick Add, Chore Details, and
  Household behavior and layout.
- The supplied **04 Chores** screenshot is the visual reference for `/chores`.
- The supplied **05 Chore details** screenshot is the visual reference for
  `/chores/:id`.
- The supplied **06 Household** screenshot is the visual reference for
  `/household`.
- The current app is the comparison baseline. Keep the existing green/cream
  palette, Plus Jakarta Sans font, and three-tab navigation.
- Use the screenshots to guide layout, visual hierarchy, spacing, and control
  appearance; use `BUILD_PLAN.md` for behaviors and edge cases that are not
  visible in a static image.

## Current gaps noted

- **Home:** the screenshot shows “Waiting on others” and room freshness rendered
  as unstructured text. The JSX uses classes for chore groups, rows, avatars,
  actions, and room bars, but matching rules were not found in
  `src/styles/Dashboard.css`. “Needs doing” and “Waiting on others” also need
  their intended card/row treatment.
- **Home behavior:** the current Needs doing filter excludes an unassigned
  chore created by the signed-in user, even though the Mum test expects that
  chore to appear in both Needs doing and Waiting on others. Empty quick-add
  input does not open the sheet, and completion has no optimistic update or
  Undo action.
- **Chores:** `src/components/TasksPage.jsx` still presents All Tasks, Overdue,
  and Completed filters and form-based task rows. This differs from the
  reference's Everyone / Mine / Up for grabs switch, grouped sections, compact
  chore rows, avatars, and claim/complete controls.
- **Chore Details:** `src/components/ChoreDetails.jsx` is a minimal stand-in;
  edit, turn order, and completion history are not implemented.
- **Household:** `src/components/HouseholdPage.jsx` currently combines the
  legacy Users and Analytics screens. It does not use the specified This week,
  People, Rooms, and Settings organization.

## Design requirements to preserve

- Use the established tokens and typography in `src/index.css` and
  `src/main.jsx`.
- Red means late only; due today/soon is amber, and fresh/done is green or
  neutral.
- Use `displayName()` and `initials()` from `src/lib/chores.js`; do not render
  raw usernames or email addresses. Show a chosen emoji only when the member
  has explicitly chosen one instead of the default.
- Keep touch targets at least 44px. Keep the mobile bottom navigation fixed
  and visible.
- Use “chore” in user-facing copy. Hide empty optional sections.
- Do not add a UI library or start the later Notifications phase as part of this
  work.

## Reviewable implementation phases

Work on one phase at a time. At the end of each phase:

1. Run that phase's acceptance checks plus `npm run build` and `npm run lint`.
2. Summarize the files changed, behavior completed, and validation results.
3. Stop and wait for Joshua to review the app (including on the phone where
   applicable). Do not begin the next phase until Joshua approves or requests
   changes.

Keep each phase scoped to its deliverables. If a necessary change crosses into
a later phase, explain the dependency and ask before expanding the current
phase.

### 1. Repair Home layout and the create/claim flow

**Why:** Home is the app’s most frequent screen, but broken row styling makes
chore status and actions hard to scan. The creator must be able to see and
follow up on an unassigned chore, while other members need a clear way to claim
it.

**Status:** Implemented and approved to proceed. Build and lint pass. The
two-account Supabase flow still needs manual verification.

**Primary files:** `src/components/Dashboard.jsx`,
`src/styles/Dashboard.css`, and, if required, `src/hooks/useChoreData.js`.

- Add the missing visual rules for Needs doing and Waiting on others:
  contained white surfaces, consistent row padding, aligned text/avatar/status,
  separators, action layout, and wrapping behavior on narrow screens.
- Add the missing Around the house room-row layout so room name, freshness
  bar, and label appear as aligned, distinct elements rather than adjacent text.
- Ensure unassigned open chores appear in Needs doing, including chores created
  by the current user. Keep claimed chores out of Needs doing.
- Preserve the same unassigned chore in its creator's Waiting on others list.
  Ensure claimed and recently completed states display the right assignee and
  status.
- Make tapping the empty quick-add input open the existing sheet, while
  submitting a non-empty input continues to create immediately.
- Add optimistic completion with Undo and handle server errors without leaving
  stale optimistic state.
- Check the 390px layout for long names, narrow widths, and bottom navigation
  overlap.

**Acceptance checks**

- Waiting on others and Needs doing render as distinct, readable rows in the
  Android app, not bare text.
- A creator's unassigned chore appears in both intended sections; another
  household member can claim it, and its creator sees Claimed.
- Completing the chore updates the view immediately; Undo restores it, and a
  failed server update produces a visible error and consistent data.
- Room names, freshness bars, and status labels do not collide or overflow.
- Joshua reviews this phase on the phone before Phase 2 starts.

### 2. Rebuild the Chores page to match the supplied reference

**Why:** The existing task filters and forms are structured around
administration, not quickly seeing what is late, due this week, or available
to claim. The reference makes urgency, assignment, and the next action clear
at a glance.

**Status:** Implemented and approved to proceed. Build and lint pass.

**Primary files:** `src/components/TasksPage.jsx`,
`src/styles/TasksPage.css`, `src/components/Header.jsx`, and
`src/components/QuickAddSheet.jsx` as needed.

- Match **04 Chores**: cream page background, large “Chores” title, circular
  green plus action, and a rounded segmented Everyone / Mine / Up for grabs
  switch. The selected segment is a raised white pill; show counts for Mine
  and Up for grabs.
- Replace All Tasks / Overdue / Completed with that segmented filter.
- Group items under **Late**, **This week**, **Later**, and **Done recently**.
  Show a group count beside its heading, hide empty groups, and show up to 10
  recently completed chores.
- Use white rounded cards with fine warm-grey borders and dividers for
  multi-chore groups. Each row has a colored initials avatar (or dashed circle
  when unassigned), bold chore name, due label, and muted secondary line for
  room, repeat/turns, and creator as applicable.
- Use red for overdue labels, amber for due today/soon, neutral for upcoming,
  and green for recently completed. Completed names are struck through.
- Assigned chores have a large outlined circular check control; completed
  chores have a filled green check. Unassigned chores have a soft-green
  “I'll do it” button.
- Keep row height, tap targets, separators, and spacing generous and consistent
  with the supplied phone screenshot. Do not copy its sample names or counts
  into application data.
- Make chore rows open `/chores/:id`, without making their nested action buttons
  trigger navigation.
- Confirm filters and grouping work for recurring chores, one-off chores,
  overdue items, and recently completed items.

**Acceptance checks**

- At 390px, the segmented control and rows match the supplied reference's
  hierarchy without horizontal scrolling or clipped content.
- Counts match each filter, and each chore appears in the correct group.
- Claim, completion, and row navigation work independently.
- Joshua reviews this phase on the phone before Phase 3 starts.

### 3. Complete Chore Details

**Status:** Implemented; awaiting review. Build and lint pass; installed and
launched in the Android emulator for visual inspection.

**Why:** A chore needs a clear place to understand its schedule, whose turn it
is, and who completed it, without falling back to separate room-cleaning
actions or unclear assignment state.

**Primary files:** `src/components/ChoreDetails.jsx`,
`src/styles/ChoreDetails.css`, and the Quick Add sheet.

- Match **05 Chore details**: compact back-to-Chores header, circular overflow
  menu, room tag, prominent chore title, and colored due/turn status.
- Show repeat information in a full-width rounded card with a repeat icon and
  cadence label.
- Show a Takes turns heading and toggle, then a bordered member list with
  initials avatars, current/next turn labels, and the explanatory note from
  `BUILD_PLAN.md`.
- Show a History heading and a compact bordered list of up to five latest
  completions with initials, display names, and dates.
- Anchor the primary Mark as done action prominently near the bottom, with
  secondary Swap with someone and Skip this week controls only when each
  behavior is implemented and supported. Do not show non-functional controls.
- The overflow menu provides Edit (opens the shared sheet) and Delete
  (confirmation required).

**Acceptance checks**

- Editing opens the shared sheet with current values and persists updates.
- Turn controls reflect the stored rotation and remain consistent after
  completing a chore.
- History shows the correct chore's latest logs, if any.
- Joshua reviews this phase on the phone before Phase 4 starts.

### 4. Replace the legacy Household screen

**Status:** Implemented; build and lint pass. Debug APK installed and inspected
in the Android emulator. Awaiting phone review.

**Why:** Fairness checks, invitations, room setup, and profile settings are
currently scattered across legacy member and analytics views. A single
household overview keeps occasional management tasks together and makes room
freshness depend on the chores people actually complete.

**Primary files:** `src/components/HouseholdPage.jsx`, new or updated
Household components and styles, and `src/hooks/useChoreData.js` only where
data operations are needed.

- Match **06 Household**: a small people/rooms summary above the “Our house”
  title, followed by vertically stacked rounded white cards on the cream
  background.
- Replace the embedded Users + Analytics composition with these sections:
  1. **This week:** a total completed count, comparison with the previous
     week, and one horizontal completion bar per member with initials avatar,
     name, and count.
  2. **People:** a divided list of member rows with initials avatar, display
     name, You badge for the current member, open chore count and late count,
     plus a chevron for member detail if supported. Put an Invite someone row
     at the bottom with the invite code and a soft-green Copy button.
  3. **Rooms:** heading with a + Add room action, then divided rows containing
     room name, freshness bar, and right-aligned Overdue / Soon / Fresh label.
     Include the explanatory freshness note. Support rename/delete where
     implemented.
  4. **Settings:** divided rows for Your profile, Notifications, and Leave
     household. Profile opens name/emoji editing; Notifications remains an
     explicit placeholder until the later phase; Leave household requires
     confirmation or clearly says coming soon if unsupported.
- Keep cards, dividers, avatar colors, spacing, typography, and action styling
  consistent with the supplied Household screenshot. Do not copy its sample
  names, numbers, room names, or invite code into application data.
- Do not leave the old leaderboard/analytics layout as the main Household
  content. Remove legacy components/styles only after confirming they have no
  other imports.

**Acceptance checks**

- Each required Household section is present and usable on a phone-width
  screen.
- Weekly totals and per-person bars use the same completion window.
- Invite code copy gives feedback; room and profile changes persist.
- Joshua reviews this phase on the phone before Phase 5 starts.

### 5. End-to-end verification and cleanup

**Why:** Individually correct screens still need to work together across
accounts and on the target phone size; this final pass catches flow,
responsive-layout, and stale legacy UI regressions.

- Run `npm run build` and `npm run lint` after each implementation phase.
- Verify Home and Chores at 390px and on the Android phone/emulator.
- With two accounts, test create unassigned chore → see in both creator
  sections → claim → see assigned chore → complete → verify creator's Done
  state and weekly credit.
- Test no-room chores, long labels, empty sections, due states, recurring
  chores, and household members with default avatars.
- Check imports before removing any legacy Users, Analytics, or chart files.
- Rebuild and sync the Android app after the UI changes before installing the
  updated APK.
- Present the complete end-to-end results and wait for Joshua's final review.

## Out of scope

- Push notifications, Firebase/FCM, and the later Notifications phase.
- Voice input, weekday-specific recurring schedules, turn reordering, photo
  proof, points/rewards, and shopping lists.
- Replacing the existing backend schema unless implementation reveals a
  concrete data requirement that the current schema cannot support.
