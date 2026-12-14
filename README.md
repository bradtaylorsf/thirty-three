# 33 Holds the Door

A little paper birthday page. Ten doors, one for each video, and each opens at 6:00 AM Pacific on its day.
No build step: plain HTML, CSS and JavaScript.

## Add a video

1. Open `config.js` and find the door. It lists the exact names in `file` and `poster`.
2. Put the video in `videos/` with that name (mp4, H.264 + AAC, 16:9, faststart, ideally under 20 MB).
3. Put its picture in `posters/` with that name (jpg, 1280x720). This is optional: without it the page draws its own.
4. Commit and push. The page finds the video on its own a minute or two later.

Until a video is there, its door says "Still being animated."

## Open the saved doors (40, "Fine. FORTY." and "From Bradley")

They stay shut while `held: true` in `config.js`. Their videos are not in this public repository yet: they wait in `held/` on Bradley's Mac
(a copy is in Google Drive, Video Projects / Ilana 33 / Finals / held-for-page). On the day, in this folder:

1. `cp held/videos/* videos/ && cp held/posters/* posters/`
2. In `config.js`, change `held: true` to `held: false`.
3. `git add videos posters config.js && git commit -m "Open the saved doors" && git push`

A minute or two later door 40 opens (it is past its date), and the last two ask for the code 40.

## The song

`song` in `config.js` points at the file in `audio/`. Use an AAC m4a so it plays on iPhones.

## Password

The page asks for a password once, then remembers it on that phone. The hint and a hash of the word are in `config.js`.
It keeps casual visitors out. It isn't real security: this repository and its files are public.

## Change something

Dates, opening hour, titles, teasers and everything 33 says are in `config.js`.

## Try it locally

Run `python3 -m http.server` in this folder and open http://localhost:8000.

Font: [Fredoka](https://github.com/hafontia/Fredoka-One), SIL Open Font License (see `fonts/LICENSE-OFL.txt`).
