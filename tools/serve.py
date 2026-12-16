#!/usr/bin/env python3
"""Serves guide_web/ from this computer, so a debug build can run the guide
without it being published first.

    python3 guide_web/tools/serve.py            # port 8080
    python3 guide_web/tools/serve.py --port 9000

Then, in a debug build: Settings → "Debug: replay onboarding (local)".

Every file is sent with `Cache-Control: no-store`, so an edit shows up the next
time the guide opens (or on the error screen's "Try again"); there is no `?v=`
to bump while working. Byte ranges are honoured like GitHub Pages does them,
because the phones' video players will not play a file without them.

Where the app looks for it (`GuideUrl.localGuideUrl`) is `http://localhost:8080/`:
  * Android (emulator or USB phone): this script runs `adb reverse` for every
    connected device, so `localhost` on the phone is this computer.
  * iOS simulator: `localhost` already is this computer.
  * iPhone: run the app with the address this script prints, e.g.
    `flutter run --dart-define=GUIDE_DEV_URL=http://192.168.1.20:8080/`
    (the phone has to be on the same Wi-Fi).
"""

import argparse
import os
import re
import shutil
import socket
import subprocess
from http import HTTPStatus
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RANGE = re.compile(r'bytes=(\d*)-(\d*)$')


class GuideHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        self._remaining = None
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def send_head(self):
        self._remaining = None
        header = self.headers.get('Range')
        path = self.translate_path(self.path)
        match = RANGE.match(header.strip()) if header else None
        if not match or not os.path.isfile(path):
            return super().send_head()

        size = os.path.getsize(path)
        first, last = match.groups()
        if first == '':  # "bytes=-500": the last 500 bytes
            if last == '':
                return super().send_head()
            start, end = max(size - int(last), 0), size - 1
        else:
            start, end = int(first), min(int(last) if last else size - 1, size - 1)

        if start >= size or start > end:
            self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
            self.send_header('Content-Range', f'bytes */{size}')
            self.end_headers()
            return None

        file = open(path, 'rb')
        file.seek(start)
        self.send_response(HTTPStatus.PARTIAL_CONTENT)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(end - start + 1))
        self.end_headers()
        self._remaining = end - start + 1
        return file

    def copyfile(self, source, outputfile):
        try:
            if self._remaining is None:
                return super().copyfile(source, outputfile)
            while self._remaining > 0:
                chunk = source.read(min(64 * 1024, self._remaining))
                if not chunk:
                    break
                outputfile.write(chunk)
                self._remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass  # a video player dropping a range it no longer wants


def reverse_android_ports(port):
    """Makes `localhost:<port>` on every connected Android device reach here."""
    if not shutil.which('adb'):
        print('  adb not found: Android devices will not reach localhost')
        return
    out = subprocess.run(['adb', 'devices'], capture_output=True, text=True).stdout
    serials = [line.split()[0] for line in out.splitlines()[1:] if line.strip().endswith('device')]
    if not serials:
        print('  no Android device connected (re-run this after plugging one in)')
    for serial in serials:
        result = subprocess.run(['adb', '-s', serial, 'reverse', f'tcp:{port}', f'tcp:{port}'], capture_output=True, text=True)
        print(f'  adb reverse on {serial}: {"ok" if result.returncode == 0 else result.stderr.strip()}')


def lan_address():
    """This computer's address on the local network (nothing is sent)."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as probe:
            probe.connect(('10.255.255.255', 1))
            return probe.getsockname()[0]
    except OSError:
        return None


def main():
    parser = argparse.ArgumentParser(description='Serve guide_web/ to a debug build of the app.')
    parser.add_argument('--port', type=int, default=8080)
    port = parser.parse_args().port

    server = ThreadingHTTPServer(('0.0.0.0', port), GuideHandler)
    print(f'Serving {ROOT}')
    print(f'  this computer / Android / iOS simulator: http://localhost:{port}/')
    lan = lan_address()
    if lan:
        print(f'  iPhone on the same Wi-Fi: --dart-define=GUIDE_DEV_URL=http://{lan}:{port}/')
    reverse_android_ports(port)
    print('Ctrl+C to stop.\n')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
