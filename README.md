# Site Trees for Tree Style Tab

Group existing Firefox tabs by website in the current window. Open Site Trees, review the site counts and choose **Group current window**. For example, two videos and two articles become two collapsible trees.

    youtube
        Guitar lesson
        Live concert
    wikipedia
        Acoustic guitar
        Jazz

Install [Tree Style Tab](https://addons.mozilla.org/firefox/addon/tree-style-tab/) first. Site Trees is an independent companion for Firefox desktop 140 or later.

**Back up important trees before grouping.** This changes existing parent relationships and can detach unrelated children. There is no undo. Stop leaves completed work in place. Run again to continue.

## How grouping works

Only repeated HTTP(S) sites and previously marked groups participate. Subdomains are merged by registrable domain, including across containers. YouTube short links and embedded videos join youtube.com. Pinned pages are skipped. No browsing data is sent to an external service by Site Trees.

New groups start with at most eight tabs. Later attachments are sequential. The extension waits between changes, increases delays when Firefox slows and pauses for 750 ms between chunks of up to 50 changes. A whole-window tree snapshot is still needed before and after grouping. Thousands of loaded pages or hundreds of new parent tabs can consume considerable memory and time.

## Live smoke test

Run python tests/firefox.py 120 PATH_TO_TST_XPI from the project root with Selenium, geckodriver, Firefox and a local Tree Style Tab XPI. This test uses a temporary instrumented copy of src in a separate headless Firefox profile. It creates unloaded tabs, runs twice and logs progress to stress.log. The timer measures background event-loop delays, not sidebar frame rates.

## Permissions and privacy

The tabs permission lets the extension read URLs locally. The sessions permission stores a site identifier on each group tab so future runs can reuse it. Site Trees sends tab IDs and grouping instructions to Tree Style Tab within Firefox. No analytics or external server is involved.

## Development

Run `node test.cjs` with Node.js 22 or later. Run `./build.ps1` in PowerShell 7 to test and package an unsigned XPI. To test locally, open `about:debugging#/runtime/this-firefox`, choose Load Temporary Add-on and select `src/manifest.json`.

## License

MIT. The bundled tldts 7.6.10 is the unchanged npm UMD distribution. See src/tldts-LICENSE.txt for attribution.
