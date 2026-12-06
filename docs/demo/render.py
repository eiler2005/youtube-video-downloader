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
    motion = (
        "scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440,"
        "zoompan=z=1+on*0.00034:x=iw/2-iw/zoom/2:y=ih/2-ih/zoom/2:d=144:s=1280x720:fps=24"
    )
    chord = "aevalsrc=0.012*sin(2*PI*130.81*t)+0.009*sin(2*PI*196*t)+0.007*sin(2*PI*261.63*t):s=48000"
    command += [
        "-i", str(demo / "../assets/alpine-dusk.jpg"), "-f", "lavfi", "-i", chord,
        "-t", "6", "-vf", motion, "-pix_fmt", "yuv420p",
        "-af", "afade=t=in:d=0.5,afade=t=out:st=4.5:d=0.5",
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
