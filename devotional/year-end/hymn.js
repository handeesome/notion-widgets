// 视频可填 YouTube 观看链接或 HTTPS 文件直链。两项留空时只显示诗歌介绍。
const hymnVideoUrl = "https://www.youtube.com/watch?v=S3I645qD9BI";
const hymnAudioUrl = "";
const song = document.querySelector(".song");
const title = song.querySelector("h3").textContent;

function embedYouTube(id) {
  const frame = document.createElement("iframe");
  frame.title = `${title} · YouTube`;
  frame.loading = "lazy";
  frame.referrerPolicy = "strict-origin-when-cross-origin";
  frame.allow = "encrypted-media; picture-in-picture; fullscreen";
  frame.allowFullscreen = true;
  frame.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=0&playsinline=1`;
  song.append(frame);
}

function loadHymn(type, source, fallback) {
  if (!/^https:\/\//i.test(source)) {
    fallback?.();
    return;
  }

  const player = document.createElement(type);
  player.controls = true;
  player.playsInline = true;
  player.preload = "metadata";
  player.setAttribute("aria-label", title);
  player.addEventListener("loadedmetadata", () => {
    song.append(player);
  }, { once: true });
  player.addEventListener("error", () => {
    player.remove();
    fallback?.();
  }, { once: true });
  player.src = source;
}

const youtube = hymnVideoUrl.match(/^https:\/\/(?:(?:www\.)?youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})(?:[?&#]|$)/);
if (youtube) {
  embedYouTube(youtube[1]);
} else {
  loadHymn("video", hymnVideoUrl, () => loadHymn("audio", hymnAudioUrl));
}
