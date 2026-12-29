# Preview a change and reconsider an idea

Run these commands in an extracted source folder with Node.js 22 or later. This is a local release candidate. The hosted catalog cannot see these profiles.

## Try it privately

Use a fresh profile. The following example uses a disposable directory in a POSIX shell. Omit the first line only when you intend to use a specific existing profile.

```sh
export QUIRK_HOME="$(mktemp -d)"
node quirk.mjs possibilities bind examples/possibilities.json fictional-owner fictional-project
node quirk.mjs install quirk-line-lock@0.1.0
node quirk.mjs impact quirk-line-lock@0.2.0 quirk_line_lock quirk_revision_card
```

Look at `missingNow`, `missingAfter`, `skills.changed`, `previousExampleReplay` and `hypotheticalRediscovery.wouldOpen`. The preview predicts one review, EXAMPLE-01, and leaves the profile unchanged. This example exits 1 because the skill instructions changed. Exit 0 means the profile preview found no flagged changes, 1 calls for review and 2 means an error. The bundled `impact --demo` is illustrative and returns 0 on a successful run. Tool presence and replay of an earlier example provide limited compatibility evidence.

After checking the change, continue the fictional test.

```sh
node quirk.mjs update quirk-line-lock@0.2.0
node quirk.mjs possibilities list
node quirk.mjs possibilities review EXAMPLE-01 review.json
```

Read the full entry and its original obstacle. In the companion Quirk Me or Onboarding edition, open **Outcomes → Open review JSON** and select review.json. Its revision equals the pending review ID. The two suggestions are editable before recording a choice. The export shortens very long prompts and tests with an ellipsis. Check the full record first. Choose, defer, or decline. Record a result only when there is an observation. Export the local profile to preserve the decision and the result. A profile has its own owner and never goes into the Exchange registry.

```sh
node quirk.mjs rollback quirk-line-lock
node quirk.mjs possibilities list
```

The queue should be empty. A downloaded question is a snapshot. Recheck its revision against the current queue before using it. Rollback cannot delete a file or withdraw a separate human choice.

## Use real entries

Make a private copy of the example JSON **outside the source folder**. Retain the schema and record ID. Give each entry an owner, project, source, author, original idea, obstacle, trigger, test, status and required tool names. Use `skill:NAME` for skill requirements. Keep absent evidence explicit. Set `status` to `held` and `requires` to an empty array if the mapping is unknown. The registry accepts one owner and project per profile. Keep the source file and its previous revisions.

Bind the file using its path, owner and project. The client stores a private snapshot inside QUIRK_HOME, with a fingerprint. First bind takes a baseline. Rebind to apply a reviewed edit. This does not watch a remote service or import multiple owners. Use a separate profile for each owner. Local files and exports are unencrypted.

Only a dormant entry with all named prerequisites active and at least one newly present can generate a review. Trigger and test fields are review instructions for people. Matching compares exact names and cannot evaluate a prose condition, identity, permission, tool quality or compatibility by name alone. Preview, search, and package import never generate live reviews. Install, update, rollback and removal reconcile under the profile write lock. Updating a package without changing the named tools or skills does not generate a new match.

Use `possibilities sync` after another compatible client changes the pins. Only the observed net change can be recovered. The local history lists the review IDs opened and withdrawn by a transition. `possibilities ack REVIEW_ID` sets aside one current review. Loss and later recovery can surface the item again. To keep it parked, set its source status to held and rebind. No operation here creates an assignment, rights grant or launch. A name match is a reason to investigate.

## Check a constrained edit

```sh
node quirk.mjs protected source.txt revision.txt editable.json
```

The last input is a JSON array of permitted, one-based line positions, for example `[2,5]`. Both texts must use valid UTF-8. Changes to line count, line breaks or protected positions fail. The report contains positions and checksums. Review meaning and quality separately.
