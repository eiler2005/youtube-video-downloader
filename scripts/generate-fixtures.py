"""Generate original two-second test tracks from a color field and a tone."""
from pathlib import Path
from subprocess import run
from imageio_ffmpeg import get_ffmpeg_exe

output = Path(__file__).resolve().parents[1] / "test" / "fixtures"
output.mkdir(parents=True, exist_ok=True)

for name, source, options in [
    ("video-only.mp4", "color=c=0x214778:s=160x90:r=12:d=2",
     ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "empty_moov+frag_keyframe"]),
    ("audio-only.m4a", "sine=frequency=440:sample_rate=48000:duration=2",
     ["-c:a", "aac", "-b:a", "32k", "-movflags", "empty_moov+frag_keyframe"]),
    ("video-only.webm", "color=c=0x214778:s=160x90:r=12:d=2",
     ["-c:v", "libvpx-vp9", "-pix_fmt", "yuv420p"]),
    ("audio-only.webm", "sine=frequency=440:sample_rate=48000:duration=2",
     ["-c:a", "libopus"]),
]:
    run([get_ffmpeg_exe(), "-hide_banner", "-loglevel", "error", "-y",
         "-f", "lavfi", "-i", source, "-map_metadata", "-1",
         *options, str(output / name)], check=True)


def varint(value):
    data = bytearray()
    while value >= 128:
        data.append((value & 127) | 128)
        value >>= 7
    data.append(value)
    return bytes(data)


def field(number, value):
    if isinstance(value, int):
        return varint(number << 3) + varint(value)
    return varint(number << 3 | 2) + varint(len(value)) + value


def part(number, data):
    length = len(data)
    assert length < 16384
    size = bytes([length]) if length < 128 else bytes([128 | (length & 63), length >> 6])
    return bytes([number]) + size + data


video_id = b"fixture0001"
response = bytearray()
for index, (itag, mime, filename) in enumerate([
    (136, b'video/mp4; codecs="avc1.640028"', "video-only.mp4"),
    (140, b'audio/mp4; codecs="mp4a.40.2"', "audio-only.m4a"),
]):
    version = 112 + index
    identity = field(1, itag) + field(2, version)
    response += part(42, field(1, video_id) + field(2, identity) + field(3, 2000)
                     + field(4, 1) + field(5, mime) + field(9, 2000) + field(10, 1000))
    data = (output / filename).read_bytes()
    split = int.from_bytes(data[:4], "big")
    for segment, (offset, payload) in enumerate([(0, data[:split]), (split, data[split:])]):
        header_id = 1 + index * 2 + segment
        header = (field(1, header_id) + field(2, video_id) + field(3, itag) + field(4, version)
                  + field(6, offset) + field(8, 1 - segment) + field(9, segment)
                  + field(11, 0) + field(12, segment * 2000) + field(13, identity)
                  + field(14, len(payload)))
        response += part(20, header) + part(21, bytes([header_id]) + payload) + part(22, bytes([header_id]))
(output / "sabr-response.ump").write_bytes(response)
