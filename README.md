# Harmony DB
Welcome to this repository, a personal project with mixed purposes that has changed and evolved over time, along with my interests in music and .Net.

The project is up and running. It's still a work in progress, but I've made a part of it accessible for anyone curious. You can check out the current versions here:
- https://p.harmonydb.com/ - a playground that allows you to query the Harmony DB (under active development),
- https://c.harmonydb.com/ - a web and mobile application, a chord library for jamming and personal use.

## History
Originally started as a Telegram bot to keep track of songs for our jam sessions and a PDF generator for songbooks, this repository has grown into a diverse collection of tools, including:
- A mobile-friendly web application that allows musicians to search and manage chords even offline, with features like fingerings view and a circle of fifts.
- Some musical harmony analysis features, like chord progression and loop detection, a degree view mode, and a (key-insensitive) song search based on progressions.
- A GPT-powered chatbot that loves to chat about music and create song images from lyrics.
- Support for private and shared playlists, plus a multi-tenancy setup for clubs seeking a digital home (if you're interested in setting up your space, just let me know!).

Moving forward, I plan to develop an open source harmonic database index engine with a public API, more on that in the next paragraph.

## Planned and under development goals
- A harmony index built on thousands of songs, containing statistics of chord progression movements and options, supplemented by music-theoretical analysis features (modulations, cadences, chord sequence connections and mutations, etc.), associated with the songs' metadata (years, genres, countries), built as an open-source database engine responding to any kind of complex query, with a public API.
  - Development is ongoing. The plan is to support more and more query types of any complexity as new use cases emerge. At this early stage, the set of potential use cases is unpredictable, and the potential seems large ([some ideas](https://github.com/pavel-zhur/HarmonyDB/wiki/Analysis-ideas)).
- A front-end that allows users to query the index, get results with visualizations in the songs, save and publish the searches and results with the wiki functionality, allowing the community to share and discuss their music analysis right there.
  - Simplistic and barebone.
- A visual representation of harmony movements, trends and possibilities, connected to the index data source. A helper navigator of possible harmony changes from one progression to another, certain modulations, and whatever else it may be.
  - It is unlikely that I will be able to accomplish this alone, as I am not experienced enough in both music theory and front-end development. I hope for a community collaboration one day.
- An open source backend for the distributed song chord library exchange network, with optional pluggable sources and conditional access or distribution rules, allowing any existing song chord collection to join the index network and/or use the index features to provide more functionality to their users (the index comes with the LGPL license).

## The shelf
The web and mobile app is the shelf (`HarmonyDB.Shelf`): a chord library of people and playlists, installable as an
app, with the songs' chords, their analyses and recordings. Its backend and its web app are described in
`HarmonyDB.Shelf/README.md` and `HarmonyDB.Shelf/HarmonyDB.Shelf.Web/README.md`.

## Other features
- A Telegram Bot that:
  - Allows the club admin to maintain the library.
  - Maintains a telegram forum topic with the songs in sync with the library, handles shortlist buttons directly from telegram.
  - Allows to generate illustrations for the songs based on the lyrics. Multiple moods supported.
  - Users can chat with the bot in one of the telegram forum topics. The bot responds with text and images where appropriate (OpenAI GPT and image generation models).
  - OpenAI API usage is logged for analysis by admins.
  - Supports commands in PM (by admins, tenant admins, regular users).
  - Supports song inline search.
  - Gathers chord links from the telegram group and adds them to the library on behalf of the user who posted the link.

## Technical features
- The backend is a set of ordinary ASP.NET Core applications run with Docker Compose (see `docker/`). The services that used to be separate apps — the index, authorization, billing, collectives, illustrations, the song sources, the Telegram bots — are modules of one application: each keeps its own endpoints, settings and client, and they still talk to each other over HTTP with keys, so any of them can be split off again.
- Data is stored in one PostgreSQL database, a schema per service.
- The index keeps its data fully in memory in compact arrays (about 1.3 GB for 1.2 million songs).
- Telegram updates are received either by webhooks or by a small poller application, so everything can run on a developer machine.
- The whole stack builds from source on Linux.
- Front end:
  - TypeScript and React, built with Vite (`HarmonyDB.Shelf/HarmonyDB.Shelf.Web`), with its chord library checked against the .NET originals.
- Open AI:
  - Chat optimization to keep API usage costs low in an infinite dialog. GPT functions are used to detect when users change topics and the context can be cut.
- Chords and lyrics:
  - A unified model suitable for songs from different sources.

### How it was hosted before
Until 2026 the project lived on Azure:
- The backend was about fifteen Azure Functions apps on the consumption plan, kept hot by timers that called them every few minutes.
- Data was spread over Azure SQL, Cosmos DB and Azure Storage; storage queues carried the Telegram updates, and a storage account served the generated illustrations.
- GitHub Actions built the function apps and the frontends and published them as releases.

It was given up for a plain Docker setup: the cold starts stayed noticeable despite the warm-ups, the index needed more memory than the consumption plan gives, and three kinds of storage plus queues were more moving parts than the project needs. Along the way went the warm-up timers, the queues, Cosmos DB, the storage-hosted pictures and the Windows-only pieces of the build. The frontend, a Blazor WebAssembly app until then, was rewritten in TypeScript to load fast on phones. The story is told step by step in [docs/database-move.md](docs/database-move.md).

## Projects and resources used
- The online tuner based on web audio api, https://github.com/qiuxiang/tuner
- Limitless - Responsive Web Application Kit, https://themeforest.net/item/limitless-responsive-web-application-kit/13080328
- Materials from https://muzland.info/, https://muzland.ru/
- Playing guitar chords in the browser with the Web Audio API: https://codepen.io/johnslipper/embed/eYgZMRL/
- Browser SIMD support auto-detect and version switching (.Net 8 Blazor wasm fix for older iPhones and other devices): https://github.com/LostBeard/BlazorWASMSIMDDetectExample
- Free 1-minute testing on iPhones and other mobile versions: https://live.browserstack.com/

## Thanks for the inspiration
- Adam Neely, https://www.youtube.com/@AdamNeely
- Нескучный Саунд, https://www.youtube.com/@NeSkuSound
- Vitaly Pavlenko, https://github.com/vpavlenko
