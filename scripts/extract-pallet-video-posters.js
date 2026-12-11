import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";
import { pallets } from "../data/pallets.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ffmpeg = ffmpegInstaller.path;

function posterPathForVideo(videoRel) {
  return videoRel.replace(/^videos\//, "images/").replace(/\.mp4$/i, "-poster.jpg");
}

let count = 0;
pallets.forEach((pallet) => {
  (pallet.videos || []).forEach((videoRel) => {
    const input = path.join(root, videoRel);
    if (!fs.existsSync(input)) {
      console.warn("Нет файла:", videoRel);
      return;
    }
    const output = path.join(root, posterPathForVideo(videoRel));
    fs.mkdirSync(path.dirname(output), { recursive: true });
    execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-ss", "1", "-i", input, "-frames:v", "1", "-q:v", "2", output], {
      stdio: "inherit",
    });
    count += 1;
    console.log("OK", path.relative(root, output));
  });
});

console.log(`Постеров: ${count}`);