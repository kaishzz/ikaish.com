const metingUrl = new URL("https://api.injahow.cn/meting/");
metingUrl.search = new URLSearchParams({
  server: "netease",
  type: "song",
  id: "1332752193",
});

const response = await fetch(metingUrl);
if (!response.ok) {
  throw new Error(`Meting request failed (${response.status})`);
}

const tracks = await response.json();
if (!Array.isArray(tracks) || tracks.length === 0) {
  throw new Error("Meting did not return playable tracks");
}

const endpoint = new URL(response.url);

function metingAssetUrl(value, type) {
  const url = new URL(value);
  if (
    url.origin !== metingUrl.origin ||
    url.pathname !== endpoint.pathname ||
    url.searchParams.get("type") !== type
  ) {
    throw new Error(`Invalid Meting ${type} URL`);
  }
  return url.href;
}

const audio = tracks.map((track) => {
  if (
    typeof track?.name !== "string" ||
    typeof track.artist !== "string" ||
    typeof track.url !== "string" ||
    typeof track.pic !== "string" ||
    typeof track.lrc !== "string"
  ) {
    throw new Error("Invalid Meting track");
  }
  return {
    name: track.name,
    artist: track.artist,
    url: metingAssetUrl(track.url, "url"),
    cover: metingAssetUrl(track.pic, "pic"),
    lrc: metingAssetUrl(track.lrc, "lrc"),
  };
});

const fixed = false; // 吸底模式
const mini = false; // 内嵌播放器的迷你模式
const player = new APlayer({
  container: document.getElementById(fixed ? "aplayer-fixed" : "aplayer-inner"),
  audio,
  fixed,
  mini: fixed || mini,
  listFolded: true,
  volume: 0.2,
  lrcType: 3,
});

const { volumeBarWrap, volumeBar } = player.template;

function setVolume(event) {
  if (!volumeBarWrap.hasPointerCapture(event.pointerId)) return;

  const { bottom, height } = volumeBar.getBoundingClientRect();
  const ratio = (bottom - event.clientY) / height;
  player.volume(Math.min(1, Math.max(0, ratio)));
}

// Use viewport coordinates so the centered card's transform is included.
volumeBarWrap.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;

  event.preventDefault();
  volumeBarWrap.setPointerCapture(event.pointerId);
  volumeBarWrap.classList.add("aplayer-volume-bar-wrap-active");
  setVolume(event);
});

volumeBarWrap.addEventListener("pointermove", setVolume);
volumeBarWrap.addEventListener("pointerup", setVolume);
volumeBarWrap.addEventListener("lostpointercapture", () => {
  volumeBarWrap.classList.remove("aplayer-volume-bar-wrap-active");
});
