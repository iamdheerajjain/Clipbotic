/**
 * One place for the derived facts a video record does not store: how long it
 * runs, whether the render finished, and how long a duration reads on screen.
 * Every screen uses these so the same video never shows two different numbers.
 */

import { memoizeByRef } from "@/lib/ttl-cache";

const WORDS_PER_SECOND = 2.5;
const SECONDS_PER_IMAGE = 3;
const MINIMUM_SECONDS = 10;

// A row's JSON columns are parsed once per row object rather than once per
// render of every card, filter and statistic that reads them.
const remember = memoizeByRef();

const readArray = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const imagesOf = (video) =>
  remember(video, "images", () => readArray(video?.images));

const captionsOf = (video) =>
  remember(video, "captions", () =>
    readArray(video?.caption_json ?? video?.captionJson),
  );

/**
 * Everything a card needs to know about a row, in one pass and one object, so
 * a list renders from cached facts instead of re-deriving four values per row.
 */
export function videoFacts(video) {
  if (!video) return null;
  return remember(video, "facts", () => {
    const images = imagesOf(video);
    const captions = captionsOf(video);
    const signals = [MINIMUM_SECONDS];

    if (video.script) {
      signals.push(video.script.trim().split(/\s+/).length / WORDS_PER_SECOND);
    }
    if (captions.length > 0)
      signals.push(Number(captions[captions.length - 1]?.end) || 0);
    if (images.length > 0) signals.push(images.length * SECONDS_PER_IMAGE);

    const first = images[0];
    const thumbnail =
      !first || typeof first === "string"
        ? first || null
        : first.image || first.url || first.imageUrl || first.imageURL || null;

    const ready =
      images.length > 0 &&
      Boolean(
        video.audio_url ||
        video.audioURL ||
        video.caption_json ||
        video.captionJson,
      );

    return {
      duration: Math.ceil(Math.max(...signals)),
      thumbnail: thumbnail || null,
      ready,
      imageCount: images.length,
      style: video.video_style || video.videoStyle || "Style not set",
    };
  });
}

/**
 * The render takes the longest of every signal it has, so the list does the
 * same: a video never shows a shorter duration than what it exports to.
 */
export function estimateVideoDuration(video) {
  const facts = videoFacts(video);
  return facts ? facts.duration : MINIMUM_SECONDS;
}

export function formatDuration(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
}

export function formatRuntime(seconds) {
  const total = Math.max(0, Math.round(Number(seconds) || 0));
  if (total < 60) return `${total}s`;
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

/** A render can be played once frames exist and either audio or captions landed. */
export function isVideoReady(video) {
  const facts = videoFacts(video);
  return facts ? facts.ready : false;
}

export function videoStyle(video) {
  const facts = videoFacts(video);
  return facts ? facts.style : "Style not set";
}

/** The first generated frame, whether the row stored a url or an image object. */
export function videoThumbnail(video) {
  const facts = videoFacts(video);
  return facts ? facts.thumbnail : null;
}

/** Where the render stands, in the words the list and the dashboard both show. */
export function videoStatus(video) {
  const facts = videoFacts(video);
  if (!facts) return { label: "Rendering images", tone: "warning" };
  if (facts.ready) return { label: "Ready", tone: "success" };
  if (facts.imageCount === 0)
    return { label: "Rendering images", tone: "warning" };
  return { label: "Adding audio", tone: "warning" };
}

export { readArray as parseVideoArray };
