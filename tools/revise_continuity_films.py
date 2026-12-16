"""Replace selected shots in the shipped portrait continuity films."""
import argparse
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from burn_chapter_captions import make_continuity_caption
from cut_story_films import plate, read_films, read_level_films, render_shot


# Caption index, original shot index, and the clean plate to render under the caption.
EDITS = {
    "the-broken-dispatch": [(0, 0, "chapter-one:broken-orders"), (1, 1, "chapter-one:broken-a")],
    "lights-across-the-valley": [(1, 1, "chapter-one:valley-blizzard")],
    "beat-the-blackout": [(5, 6, "chapter-one:blackout-d")],
    "rail": [(1, 1, "1")],
}


def revise(source, target, film, font, data):
    stream = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0",
        "-show_entries", "stream=width,height,r_frame_rate,nb_frames", "-of", "json", str(source),
    ]))["streams"][0]
    frames = data["frameCount"]
    if stream != {"width": 720, "height": 1280, "r_frame_rate": "24/1", "nb_frames": str(frames)}:
        raise ValueError(f"{source} does not match the {frames}-frame portrait continuity cut: {stream}")

    boundaries = [*data["captionFrames"], frames]
    target.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=target.parent) as folder:
        scratch = Path(folder)
        inputs = ["-i", str(source)]
        filters = []
        position = 0

        def append_slice(start, end, track=0):
            if end > start:
                filters.append(
                    f"[{track}:v]trim=start_frame={start}:end_frame={end},"
                    f"setpts=PTS-STARTPTS,setsar=1[shot{len(filters)}]"
                )

        for track, (caption_index, original_shot, key) in enumerate(EDITS[film], 1):
            start, end = boundaries[caption_index:caption_index + 2]
            append_slice(position, start)
            caption = scratch / f"caption-{track}.png"
            movie = scratch / f"edit-{track}.mp4"
            make_continuity_caption(data["lines"][caption_index], font).save(caption)
            render_shot(plate(film, key), caption, end - start, movie, original_shot)
            inputs += ["-i", str(movie)]
            append_slice(0, end - start, track)
            position = end
        append_slice(position, frames)
        joined = "".join(f"[shot{i}]" for i in range(len(filters)))
        filters.append(f"{joined}concat=n={len(filters)}:v=1:a=0[video]")

        subprocess.run([
            "ffmpeg", "-nostdin", "-v", "error", "-y", *inputs,
            "-filter_complex_threads", "2", "-filter_complex", ";".join(filters),
            "-map", "[video]", "-an", "-c:v", "libx264", "-threads", "4", "-preset", "fast",
            "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target),
        ], check=True)
    print(f"{film}: {frames} frames", flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path, help="Original assets directory")
    parser.add_argument("--output", required=True, type=Path, help="Separate assets output directory")
    parser.add_argument("--font", required=True, type=Path, help="Arial TrueType font")
    parser.add_argument("films", nargs="*")
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error("Source and output must be separate directories.")
    films = read_films()
    levels = read_level_films()
    for film in args.films or EDITS:
        if film not in EDITS:
            parser.error(f"No continuity edits defined for {film}.")
        directory = "level-video" if film in levels else "intro-video"
        cut = Path(directory) / f"{film}.mp4"
        revise(args.source / cut, args.output / cut, film, args.font, (levels | films)[film]["continuity"])


if __name__ == "__main__":
    main()
