"""Helpers for the end-to-end tests: a throwaway Thunderbird driven through Marionette.

Never point these at a real profile: profiles are created fresh under $E2E_DIR (default: $TMPDIR/colorizer-e2e).
"""
import atexit, json, os, shutil, socket, subprocess, sys, time

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
MN_DIR = os.path.join(ROOT, ".context", "marionette")
sys.path.insert(0, MN_DIR)
from mn import Marionette, MarionetteError  # noqa: E402

ADDON_ID = "colorizer@roach.at"
E2E_DIR = os.environ.get("E2E_DIR") or os.path.join(os.environ.get("TMPDIR", "/tmp"), "colorizer-e2e")
PIDS = {}  # marionette port → pid


def busy(port):
    with socket.socket() as s:
        return s.connect_ex(("127.0.0.1", port)) == 0


def start(port, name, fresh=True, env=None, prefs=None):
    """Starts Thunderbird with a scratch profile; returns (Marionette, profile)."""
    if busy(port):
        raise SystemExit(f"port {port} is already in use (a Thunderbird left running?)")
    profile = os.path.join(E2E_DIR, name)
    if fresh and os.path.exists(profile):
        shutil.rmtree(profile)
    os.makedirs(profile, exist_ok=True)
    for key, value in (prefs or {}).items():
        with open(os.path.join(profile, "prefs.js"), "a") as f:
            f.write(f"user_pref({json.dumps(key)}, {json.dumps(value)});\n")
    log = open(os.path.join(E2E_DIR, f"start-{port}.txt"), "w+")
    subprocess.run([os.path.join(MN_DIR, "start-tb.sh"), str(port), profile], check=True, env={**os.environ, **(env or {})}, stdout=log)
    log.seek(0)
    PIDS[port] = pid = int(log.read().split("pid=")[1].split()[0])
    if not os.environ.get("E2E_KEEP"):
        atexit.register(lambda: running(pid) and os.kill(pid, 9))  # only the scratch instance started here
    end = time.time() + 90
    while True:
        try:
            m = Marionette(port=port)
            m.chrome()
            return m, profile
        except Exception:
            if time.time() > end:
                raise
            time.sleep(1)


def stop(m, port):
    """Quits through Marionette and waits for the process that start() launched. Returns the seconds it took."""
    began = time.time()
    m.quit()
    try:
        wait_for(lambda: not running(PIDS[port]), timeout=60, what="Thunderbird to quit")
    except AssertionError:
        check(False, "Thunderbird quits")
        os.kill(PIDS[port], 9)  # the scratch instance started above
        time.sleep(1)
    return time.time() - began


def running(pid):
    state = subprocess.run(["ps", "-o", "stat=", "-p", str(pid)], capture_output=True, text=True).stdout.strip()
    return bool(state) and not state.startswith("Z")


def script(m, name, *args):
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), name)
    with open(here if os.path.exists(here) else os.path.join(MN_DIR, name)) as f:
        return m.js(f.read(), list(args), timeout_ms=60000)


def bg(m, body, arg=None):
    """Runs an async function body in the add-on background (needs extensions.webextensions.remote=false)."""
    last = None
    for _ in range(20):
        try:
            return script(m, "bg-eval.js", ADDON_ID, body, arg)
        except Exception as e:
            last = e
            time.sleep(0.5)
    raise last


def wait_for(fn, timeout=20, step=0.25, what="condition"):
    end = time.time() + timeout
    while time.time() < end:
        try:
            r = fn()
        except (MarionetteError, ConnectionError):  # e.g. the window or server isn't there yet
            r = None
        if r:
            return r
        time.sleep(step)
    raise AssertionError("timed out waiting for " + what)


def xpi():
    out = subprocess.run(["node", os.path.join(ROOT, "tools", "build.mjs")], check=True, capture_output=True, text=True)
    return out.stdout.strip()


def check(cond, msg, detail=None):
    print(("ok   " if cond else "FAIL ") + msg + ("" if cond or detail is None else f"\n     {str(detail)[:600]}"))
    if not cond:
        check.failed.append(msg)
    return cond


check.failed = []


def finish():
    print(f"\n{len(check.failed)} failed" if check.failed else "\nall passed")
    sys.exit(1 if check.failed else 0)


def window_shot(m, needle, out):
    import base64
    data = script(m, "window-shot.js", needle)
    with open(out, "wb") as f:
        f.write(base64.b64decode(data.split(",", 1)[1]))
