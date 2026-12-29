# Contribute a package

1. Search for an existing capability. Explain the smallest change a user would notice and why a new package or version is warranted.
2. Follow SDK.md. Include an original example, an independently chosen expected output, a failure case and full rights information. Keep private records, credentials, account IDs and restricted assets out.
3. Test the transfer in a clean copy. Share only the reviewed .quirk.json with its manifest digest, source revision, license, test results, dependencies and known limits. A proposal is not an admission.
4. A maintainer should independently confirm the contributor, rights and digest. Inspect every instruction, support file and operation. Reproduce the example and one negative case. Check for overlapping names and changed authority. Do not grant account access or execute contributor scripts as part of review.
5. From the clean project root, build a candidate with node review.mjs FILE EXPECTED_SHA256 candidate. It checks the package, rejects conflicts and leaves production files alone. Compare the two candidate files to registry.json and Exchange.html. Review behavior and user-visible copy. Existing releases must remain retrievable.
6. In a separate working branch, replace those two files with the reviewed versions, add focused tests, and run npm test and python verify.py. Check the offline catalog from a fresh extraction. Submit a pull request with the observations. The maintainer decides whether to merge.

For a broken release, stop recommending it, notify recipients of the affected version and issue a new version. Existing users can roll back, or remove the active pin and install a known-good version. Never silently overwrite published bytes. For an unsafe package, isolate the whole checkout until a maintainer has removed it and reviewed stored state.
