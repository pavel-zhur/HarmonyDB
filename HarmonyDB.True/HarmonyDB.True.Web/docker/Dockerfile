# True's web: the app built, served by nginx, which passes the API on to shelf-api as a guest's
# (docker/docker-compose.yml, service true-web). Context: HarmonyDB.True/HarmonyDB.True.Web; the build context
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

FROM nginx:1.27.5-alpine
# nothing of the image's own pages (its welcome, its error page)
RUN rm /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=shelf-web docker/security.conf /etc/nginx/snippets/security.conf
COPY --from=shelf-web --chmod=755 docker/edge-proxies.sh /docker-entrypoint.d/30-edge-proxies.sh
COPY --chmod=755 docker/site.sh /docker-entrypoint.d/40-site.sh
COPY --from=build /repository/HarmonyDB.True/HarmonyDB.True.Web/dist /usr/share/nginx/html
# the web server's part of the list of languages, made by the build: not a file of the site
RUN mv /usr/share/nginx/html/languages.conf /etc/nginx/conf.d/languages.conf
