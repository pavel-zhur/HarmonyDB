# True's web, two images of one build (docker/docker-compose.yml): "pages", the server that makes the pages
# (true-pages: server/server.ts), and "web", nginx with the site's files, which passes the pages on to it and the API to
# shelf-api as a guest's (true-web). Context: HarmonyDB.True/HarmonyDB.True.Web; the build context
# "shelf-web" is the shelf's web (HarmonyDB.Shelf/HarmonyDB.Shelf.Web). From it come the chord sheet's drawing, the
# views and the player, which the app takes by their place in the repository (src/shelf.ts, src/song/), and its web servers' setting of the proxies in front;
# from "fingerings" (HarmonyDB.Common.Fingerings/Resources), the pictures of the chords' fingerings.

FROM node:22.23.3-slim AS build
# the two folders as they stand in the repository: the app reaches the shelf's files by that path
WORKDIR /repository/HarmonyDB.True/HarmonyDB.True.Web
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
COPY --from=shelf-web src /repository/HarmonyDB.Shelf/HarmonyDB.Shelf.Web/src
COPY --from=shelf-web build/fingerings.ts /repository/HarmonyDB.Shelf/HarmonyDB.Shelf.Web/build/
COPY --from=fingerings fingerings.json /repository/HarmonyDB.Common/HarmonyDB.Common.Fingerings/Resources/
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
COPY docker/security.conf /etc/nginx/snippets/security.conf
COPY --from=shelf-web --chmod=755 docker/edge-proxies.sh /docker-entrypoint.d/30-edge-proxies.sh
COPY --from=build /repository/HarmonyDB.True/HarmonyDB.True.Web/dist/web /usr/share/nginx/html
# the pages' document is the pages' server's: not a file of the site
RUN rm /usr/share/nginx/html/index.html
