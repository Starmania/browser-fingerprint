# Microsoft's Playwright image, with the playwright package of the same version and a script that
# opens the test page with Playwright's defaults. Run it as the docs say: --init --ipc=host, as root
# (the default, which turns off Chromium's sandbox) or --user pwuser with their seccomp profile.
ARG VERSION=1.65.1
FROM mcr.microsoft.com/playwright:v${VERSION}-noble
ARG VERSION
WORKDIR /fp
RUN npm i --no-save --no-audit --no-fund playwright@${VERSION} >/dev/null && chmod -R a+rX /fp
COPY open.mjs /fp/open.mjs
CMD ["node", "/fp/open.mjs"]
