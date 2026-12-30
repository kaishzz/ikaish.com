const desktop = matchMedia("(width > 767px)");
const endpoint = new URL("https://api.injahow.cn/meting/");
const server = "netease";

async function waitForDesktop() {
  while (!desktop.matches) {
    await new Promise((resolve) =>
      desktop.addEventListener("change", resolve, { once: true })
    );
  }
}

function metingUrl(type, id) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams({ server, type, id });
  return url;
}

// Rebuild asset URLs from validated fields so APlayer only receives
// canonical URLs.
function metingAssetUrl(rawUrl, type) {
  const url = new URL(rawUrl);
  const id = url.searchParams.get("id");
  if (
    url.origin !== endpoint.origin ||
    url.pathname !== endpoint.pathname ||
    url.searchParams.get("server") !== server ||
    url.searchParams.get("type") !== type ||
    !/^\d+$/.test(id ?? "")
  ) {
    throw new Error(`Invalid Meting ${type} URL`);
  }
  return metingUrl(type, id).href;
}

await waitForDesktop();

const response = await fetch(metingUrl("song", "1332752193"), {
  redirect: "error",
});
if (!response.ok) {
  throw new Error(`Meting request failed (${response.status})`);
}

const tracks = await response.json();
if (!Array.isArray(tracks) || tracks.length === 0) {
  throw new Error("Meting did not return playable tracks");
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

await waitForDesktop();

const stylesheetLoaded = new Promise((resolve, reject) => {
  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = "./static/APlayer-1.10.1/dist/APlayer.min.css";
  stylesheet.onload = resolve;
  stylesheet.onerror = () =>
    reject(new Error("APlayer stylesheet failed to load"));
  document.head.append(stylesheet);
});

await Promise.all([
  stylesheetLoaded,
  import("./APlayer-1.10.1/dist/APlayer.min.js?v=1.3.1"),
]);

await waitForDesktop();

const container = document.getElementById("aplayer-inner");
container.hidden = false;
const player = new window.APlayer({
  container,
  audio,
  listFolded: true,
  volume: 0.2,
  lrcType: 3,
});

desktop.addEventListener("change", (event) => {
  container.hidden = !event.matches;
  if (container.hidden) player.pause();
});

const { volumeBarWrap, volumeBar } = player.template;

function setVolume(event) {
  if (
    container.hidden ||
    !volumeBarWrap.hasPointerCapture(event.pointerId)
  ) {
    return;
  }

  const { bottom, height } = volumeBar.getBoundingClientRect();
  player.volume((bottom - event.clientY) / height);
}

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
