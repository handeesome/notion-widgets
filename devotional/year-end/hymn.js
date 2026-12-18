// 使用可直接播放的 HTTPS 文件链接。留空时只显示诗歌介绍。
const hymnVideoUrl = "";
const hymnAudioUrl = "";

function loadHymn(type, source, fallback) {
  if (!/^https:\/\//i.test(source)) {
    fallback?.();
    return;
  }

  const player = document.createElement(type);
  player.controls = true;
  player.playsInline = true;
  player.preload = "metadata";
  player.setAttribute("aria-label", "数算主恩");
  player.addEventListener("loadedmetadata", () => {
    document.querySelector(".song").append(player);
  }, { once: true });
  player.addEventListener("error", () => {
    player.remove();
    fallback?.();
  }, { once: true });
  player.src = source;
}

loadHymn("video", hymnVideoUrl, () => loadHymn("audio", hymnAudioUrl));
