/* Songs for the music player at the bottom of every page.
   - type "file": an audio file on this site (project 1's songs live in project-1/songs/<page name>/, one folder for each page of the project; my own work is not in the player).
   - type "yt": a YouTube video id. Most record labels block embedding, so this only works for videos that allow it.
   A song whose file is missing is left out of the player automatically.
   Each project lists the tracks that play on its pages. The main page plays every project's tracks plus "favourites".
   To add a song: add it under "tracks", then put its key in a project's "tracks" list or in "favourites". */
window.KJ_PLAYLIST = {
  tracks: {
    cream:  { type: 'file', src: '/project-1/songs/research/wu-tang-clan-cream.mp3',             title: 'C.R.E.A.M.',           artist: 'Wu-Tang Clan' },
    doowop: { type: 'file', src: '/project-1/songs/research/lauryn-hill-doo-wop.mp3',            title: 'Doo Wop (That Thing)', artist: 'Lauryn Hill' },
    'fav-bad':      { type: 'file', src: '/Favourite/songs/michael-jackson-i-just-cant-stop-loving-you.mp3', title: "I Just Can't Stop Loving You", artist: 'Michael Jackson & Siedah Garrett' },
    'fav-throne':   { type: 'file', src: '/Favourite/songs/jay-z-kanye-west-lift-off.mp3',            title: 'Lift Off',                      artist: 'Jay-Z & Kanye West' },
    'fav-rainbows': { type: 'file', src: '/Favourite/songs/radiohead-jigsaw-falling-into-place.mp3', title: 'Jigsaw Falling Into Place',     artist: 'Radiohead' },
    heroes: { type: 'file', src: '/project-2/songs/research/david-bowie-heroes.mp3',        title: '"Heroes"',                      artist: 'David Bowie' },
    wire:   { type: 'file', src: '/project-1/songs/research/kanye-west-through-the-wire.mp3',    title: 'Through the Wire',     artist: 'Kanye West' }
  },
  projects: {
    bhm: { name: 'Black History Month', tracks: ['cream', 'doowop', 'wire'] },
    p2:  { name: 'Studio Production and Exploration', tracks: ['heroes', 'fav-rainbows'] }
  },
  favourites: ['fav-bad', 'fav-throne', 'fav-rainbows']
};
