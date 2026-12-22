# Puppeteer's own image, with a script that opens the test page with Puppeteer's defaults. Run it as
# the docs say: --init --cap-add=SYS_ADMIN, so Chrome keeps its sandbox.
FROM ghcr.io/puppeteer/puppeteer:latest
COPY open.mjs /home/pptruser/open.mjs
CMD ["node", "/home/pptruser/open.mjs"]
