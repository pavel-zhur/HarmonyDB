# True's web, two images of one build (docker/docker-compose.yml): "pages", the server that makes the pages
# (true-pages: server/server.ts), and "web", nginx with the site's files, which passes the pages on to it and the API to
# shelf-api as a guest's (true-web). Context: HarmonyDB.True/HarmonyDB.True.Web; the build context
# "shelf-web" is the shelf's web (HarmonyDB.Shelf/HarmonyDB.Shelf.Web). From it come the chord sheet's drawing, which
# the app takes by its place in the repository (src/shelf.ts), and its web servers' settings: the headers of every
# answer and the proxies in front are the same as theirs.

FROM node:22.23.3-slim AS build
# the two folders as they stand in the repository: the app reaches the shelf's files by that path
WORKDIR /repository/HarmonyDB.True/HarmonyDB.True.Web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
COPY --from=shelf-web src/lib /repository/HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/lib
COPY --from=shelf-web src/chords/sheet.ts src/chords/chords.css /repository/HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/chords/
COPY --from=shelf-web src/api/schema.d.ts /repository/HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src/api/schema.d.ts
RUN npm run build

FROM node:22.23.3-slim AS pages
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /repository/HarmonyDB.True/HarmonyDB.True.Web/dist/server ./
# the document the pages are put into, with the names of the built files
COPY --from=build /repository/HarmonyDB.True/HarmonyDB.True.Web/dist/web/index.html ./
USER node
CMD ["node", "server.js"]

FROM nginx:1.27.5-alpine AS web
# nothing of the image's own pages (its welcome, its error page)
RUN rm /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=shelf-web docker/security.conf /etc/nginx/snippets/security.conf
COPY --from=shelf-web --chmod=755 docker/edge-proxies.sh /docker-entrypoint.d/30-edge-proxies.sh
COPY --from=build /repository/HarmonyDB.True/HarmonyDB.True.Web/dist/web /usr/share/nginx/html
# the pages' document is the pages' server's: not a file of the site
RUN rm /usr/share/nginx/html/index.html
