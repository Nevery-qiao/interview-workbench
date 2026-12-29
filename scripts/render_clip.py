"""Optional developer tool. Render the public, fictional exercise as a silent vertical MP4."""

import argparse
import shutil
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright

from build_pages import SITE, WEB
from render_cards import qr_svg


def render(page, folder, encoder):
    markup = (WEB / "clip.html").read_text(encoding="utf8").replace("{{QR}}", qr_svg(SITE))
    (folder / "index.html").write_text(markup, encoding="utf8")
    shutil.copyfile(WEB / "mark.svg", folder / "mark.svg")
    page.goto((folder / "index.html").as_uri())
    page.evaluate("document.fonts.ready")
    duration, cues = page.evaluate("[window.clipDuration,window.clipCues]")
    for index, t in enumerate(cues):
        page.evaluate("t=>window.tick(t+2)", t)
        stage = page.locator("section").nth(index)
        box = stage.bounding_box()
        if not box or box["y"] + box["height"] >= page.locator("footer").bounding_box()["y"]:
            raise ValueError(f"Frame {index + 1} does not fit. Check fonts and line breaks.")
    fps = 24
    movie = folder / "interview-practice.mp4"
    cmd = [
        encoder, "-hide_banner", "-nostats", "-loglevel", "error",
        "-f", "image2pipe", "-framerate", str(fps), "-vcodec", "png", "-i", "pipe:0",
        "-vcodec", "libx264", "-threads", "3", "-preset", "fast", "-crf", "18",
        "-movflags", "+faststart", "-pix_fmt", "yuv420p", "-an",
        "-map_metadata", "-1", str(movie),
    ]
    frame = None
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as proc:
        for i in range(round(fps * duration)):
            t = i / fps
            slide = max(n for n, start in enumerate(cues) if start <= t)
            left = (cues + [duration])[slide + 1] - t
            # Only the progress rule changes during the still reading intervals.
            if frame is None or t - cues[slide] < 1.6 or left < 0.25 or i % 6 == 0:
                page.evaluate("time=>window.tick(time)", t)
                frame = page.screenshot()
            proc.stdin.write(frame)
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError("FFmpeg failed to encode the clip.")
    return movie


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--ffmpeg", default="ffmpeg", help="Name or path of FFmpeg with libx264.")
    args = parser.parse_args()
    if args.output.suffix.lower() != ".mp4":
        parser.error("Choose a .mp4 file.")
    args.output.parent.mkdir(exist_ok=True, parents=True)
    with TemporaryDirectory(dir=args.output.parent) as tmp, sync_playwright() as pw:
        browser = pw.webkit.launch()
        try:
            page = browser.new_page(viewport={"width": 540, "height": 960}, device_scale_factor=2)
            movie = render(page, Path(tmp).resolve(), args.ffmpeg)
            movie.replace(args.output)
        finally:
            browser.close()


if __name__ == "__main__":
    main()
