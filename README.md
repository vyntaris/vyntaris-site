# vyntaris-site

Vyntaris's website, served by Cloudflare Workers at https://vyntarisos.com/ (straight from this repository: no
build, the output directory is its root):

- `/` the home page (`index.html`, `desk.css`, `js/desk.js`; the desktop you can use is `js/os.js`, the laptop `js/laptop.js`), with the desktop's real screenshots (`shots/`, taken by `tools/site-shots.sh` in the
  main repository, with this one checked out beside it);
- `/features/`, `/performance/` (all the numbers), `/download/`, `/releases/`, `/faq/`, `/community/`;
- `/wiki/` installing, and what to do when something's wrong;
- `/policy/` the privacy policy, with how the Google Drive backup uses a Google account;
- `/tos/` the terms of service.

After a new ISO, its version, date and checksum get on the site by themselves: `.github/workflows/release.yml` runs
`./release.sh` every six hours. What changed goes in `releases/` by hand.

The app icons in `shots/icons/` are Papirus's (GPL-3.0).
