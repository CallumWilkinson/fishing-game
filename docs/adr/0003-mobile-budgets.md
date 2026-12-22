# 0003. Measure loading and rendering separately

The approved starting limits apply to deterministic scenes on every build.
Only the owner may approve a change to a limit.

| Measure | Maximum |
|---|---:|
| Startup JavaScript, gzip | 200 KiB |
| First load, including JavaScript | 1 MiB |
| Full download, including the first load | 8 MiB |
| Draw calls per frame | 50 |
| Triangles per frame | 50,000 |

Count compressed text per file and binary assets at their original sizes.
The foundations fixture contains one area. Its entire download counts against
both byte limits. Before adding on-demand content, test the actual startup
request list from a cold cache separately from the full download.

Measure the same camera and scene in portrait, landscape and desktop views.
Compare the rendered image before losing the graphics context with the
image after restoration. Track a separate reference image for regressions
between builds once the browser and rendering environment are fixed.

The first physical test uses an owner-provided phone. Record model, OS,
browser, revision, scene and preset, then measure frame times in both
orientations under the same conditions. Target 60 FPS with a 30 FPS floor
on less powerful supported devices. A desktop browser rendering a static
scene at a phone viewport cannot establish the live game frame rate.
