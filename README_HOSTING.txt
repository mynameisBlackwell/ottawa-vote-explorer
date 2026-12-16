Standalone Ottawa Vote Explorer for ArcGIS StoryMaps

This folder is a static website. It is not a code snippet for a StoryMaps
expression editor.

To publish it:
1. Extract this ZIP without changing its folder structure.
2. Upload the extracted files to a static web host that provides a public HTTPS
   URL, preserving index.html, app.js, styles.css, and the data/ directory.
3. Open and test the HTTPS site. The data files must be available under the
   same site's /data/ path.
4. In ArcGIS StoryMaps choose Add content > Embed and enter the hosted HTTPS
   page URL. Do not enter http://127.0.0.1:4173; localhost is only this Mac.
5. Preview the StoryMap at desktop and mobile sizes and confirm the hosted app
   is accessible to its intended readers.

The package contains the web app, its required static data, a separate
downloadable metadata guide, and this note. Its vote data includes the
reviewed environmental candidates, both retained and excluded, with a
record-level explanation. It does not redistribute the full upstream
HowTheyVoted.ca archive; check source terms before bulk reuse.
The review covered all recorded Sutcliffe roll-call rows in the saved archive;
it is not a review of every Council agenda item or a verified inventory of
every environmental effect.

No separate runtime or server is included. This site uses HTML, CSS, and
JavaScript and runs in a browser when served over HTTPS. ArcGIS Arcade is for
map expressions; it does not execute this complete website.

Security: this static site has no user accounts or private application server.
The deployment repository includes a Content Security Policy, HTTPS-only
rendering of data-provided source links, a release-check workflow, and a
security reporting policy. See SECURITY.md for current maintainer and reporting
limitations.
