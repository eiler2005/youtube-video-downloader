"""Generate the original test clip or encode Storygro's recorded frames."""
import json
from pathlib import Path
import subprocess
import sys
from imageio_ffmpeg import get_ffmpeg_exe

demo = Path(__file__).resolve().parent
dist = demo.parents[1] / "dist"
dist.mkdir(exist_ok=True)
sample = dist / "demo-source.mp4"
command = [get_ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y"]

if sys.argv[1:] == ["sample"]:
    command += [
        "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=24",
        "-f", "lavfi", "-i", "sine=frequency=523.25:sample_rate=48000",
        "-t", "6", "-af", "volume=0.25,afade=t=in:d=0.15,afade=t=out:st=5.6:d=0.4",
        "-c:v", "libx264", "-crf", "24", "-c:a", "aac", "-movflags", "+faststart", str(sample),
    ]
else:
    capture = demo / ".reel/captures/recording"
    timing = json.loads((capture / "capture.json").read_text())
    playback = round(1000 * timing["taps"][-1]["t"])
    command += [
        "-framerate", "15", "-i", str(capture / "f-%05d.jpg"), "-i", str(sample),
        "-map", "0:v", "-map", "1:a", "-af", f"adelay={playback}:all=1,apad",
        "-shortest", "-vf", "scale=in_range=full:out_range=limited,format=yuv420p",
        "-c:v", "libx264", "-crf", "20", "-c:a", "aac", "-movflags", "+faststart",
        str(dist / "youtube-video-downloader-demo.mp4"),
    ]
subprocess.run(command, check=True)
